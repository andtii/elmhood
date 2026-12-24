// Railway track and overhead line for one tile, from the town-wide track graph (railData.ts):
//   ballast bed (sloped shoulders, darker between the rails), two UIC60-like rails per track at
//   1435 mm gauge, instanced concrete sleepers every 0.6 m (long timbers where tracks diverge),
//   and on electrified tracks the catenary: H-beam masts every ~55 m with cantilevers, a
//   staggered contact wire 5.5 m above the rail and a sagging messenger wire with droppers.
// Geometry is generated along each edge with chainage from the edge start, and a tile only
// emits the pieces whose midpoint lies inside it, so tracks continue seamlessly across tiles.
// Draw calls per tile: ballast, masts, cantilevers, wires, and rails (rails.ts) and sleepers by the piece.
import { whole } from '../slots.ts';
import { CONTACT_H, getCatenary, MESSENGER_H, messengerY } from './catenary.ts';
import { deckOver } from './decks.ts';
import { buildRailBridges, overBridge, trackFloor } from './bridges.ts';
import {
    BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, LOD, LineBasicMaterial, LineSegments, Matrix4,
    MeshStandardMaterial, Mesh, Quaternion, Vector3, type Object3D,
} from 'three';
import type { GenTile } from '@elmhood/town-kit';
import type { Trimesh } from '../tileMeshes.ts';
import { inRing, segDist, tileId, type XZ } from '@elmhood/protocol';
import { sampleGrid } from '../terrain.ts';
import { drawInView, inParts } from '../inView.ts';
import { atCrossing, streetsOver } from '../ground/atTracks.ts';
import { SurfaceBuilder, tint, type Tint } from '../ground/builder.ts';
import { platformTopIn } from '../ground/platformTop.ts';
import { SURF, surfaceMaterial } from '../ground/materials.ts';
import { GAUGE, RAIL_C, RAIL_H, Rails, type Section } from './rails.ts';
import { hasTrough, layTrough, sinks, TROUGH, troughIn, troughShown, troughSide } from './trough.ts';
import { sleeperMaterial } from './sleeperMaterial.ts';
import { rail, rank, nearestTrack, line, at, type RailData, type RailEdge } from './railData.ts';

type Grid = GenTile['terrain'][0];

export { GAUGE };
const PAD = 0.012;
export const SLEEPER_TOP = -(RAIL_H + PAD);   // relative to top of rail
const CROWN = -0.21;                   // ballast crown relative to top of rail
const CROWN_W = 1.75;
const STEP = 3;                        // metres between cross-sections
const SLEEPER_GAP = 0.6;
const COL = {
    ballast: tint('#8f8a82'), ballastDirty: tint('#74675c'),
};

// ---- shared geometries / materials ----
// (drawn as much nearer as the ballast is, surfaceMaterial: else the ballast, 3 cm lower, covers
// them from some 60 m off, all in a line across the yard)
const { polygonOffset, polygonOffsetFactor, polygonOffsetUnits } = surfaceMaterial;
const sleeperMat = sleeperMaterial({ polygonOffset, polygonOffsetFactor, polygonOffsetUnits });
const steelMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.3 });
const wireMat = new LineBasicMaterial({ color: '#30302e' });

/** Box with per-box colour into flat arrays (non-indexed, with normals). */
function box(P: number[], N: number[], C: number[], x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number[], topInset = 0) {
    // topInset narrows the top face in z (tapered sleeper)
    const v = [
        [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
        [x0, y1, z0 + topInset], [x1, y1, z0 + topInset], [x1, y1, z1 - topInset], [x0, y1, z1 - topInset],
    ];
    const faces: [number, number, number, number][] = [[4, 7, 6, 5], [0, 1, 2, 3], [0, 4, 5, 1], [2, 6, 7, 3], [1, 5, 6, 2], [0, 3, 7, 4]];
    for (const [a, b, cc, d] of faces) {
        const A = v[a], B = v[b], Cc = v[cc];
        const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = Cc[0] - A[0], wy = Cc[1] - A[1], wz = Cc[2] - A[2];
        let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
        const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        for (const k of [a, b, cc, a, cc, d]) { P.push(...v[k]); N.push(nx, ny, nz); C.push(...c); }
    }
}

function geo(P: number[], N: number[], C: number[]) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new Float32BufferAttribute(N, 3));
    g.setAttribute('color', new Float32BufferAttribute(C, 3));
    g.computeBoundingSphere();
    return g;
}

/** Concrete monoblock sleeper (2.6 m) with rail pads and clips; top at y = 0, along local x. */
const sleeperGeo = (() => {
    const P: number[] = [], N: number[] = [], C: number[] = [];
    const conc = [0.27, 0.265, 0.255];
    box(P, N, C, -1.3, -0.21, -0.145, 1.3, 0, 0.145, conc, 0.04);
    for (const s of [-1, 1]) {
        const x = s * RAIL_C;
        box(P, N, C, x - 0.09, 0, -0.08, x + 0.09, PAD, 0.08, [0.12, 0.12, 0.12]);             // pad
        for (const side of [-1, 1]) box(P, N, C, x + side * 0.1 - 0.025, 0, -0.05, x + side * 0.1 + 0.025, 0.04, 0.05, [0.28, 0.27, 0.25]); // clip
    }
    return geo(P, N, C);
})();

/** The same from farther off: a plain block, then only its top. */
const sleeperFar = (() => {
    const P: number[] = [], N: number[] = [], C: number[] = [], conc = [0.265, 0.26, 0.25];
    box(P, N, C, -1.3, -0.21, -0.145, 1.3, 0, 0.145, conc, 0.04);
    const top = 6 * 3, side = 12 * 3;      // the top face comes first; the bottom (the next) is never seen
    const cut = (A: number[]) => [...A.slice(0, top), ...A.slice(side)];
    return { block: geo(cut(P), cut(N), cut(C)), slab: geo(P.slice(0, top), N.slice(0, top), C.slice(0, top)) };
})();
/** Sleepers are drawn in pieces of track this long (m), each as its camera distance (m) asks. */
const SLEEPER_CELL = 50, SLEEPER_LOD = { block: 55, slab: 110, none: 320 };

/** A tile's sleepers: a station yard has seven thousand, so only those near the camera are detailed. */
export function sleeperMeshes(list: Matrix4[], into: { dispose(): void }[]): LOD[] {
    const cells = new Map<string, Matrix4[]>();
    for (const m of list) {
        const k = `${Math.floor(m.elements[12] / SLEEPER_CELL)},${Math.floor(m.elements[14] / SLEEPER_CELL)}`;
        const c = cells.get(k);
        if (c) c.push(m); else cells.set(k, [m]);
    }
    return [...cells.values()].map((c) => {
        const lod = new LOD(), centre = new Vector3(), local = new Matrix4();
        for (const m of c) centre.add(_v.setFromMatrixPosition(m));
        lod.position.copy(centre.divideScalar(c.length));
        lod.name = 'sleepers';
        const near = new InstancedMesh(sleeperGeo, sleeperMat, c.length);
        c.forEach((m, i) => near.setMatrixAt(i, local.copy(m).setPosition(m.elements[12] - centre.x, m.elements[13] - centre.y, m.elements[14] - centre.z)));
        const far = [near, new InstancedMesh(sleeperFar.block, sleeperMat, 0), new InstancedMesh(sleeperFar.slab, sleeperMat, 0)];
        [0, SLEEPER_LOD.block, SLEEPER_LOD.slab].forEach((d, i) => {
            const im = far[i];
            im.instanceMatrix = near.instanceMatrix;
            im.count = c.length;
            im.receiveShadow = true;
            im.computeBoundingSphere();
            lod.addLevel(im, d);
            into.push(im);
        });
        lod.addLevel(new Group(), SLEEPER_LOD.none);
        return lod;
    });
}
const _v = new Vector3();

/** On trial (meter/pairs.ts): the sleepers under `root` with their pads and clips only within about
 *  `FAST_FAR` m of the camera (farther off a clip is little more than a pixel), and no face that the
 *  ballast or the rail hides. Gives back what puts them as they are again. */
const FAST_CELL = 25, FAST_FAR = 42;
export function lighterSleepers(root: Object3D): () => void {
    const P: number[] = [], N: number[] = [], C: number[] = [];
    // `keep`: of the box's six faces (top, bottom, -z, +z, +x, -x), those that are seen
    const some = (keep: number[], x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number[]) => {
        const p: number[] = [], n: number[] = [], k: number[] = [], seen = (_: number, i: number) => keep.includes(Math.floor(i / 18));
        box(p, n, k, x0, y0, z0, x1, y1, z1, c);
        P.push(...p.filter(seen)); N.push(...n.filter(seen)); C.push(...k.filter(seen));
    };
    for (const x of [-RAIL_C, RAIL_C]) {
        some([0], x - 0.09, 0, -0.08, x + 0.09, PAD, 0.08, [0.12, 0.12, 0.12]);
        for (const side of [-1, 1]) some([0, 2, 3, side > 0 ? 4 : 5], x + side * 0.1 - 0.025, 0, -0.05, x + side * 0.1 + 0.025, 0.04, 0.05, [0.28, 0.27, 0.25]);
    }
    const fastenings = geo(P, N, C), near: InstancedMesh[] = [], cells = new Map<string, Matrix4[]>(), added = new Group();
    root.traverse((o) => { if ((o as InstancedMesh).isInstancedMesh && (o as InstancedMesh).geometry === sleeperGeo) near.push(o as InstancedMesh); });
    for (const im of near) {
        for (let i = 0; i < im.count; i++) {
            const m = new Matrix4();
            im.getMatrixAt(i, m);
            m.premultiply(im.parent!.matrixWorld);
            const k = `${Math.floor(m.elements[12] / FAST_CELL)},${Math.floor(m.elements[14] / FAST_CELL)}`, c = cells.get(k);
            if (c) c.push(m); else cells.set(k, [m]);
        }
        im.geometry = sleeperFar.block;
    }
    const made = [...cells.values()].map((c) => {
        const lod = new LOD(), centre = new Vector3(), im = new InstancedMesh(fastenings, sleeperMat, c.length);
        for (const m of c) centre.add(_v.setFromMatrixPosition(m));
        lod.position.copy(centre.divideScalar(c.length));
        c.forEach((m, i) => im.setMatrixAt(i, m.setPosition(m.elements[12] - centre.x, m.elements[13] - centre.y, m.elements[14] - centre.z)));
        im.receiveShadow = true;
        im.computeBoundingSphere();
        lod.addLevel(im, 0);
        lod.addLevel(new Group(), FAST_FAR);
        added.add(lod);
        return im;
    });
    root.add(added);
    return () => {
        root.remove(added);
        for (const im of near) im.geometry = sleeperGeo;
        for (const im of made) im.dispose();
        fastenings.dispose();
    };
}

/** Where a mast's foundation begins (world y), so that it shows over the ground, `land`, or over the platform it stands on, `top`. The foundation is 0.065 of the whole mast. */
export function mastFoot(m: { R: number }, land: number, top: number | null): number {
    // (on a platform it comes a few centimetres up out of the asphalt)
    return top === null || top < land ? land - 0.3 : (top + 0.03 - 0.065 * (m.R + MAST_H)) / (1 - 0.065);
}
/** A mast's top over the rail (m). */
const MAST_H = MESSENGER_H + 0.55;

/** H-beam mast, unit height (scaled per instance: some 8 m), on its foundation, with the plate that has its number. */
const mastGeo = (() => {
    const P: number[] = [], N: number[] = [], C: number[] = [];
    const g = [0.4, 0.41, 0.4];
    box(P, N, C, -0.12, 0, -0.012, 0.12, 1, 0.012, g);            // web
    box(P, N, C, -0.12, 0, -0.13, -0.1, 1, 0.13, g);              // flanges
    box(P, N, C, 0.1, 0, -0.13, 0.12, 1, 0.13, g);
    box(P, N, C, -0.3, 0, -0.3, 0.3, 0.065, 0.3, [0.3, 0.29, 0.27]);  // concrete, some 0.2 m over the ground
    box(P, N, C, -0.19, 0.065, -0.19, 0.19, 0.07, 0.19, [0.2, 0.2, 0.2]);   // the steel plate it is bolted down with
    for (const x of [-0.155, 0.155]) for (const z of [-0.155, 0.155]) box(P, N, C, x - 0.018, 0.07, z - 0.018, x + 0.018, 0.0735, z + 0.018, [0.3, 0.3, 0.3]);   // the bolts' nuts
    box(P, N, C, 0.121, 0.26, -0.1, 0.13, 0.285, 0.1, [0.75, 0.75, 0.7]);   // its number's
    for (const [y, half] of [[0.2755, 0.06], [0.267, 0.035]] as const) box(P, N, C, 0.129, y - 0.0026, -half, 0.134, y + 0.0026, half, [0.12, 0.12, 0.12]);   // ... which stands on it in two rows
    return geo(P, N, C);
})();

/** Cantilever in a unit frame: mast at x = 0, wire at x = 1 (scaled per instance); y absolute above rail top. */
const cantileverGeo = (() => {
    const P: number[] = [], N: number[] = [], C: number[] = [];
    const g = [0.42, 0.43, 0.42], ins = [0.3, 0.18, 0.12];
    const tube = (x0: number, y0: number, x1: number, y1: number, r: number, c: number[]) => {
        // a thin square tube between two points in the x-y plane (built as a sheared box)
        const steps = 1;
        for (let i = 0; i < steps; i++) {
            const v = [[x0, y0 - r], [x1, y1 - r], [x1, y1 + r], [x0, y0 + r]];
            const zs = [-r, r];
            const quad = (a: number[], b: number[], cc: number[], d: number[], n: number[]) => {
                for (const k of [a, b, cc, a, cc, d]) { P.push(k[0], k[1], k[2]); N.push(n[0], n[1], n[2]); C.push(...c); }
            };
            const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
            const up = [-dy / l, dx / l, 0];
            quad([v[3][0], v[3][1], zs[0]], [v[2][0], v[2][1], zs[0]], [v[2][0], v[2][1], zs[1]], [v[3][0], v[3][1], zs[1]], up);
            quad([v[0][0], v[0][1], zs[1]], [v[1][0], v[1][1], zs[1]], [v[1][0], v[1][1], zs[0]], [v[0][0], v[0][1], zs[0]], [-up[0], -up[1], 0]);
            quad([v[0][0], v[0][1], zs[0]], [v[1][0], v[1][1], zs[0]], [v[2][0], v[2][1], zs[0]], [v[3][0], v[3][1], zs[0]], [0, 0, -1]);
            quad([v[3][0], v[3][1], zs[1]], [v[2][0], v[2][1], zs[1]], [v[1][0], v[1][1], zs[1]], [v[0][0], v[0][1], zs[1]], [0, 0, 1]);
        }
    };
    tube(0, MESSENGER_H + 0.25, 1.04, MESSENGER_H + 0.25, 0.035, g);        // top tube
    tube(0, CONTACT_H + 0.1, 1.0, MESSENGER_H + 0.05, 0.035, g);            // diagonal
    tube(0.995, MESSENGER_H + 0.05, 1.0, MESSENGER_H + 0.25, 0.02, g);      // connection
    tube(0.86, CONTACT_H + 0.35, 1.0, CONTACT_H + 0.02, 0.015, g);          // registration arm
    // insulators, each with its two skirts
    tube(0.03, MESSENGER_H + 0.25, 0.15, MESSENGER_H + 0.25, 0.05, ins);
    tube(0.03, CONTACT_H + 0.126, 0.15, CONTACT_H + 0.27, 0.05, ins);
    for (const x of [0.06, 0.1]) { tube(x, MESSENGER_H + 0.25, x + 0.012, MESSENGER_H + 0.25, 0.09, ins); tube(x, CONTACT_H + 0.1 + x * 1.2, x + 0.012, CONTACT_H + 0.1 + (x + 0.012) * 1.2, 0.09, ins); }
    return geo(P, N, C);
})();

// ---- per-edge cross-sections (cached, shared by all tiles) ----
const sections = new WeakMap<RailEdge, Section[]>();
export function edgeSections(e: RailEdge): Section[] {
    let out = sections.get(e);
    if (out) return out;
    const l = line(e.pts);
    const n = Math.max(1, Math.ceil(l.len / STEP));
    out = [];
    const o = { x: 0, y: 0, z: 0, tx: 0, tz: 1, i: 0 };
    for (let k = 0; k <= n; k++) {
        const s = (k / n) * l.len;
        at(l, s, o, o.i);
        // smooth tangent over +-2 m
        const a = at(l, Math.max(0, s - 2), { ...o }), b = at(l, Math.min(l.len, s + 2), { ...o });
        let tx = b.x - a.x, tz = b.z - a.z;
        const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
        out.push({ x: o.x, y: o.y, z: o.z, tx, tz, s });
    }
    sections.set(e, out);
    return out;
}

// ---- the tile ----
type RailTile = { object: Group; collider: Trimesh | null; dispose(): void } | null;

/** How far it is along the track to the border of the ground `g`, the shorter way, from o m beside it at S (m). */
export const toBorder = (g: Grid, S: Section, o: number): number => {
    const x = S.x - S.tz * o, z = S.z + S.tx * o, [x0, z0] = g.origin, size = (g.n - 1) * g.step;
    return Math.max(0, Math.min(Math.min(x - x0, x0 + size - x) / Math.max(1e-6, Math.abs(S.tx)), Math.min(z - z0, z0 + size - z) / Math.max(1e-6, Math.abs(S.tz))));
};

/** The tracks in tile `t` from Älmhult's graph, or from `data` (a town of the region's), all at once. */
export function buildRailTile(t: GenTile, data: RailData = rail): RailTile {
    return whole(railTile(t, data));
}

/** The same a part at a time: it yields between them (tileMeshes.ts runs one a step). */
export function* railTile(t: GenTile, data: RailData = rail): Generator<void, RailTile, void> {
    const { minX, maxX, minZ, maxZ } = t.bounds;
    const inTile = (x: number, z: number) => x >= minX && x < maxX && z > minZ && z <= maxZ;
    const g = t.terrain[0];
    const ballast = new SurfaceBuilder(), mapped = mappedAt(t), walls = t.areas.filter((a) => a.kind === 'platform'), walled = (x: number, z: number) => walls.some((a) => inRing(a.ring, x, z));
    const rails = new Rails(), street = streetsOver(t);
    const sleepers: Matrix4[] = [];
    const id = tileId(t.tx, t.ty);
    let made = 0;
    // (a light cell between the towns has no streets of its own)
    const open = !t.roads, sunk = (x: number, z: number, y: number) => sampleGrid(g, x, z) + LAID > y;
    const taken = (x: number, z: number) => mapped(x, z) || !!street?.(x, z), beside = (S: Section, o: number, along: number) => landBy(g, S, o, along);

    for (const e of data.edges) {
        let hit = false;
        for (const p of e.pts) if (p[0] >= minX - 30 && p[0] < maxX + 30 && p[2] > minZ - 30 && p[2] <= maxZ + 30) { hit = true; break; }
        if (!hit) continue;
        const near = (a: Section) => a.x > minX - 5 && a.x < maxX + 5 && a.z > minZ - 5 && a.z < maxZ + 5;
        const S = finer(edgeSections(e), (a, b) => near(a) && (open ? heapedAt(g, a) || heapedAt(g, b) : walls.length > 0 && (endsBy(a, walled) || endsBy(b, walled))));
        const drop = rank(e) * 0.02, on = goesOn(e, data), not = (o: RailEdge) => o === e || on.has(o);
        const alone = aloneAlong(not, data), rows: Row[] = [], row = (i: number) => { if (!rows[i]) { const sides = bedSides(S[i]!, not, data, mapped, alone(S[i]!), walled); rows[i] = { S: S[i]!, sides, at: bedRow(g, S[i]!, drop, sides, atCrossing(S[i]!.x, S[i]!.z) ? street : undefined, open) }; } return rows[i]!; };
        // the cable trough beside it, where it has one at both ends of a piece, to the tile's own border
        const has: boolean[] = [], shown = troughShown(S, (i) => (has[i] ??= hasTrough(e, S[i]!, data, taken)), (q) => beside(q, troughSide(q) * TROUGH, 0));
        for (const [a, b, ends, last] of troughIn(S, t.bounds, shown)) layTrough(ballast, a, b, beside, (q) => toBorder(g, q, troughSide(q) * TROUGH), SURF.kerb, [ends, last], (q) => sinks(q, walled));
        for (let i = 0; i + 1 < S.length; i++) {
            const a = S[i], b = S[i + 1];
            const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
            if (mx < minX - BETWEEN / 2 || mx > maxX + BETWEEN / 2 || mz < minZ - BETWEEN / 2 || mz > maxZ + BETWEEN / 2) continue;
            // (its shoulders, and what lies between two tracks, reach into the next tile: each lays what is in it, by its own ground, and both what lies across the edge, right on its own side)
            for (const k of [0, 1] as const) { shoulder(ballast, row(i), row(i + 1), k, inTile); between(ballast, g, row(i), row(i + 1), k, inTile); }
            if (!inTile(mx, mz)) continue;
            crown(ballast, row(i), row(i + 1));
            rails.track(a, b);
            if (++made % PART === 0) yield;
        }
        placeSleepers(e, S, inTile, sleepers, data, false, open ? sunk : street);
    }
    yield;

    const cat = getCatenary(data);
    const masts = cat.masts.filter((m) => m.tile === id);
    const spans = cat.spans.filter((s) => s.tile === id);
    if (!ballast.triangles && !masts.length && !spans.length) return null;

    const root = new Group();
    root.name = 'railway';
    const disposables: { dispose(): void }[] = [];
    const bg = ballast.geometry();
    if (bg) {
        const m = new Mesh(inParts(bg), surfaceMaterial);
        m.name = 'ballast'; m.receiveShadow = true;
        drawInView(m);
        root.add(m); disposables.push(bg);
    }
    yield;
    // the railway's own bridges (bridges.ts): the decks, their abutments and railings, solid
    const bridges = new SurfaceBuilder();
    buildRailBridges(bridges, data, inTile, g);
    const dg = bridges.geometry();
    if (dg) {
        const m = new Mesh(dg, surfaceMaterial);
        m.name = 'rail-bridges'; m.castShadow = true; m.receiveShadow = true;
        root.add(m); disposables.push(dg);
    }
    const pieces = rails.build(disposables);
    if (pieces.length) root.add(...pieces);
    yield;
    if (sleepers.length) root.add(...sleeperMeshes(sleepers, disposables));
    if (masts.length) {
        const mi = new InstancedMesh(mastGeo, steelMat, masts.length);
        const ci = new InstancedMesh(cantileverGeo, steelMat, masts.length);
        const m4 = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), p = new Vector3(), s = new Vector3();
        masts.forEach((m, i) => {
            const ground = mastFoot(m, sampleGrid(g, m.x, m.z), platformTopIn(t, m.x, m.z));
            const yaw = Math.atan2(-m.dz, m.dx);              // local +x -> towards the wire
            q.setFromAxisAngle(up, yaw);
            mi.setMatrixAt(i, m4.compose(p.set(m.x, ground, m.z), q, s.set(1, m.R + MAST_H - ground, 1)));
            ci.setMatrixAt(i, m4.compose(p.set(m.x, m.R, m.z), q, s.set(m.off, 1, 1)));
        });
        for (const im of [mi, ci]) { im.computeBoundingSphere(); im.castShadow = true; im.receiveShadow = true; root.add(im); disposables.push(im); }
        mi.name = 'masts'; ci.name = 'cantilevers';
    }
    if (spans.length) {
        const W: number[] = [];
        for (const { a, b } of spans) {
            // (finer where a deck is over it, so the wire bends under it, not through it)
            const N = [0, 0.25, 0.5, 0.75, 1].some((f) => deckOver(a[0] + (b[0] - a[0]) * f, a[2] + (b[2] - a[2]) * f, 30) !== null) ? 30 : 6;
            let prev: number[] | null = null;
            for (let k = 0; k <= N; k++) {
                const f = k / N;
                const x = a[0] + (b[0] - a[0]) * f, z = a[2] + (b[2] - a[2]) * f, yc = a[1] + (b[1] - a[1]) * f;
                const ym = messengerY(a, b, f);
                if (prev) W.push(prev[0], prev[1], prev[2], x, ym, z, prev[0], prev[3], prev[2], x, yc, z);   // carrying wire, contact wire
                if (k > 0 && k < N) W.push(x, yc, z, x, ym, z);                      // dropper
                prev = [x, ym, z, yc];
            }
        }
        const wg = new BufferGeometry();
        wg.setAttribute('position', new Float32BufferAttribute(W, 3));
        wg.computeBoundingSphere();
        const ls = new LineSegments(wg, wireMat);
        ls.name = 'catenary-wires';
        root.add(ls); disposables.push(wg);
    }
    return { object: root, collider: bridges.trimesh(), dispose: () => disposables.forEach((d) => d.dispose()) };
}

/** How far out from the middle the ballast lies beside a lone track (m): one steady edge, whatever the ground does. */
const BED_W = 2.5;
/** Tracks no farther apart than this (m), and no more than LEVEL m higher or lower, have ballast all the way between
 *  them, as a yard has, not a strip of lawn. */
const YARD = 6, LEVEL = 0.3;
/** ... and up to this far apart (m) it goes on over the ground between them, in strips no wider than PIECE (m), HEAPED m higher than beside a lone one. */
const BETWEEN = 14, PIECE = 1.7, HEAPED = 0.04;
/** The ballast beside the crown lies this much over the ground (m), so the ground's folds don't come through. */
const LAID = 0.03;
/** ... and at a fold up to this much more. */
const FOLD = 0.12;
/** In a street that goes over the track its bed is no higher over the ground than this (m): under the street's own surface (roads.ts ROAD_LIFT). */
const UNDER = 0.03;
/** Land somebody has mapped as something of its own: no ballast is laid over it. */
const OWN = new Set(['platform', 'grass', 'verge', 'pitch', 'parking', 'bus_station', 'paved', 'water', 'cemetery']);

/** Whether a road, a path, a platform or such land is at (x, z) in tile `t` (a light cell between the towns has none).
 *  What reaches into a cell of 16 m is picked out once, the first time somebody asks there. */
export function mappedAt(t: GenTile): (x: number, z: number) => boolean {
    type Thing = { x0: number; x1: number; z0: number; z1: number; has(x: number, z: number): boolean };
    const boxed = (pts: readonly XZ[], r: number, has: Thing['has']): Thing => {
        let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
        for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
        return { x0: x0 - r, x1: x1 + r, z0: z0 - r, z1: z1 + r, has };
    };
    const things: Thing[] = [], cells = new Map<string, Thing[]>(), CELL = 16;
    for (const r of t.roads ?? []) if (!r.tunnel) for (let i = 0; i + 1 < r.pts.length; i++) {
        const a = r.pts[i]!, b = r.pts[i + 1]!, w = r.width / 2 + 0.4;
        things.push(boxed([a, b], w, (x, z) => segDist(x, z, a, b) < w));
    }
    for (const a of t.areas ?? []) if (OWN.has(a.kind)) things.push(boxed(a.ring, 0, (x, z) => inRing(a.ring, x, z) && !(a.holes ?? []).some((h) => inRing(h, x, z))));
    return (x, z) => {
        const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL), k = `${cx},${cz}`;
        let near = cells.get(k);
        if (!near) cells.set(k, near = things.filter((o) => o.x1 >= cx * CELL && o.x0 <= (cx + 1) * CELL && o.z1 >= cz * CELL && o.z0 <= (cz + 1) * CELL));
        return near.some((o) => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && o.has(x, z));
    };
}

/** A side of a track's bed: how far out the ballast goes, and whether it is laid on the ground there or falls away
 *  under what is there; `out`: how far it then goes on over the ground, towards a track farther off. */
type Side = { w: number; laid: boolean; out?: number; /** it goes level in under a platform there */ wall?: boolean; /** a platform ends right beside this place: the ground comes up to its foot */ end?: boolean };

/** Whether no other track is within BETWEEN of a track, asked for one cross-section after the other. A look farther out
 *  holds for as far along as it found nothing (as `placeSleepers` does), so a lone track hardly asks. */
export function aloneAlong(skip: (e: RailEdge) => boolean, data: RailData): (S: Section) => boolean {
    let until = -1, alone = false;
    return (S) => {
        if (S.s < until) return alone;
        const n = nearestTrack(S.x, S.z, BETWEEN + CLEAR, skip, data);
        alone = !n || n.d > BETWEEN;
        // (beside another track: a while without this look, bedSides asks itself)
        until = S.s + (!n || !alone ? CLEAR : n.d - BETWEEN);
        return alone;
    };
}

/** Both sides of the track at S, left first; `alone`: nothing else is near, no need to look. */
export function bedSides(S: Section, skip: (e: RailEdge) => boolean, data: RailData, mapped: (x: number, z: number) => boolean, alone = false, walled?: (x: number, z: number) => boolean): Side[] {
    return [-1, 1].map((side) => {
        const nx = -S.tz * side, nz = S.tx * side, n = alone ? null : nearestTrack(S.x + nx * 2.6, S.z + nz * 2.6, YARD - 2.6, skip, data);
        const o = n ? (n.x - S.x) * nx + (n.z - S.z) * nz : Infinity, free = (w: number) => !mapped(S.x + nx * w, S.z + nz * w);
        // where tracks part at a switch the one's crown lies over the other's side
        if (o > 0.3 && o < 3.7) return { w: 1.85, laid: false };
        if (o <= YARD && o > 0.3 && Math.abs(topOf(n!) - S.y) < LEVEL && free(o / 2)) return { w: o / 2 + 0.05, laid: true };
        // one farther off: the nearest from the middle of where it may be
        const far = alone ? null : nearestTrack(S.x + nx * FAR, S.z + nz * FAR, BETWEEN - FAR, skip, data), out = far ? ((far.x - S.x) * nx + (far.z - S.z) * nz) / 2 + 0.05 : 0;
        if (out > YARD / 2 && Math.abs(topOf(far!) - S.y) < LEVEL && [0, 0.25, 0.5, 0.75, 1].every((k) => free(BED_W + (out - BED_W) * k) && !overBridge(S.x + nx * out * k, S.z + nz * out * k, S.y))) return { w: YARD / 2, laid: true, out: Math.max(out, YARD / 2 + 0.01) };
        // beside a platform it goes on, level, to the wall and in under it
        const to = walled && WALL.find((w) => walled(S.x + nx * w, S.z + nz * w));
        if (to) return { w: to, laid: false, wall: true };
        const end = !!walled && endsBy(S, walled, [side]);
        // (its edge isn't drawn with a ruler)
        return { w: BED_W + ragged(S.x + nx * BED_W, S.z + nz * BED_W), laid: free(BED_W), end };
    });
}
/** Whether a platform ends within a few metres along the track from S, where there is none beside it. */
const endsBy = (S: Section, walled: (x: number, z: number) => boolean, sides: readonly number[] = [-1, 1]) => sides.some((side) => {
    const by = (d: number) => WALL.some((w) => walled(S.x - S.tz * side * w + S.tx * d, S.z + S.tx * side * w + S.tz * d));
    return !by(0) && [-2 * STEP, -STEP, STEP, 2 * STEP].some(by);
});
/** How far out one looks for a platform's wall (m). */
const WALL = [1.9, 2.2, BED_W, 2.8, 3.1, 3.4, 3.7];
/** From where one looks for a track farther off than YARD (m). */
const FAR = (YARD + BETWEEN) / 2 - 2;
/** How much farther out, or less, a lone track's ballast reaches at a place (m). */
const ragged = (x: number, z: number) => 0.13 * Math.sin(x * 1.1 + z * 0.7) + 0.1 * Math.sin(z * 1.9 - x * 0.6);
/** The top of the rail at the place `nearestTrack` found. */
function topOf({ e, x, z }: { e: RailEdge; x: number; z: number }): number {
    let best = Infinity, y = 0;
    for (const p of e.pts) { const d = Math.hypot(p[0] - x, p[2] - z); if (d < best) { best = d; y = p[1]; } }
    return y;
}

/** Cross-sections FINE metres apart where a street may go over the track, so its bed goes down under it just there. */
const FINE = STEP / 4;
const finer = (S: Section[], here: (a: Section, b: Section) => boolean) => S.flatMap((a, i) => {
    const b = S[i + 1];
    if (!b || !(atCrossing((a.x + b.x) / 2, (a.z + b.z) / 2) || here(a, b))) return [a];
    const mix = (f: number, p: number, q: number) => p + (q - p) * f;
    return [0, 0.25, 0.5, 0.75].map((f): Section => ({ x: mix(f, a.x, b.x), y: mix(f, a.y, b.y), z: mix(f, a.z, b.z), tx: mix(f, a.tx, b.tx), tz: mix(f, a.tz, b.tz), s: mix(f, a.s, b.s) }));
});

/** So far along the track (m) the ground is looked for at most, where its place is past the tile's edge. */
const ALONG = 8;
/** The ground beside the track, o m to the side of S and `along` m on. Just past the tile's edge it is what lies beside the track where that comes in:
 *  the next tile lays the same ballast by its own samples, and the two must meet. */
export function landBy(g: Grid, S: Section, o: number, along = 0): number {
    const size = (g.n - 1) * g.step, x = S.x - S.tz * o + S.tx * along, z = S.z + S.tx * o + S.tz * along;
    // how far to move along (tx, tz) to come in over one edge or the other, the longer of the two ways
    const back = (p: number, o0: number, t: number) => { const out = p < o0 ? o0 - p : p > o0 + size ? o0 + size - p : 0; return out ? out / (t || 1e-9) : 0; };
    const bx = back(x, g.origin[0], S.tx), bz = back(z, g.origin[1], S.tz), by = Math.abs(bx) > Math.abs(bz) ? bx : bz;
    return Math.abs(by) > ALONG ? sampleGrid(g, x, z) : sampleGrid(g, x + S.tx * by, z + S.tz * by);
}

/** Between the towns the ground rises to the rails where a road goes over them (light/crossings.ts), and on both sides of the road with it, higher than the
 *  ballast lies: there the ballast goes on over the ground, this far under the top of the rail (m) at the least. */
const HEAD = 0.05;
/** The ballast's height on the ground at S, o m to the side: under a road's surface there (roads.ts ROAD_LIFT). */
const heapOf = (g: Grid, S: Section, o: number) => landBy(g, S, o) + LAID;
const heapedAt = (g: Grid, S: Section) => [-CROWN_W, 0, CROWN_W].some((o) => heapOf(g, S, o) > S.y + CROWN);

/** Across the track at S, from left to right: how far from its middle and how high the ballast is; `street`: where one goes over the track, the bed lies under it. */
export function bedRow(g: Grid, S: Section, drop: number, sides: Side[], street?: (x: number, z: number) => boolean, heaped = false): { o: number; y: number }[] {
    const crown = S.y + CROWN - drop, edge = (sg: number, { w, laid, wall, end }: Side) => {
        const land = (o: number, along = 0) => landBy(g, S, sg * o, along);
        // (over the ground where that is higher: it rises towards the platform here and there)
        if (wall) return { o: sg * w, y: Math.min(crown + 0.4, Math.max(crown - 0.03, ...[-STEP / 2, 0, STEP / 2].flatMap((s) => [0.3, 0.6, 1].map((f) => crown + (land(CROWN_W + (w - CROWN_W) * f, s) + LAID - crown) / f)))) };
        const here = land(w), floor = trackFloor(S.x - S.tz * sg * w, S.z + S.tx * sg * w, S.y, here);
        // at a platform's end it is over the earth heaped up to the platform's foot, as its folds are a metre to either side
        if (end && laid && floor === here && here > crown - 1.1) return { o: sg * w, y: Math.min(crown + 0.6, Math.max(...[-1, -0.5, 0, 0.5, 1].flatMap((f) => [land(w, f), 2 * land((w + CROWN_W) / 2, f) - crown])) + LAID) };
        // on a bridge, at a level crossing and on a steep bank it falls away too
        if (!laid || floor !== here || here > crown + 0.06 || here < crown - 1.1) return { o: sg * w, y: Math.min(crown - 0.25, Math.max(crown - 1.1, floor - 0.08)) };
        // over the ground's folds up to the next cross-section, and between here and the crown
        const fold = Math.max(here, land(w, STEP / 2), land(w, -STEP / 2), ...[-1, 0, 1].map((k) => 2 * land((w + CROWN_W) / 2, (k * STEP) / 2) - crown));
        return { o: sg * w, y: Math.min(fold, here + FOLD) + LAID };
    };
    const row = [edge(-1, sides[0]!), ...[-CROWN_W, -0.78, 0.78, CROWN_W].map((o) => ({ o, y: crown })), edge(1, sides[1]!)];
    // (there the earth may be higher than the crown too: the ballast goes over it, up to the rails' heads between them)
    for (const k of [0, 1] as const) if (sides[k]!.end || sides[k]!.wall) for (const [i, most] of [[k ? 4 : 1, S.y + 0.2], [k ? 3 : 2, S.y - HEAD]] as const) {
        const q = row[i]!, land = Math.max(...[-0.6, -0.3, 0, 0.3, 0.6].map((d) => landBy(g, S, q.o, d))) + LAID;
        // (only where it is: the sleepers' tops are but a few centimetres over the crown)
        if (land > q.y + LAID) q.y = Math.min(most, land);
    }
    if (heaped && heapedAt(g, S)) return row.map(({ o, y }, i) => ({ o, y: Math.max(i % 5 ? y : -Infinity, Math.min(S.y - HEAD, heapOf(g, S, o))) }));
    if (!street) return row;
    return row.map(({ o, y }) => {
        const under = [-FINE, 0, FINE].some((s) => [-FINE, 0, FINE].some((c) => street(S.x - S.tz * (o + c) + S.tx * s, S.z + S.tx * (o + c) + S.tz * s)));
        return { o, y: under ? Math.min(y, landBy(g, S, o) + UNDER) : y };
    });
}

type Row = { S: Section; at: { o: number; y: number }[]; sides: Side[] };

/** The ballast that goes on over the ground from the bed's edge at A and B half way to a track farther off, on side `k` (0: left): the pieces that have a corner `here`. */
function between(b: SurfaceBuilder, g: Grid, A: Row, B: Row, k: 0 | 1, here: (x: number, z: number) => boolean) {
    const oa = A.sides[k]!.out, ob = B.sides[k]!.out;
    if (!oa && !ob) return;
    const sg = k ? 1 : -1, n = Math.max(1, Math.ceil((Math.max(oa ?? 0, ob ?? 0) - YARD / 2) / PIECE));
    /** the corners across at a row, but only where a piece of it is laid */
    const spots = ({ S, sides }: Row, out: number | undefined) => { const w = sides[k]!.w, end = out ?? w; return Array.from({ length: n + 1 }, (_, i): XZ => { const o = w + ((end - w) * i) / n; return [S.x - S.tz * sg * o, S.z + S.tx * sg * o]; }); };
    const pa = spots(A, oa), pb = spots(B, ob), laid = Array.from({ length: n }, (_, i) => [pa[i]!, pa[i + 1]!, pb[i]!, pb[i + 1]!].some((p) => here(...p)));
    if (!laid.includes(true)) return;
    const row = ({ S, at, sides }: Row, out: number | undefined) => {
        const first = at[k ? at.length - 1 : 0]!, w = sides[k]!.w, end = out ?? w;
        return Array.from({ length: n + 1 }, (_, i) => {
            const o = w + ((end - w) * i) / n, land = (q: number, along: number) => landBy(g, S, sg * q, along);
            const y = i && end > w ? Math.max(...[-STEP / 2, 0, STEP / 2].flatMap((s) => [land(o - PIECE / 2, s), land(o, s), land(Math.min(end, o + PIECE / 2), s)])) + HEAPED : first.y - LAID;
            return b.v(S.x - S.tz * sg * o, y + LAID, S.z + S.tx * sg * o, 0, 1, 0, COL.ballast, S.x - S.tz * sg * o, S.z + S.tx * sg * o, SURF.ballast, 1);
        });
    };
    const a = row(A, oa), c = row(B, ob);
    for (let i = 0; i < n; i++) if (laid[i]) { b.triUp(a[i]!, a[i + 1]!, c[i + 1]!); b.triUp(a[i]!, c[i + 1]!, c[i]!); }
}

function crown(b: SurfaceBuilder, A: Row, B: Row) {
    // darker and rusty towards the rails, where the sleepers' ends show against it
    const n = A.at.length, row = (R: Row) => R.at.map((_, i) => (i && i < n - 1 ? onRow(b, R, i, Math.abs(R.at[i]!.o) < 1 ? COL.ballastDirty : COL.ballast) : -1));
    const ra = row(A), rb = row(B), mid = n / 2 - 1;
    for (let k = 1; k + 2 < n; k++) {
        // dirty strip between the rails: separate vertices so the colour does not bleed
        const [a0, a1, b0, b1] = k === mid ? [onRow(b, A, k, COL.ballastDirty), onRow(b, A, k + 1, COL.ballastDirty), onRow(b, B, k, COL.ballastDirty), onRow(b, B, k + 1, COL.ballastDirty)] : [ra[k]!, ra[k + 1]!, rb[k]!, rb[k + 1]!];
        b.triUp(a0, a1, b1); b.triUp(a0, b1, b0);
    }
}
/** The bed from its crown out to its edge, on side `k` (0: left), if any of it is `here`. */
function shoulder(b: SurfaceBuilder, A: Row, B: Row, k: 0 | 1, here: (x: number, z: number) => boolean) {
    const i = k ? A.at.length - 2 : 0;
    if (![A, B].some(({ S, at }) => [i, i + 1].some((q) => here(S.x - S.tz * at[q]!.o, S.z + S.tx * at[q]!.o)))) return;
    const [a0, a1, b0, b1] = [onRow(b, A, i, COL.ballast), onRow(b, A, i + 1, COL.ballast), onRow(b, B, i, COL.ballast), onRow(b, B, i + 1, COL.ballast)];
    b.triUp(a0, a1, b1); b.triUp(a0, b1, b0);
}
/** The `i`-th place across a row, as a corner. */
function onRow(b: SurfaceBuilder, { S, at }: Row, i: number, c: Tint): number {
    const { o, y } = at[i]!, x = S.x - S.tz * o, z = S.z + S.tx * o;
    return b.v(x, y, z, 0, 1, 0, c, x, z, SURF.ballast, 1);
}

/** Cross-sections of track made in one part (`railTile`). */
const PART = 60;

/** How far along a track (m) one look for others nearby holds. */
const CLEAR = 6;

/** The edges that go on where `e` ends: the same track under another name, not one beside it. */
function goesOn(e: RailEdge, data: RailData): Set<RailEdge> {
    /** An edge's end and the way it leaves from there. */
    const ends = (o: RailEdge) => [[o.pts[0]!, o.pts[1]!], [o.pts[o.pts.length - 1]!, o.pts[o.pts.length - 2]!]].map(([a, b]) => { const L = Math.hypot(b![0] - a![0], b![2] - a![2]) || 1; return { x: a![0], z: a![2], dx: (b![0] - a![0]) / L, dz: (b![2] - a![2]) / L }; });
    const mine = ends(e), out = new Set<RailEdge>();
    for (const o of data.edges) if (o !== e && (o.from === e.from || o.from === e.to || o.to === e.from || o.to === e.to))
        for (const a of mine) for (const b of ends(o)) if (Math.hypot(a.x - b.x, a.z - b.z) < 0.1 && a.dx * b.dx + a.dz * b.dz < -0.9) out.add(o);
    return out;
}

/** Where the sleepers of edge `e` lie in a tile; `every`: look for other tracks at every sleeper (tests); `street`: where one goes over the track, or the ballast over a sleeper whose top is at y: none there. */
export function placeSleepers(e: RailEdge, S: Section[], inTile: (x: number, z: number) => boolean, out: Matrix4[], data: RailData, every = false, street?: (x: number, z: number, y: number) => boolean) {
    const total = S[S.length - 1].s;
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), p = new Vector3(), sc = new Vector3();
    const r = rank(e), on = goesOn(e, data), not = (o: RailEdge) => o === e || on.has(o);
    let i = 0, clearTo = -1;
    for (let d = SLEEPER_GAP / 2; d < total; d += SLEEPER_GAP) {
        while (i < S.length - 2 && S[i + 1].s < d) i++;
        const a = S[i], b = S[i + 1];
        const f = (d - a.s) / (b.s - a.s || 1);
        const x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f;
        if (!inTile(x, z)) continue;
        const y = a.y + (b.y - a.y) * f + SLEEPER_TOP;
        const tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f;
        // where tracks overlap (turnouts) the more important track keeps its sleepers, made long.
        // The nearest other track within 2.9 + CLEAR m: none, or none within 2.9, holds for as far
        // along this one as it is short of 2.9 m (along the track is at least as far as straight),
        // so the plain line asks once in ten sleepers. (Same cells as a 2.9 m look: the same answer.)
        let other: ReturnType<typeof nearestTrack> = null;
        if (every) other = nearestTrack(x, z, 2.9, not, data);
        else if (d >= clearTo) {
            const n = nearestTrack(x, z, 2.9 + CLEAR, not, data);
            if (!n) clearTo = d + CLEAR;
            else if (n.d > 2.9) clearTo = d + (n.d - 2.9);
            else other = n;
        }
        let len = 1, shift = 0;
        if (other) {
            const wins = rank(other.e) > r || (rank(other.e) === r && other.e.id > e.id);
            if (!wins && other.d < 1.5) continue;
            if (wins) {
                len = (2.6 + other.d) / 2.6;
                // shift towards the other track along the sleeper (local x = right normal)
                const nx = tz, nz = -tx;
                shift = ((other.x - x) * nx + (other.z - z) * nz) > 0 ? other.d / 2 : -other.d / 2;
            }
        }
        const yaw = Math.atan2(tx, tz); // local z along the track, x across
        q.setFromAxisAngle(up, yaw);
        const nx = tz, nz = -tx;
        const ox = shift ? nx * shift : 0, oz = shift ? nz * shift : 0;
        if (street && [-1.3, 0, 1.3].some((o) => street(x + nx * o, z + nz * o, y))) continue;
        out.push(m.compose(p.set(x + ox, y, z + oz), q, sc.set(len, 1, 1)).clone());
    }
}

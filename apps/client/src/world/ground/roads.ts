// Street-level road geometry for one tile: carriageways (asphalt / gravel / setts) as a single
// unioned surface draped exactly on the terrain grid, granite kerbs along its edge, raised
// paved pavements behind the kerb, footways / paths / tracks as ribbons just above the ground,
// and crisp road markings (centre / edge / lane lines, zebra crossings).
import type { GenTile, XZ } from '@elmhood/town-kit';
import { ShapeUtils, Vector2 } from 'three';
import { sampleGrid } from '../terrain.ts';
import { Field, polygonise, type Seg } from './field.ts';
import { mergedTriangles } from './merge.ts';
import { SurfaceBuilder, tint, type Tint } from './builder.ts';
import { SURF } from './surf.ts';
import { layIron } from './iron.ts';
import { dipAt, paintStreets, type Dip, type StreetData } from './streetPaint.ts';
import { STREET, MAJOR_ROADS, BUILT_UP_LAND, GRAVEL_SURFACES, streetEdges } from '@elmhood/protocol';

type Grid = GenTile['terrain'][0];
export type Road = GenTile["roads"][0] & { lanes?: number; oneway?: boolean; roundabout?: boolean; sidewalk?: string; name?: string; h?: number[] };

export const DRIVE = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential',
    'living_street', 'service', 'road', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
// which roads get kerbs and pavements is shared with the pipeline (protocol frontage.ts)
const MAJOR = MAJOR_ROADS;
const BUILT_UP = BUILT_UP_LAND;
const GRAVEL = GRAVEL_SURFACES;
const PAVERS = new Set(['paving_stones', 'paved', 'concrete', 'sett', 'pebblestone', 'cobblestone', 'concrete:plates']);

// heights above the terrain surface, metres
export const ROAD_LIFT = 0.06;
export const KERB_H = 0.12;
const PAVE_TOP = ROAD_LIFT + KERB_H;
const KERB_W = STREET.kerb; // shared with the pipeline, which keeps furniture and trees off the road
const PATH_LIFT = 0.03;
const PAVE_W = STREET.pavement;
const FILLET = STREET.fillet;
const MERGE = 5; // field cells per terrain cell
const RIM = 1;   // the road's edge, which its material shows (dirt, snow): metres

const C = {
    asphalt: tint('#5b5c5e'), asphaltWalk: tint('#66676a'), gravel: tint('#8e8573'), track: tint('#867961'),
    setts: tint('#77746f'), cobbles: tint('#8f8a81'), apron: tint('#aeaba4'), slabs: tint('#a29e96'), pavers: tint('#a39d93'), kerb: tint('#868581'), paint: tint('#ecebe4'),
    paintWorn: tint('#d8d7cf'),
};

type Info = { r: Road; i: number; way: string; kerb: boolean; pave: 'both' | 'left' | 'right' | null; cls: number; ang: number; o: XZ };

export function buildRoads(t: GenTile, surface: SurfaceBuilder, marks: SurfaceBuilder, streets?: StreetData): Field {
    const g = t.terrain[0];
    const H = (x: number, z: number) => sampleGrid(g, x, z);
    const size = t.bounds.maxX - t.bounds.minX;
    // pieces with h (bridges, tunnels, ramps) are built by graded.ts
    const roads = (t.roads as Road[]).filter((r) => !r.tunnel && !r.h && r.pts.length > 1);
    const builtUpAreas = t.areas.filter((a) => BUILT_UP.has(a.kind));
    const inBuiltUp = (p: XZ) => builtUpAreas.some((a) => inRing(p, a.ring) && !(a.holes ?? []).some((h) => inRing(p, h)));

    // --- classify drivable pieces
    const drive: Info[] = [];
    for (const r of roads) {
        if (!DRIVE.has(r.kind)) continue;
        const mid = r.pts[Math.floor(r.pts.length / 2)];
        const built = inBuiltUp(mid) || inBuiltUp(r.pts[0]);
        const { kerb, pave } = streetEdges(r, built);
        const cls = GRAVEL.has(r.surface ?? '') ? 1 : r.surface === 'sett' || r.surface === 'paving_stones' || r.surface === 'pebblestone' ? 2 : 0;
        const a = r.pts[0], b = r.pts[r.pts.length - 1];
        drive.push({ r, i: drive.length, way: r.edge.split(':')[0], kerb, pave, cls, ang: Math.atan2(b[1] - a[1], b[0] - a[0]), o: a });
    }
    const nDrive = drive.length;
    // car parks and the bus terminal's apron (pipeline area-fixes.ts): asphalt, kerbed
    const parking: { ring: XZ[]; holes?: XZ[][] }[] = [...t.areas.filter((a) => a.kind === 'parking' || a.kind === 'bus_station'), ...(streets?.aprons ?? [])];
    const compat = (a: number, b: number) => {
        if (a >= nDrive || b >= nDrive) return true;
        const p = drive[a], q = drive[b];
        return p.way === q.way || (!!p.r.name && p.r.name === q.r.name);
    };

    // end caps: round where a compatible piece continues, flat at junction stubs and tile edges
    const ends = new Map<string, number[]>();
    const ek = (p: XZ) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
    for (const d of drive) for (const p of [d.r.pts[0], d.r.pts[d.r.pts.length - 1]]) {
        const k = ek(p); const l = ends.get(k); if (l) l.push(d.i); else ends.set(k, [d.i]);
    }
    const cap = (d: Info, p: XZ) => ((ends.get(ek(p)) ?? []).some((o) => o !== d.i && compat(o, d.i)) ? 'round' : 'flat');

    // --- carriageway field (+ car parks) and pavement field
    const fc = new Field(t.bounds.minX, t.bounds.minZ, size, compat, FILLET);
    for (const d of drive) {
        const w = d.r.width / 2, p = d.r.pts;
        fc.stampBand(p, -w, w, d.i, cap(d, p[0]), cap(d, p[p.length - 1]));
    }
    // one clipped at the tile's edge goes on in the next tile: stamped out past the edge, so no
    // kerb runs across it there
    const past = (v: number, lo: number, hi: number) => (v <= lo + 0.01 ? lo - 5 : v >= hi - 0.01 ? hi + 5 : v);
    const onward = (ring: XZ[]): XZ[] => ring.map(([x, z]) => [past(x, t.bounds.minX, t.bounds.maxX), past(z, t.bounds.minZ, t.bounds.maxZ)]);
    parking.forEach((a, k) => fc.stampPolygon(onward(a.ring), a.holes, nDrive + k));
    fc.closeGaps(nDrive);
    // frontage paving from the pipeline (protocol frontage.ts): the strip between a street's
    // pavement and the house fronts. A living street's strips are part of its shared surface.
    type Paved = GenTile['areas'][0] & { road?: string; level?: string };
    const pavedAreas = (t.areas as Paved[]).filter((a) => a.kind === 'paved');
    const byEdge = new Map(drive.map((d) => [d.r.edge, d.i]));
    let loose = nDrive + parking.length + 1; // a strip whose street is drawn in the next tile: its own owner
    for (const a of pavedAreas) if (a.level === 'road') fc.stampPolygon(a.ring, a.holes, byEdge.get(a.road ?? '') ?? loose++);
    const fp = new Field(t.bounds.minX, t.bounds.minZ, size, compat, FILLET * 0.6);
    const cobbled = new Set<number>();   // owners of the pavements that are setts, not slabs
    let anyPave = false;
    for (const d of drive) {
        if (!d.pave) continue;
        anyPave = true;
        const w = d.r.width / 2 + PAVE_W, p = d.r.pts;
        if (d.pave === 'both') fp.stampBand(p, -w, w, d.i, cap(d, p[0]), cap(d, p[p.length - 1]));
        else if (d.pave === 'right') fp.stampBand(p, 0, w, d.i, 'flat', 'flat', 0.3);
        else fp.stampBand(p, -w, 0, d.i, 'flat', 'flat', 0.3);
    }
    // raised frontage strips: paved like the pavement of their street, so the slabs run the same way
    for (const a of pavedAreas) {
        if (a.level === 'road' || a.level === 'walk' || a.level === 'apron') continue;
        const owner = byEdge.get(a.road ?? '') ?? loose++;
        if (a.surface === 'sett') cobbled.add(owner);
        if (a.level === 'island') fc.cutPolygon(a.ring, owner);
        fp.stampPolygon(a.ring, a.holes, owner);
        if (a.level === 'island') fp.ownPolygon(a.ring, owner);
        anyPave = true;
    }
    if (anyPave) fp.subtract(fc, KERB_W);

    // where people cross, the kerb is lowered and the pavement slopes down to it
    const zebras = findZebras(t, drive);
    const dips: Dip[] = [...zebras, ...(streets?.dips ?? []).flatMap((p) => nearestDrive(drive, p) ?? [])];
    const top = (x: number, z: number) => KERB_H * (1 - 0.85 * dipAt(dips, x, z));

    const kerbOf = (o: number) => (o >= nDrive ? true : o >= 0 && drive[o].kerb);

    // --- carriageway surface
    {
        const vmap = new Map<number, number>();
        const vert = (x: number, z: number, cls: number) => {
            const key = (Math.round((x - t.bounds.minX) * 64) * 20000 + Math.round((z - t.bounds.minZ) * 64)) * 3 + cls;
            let v = vmap.get(key);
            if (v === undefined) {
                const [nx, ny, nz] = normal(g, x, z);
                const c = cls === 1 ? C.gravel : cls === 2 ? C.setts : C.asphalt;
                const type = cls === 1 ? SURF.gravel : cls === 2 ? SURF.slabs : SURF.asphalt;
                v = surface.v(x, H(x, z) + ROAD_LIFT, z, nx, ny, nz, c, x, z, type, cls === 0 ? 0.92 : 1, Math.max(0, -fc.at(x, z)));
                vmap.set(key, v);
            }
            return v;
        };
        mergedTriangles(fc, { cells: MERGE, whole: -RIM, rim: RIM, kind: (o) => (o >= 0 && o < nDrive ? drive[o].cls : 0) },
            (a, b, c, cls) => surface.triUp(vert(a[0], a[1], cls), vert(b[0], b[1], cls), vert(c[0], c[1], cls), true));
        const segs = polygonise(fc, MERGE);
        edges(segs, fc, (o) => (kerbOf(o) ? 1 : 0), (a, b, na, nb, kerbed) => {
            if (kerbed) {
                // short pieces by a crossing, so the kerb goes down and up again in a smooth ramp
                const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
                const n = dips.some((d) => Math.hypot((a[0] + b[0]) / 2 - d.q[0], (a[1] + b[1]) / 2 - d.q[1]) < d.w / 2 + 5) ? Math.max(1, Math.ceil(L / 0.55)) : 1;
                const mix = (p: XZ, q: XZ, u: number): XZ => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
                for (let k = 0; k < n; k++) {
                    const p = mix(a, b, k / n), q = mix(a, b, (k + 1) / n);
                    kerbPiece(surface, g, p, q, mix(na, nb, k / n), mix(na, nb, (k + 1) / n), top(p[0], p[1]), top(q[0], q[1]));
                }
            } else skirt(surface, g, a, b, na, nb, ROAD_LIFT, C.asphalt, SURF.asphalt);
        });
    }

    // --- pavements: concrete slabs aligned with their street
    if (anyPave) {
        const vmap = new Map<number, number>();
        const vert = (x: number, z: number, owner: number) => {
            const key = (Math.round((x - t.bounds.minX) * 64) * 20000 + Math.round((z - t.bounds.minZ) * 64)) * 4096 + (owner & 4095);
            let v = vmap.get(key);
            if (v === undefined) {
                const d = owner >= 0 && owner < nDrive ? drive[owner] : undefined;
                const ca = Math.cos(d?.ang ?? 0), sa = Math.sin(d?.ang ?? 0), ox = d?.o[0] ?? 0, oz = d?.o[1] ?? 0;
                const u = (x - ox) * ca + (z - oz) * sa, w = -(x - ox) * sa + (z - oz) * ca;
                const [nx, ny, nz] = normal(g, x, z);
                v = cobbled.has(owner) ? surface.v(x, H(x, z) + ROAD_LIFT + top(x, z), z, nx, ny, nz, C.cobbles, u, w, SURF.setts, 0.9)
                    : surface.v(x, H(x, z) + ROAD_LIFT + top(x, z), z, nx, ny, nz, C.slabs, u, w, SURF.slabs, 0.85);
                vmap.set(key, v);
            }
            return v;
        };
        // a pavement slopes down to a crossing: small pieces there
        const bends = (x: number, z: number, S: number) => dips.some((d) => Math.hypot(x + S / 2 - d.q[0], z + S / 2 - d.q[1]) < d.w / 2 + S + 2);
        mergedTriangles(fp, { cells: MERGE, whole: -0.5, kind: (o) => Math.max(0, o + 1), bends },
            (a, b, c, k) => surface.triUp(vert(a[0], a[1], k - 1), vert(b[0], b[1], k - 1), vert(c[0], c[1], k - 1), true));
        const segs = polygonise(fp, MERGE);
        edges(segs, fp, () => 0, (a, b, na, nb) => skirt(surface, g, a, b, na, nb, PAVE_TOP, C.kerb, SURF.granite, true));
    }

    // --- footways, paths, tracks, steps: ribbons
    for (const r of roads) {
        if (DRIVE.has(r.kind) || r.bridge) continue;
        const s = r.surface ?? '';
        let c: Tint, type: number;
        if (PAVERS.has(s) || r.kind === 'steps' || r.kind === 'pedestrian') { c = s === 'paving_stones' || s === 'sett' ? C.pavers : C.slabs; type = SURF.slabs; }
        else if (s === 'asphalt' || (r.kind === 'footway' && !GRAVEL.has(s)) || r.kind === 'cycleway') { c = C.asphaltWalk; type = SURF.asphalt; }
        else { c = r.kind === 'track' || r.kind === 'bridleway' ? C.track : C.gravel; type = SURF.gravel; }
        ribbon(surface, g, r.pts, r.width, PATH_LIFT, c, type);
    }
    // frontage paving beside a pedestrian street: flat, at path level, in the street's own stone
    const roadById = new Map(roads.map((r) => [r.edge, r]));
    for (const a of pavedAreas) {
        if (a.level !== 'walk') continue;
        const s = roadById.get(a.road ?? '')?.surface ?? '';
        const c = s === 'paving_stones' || s === 'sett' ? C.pavers : C.slabs;
        const ring = a.ring.map(([x, z]) => new Vector2(x, z));
        const ids = a.ring.map(([x, z]) => {
            const [nx, ny, nz] = normal(g, x, z);
            return surface.v(x, H(x, z) + PATH_LIFT * 0.6, z, nx, ny, nz, c, x, z, SURF.slabs, 0.85);
        });
        for (const [i, j, k] of ShapeUtils.triangulateShape(ring, [])) surface.triUp(ids[i], ids[j], ids[k], true);
    }

    // the cobbled ring round a roundabout's island, which long vehicles cut across: up from a low lip
    for (const a of pavedAreas) {
        const inner = a.holes?.[0];
        if (a.level !== 'apron' || inner?.length !== a.ring.length) continue;
        const at = ([x, z]: XZ, y: number) => surface.v(x, H(x, z) + ROAD_LIFT + y, z, ...normal(g, x, z), C.apron, x, z, SURF.setts, 0.9);
        a.ring.forEach((p, i) => {
            const q = a.ring[(i + 1) % a.ring.length], pi = inner[i], qi = inner[(i + 1) % inner.length];
            const out = (c: XZ, d: XZ): XZ => { const L = Math.hypot(c[0] - d[0], c[1] - d[1]) || 1; return [(c[0] - d[0]) / L, (c[1] - d[1]) / L]; };
            const v = [at(p, 0.04), at(q, 0.04), at(qi, 0.08), at(pi, 0.08)];
            surface.triUp(v[0], v[1], v[2], true); surface.triUp(v[0], v[2], v[3], true);
            skirt(surface, g, p, q, out(p, pi), out(q, qi), ROAD_LIFT + 0.04, C.kerb, SURF.granite, true);
        });
    }

    // --- markings
    markings(t, drive, fc, compat, marks, g, zebras);
    if (streets) paintStreets(t, streets, marks, fc);
    layIron(t, drive.filter((d) => d.kerb && d.cls === 0 && d.r.kind !== 'service' && !d.r.bridge && !d.r.tunnel).map((d) => ({ pts: d.r.pts, width: d.r.width, edge: d.r.edge })), marks, fc,
        (p) => !dips.some((d) => Math.hypot(p[0] - d.q[0], p[1] - d.q[1]) < d.w / 2 + 2.5));
    return fc;
}

/** Chains contour segments: per-point outward normals averaged over the two adjacent segments. */
function edges(segs: Seg[], f: Field, cls: (owner: number) => number, emit: (a: XZ, b: XZ, na: XZ, nb: XZ, cls: number) => void) {
    // chain the (consistently oriented) marching-squares segments into polylines of one class
    const byStart = new Map<number, number>(), byEnd = new Map<number, number>();
    segs.forEach((s, i) => { byStart.set(s.ka, i); byEnd.set(s.kb, i); });
    const sc = segs.map((s) => cls(s.owner));
    const used = new Uint8Array(segs.length);
    for (let i0 = 0; i0 < segs.length; i0++) {
        if (used[i0]) continue;
        let s = i0;
        for (let guard = 0; guard < segs.length; guard++) {
            const p = byEnd.get(segs[s].ka);
            if (p === undefined || used[p] || sc[p] !== sc[i0] || p === i0) break;
            s = p;
        }
        const pts: XZ[] = [segs[s].a];
        let loop = false;
        for (let k = s; ;) {
            used[k] = 1;
            pts.push(segs[k].b);
            const nx = byStart.get(segs[k].kb);
            if (nx === undefined || sc[nx] !== sc[i0]) break;
            if (used[nx]) { loop = nx === s; break; }
            k = nx;
        }
        const P = simplify(pts, 0.025, 4);
        if (P.length < 2) continue;
        // outward normals per simplified segment (towards increasing field), averaged at points
        const sn = P.slice(1).map((b, k) => {
            const a = P[k];
            let nx = b[1] - a[1], nz = -(b[0] - a[0]);
            const L = Math.hypot(nx, nz) || 1; nx /= L; nz /= L;
            const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
            if (f.at(mx + nx * 0.3, mz + nz * 0.3) < f.at(mx - nx * 0.3, mz - nz * 0.3)) { nx = -nx; nz = -nz; }
            return [nx, nz] as XZ;
        });
        const pn = P.map((_, k) => {
            const a = sn[Math.max(0, k - 1)], b = sn[Math.min(sn.length - 1, k)];
            let x = a[0] + b[0], z = a[1] + b[1];
            if (loop && (k === 0 || k === P.length - 1)) { x = sn[0][0] + sn[sn.length - 1][0]; z = sn[0][1] + sn[sn.length - 1][1]; }
            const L = Math.hypot(x, z);
            if (L < 0.3) return a;
            // mitre: keep the offset width roughly constant around corners
            const m = Math.min(1.6, 2 / L);
            return [(x / L) * m, (z / L) * m] as XZ;
        });
        for (let k = 0; k + 1 < P.length; k++) emit(P[k], P[k + 1], pn[k], pn[k + 1], sc[i0]);
    }
}

/** Douglas-Peucker with a maximum segment length. */
function simplify(pts: XZ[], tol: number, maxLen: number): XZ[] {
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length);
    keep[0] = keep[pts.length - 1] = 1;
    const stack: [number, number][] = [[0, pts.length - 1]];
    while (stack.length) {
        const [i, j] = stack.pop()!;
        if (j - i < 2) continue;
        const [ax, az] = pts[i], [bx, bz] = pts[j];
        const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
        let worst = -1, wd = 0;
        for (let k = i + 1; k < j; k++) {
            const d = L > 1e-6 ? Math.abs((pts[k][0] - ax) * dz - (pts[k][1] - az) * dx) / L : Math.hypot(pts[k][0] - ax, pts[k][1] - az);
            if (d > wd) { wd = d; worst = k; }
        }
        if (wd > tol || L > maxLen) {
            const k = wd > tol ? worst : (i + j) >> 1;
            keep[k] = 1; stack.push([i, k], [k, j]);
        }
    }
    return pts.filter((_, k) => keep[k]);
}

export function normal(g: Grid, x: number, z: number): [number, number, number] {
    const e = 2.5;
    const dx = (sampleGrid(g, x + e, z) - sampleGrid(g, x - e, z)) / (2 * e), dz = (sampleGrid(g, x, z + e) - sampleGrid(g, x, z - e)) / (2 * e);
    const L = Math.hypot(dx, 1, dz);
    return [-dx / L, 1 / L, -dz / L];
}

/** Granite kerb along a carriageway edge: road-side face, top, back face down to the ground. */
function kerbPiece(b: SurfaceBuilder, g: Grid, a: XZ, c: XZ, na: XZ, nc: XZ, ta: number, tc: number) {
    const ha = sampleGrid(g, a[0], a[1]) + ROAD_LIFT, hc = sampleGrid(g, c[0], c[1]) + ROAD_LIFT;
    const ya = ha + ta + 0.01, yc = hc + tc + 0.01;
    const ax2 = a[0] + na[0] * KERB_W, az2 = a[1] + na[1] * KERB_W, cx2 = c[0] + nc[0] * KERB_W, cz2 = c[1] + nc[1] * KERB_W;
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const ua = a[0] + a[1], uc = ua + len;
    const K = C.kerb, T = SURF.granite;
    // road-side face
    {
        const p0 = b.v(a[0], ha - 0.02, a[1], -na[0], 0, -na[1], K, ua, 0, T, 0.8);
        const p1 = b.v(c[0], hc - 0.02, c[1], -nc[0], 0, -nc[1], K, uc, 0, T, 0.8);
        const p2 = b.v(c[0], yc, c[1], -nc[0], 0, -nc[1], K, uc, tc, T, 0.8);
        const p3 = b.v(a[0], ya, a[1], -na[0], 0, -na[1], K, ua, ta, T, 0.8);
        b.quadFacing(p0, p1, p2, p3, -(na[0] + nc[0]), -(na[1] + nc[1]), true);
    }
    // top
    {
        const p0 = b.v(a[0], ya, a[1], 0, 1, 0, K, ua, 0, T, 0.75);
        const p1 = b.v(c[0], yc, c[1], 0, 1, 0, K, uc, 0, T, 0.75);
        const p2 = b.v(cx2, yc, cz2, 0, 1, 0, K, uc, KERB_W, T, 0.75);
        const p3 = b.v(ax2, ya, az2, 0, 1, 0, K, ua, KERB_W, T, 0.75);
        b.triUp(p0, p1, p2, true); b.triUp(p0, p2, p3, true);
    }
    // back face (visible where no pavement follows)
    {
        const ga = sampleGrid(g, ax2, az2), gc = sampleGrid(g, cx2, cz2);
        const p0 = b.v(ax2, ya, az2, na[0], 0, na[1], K, ua, 0, T, 0.85);
        const p1 = b.v(cx2, yc, cz2, nc[0], 0, nc[1], K, uc, 0, T, 0.85);
        const p2 = b.v(cx2, gc - 0.04, cz2, nc[0], 0, nc[1], K, uc, 0.3, T, 0.85);
        const p3 = b.v(ax2, ga - 0.04, az2, na[0], 0, na[1], K, ua, 0.3, T, 0.85);
        b.quadFacing(p0, p1, p2, p3, na[0] + nc[0], na[1] + nc[1], true);
    }
}

/** Vertical edge face from a draped surface (lift above terrain) down into the ground. */
function skirt(b: SurfaceBuilder, g: Grid, a: XZ, c: XZ, na: XZ, nc: XZ, lift: number, col: Tint, type: number, solid = false) {
    const ha = sampleGrid(g, a[0], a[1]), hc = sampleGrid(g, c[0], c[1]);
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]), ua = a[0] + a[1];
    const p0 = b.v(a[0], ha + lift, a[1], na[0], 0, na[1], col, ua, lift, type, 0.85);
    const p1 = b.v(c[0], hc + lift, c[1], nc[0], 0, nc[1], col, ua + len, lift, type, 0.85);
    const p2 = b.v(c[0], hc - 0.04, c[1], nc[0], 0, nc[1], col, ua + len, 0, type, 0.85);
    const p3 = b.v(a[0], ha - 0.04, a[1], na[0], 0, na[1], col, ua, 0, type, 0.85);
    b.quadFacing(p0, p1, p2, p3, na[0] + nc[0], na[1] + nc[1], solid);
}

/** Draped ribbon along a polyline (mitred joints, round end discs), world-space texture. */
export function ribbon(b: SurfaceBuilder, g: Grid, pts: XZ[], width: number, lift: number, col: Tint, type: number, rough = 0.95) {
    const P = densify(pts, 4);
    if (P.length < 2) return;
    const hw = width / 2;
    let prev: [number, number] | null = null;
    for (let i = 0; i < P.length; i++) {
        const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], p = P[i];
        // mitre direction from the two adjacent segment directions
        const d1 = dir(i > 0 ? P[i - 1] : p, i > 0 ? p : c), d2 = dir(p, i + 1 < P.length ? c : p);
        let tx = d1[0] + d2[0], tz = d1[1] + d2[1];
        if (i === 0) [tx, tz] = dir(p, c); else if (i === P.length - 1) [tx, tz] = dir(a, p);
        const L = Math.hypot(tx, tz) || 1; tx /= L; tz /= L;
        const cosHalf = i > 0 && i < P.length - 1 ? Math.max(0.5, d1[0] * tx + d1[1] * tz) : 1;
        const ox = -tz * hw / cosHalf, oz = tx * hw / cosHalf;
        const l = vtx(b, g, p[0] - ox, p[1] - oz, lift, col, type, rough), r = vtx(b, g, p[0] + ox, p[1] + oz, lift, col, type, rough);
        if (prev) { b.triUp(prev[0], prev[1], r); b.triUp(prev[0], r, l); }
        prev = [l, r];
    }
    for (const e of [P[0], P[P.length - 1]]) disc(b, g, e, hw, lift, col, type, rough);
}

function disc(b: SurfaceBuilder, g: Grid, p: XZ, r: number, lift: number, col: Tint, type: number, rough: number) {
    const N = 8, c = vtx(b, g, p[0], p[1], lift, col, type, rough);
    const ring: number[] = [];
    for (let k = 0; k < N; k++) { const a = (k / N) * Math.PI * 2; ring.push(vtx(b, g, p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r, lift, col, type, rough)); }
    for (let k = 0; k < N; k++) b.triUp(c, ring[k], ring[(k + 1) % N]);
}

function vtx(b: SurfaceBuilder, g: Grid, x: number, z: number, lift: number, col: Tint, type: number, rough: number) {
    const [nx, ny, nz] = normal(g, x, z);
    return b.v(x, sampleGrid(g, x, z) + lift, z, nx, ny, nz, col, x, z, type, rough);
}

const dir = (a: XZ, b: XZ): XZ => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };

/** Inserts points so no segment is longer than `step`. */
export function densify(pts: XZ[], step: number): XZ[] {
    const out: XZ[] = [];
    for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
        const L = Math.hypot(bx - ax, bz - az);
        if (L < 1e-3) continue;
        const n = Math.max(1, Math.ceil(L / step));
        for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    }
    out.push(pts[pts.length - 1]);
    return out;
}

function inRing(p: XZ, ring: XZ[]) {
    let inside = false;
    for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
        const [ax, az] = ring[b], [bx, bz] = ring[a];
        if ((az > p[1]) !== (bz > p[1]) && p[0] < ax + ((p[1] - az) * (bx - ax)) / (bz - az)) inside = !inside;
    }
    return inside;
}

// ---------------------------------------------------------------- markings

const LINE_W = 0.1;
const MARK_LIFT = ROAD_LIFT + 0.004;

type Zebra = { q: XZ; t: XZ; w: number; piece: number };

/** The street a crossing point lies on. */
function nearestDrive(drive: Info[], p: XZ): Zebra | null {
    let best: (Zebra & { d: number }) | null = null;
    for (const d of drive) {
        if (d.r.kind === 'service' || d.cls === 1) continue;
        const pts = d.r.pts;
        for (let i = 0; i + 1 < pts.length; i++) {
            const pr = project(p, pts[i], pts[i + 1]);
            const lim = d.r.width / 2 + 1.5;
            if (pr.d < lim && (!best || pr.d < best.d)) best = { q: pr.q, t: dir(pts[i], pts[i + 1]), w: d.r.width, d: pr.d, piece: d.i };
        }
    }
    return best;
}

function findZebras(t: GenTile, drive: Info[]): Zebra[] {
    const zebras: Zebra[] = [];
    const seen = new Set<string>();
    for (const p of t.props) {
        if (p.kind !== 'crossing' && p.kind !== 'zebra') continue; // zebra: a crossing with no room for its sign
        const base = p.id.replace(/[ab]$/, '');
        if (seen.has(base)) continue;
        seen.add(base);
        const best = nearestDrive(drive, p.p);
        if (!best || zebras.some((z) => Math.hypot(z.q[0] - best.q[0], z.q[1] - best.q[1]) < 3)) continue;
        zebras.push(best);
    }
    return zebras;
}

function markings(t: GenTile, drive: Info[], fc: Field, compat: (a: number, b: number) => boolean, mb: SurfaceBuilder, g: Grid, zebras: Zebra[]) {
    for (const z of zebras) {
        const n: XZ = [-z.t[1], z.t[0]];
        const bar = 0.5, gap = 0.6, len = STREET.zebraLen;
        const span = z.w - 0.5, count = Math.max(2, Math.floor((span + gap) / (bar + gap)));
        const start = -((count * bar + (count - 1) * gap) / 2) + bar / 2;
        for (let k = 0; k < count; k++) {
            const s = start + k * (bar + gap);
            const cx = z.q[0] + n[0] * s, cz = z.q[1] + n[1] * s;
            stripe(mb, g, [cx - z.t[0] * len / 2, cz - z.t[1] * len / 2], [cx + z.t[0] * len / 2, cz + z.t[1] * len / 2], bar / 2, C.paint);
        }
    }

    const nearZebra = (p: XZ) => zebras.some((z) => Math.hypot(p[0] - z.q[0], p[1] - z.q[1]) < z.w / 2 + 2.5);
    // a marking point is suppressed inside junctions: within another (non-continuing) street
    const segsOf = drive.map((d) => d.r.pts);
    const bbox = drive.map((d) => {
        const m = d.r.width / 2 + FILLET + 0.5;
        const xs = d.r.pts.map((p) => p[0]), zs = d.r.pts.map((p) => p[1]);
        return [Math.min(...xs) - m, Math.min(...zs) - m, Math.max(...xs) + m, Math.max(...zs) + m];
    });
    const inJunction = (p: XZ, self: Info, margin: number) => {
        if (fc.at(p[0], p[1]) > -0.15) return true;
        for (const o of drive) {
            if (o.i === self.i) continue;
            const bb = bbox[o.i];
            if (p[0] < bb[0] || p[0] > bb[2] || p[1] < bb[1] || p[1] > bb[3]) continue;
            const pts = segsOf[o.i];
            for (let i = 0; i + 1 < pts.length; i++) {
                const pr = project(p, pts[i], pts[i + 1]);
                if (pr.d >= o.r.width / 2 + margin) continue;
                if (!compat(o.i, self.i)) return true;
                // continuing piece of the same street: only a junction if it heads off at an angle
                const a = dir(pts[i], pts[i + 1]);
                const sp = nearestDir(segsOf[self.i], p);
                if (Math.abs(a[0] * sp[0] + a[1] * sp[1]) < 0.85) return true;
            }
        }
        return false;
    };

    for (const d of drive) {
        const r = d.r;
        if (r.kind === 'service' || r.kind === 'living_street' || r.kind === 'track' || d.cls !== 0) continue;
        if ((r as { unmarked?: boolean }).unmarked) continue; // lane_markings=no (Handverksgatan)
        const major = MAJOR.has(r.kind);
        const lanes = Math.max(1, r.lanes ?? (r.oneway ? 1 : 2));
        const w = r.width;
        const col = major ? C.paint : C.paintWorn;
        const lines: { off: number; dash: number; gap: number; margin: number }[] = [];
        if (major) {
            const [dash, gap] = d.kerb ? [0, 0] : [1, 2];
            lines.push({ off: w / 2 - 0.3, dash, gap, margin: FILLET }, { off: -(w / 2 - 0.3), dash, gap, margin: FILLET });
        }
        // on-street parking: a solid line between the row of parked cars and the traffic
        // (Street View, Södra Torggatan); right = right of the way's direction
        const park = (r as { parking?: string }).parking;
        if (park && w >= 6) {
            const bay = 2.2;
            if (park === 'both' || park === 'right') lines.push({ off: w / 2 - bay, dash: 0, gap: 0, margin: 1 });
            if (park === 'both' || park === 'left') lines.push({ off: -(w / 2 - bay), dash: 0, gap: 0, margin: 1 });
        }
        if (!r.roundabout) {
            if (!r.oneway && lanes >= 2 && (major || r.kind === 'unclassified' || w >= 7)) {
                const [dash, gap] = major || r.kind === 'unclassified' ? [3, 9] : [1, 2];
                lines.push({ off: 0, dash, gap, margin: 1 });
                if (lanes >= 4) for (const k of [-1, 1]) lines.push({ off: (k * w) / 4, dash: 3, gap: 9, margin: 1 });
            } else if (r.oneway && lanes > 1) {
                for (let i = 1; i < lanes; i++) lines.push({ off: -w / 2 + (i * w) / lanes, dash: 3, gap: 9, margin: 1 });
            }
        }
        for (const ln of lines) {
            const path = ln.off ? offsetPolyline(r.pts, ln.off) : r.pts;
            const cum = [0];
            for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
            const total = cum[cum.length - 1];
            const at = (s: number): XZ => {
                let i = 1;
                while (i < cum.length - 1 && cum[i] < s) i++;
                const f = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
                return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f];
            };
            // pieces reach a little into the next tiles (pipeline build.ts): paint only our own part
            const mine = (p: XZ) => p[0] >= t.bounds.minX && p[0] <= t.bounds.maxX && p[1] >= t.bounds.minZ && p[1] <= t.bounds.maxZ;
            const ok = (p: XZ) => mine(p) && !nearZebra(p) && !inJunction(p, d, ln.margin);
            const period = ln.dash ? ln.dash + ln.gap : total;
            for (let s0 = ln.dash ? ln.gap / 2 : 0; s0 < total; s0 += period) {
                const s1 = Math.min(total, s0 + (ln.dash || total));
                // sample the dash; keep only runs outside junctions / crossings
                const n = Math.max(1, Math.ceil((s1 - s0) / 0.5));
                let prev: XZ | null = null;
                for (let k = 0; k <= n; k++) {
                    const p = at(s0 + ((s1 - s0) * k) / n);
                    const good = ok(p);
                    if (good && prev) stripe(mb, g, prev, p, LINE_W / 2, col);
                    prev = good ? p : null;
                }
            }
        }
    }
}

/** Flat paint quad from a to b, half width hw, draped on the terrain. */
function stripe(b: SurfaceBuilder, g: Grid, a: XZ, c: XZ, hw: number, col: Tint) {
    const P = densify([a, c], 1.25);
    const [tx, tz] = dir(a, c), ox = -tz * hw, oz = tx * hw;
    let prev: [number, number] | null = null;
    for (const p of P) {
        const [nx, ny, nz] = normal(g, p[0], p[1]);
        const l = b.v(p[0] - ox, sampleGrid(g, p[0] - ox, p[1] - oz) + MARK_LIFT, p[1] - oz, nx, ny, nz, col, p[0], p[1], SURF.paint, 0.7);
        const r = b.v(p[0] + ox, sampleGrid(g, p[0] + ox, p[1] + oz) + MARK_LIFT, p[1] + oz, nx, ny, nz, col, p[0], p[1], SURF.paint, 0.7);
        if (prev) { b.triUp(prev[0], prev[1], r); b.triUp(prev[0], r, l); }
        prev = [l, r];
    }
}

function project(p: XZ, a: XZ, c: XZ) {
    const dx = c[0] - a[0], dz = c[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const s = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2));
    const q: XZ = [a[0] + s * dx, a[1] + s * dz];
    return { q, d: Math.hypot(p[0] - q[0], p[1] - q[1]) };
}

function nearestDir(pts: XZ[], p: XZ): XZ {
    let best = Infinity, d: XZ = [1, 0];
    for (let i = 0; i + 1 < pts.length; i++) { const pr = project(p, pts[i], pts[i + 1]); if (pr.d < best) { best = pr.d; d = dir(pts[i], pts[i + 1]); } }
    return d;
}

/** Offsets a polyline sideways by d metres (positive = right of travel, in x/z with z down-screen). */
export function offsetPolyline(pts: XZ[], d: number): XZ[] {
    const out: XZ[] = [];
    for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
        out.push([pts[i][0] - (dz / L) * d, pts[i][1] + (dx / L) * d]);
    }
    return out;
}

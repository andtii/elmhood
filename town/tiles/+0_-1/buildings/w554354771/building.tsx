// The long canopy over the shelter island of Älmhult's bus terminal (OSM w554354771, building=roof),
// as on Street View (June 2011, from the bays and from Knutsgatan):
//   - a dark corrugated steel roof, one pitch, high on the bus side (east) and low on the car-park
//     side (west), its underside facing the bays, with a dark fascia;
//   - carried by a single row of five big black round masts near the bus side that stand through
//     the roof and up above it, each with tie rods down to the low (west) edge and a short one east;
//   - a timber deck under it, benches and planter tubs along the bus side;
//   - the small black tank engine on display in the middle, under the roof.
// The ground here is level (pipeline ground-fixes), so everything stands on the generated base.
// Collides as its own parts (masts, engine, roof), so you can walk under it.
import { component } from 'sigx';
import { Color, Group, Mesh, MeshStandardMaterial, ShapeUtils, Vector2 } from 'three';
import { MeshBuilder, type GenBuilding, type V3, type XZ } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { bench } from '../../terminal.ts';
import { orientedBox } from '../../../+0_+0/furniture.ts';

const C = {
    roof: new Color('#2e3032'), under: new Color('#3a3c3e'), fascia: new Color('#232526'),
    mast: new Color('#1e1f21'), rod: new Color('#2a2b2d'), deck: new Color('#6f6352'),
    tub: new Color('#6b5039'), leaf: new Color('#4f6f3a'), soil: new Color('#4a3b2e'),
    loco: new Color('#17181a'), brass: new Color('#b08d3c'), red: new Color('#7a2320'), wheel: new Color('#2a2324'),
};
const DECK = 0.16;          // deck top above the ground (the island's kerb height)
const EAST_Y = 4.35, WEST_Y = 3.4; // roof underside at the east (bus) and west (car park) edges: 3.1 m clear under the fascia
const MAST_R = 0.24, MAST_UP = 2.4;

// the OSM ring: west edge 0 -> 1, east edge 2 -> 3 -> 4
const ring = (g: GenBuilding) => g.footprint.slice(0, g.footprint.length > 1 && g.footprint[0][0] === g.footprint[g.footprint.length - 1][0] && g.footprint[0][1] === g.footprint[g.footprint.length - 1][1] ? -1 : undefined) as XZ[];

function frame(g: GenBuilding) {
    const r = ring(g);
    // centreline from the north end to the south end; "east" = the side of the ring's east vertices
    let n: XZ = [0, 0], s: XZ = [0, 0];
    const north = [...r].sort((a, b) => a[1] - b[1]).slice(0, 2), south = [...r].sort((a, b) => b[1] - a[1]).slice(0, 2);
    n = [(north[0][0] + north[1][0]) / 2, (north[0][1] + north[1][1]) / 2];
    s = [(south[0][0] + south[1][0]) / 2, (south[0][1] + south[1][1]) / 2];
    const L = Math.hypot(s[0] - n[0], s[1] - n[1]), d: XZ = [(s[0] - n[0]) / L, (s[1] - n[1]) / L];
    const e: XZ = [-d[1], d[0]]; // perpendicular; east is where x grows
    const east: XZ = e[0] > 0 ? e : [-e[0], -e[1]];
    // signed offset across (east positive) and its range over the ring
    const off = (p: XZ) => (p[0] - n[0]) * east[0] + (p[1] - n[1]) * east[1];
    const offs = r.map(off), lo = Math.min(...offs), hi = Math.max(...offs);
    // roof underside height above base at a point: WEST_Y on the west edge, EAST_Y on the east
    const roofY = (p: XZ) => WEST_Y + (EAST_Y - WEST_Y) * ((off(p) - lo) / (hi - lo));
    const at = (t: number, o: number): XZ => [n[0] + d[0] * t + east[0] * o, n[1] + d[1] * t + east[1] * o];
    return { r, n, d, east, L, off, lo, hi, roofY, at };
}

function cylinder(m: MeshBuilder, c: XZ, r: number, y0: number, y1: number, col: Color, N = 14) {
    for (let k = 0; k < N; k++) {
        const a0 = (k / N) * Math.PI * 2, a1 = ((k + 1) / N) * Math.PI * 2;
        const p = (a: number, y: number): V3 => [c[0] + Math.cos(a) * r, y, c[1] + Math.sin(a) * r];
        const am = (a0 + a1) / 2;
        m.quad(p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), col, [Math.cos(am), 0, Math.sin(am)]);
        m.tri([c[0], y1, c[1]], p(a0, y1), p(a1, y1), col, [0, 1, 0]);
    }
}

/** A cylinder lying along direction d (horizontal), centre c at height y. */
function lying(m: MeshBuilder, c: XZ, d: XZ, len: number, r: number, y: number, col: Color, N = 14) {
    const nx = -d[1], nz = d[0];
    const P = (t: number, a: number): V3 => [c[0] + d[0] * t + nx * Math.cos(a) * r, y + Math.sin(a) * r, c[1] + d[1] * t + nz * Math.cos(a) * r];
    for (let k = 0; k < N; k++) {
        const a0 = (k / N) * Math.PI * 2, a1 = ((k + 1) / N) * Math.PI * 2, am = (a0 + a1) / 2;
        m.quad(P(-len / 2, a0), P(len / 2, a0), P(len / 2, a1), P(-len / 2, a1), col, [nx * Math.cos(am), Math.sin(am), nz * Math.cos(am)]);
        m.tri(P(len / 2, a0), P(len / 2, a1), [c[0] + d[0] * len / 2, y, c[1] + d[1] * len / 2], col, [d[0], 0, d[1]]);
        m.tri(P(-len / 2, a1), P(-len / 2, a0), [c[0] - d[0] * len / 2, y, c[1] - d[1] * len / 2], col, [-d[0], 0, -d[1]]);
    }
}

function rod(m: MeshBuilder, a: V3, b: V3, col: Color, w = 0.035) {
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * w, nz = (dx / L) * w;
    m.quad([a[0] - nx, a[1], a[2] - nz], [b[0] - nx, b[1], b[2] - nz], [b[0] + nx, b[1], b[2] + nz], [a[0] + nx, a[1], a[2] + nz], col, [0, 1, 0]);
    m.quad([a[0] - nx, a[1] - w, a[2] - nz], [b[0] - nx, b[1] - w, b[2] - nz], [b[0] - nx, b[1], b[2] - nz], [a[0] - nx, a[1], a[2] - nz], col, [-nx, 0, -nz]);
    m.quad([a[0] + nx, a[1] - w, a[2] + nz], [b[0] + nx, b[1] - w, b[2] + nz], [b[0] + nx, b[1], b[2] + nz], [a[0] + nx, a[1], a[2] + nz], col, [nx, 0, nz]);
}

/** The roof slab (top, underside, edges) over the ring, its underside at roofY above y0. */
function roof(m: MeshBuilder, F: ReturnType<typeof frame>, y0: number) {
    const pts = F.r.map((p) => new Vector2(p[0], p[1]));
    const cw = ShapeUtils.isClockWise(pts);
    const R = cw ? [...F.r].reverse() : F.r;
    const tris = ShapeUtils.triangulateShape(R.map((p) => new Vector2(p[0], p[1])), []);
    const T = 0.14, over = 0.25;
    // grow the ring a little (overhang) about its centre
    const cx = R.reduce((s, p) => s + p[0], 0) / R.length, cz = R.reduce((s, p) => s + p[1], 0) / R.length;
    const G = R.map(([x, z]): XZ => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1; return [x + (dx / l) * over, z + (dz / l) * over]; });
    const y = (p: XZ) => y0 + F.roofY(p);
    for (const [a, b, c] of tris) {
        m.tri([G[a][0], y(G[a]) + T, G[a][1]], [G[b][0], y(G[b]) + T, G[b][1]], [G[c][0], y(G[c]) + T, G[c][1]], C.roof, [0, 1, 0]);
        m.tri([G[a][0], y(G[a]), G[a][1]], [G[c][0], y(G[c]), G[c][1]], [G[b][0], y(G[b]), G[b][1]], C.under, [0, -1, 0]);
    }
    // corrugation: dark ribs across the underside every 0.3 m (the sheets run east-west)
    const rib = new Color('#2a2c2e');
    for (let t = 0.3; t < F.L - 0.2; t += 0.3) {
        const w0 = F.at(t, F.lo + 0.1), w1 = F.at(t, F.hi - 0.1), dn = 0.012;
        const a: V3 = [w0[0], y(w0) - dn, w0[1]], b: V3 = [w1[0], y(w1) - dn, w1[1]];
        const sx = F.d[0] * 0.05, sz = F.d[1] * 0.05;
        m.quad([a[0] - sx, a[1], a[2] - sz], [b[0] - sx, b[1], b[2] - sz], [b[0] + sx, b[1], b[2] + sz], [a[0] + sx, a[1], a[2] + sz], rib, [0, -1, 0]);
    }
    for (let k = 0; k < G.length; k++) {
        const p = G[k], q = G[(k + 1) % G.length];
        const nx = q[1] - p[1], nz = -(q[0] - p[0]), l = Math.hypot(nx, nz) || 1, s = cw ? -1 : 1;
        m.quad([p[0], y(p) - 0.12, p[1]], [q[0], y(q) - 0.12, q[1]], [q[0], y(q) + T + 0.02, q[1]], [p[0], y(p) + T + 0.02, p[1]], C.fascia, [(nx / l) * s, 0, (nz / l) * s]);
    }
}

/** The display engine: a small black side-tank locomotive along d, chimney at the north end. */
function engine(m: MeshBuilder, c: XZ, d: XZ, y: number) {
    const n: XZ = [-d[1], d[0]];
    const P = (t: number, o: number): XZ => [c[0] + d[0] * t + n[0] * o, c[1] + d[1] * t + n[1] * o];
    // plinth with a short piece of track
    orientedBox(m, c[0], c[1], d[0], d[1], 4.2, 1.2, y, y + 0.25, new Color('#8b8680'));
    for (const o of [-0.72, 0.72]) { const p = P(0, o); orientedBox(m, p[0], p[1], d[0], d[1], 4.2, 0.04, y + 0.25, y + 0.37, new Color('#6d6a66')); }
    const yb = y + 0.37;
    // frame and buffer beams (red), wheels
    orientedBox(m, c[0], c[1], d[0], d[1], 3.1, 0.95, yb + 0.55, yb + 0.85, C.loco);
    for (const t of [-3.15, 3.15]) { const p = P(t, 0); orientedBox(m, p[0], p[1], d[0], d[1], 0.1, 1.1, yb + 0.5, yb + 0.9, C.red); }
    for (const t of [-1.6, 0, 1.6]) for (const o of [-0.8, 0.8]) lying(m, P(t, o), n, 0.12, 0.5, yb + 0.5, C.wheel, 12);
    // boiler and smokebox (north = -t), chimney, dome
    lying(m, P(-0.6, 0), d, 3.6, 0.62, yb + 1.55, C.loco);
    const ch = P(-2.25, 0), dome = P(-0.3, 0);
    cylinder(m, ch, 0.17, yb + 2.0, yb + 2.85, C.loco, 10);
    cylinder(m, ch, 0.23, yb + 2.75, yb + 2.9, C.loco, 10);
    cylinder(m, dome, 0.26, yb + 2.0, yb + 2.45, C.brass, 10);
    // side tanks with a brass band
    for (const o of [-0.78, 0.78]) {
        const p = P(-0.4, o);
        orientedBox(m, p[0], p[1], d[0], d[1], 1.5, 0.28, yb + 0.85, yb + 1.95, C.loco);
        orientedBox(m, p[0], p[1], d[0], d[1], 1.45, 0.285, yb + 1.55, yb + 1.62, C.brass);
    }
    // cab (south end) with a roof and round front windows
    const cab = P(2.0, 0);
    orientedBox(m, cab[0], cab[1], d[0], d[1], 0.95, 1.0, yb + 0.85, yb + 2.75, C.loco);
    orientedBox(m, cab[0], cab[1], d[0], d[1], 1.15, 1.15, yb + 2.75, yb + 2.88, C.loco);
    for (const o of [-0.45, 0.45]) { const w = P(1.04, o); orientedBox(m, w[0], w[1], d[0], d[1], 0.02, 0.15, yb + 2.05, yb + 2.35, C.brass); }
}

function build(g: GenBuilding, withDetail: boolean) {
    const F = frame(g), y0 = g.base, m = new MeshBuilder();
    roof(m, F, y0);
    // masts: one row along the centreline (between the edges at each station), through the roof
    const N = 5;
    for (let k = 0; k < N; k++) {
        const t = 3 + ((F.L - 6) * k) / (N - 1);
        const c = F.at(t, (F.lo + F.hi) / 2 + 1.3);
        const top = y0 + F.roofY(c) + MAST_UP;
        cylinder(m, c, MAST_R, y0 + DECK - 0.05, top, C.mast);
        cylinder(m, c, MAST_R + 0.04, top - 0.05, top + 0.05, C.fascia);
        if (withDetail) {
            // tie rods from near the mast top down to both roof edges
            for (const [dt, o] of [[0, F.lo + 0.4], [0, F.hi - 0.3], [-2.5, F.lo + 0.6], [2.5, F.lo + 0.6]] as const) {
                const e = F.at(t + dt, o);
                rod(m, [c[0], top - 0.25, c[1]], [e[0], y0 + F.roofY(e) + 0.16, e[1]], C.rod);
            }
            // the bracket where the roof hangs on the mast
            const yr = y0 + F.roofY(c);
            orientedBox(m, c[0], c[1], F.east[0], F.east[1], 0.5, 0.32, yr - 0.4, yr, C.fascia);
        }
    }
    if (withDetail) {
        // timber deck over the island
        const pts = F.r.map((p) => new Vector2(p[0], p[1]));
        const R = ShapeUtils.isClockWise(pts) ? [...F.r].reverse() : F.r;
        for (const [a, b, c] of ShapeUtils.triangulateShape(R.map((p) => new Vector2(p[0], p[1])), [])) {
            m.tri([R[a][0], y0 + DECK + 0.01, R[a][1]], [R[b][0], y0 + DECK + 0.01, R[b][1]], [R[c][0], y0 + DECK + 0.01, R[c][1]], C.deck, [0, 1, 0]);
        }
        // benches and planter tubs along the bus side
        for (const t of [6, 9, 17, 29, 36, 41]) {
            const o = F.hi - 1.4, p = F.at(t, o);
            if (F.off(p) > F.hi - 0.8) continue;
            if (t === 9 || t === 36) {
                orientedBox(m, p[0], p[1], 1, 0, 0.32, 0.32, y0 + DECK, y0 + DECK + 0.5, C.tub);
                orientedBox(m, p[0], p[1], 1, 0, 0.27, 0.27, y0 + DECK + 0.5, y0 + DECK + 0.52, C.soil);
                orientedBox(m, p[0], p[1], 1, 0, 0.25, 0.25, y0 + DECK + 0.52, y0 + DECK + 0.85, C.leaf);
            } else bench(m, p[0], p[1], y0 + DECK, F.d[0], F.d[1]);
        }
    }
    // the engine, in the middle under the roof
    engine(m, F.at(F.L * 0.47, (F.lo + F.hi) / 2 + 0.3), F.d, y0 + DECK);
    return m;
}

export function collider(g: GenBuilding) {
    return build(g, false).trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const m = build(ctx.props.gen, true);
    const geo = m.geometry();
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.15 });
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Älmhult bus terminal canopy';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

// Älmhult bus terminal (south of the station) and the Hallandsvägen bridge over Knutsgatan: street
// furniture as plain geometry at world coordinates. Placed from OSM (bus platforms E/C, F/D and B,
// the stop positions A-H, the shelter roof) and the look from Street View (see refs.md):
//   - tall slim dark-grey lamp posts with one small head, on the islands and along the east strip,
//   - a bench and a bin on each island (OSM: bench=yes, bin=yes on every bus platform),
//   - the glass bus shelter with a curved roof on the east strip at bay B, the busiest bay,
//   - an outlined bay beside the kerb where each bus stands, "BUSS" at its entry (texture in
//     tile.tsx), zebra crossings from the shelter island over the lanes,
//   - the blue-and-yellow warning stripes on the bridge beams over Knutsgatan.
import { Color } from 'three';
import { MeshBuilder, type GenTile, type V3, type XZ } from '@elmhood/town-kit';
import { orientedBox } from '../+0_+0/furniture.ts';

type H = (x: number, z: number) => number;

const POST = new Color('#3b3e42'), HEAD = new Color('#2f3135'), LENS = new Color('#f4f1e2');
const WOOD = new Color('#7a5a3c'), STEEL = new Color('#55595e'), BIN = new Color('#2d4a3a');
const FRAME = new Color('#4a4e53'), ROOF = new Color('#d9dcdc'), PAINT = new Color('#efeee8');
const BLUE = new Color('#1d4f9c'), YELLOW = new Color('#f0b512');

/** Island rings (the same as the pipeline's area-fixes.ts: from the OSM bus platforms). */
export const ISLAND_EC: XZ[] = [[48.5, 11.8], [53, 12.1], [49.1, 24.2], [45.1, 23.4]];
export const ISLAND_FD: XZ[] = [[43.7, 31.8], [48.6, 31.3], [45.1, 41.9], [40, 43.3]];
/** Bay B's kerb (OSM platform B), the east strip runs 2.9 m east of it. */
export const KERB_B: XZ[] = [[64, 13.3], [58.9, 30.7], [54.7, 44.5]];
/** The departure display at the north end of the shelter island, facing the forecourt (its screen
 *  normal is (sin yaw, cos yaw)); the screen itself is drawn in tile.tsx. */
export const BOARD = { x: 28.6, z: 23.2, yaw: Math.PI, w: 1.8, h: 1.1, up: 1.9 };
/** Where buses stand (the same as apps/client/src/buses/bays.ts, from OSM): the front door's spot
 *  and the heading along the kerb, the kerb on the bus's right. */
const BAYS: Record<string, { x: number; z: number; dx: number; dz: number }> = {
    A: { x: 65.2, z: 42.0, dx: -0.189, dz: 0.982 }, B: { x: 62.0, z: 14.4, dx: 0.281, dz: -0.960 },
    C: { x: 51.1, z: 23.2, dx: -0.305, dz: 0.952 }, D: { x: 47.1, z: 41.2, dx: -0.313, dz: 0.950 },
    E: { x: 46.9, z: 11.5, dx: 0.282, dz: -0.959 }, F: { x: 39.8, z: 38.5, dx: 0.310, dz: -0.951 },
    G: { x: 30.4, z: 49.0, dx: -0.190, dz: 0.982 }, H: { x: 34.4, z: 26.0, dx: -0.262, dz: 0.965 },
};
/** Pavement top above the ground (client roads.ts PAVE_TOP + slab). */
const KERB_H = 0.15;

const mid = (a: XZ, b: XZ): XZ => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const along = (a: XZ, b: XZ): XZ => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
const lerp = (a: XZ, b: XZ, t: number): XZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function buildTerminal(heightAt: H, tile: GenTile) {
    const m = new MeshBuilder(), glass = new MeshBuilder();

    // --- islands: bench + bin in the middle, a lamp at each end
    for (const ring of [ISLAND_EC, ISLAND_FD]) {
        const a = mid(ring[0], ring[1]), b = mid(ring[2], ring[3]), d = along(a, b), c = mid(a, b);
        const y = heightAt(c[0], c[1]) + KERB_H;
        bench(m, c[0], c[1], y, d[0], d[1]);
        const bp = lerp(a, b, 0.68);
        bin(m, bp[0], bp[1], heightAt(bp[0], bp[1]) + KERB_H);
        for (const t of [0.12, 0.88]) { const p = lerp(a, b, t); lamp(m, p[0], p[1], heightAt(p[0], p[1]) + KERB_H, d); }
    }

    // --- east strip at bay B: glass shelter (open to the buses, west), lamps, a bin
    {
        // beside where the bus's door stops (BAYS.B), on the strip east of the kerb
        const a = KERB_B[0], b = KERB_B[1], d = along(a, b), n: XZ = [d[1], -d[0]]; // n points east (away from the lane)
        const c = lerp(a, b, 0.22), sx = c[0] + n[0] * 1.6, sz = c[1] + n[1] * 1.6;
        shelter(m, glass, sx, sz, heightAt(sx, sz) + KERB_H, d, n);
        const bp: XZ = [sx + d[0] * 2.9 + n[0] * -0.6, sz + d[1] * 2.9 + n[1] * -0.6];
        bin(m, bp[0], bp[1], heightAt(bp[0], bp[1]) + KERB_H);
        for (const [p, q, t] of [[KERB_B[0], KERB_B[1], 0.3], [KERB_B[1], KERB_B[2], 0.85]] as [XZ, XZ, number][]) {
            const dd = along(p, q), nn: XZ = [dd[1], -dd[0]], o = lerp(p, q, t), lx = o[0] + nn[0] * 0.6, lz = o[1] + nn[1] * 0.6;
            lamp(m, lx, lz, heightAt(lx, lz) + KERB_H, [-nn[0], -nn[1]]);
        }
    }

    // --- lamps along the shelter island and at the entry from Knutsgatan
    for (const p of [[29.4, 27.5], [26.4, 44], [23.2, 62], [44, 4.2], [66.5, 6.5]] as XZ[]) lamp(m, p[0], p[1], heightAt(p[0], p[1]) + (p[1] > 10 ? KERB_H : 0), [1, 0]);

    // --- bus bays: an outlined box beside the kerb where each bus stands, "BUSS" at its entry
    //     (the letters in tile.tsx), and zebra crossings on the footway from the shelter island
    //     across the lanes to the east strip (OSM footways w1314812604 and on)
    const texts: { x: number; z: number; y: number; dx: number; dz: number }[] = [];
    for (const [code, b] of Object.entries(BAYS)) {
        if (code === 'A') continue; // A is on Knutsgatan
        const rx = -b.dz, rz = b.dx; // right of the heading: towards the kerb
        const P = (along: number, out: number): XZ => [b.x + b.dx * along + rx * out, b.z + b.dz * along + rz * out];
        const front = 2.4, rear = -12.6, outer = -1.75, kerb = 1.5;
        paintLine(m, heightAt, P(front, outer), P(rear, outer));
        paintLine(m, heightAt, P(front, outer), P(front, kerb));
        paintLine(m, heightAt, P(rear, outer), P(rear, kerb));
        const t = P(rear + 2.2, (outer + kerb) / 2 - 0.1);
        texts.push({ x: t[0], z: t[1], y: heightAt(t[0], t[1]) + 0.13, dx: b.dx, dz: b.dz });
    }
    for (const [a, b] of [[[30.6, 33.5], [43.2, 28.6]], [[50.5, 28.3], [59.2, 28.6]]] as [XZ, XZ][]) zebra(m, heightAt, a, b);

    // --- the departure display's housing on two posts
    {
        const y = heightAt(BOARD.x, BOARD.z) + KERB_H, ax = Math.cos(BOARD.yaw), az = -Math.sin(BOARD.yaw);
        for (const s of [-0.7, 0.7]) orientedBox(m, BOARD.x + ax * s, BOARD.z + az * s, ax, az, 0.05, 0.05, y, y + BOARD.up, POST);
        orientedBox(m, BOARD.x, BOARD.z, ax, az, BOARD.w / 2 + 0.08, 0.08, y + BOARD.up - 0.08, y + BOARD.up + BOARD.h + 0.08, HEAD);
    }

    // --- blue/yellow warning stripes on the bridge beams over Knutsgatan (both faces of both decks)
    bridgeStripes(m, tile);

    return { solid: m.geometry(), glass: glass.geometry(), texts };
}

/** Tall slim dark-grey street lamp: 8 m pole, a short arm and one small flat head facing `d`. */
function lamp(m: MeshBuilder, x: number, z: number, y: number, d: XZ) {
    orientedBox(m, x, z, 1, 0, 0.09, 0.09, y, y + 0.5, POST);
    orientedBox(m, x, z, 1, 0, 0.06, 0.06, y + 0.5, y + 8, POST);
    const hx = x + d[0] * 0.45, hz = z + d[1] * 0.45;
    orientedBox(m, (x + hx) / 2, (z + hz) / 2, d[0], d[1], 0.25, 0.03, y + 7.92, y + 7.98, POST);
    orientedBox(m, hx, hz, d[0], d[1], 0.3, 0.13, y + 7.86, y + 7.98, HEAD);
    orientedBox(m, hx, hz, d[0], d[1], 0.24, 0.09, y + 7.845, y + 7.86, LENS);
}

/** Park bench: wooden slats on two steel frames, with a backrest, along (dx, dz). */
export function bench(m: MeshBuilder, x: number, z: number, y: number, dx: number, dz: number) {
    const l = Math.hypot(dx, dz) || 1, ax = dx / l, az = dz / l, bx = -az, bz = ax;
    for (const s of [-0.75, 0.75]) orientedBox(m, x + ax * s, z + az * s, ax, az, 0.03, 0.22, y, y + 0.42, STEEL);
    for (let k = 0; k < 3; k++) { const o = -0.16 + k * 0.13; orientedBox(m, x + bx * o, z + bz * o, ax, az, 0.9, 0.05, y + 0.42, y + 0.46, WOOD); }
    for (let k = 0; k < 2; k++) { const o = 0.24, yy = y + 0.55 + k * 0.14; orientedBox(m, x + bx * o, z + bz * o, ax, az, 0.9, 0.025, yy, yy + 0.09, WOOD); }
}

/** Dark green litter bin on a post. */
function bin(m: MeshBuilder, x: number, z: number, y: number) {
    orientedBox(m, x, z, 1, 0, 0.04, 0.04, y, y + 0.5, STEEL);
    orientedBox(m, x, z, 1, 0, 0.2, 0.2, y + 0.45, y + 1.0, BIN);
}

/** Glass bus shelter, 4 m long and 1.6 m deep, curved roof, open towards -n (the buses), a bench. */
function shelter(m: MeshBuilder, g: MeshBuilder, x: number, z: number, y: number, d: XZ, n: XZ) {
    const L = 2.0, D = 0.8, Hh = 2.3;
    const P = (u: number, v: number, yy: number): V3 => [x + d[0] * u + n[0] * v, yy, z + d[1] * u + n[1] * v];
    // posts at the corners
    for (const u of [-L, L]) for (const v of [-D, D]) { const p = P(u, v, 0); orientedBox(m, p[0], p[2], d[0], d[1], 0.04, 0.04, y, y + Hh, FRAME); }
    // curved roof: arc across the depth, rising to the back
    const segs = 6;
    for (let k = 0; k < segs; k++) {
        const v0 = -D - 0.15 + ((2 * D + 0.3) * k) / segs, v1 = -D - 0.15 + ((2 * D + 0.3) * (k + 1)) / segs;
        const yA = y + Hh + 0.25 * Math.sin(Math.PI * (k / segs)), yB = y + Hh + 0.25 * Math.sin(Math.PI * ((k + 1) / segs));
        m.quad(P(-L - 0.1, v0, yA), P(L + 0.1, v0, yA), P(L + 0.1, v1, yB), P(-L - 0.1, v1, yB), ROOF, [0, 1, 0]);
        m.quad(P(L + 0.1, v0, yA - 0.04), P(-L - 0.1, v0, yA - 0.04), P(-L - 0.1, v1, yB - 0.04), P(L + 0.1, v1, yB - 0.04), ROOF, [0, -1, 0]);
    }
    // glass back and ends (a gap at the bottom), frame rails
    const gy0 = y + 0.12, gy1 = y + Hh - 0.05;
    g.quad(P(-L, D, gy0), P(L, D, gy0), P(L, D, gy1), P(-L, D, gy1), FRAME, [n[0], 0, n[1]]);
    for (const u of [-L, L]) g.quad(P(u, -D + 0.3, gy0), P(u, D, gy0), P(u, D, gy1), P(u, -D + 0.3, gy1), FRAME, [d[0] * Math.sign(u), 0, d[1] * Math.sign(u)]);
    for (const yy of [gy0, gy1]) { const c = P(0, D, 0); orientedBox(m, c[0], c[2], d[0], d[1], L, 0.03, yy - 0.03, yy + 0.03, FRAME); }
    // bench along the back
    const b = P(0, D - 0.32, 0);
    orientedBox(m, b[0], b[2], d[0], d[1], 1.4, 0.18, y + 0.42, y + 0.47, WOOD);
    for (const u of [-1.2, 1.2]) { const q = P(u, D - 0.32, 0); orientedBox(m, q[0], q[2], d[0], d[1], 0.03, 0.15, y, y + 0.42, STEEL); }
}

/** A painted line 0.15 m wide from a to b on the ground. */
function paintLine(m: MeshBuilder, heightAt: H, a: XZ, b: XZ) {
    const d = along(a, b), n: XZ = [d[1] * 0.075, -d[0] * 0.075];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), steps = Math.max(1, Math.ceil(L / 2));
    for (let k = 0; k < steps; k++) {
        const p = lerp(a, b, k / steps), q = lerp(a, b, (k + 1) / steps);
        const yp = heightAt(p[0], p[1]) + 0.075, yq = heightAt(q[0], q[1]) + 0.075;
        m.quad([p[0] - n[0], yp, p[1] - n[1]], [p[0] + n[0], yp, p[1] + n[1]], [q[0] + n[0], yq, q[1] + n[1]], [q[0] - n[0], yq, q[1] - n[1]], PAINT, [0, 1, 0]);
    }
}

/** A zebra crossing from a to b: white bars 0.5 m wide every metre, 3 m long across the walk
 *  (0.13 m up: the terminal apron here lies about 0.1 m above the 5 m terrain grid). */
function zebra(m: MeshBuilder, heightAt: H, a: XZ, b: XZ) {
    const d = along(a, b), n: XZ = [d[1] * 1.5, -d[0] * 1.5], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 0.4; t + 0.5 <= L; t += 1.0) {
        const p = lerp(a, b, t / L), q = lerp(a, b, (t + 0.5) / L);
        const c = (x: number, z: number): V3 => [x, heightAt(x, z) + 0.13, z];
        m.quad(c(p[0] - n[0], p[1] - n[1]), c(p[0] + n[0], p[1] + n[1]), c(q[0] + n[0], q[1] + n[1]), c(q[0] - n[0], q[1] - n[1]), PAINT, [0, 1, 0]);
    }
}

/** Warning stripes (blue / yellow, 0.6 m) on the outer beam faces of both Hallandsvägen decks where
 *  Knutsgatan passes under (x ~ 46-60). Deck heights from the tile's graded road pieces. */
function bridgeStripes(m: MeshBuilder, tile: GenTile) {
    type Graded = GenTile['roads'][0] & { h?: number[] };
    for (const r of tile.roads as Graded[]) {
        if (!r.h || !r.bridge || r.name !== 'Hallandsvägen' || r.kind !== 'secondary') continue;
        const pts = r.pts;
        for (let i = 0; i + 1 < pts.length; i++) {
            const a = pts[i], b = pts[i + 1];
            const x0 = Math.max(46, Math.min(a[0], b[0])), x1 = Math.min(60, Math.max(a[0], b[0]));
            if (x1 <= x0) continue;
            const d = along(a, b), n: XZ = [-d[1], d[0]];
            const off = r.width / 2 + 0.35 + 0.02;
            for (const side of [-1, 1]) {
            const at = (x: number) => (x - a[0]) / (b[0] - a[0] || 1e-9);
            let k = 0;
            for (let x = x0; x < x1; x += 0.6, k++) {
                const t0 = at(x), t1 = at(Math.min(x + 0.6, x1));
                const p = lerp(a, b, t0), q = lerp(a, b, t1);
                const h0 = r.h[i] + (r.h[i + 1] - r.h[i]) * t0, h1 = r.h[i] + (r.h[i + 1] - r.h[i]) * t1;
                const P = (p2: XZ, hh: number, yy: number): V3 => [p2[0] + n[0] * side * off, hh + yy, p2[1] + n[1] * side * off];
                m.quad(P(p, h0, -0.88), P(q, h1, -0.88), P(q, h1, -0.05), P(p, h0, -0.05), k % 2 ? YELLOW : BLUE, [n[0] * side, 0, n[1] * side]);
            }
            }
        }
    }
}

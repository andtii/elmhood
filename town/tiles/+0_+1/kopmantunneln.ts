// What stands and hangs along Köpmantunneln: the blue railings, the signs on the concrete, the
// pictures and the lamps under the railway, the footbridge's sides, the stairs' rails, and the plants on
// the banks. The street, the banks, the concrete and the stairs themselves are the client's
// (world/ground/underpass.ts), laid out by the same numbers (@elmhood/protocol tunnel.ts). See refs.md.
import { Color } from 'three';
import { LocalFrame, MeshBuilder, bar, beamBetween, blooming, cylinder, frameBox, lathe, leaves, placeChance, type V3, type Yard } from '@elmhood/town-kit';
import { KOPMANTUNNELN as T, along, onTunnel, tunnelFloor, tunnelPath, tunnelPoint, tunnelStairs } from '@elmhood/protocol';
import type { Lamp } from '../../../apps/client/src/sky/lamps.ts';
import type { BoardSheet } from '../-2_+0/boards.ts';
import { BANNER, BIKE, CYCLE_TOTEM, HEIGHT, NAME, STRIPES, WALK } from './tunnelSigns.ts';

type P2 = [number, number];

const BLUE = new Color('#2c548f'), RED = new Color('#b3402e'), STEEL = new Color('#8d9397'), BLACK = new Color('#26282a'), GREY = new Color('#a3a09a');
const ORANGE = new Color('#d2502f'), WHITE = new Color('#eceae3'), RIM = new Color('#4b4d4e'), DULL = new Color('#b9b49f');
const PAVING = new Color('#8f8c88'), MULCH = new Color('#54473a'), GRAVEL = new Color('#85827b'), WOOD = new Color('#6b5138'), BARK = new Color('#63513f'), BOARDS = new Color('#8f2f23'), TEAL = new Color('#3fa39a');

// ---- the tunnel's own lines (as world/ground/underpass.ts has them)

const south = (x: number) => along(T.south, x), low = (x: number) => along(T.low, x), north = (x: number) => along(T.north, x);
const wallS = (x: number) => tunnelFloor(x) + along(T.walls.south, x), wallL = (x: number) => tunnelFloor(x) + along(T.walls.low, x), wallN = (x: number) => tunnelPath(x) + along(T.walls.north, x);
const topS = (x: number) => Math.max(along(T.top.south, x), wallS(x)), topN = (x: number) => Math.max(along(T.top.north, x), wallN(x));
const outS = (x: number) => south(x) - 0.3 - Math.max(0.6, 0.95 * (topS(x) - wallS(x))), outN = (x: number) => north(x) + 0.3 + Math.max(0.6, 0.95 * (topN(x) - wallN(x)));
const at = (x: number, u: number, y: number): V3 => { const p = tunnelPoint(x, u); return [p[0], y, p[1]]; };
const mix = (a: number, c: number, k: number) => a + (c - a) * k;

type Side = 1 | -1;   // north, south
/** A place on a bank, k of the way up it. */
const bank = (side: Side, x: number, k: number): { u: number; y: number } => side > 0
    ? { u: mix(north(x) + 0.3, outN(x), k), y: mix(wallN(x), topN(x), k) }
    : { u: mix(south(x) - 0.3, outS(x), k), y: mix(wallS(x), topS(x), k) };

/** Where a face of the tunnel crosses the line u metres north of the street's middle. */
function faceAt([x0, z0]: P2, u: number): number {
    const [dx, dz] = T.portals.dir, f = (k: number) => onTunnel(x0 + dx * k, z0 + dz * k);
    let a = -24, c = 30;
    for (let i = 0; i < 30; i++) { const m = (a + c) / 2; if (f(m).u < u) a = m; else c = m; }
    return f((a + c) / 2).x;
}
const WEST = (u: number) => faceAt(T.portals.west as P2, u), EAST = (u: number) => faceAt(T.portals.east as P2, u);

// ---- railings

type Rail = { h?: number; post?: number; gap?: number; col?: Color; rails?: number[]; solid?: boolean; w?: number };

/** A railing on the line `pts`: posts, a rail on top and upright bars, or only rails (`rails`). */
export function railing(b: Yard, pts: readonly V3[], { h = 1, post = 2, gap = 0.14, col = BLUE, rails, solid = true, w = 0.032 }: Rail = {}) {
    const s = [0];
    for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(...([0, 1, 2].map((k) => pts[i][k] - pts[i - 1][k]) as V3)));
    const L = s[s.length - 1];
    if (L < 0.3) return;
    const on = (d: number): V3 => {
        let i = 0;
        while (i + 2 < s.length && s[i + 1] < d) i++;
        const k = Math.min(1, Math.max(0, (d - s[i]) / (s[i + 1] - s[i] || 1)));
        return [0, 1, 2].map((j) => mix(pts[i][j], pts[i + 1][j], k)) as V3;
    };
    const up = ([x, y, z]: V3, dy: number): V3 => [x, y + dy, z], n = Math.max(1, Math.round(L / post));
    for (let i = 0; i <= n; i++) {
        const p = on((L * i) / n), q = on(Math.min(L, (L * i) / n + 0.1)), o = on(Math.max(0, (L * i) / n - 0.1));
        frameBox(b.m, new LocalFrame(p[0], p[2], Math.atan2(q[2] - o[2], q[0] - o[0]), p[1]), -0.03, 0.03, -w, w, -0.1, h + 0.01, col);
    }
    for (let i = 0; i < n; i++) {
        const p = on((L * i) / n), q = on((L * (i + 1)) / n), m = (k: number) => [0, 1, 2].map((j) => mix(p[j], q[j], k)) as V3;
        for (const y of rails ?? [0.1, h]) bar(b.m, up(p, y), up(q, y), y === h ? 0.038 : 0.024, col, 4);
        if (!rails) {
            const l = L / n, N = Math.max(1, Math.round(l / gap));
            for (let k = 1; k < N; k++) bar(b.m, up(m(k / N), 0.1), up(m(k / N), h), 0.011, col);
        }
        if (!solid) continue;
        const d = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, nx = (-(q[2] - p[2]) / d) * 0.05, nz = ((q[0] - p[0]) / d) * 0.05;
        for (const e of [-1, 1]) b.solid.quad([p[0] + nx * e, p[1] - 0.1, p[2] + nz * e], [q[0] + nx * e, q[1] - 0.1, q[2] + nz * e], [q[0] + nx * e, q[1] + h, q[2] + nz * e], [p[0] + nx * e, p[1] + h, p[2] + nz * e], col, [nx * e, 0, nz * e]);
        b.solid.quad([p[0] - nx, p[1] + h, p[2] - nz], [q[0] - nx, q[1] + h, q[2] - nz], [q[0] + nx, q[1] + h, q[2] + nz], [p[0] + nx, p[1] + h, p[2] + nz], col, [0, 1, 0]);
    }
}

const line = (x0: number, x1: number, f: (x: number) => V3, step = 1.5): V3[] => { const n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / step)); return Array.from({ length: n + 1 }, (_, i) => f(mix(x0, x1, i / n))); };

/** The railings, a yield between them (each is many balusters). */
function* railings(b: Yard): Generator<void, void, undefined> {
    // on the low wall between the street and the cycle path
    railing(b, line(-20, 97.5, (x) => at(x, low(x) + 0.17, wallL(x))), { h: 0.95 });
    yield;
    // along the houses: on a low wall that holds the garden over the bank
    const held = (x0: number, x1: number, side: Side) => {
        const u = (x: number) => (side > 0 ? outN(x) - 0.12 : outS(x) + 0.12), y = side > 0 ? topN : topS;
        const pts = line(x0, x1, (x) => at(x, u(x), y(x)), 2);
        for (let i = 0; i + 1 < pts.length; i++) beamBetween(b.m, [pts[i][0], pts[i][2]], [pts[i + 1][0], pts[i + 1][2]], pts[i][1] - 0.5, pts[i + 1][1] - 0.5, 0.34, 0.68, GREY);
        railing(b, pts.map(([x, py, z]): V3 => [x, py + 0.18, z]), { h: 1 });
    };
    held(-13, 21.4, 1); yield;
    held(72.7, 100.5, 1); yield;
    held(71.5, 109, -1); yield;
    // by the pink house, and by the footbridge: from the stairs to the tunnel's faces
    const w = wings();
    const down = (p: P2, q: P2) => railing(b, line(0, 1, (k) => { const x = mix(p[0], q[0], k), z = mix(p[1], q[1], k); return [x, b.y(x, z), z]; }, 0.2), { h: 1 });
    down([24.6, -263.6], w.westN);
    down([66.7, -276.4], w.eastN); yield;
    redFence(b, [[66.2, -252.6], [60.4, -249.2], [59.27, -247.41], [51.62, -207.41]], 1.2);
    down([58.9, -249.6], w.eastS);
}

/** The two ends of both faces' walls. */
function wings() {
    const end = (p: P2, u: number, k: number): P2 => { const f = p === (T.portals.west as P2) ? WEST : EAST, q = tunnelPoint(f(u), u); return [q[0] + T.portals.dir[0] * k, q[1] + T.portals.dir[1] * k]; };
    const W = T.portals.west as P2, E = T.portals.east as P2, n = (p: P2) => { const f = p === W ? WEST : EAST; return north(f(8.5)); }, s = (p: P2) => { const f = p === W ? WEST : EAST; return south(f(-4.2)); };
    return { westS: end(W, s(W), -5.5), westN: end(W, n(W), 5.5), eastS: end(E, s(E), -5.5), eastN: end(E, n(E), 5.5), A: { west: end(W, s(W), 0), east: end(E, s(E), 0) }, B: { west: end(W, n(W), 0), east: end(E, n(E), 0) } };
}

// ---- the two faces

function faces(b: Yard, boards: BoardSheet) {
    const w = wings(), [dx, dz] = T.portals.dir;
    for (const out of [-1, 1] as const) {
        const A = out < 0 ? w.A.west : w.A.east, B = out < 0 ? w.B.west : w.B.east, D = Math.hypot(B[0] - A[0], B[1] - A[1]);
        const n: P2 = [-dz * out, dx * out], on = (k: number, o: number, y: number): V3 => [A[0] + dx * k + n[0] * o, y, A[1] + dz * k + n[1] * o];
        // the steel fence along the top, and down the walls beside it
        railing(b, [on(-0.4, -0.25, T.cap), on(D + 0.4, -0.25, T.cap)], { h: 1.1, col: STEEL, rails: [0.4, 0.75, 1.1] });
        const lo = [topS(onTunnel(...A).x) + 0.12, topN(onTunnel(...B).x) + 0.12];
        railing(b, [on(-5.4, -0.35, lo[0]), on(-0.5, -0.35, T.cap - 0.28)], { h: 1, col: STEEL, rails: [0.35, 0.68, 1] });
        railing(b, [on(D + 5.4, -0.35, lo[1]), on(D + 0.5, -0.35, T.cap - 0.28)], { h: 1, col: STEEL, rails: [0.35, 0.68, 1] });
        // the signs: how far north of the street's middle, how high over the opening
        const c = onTunnel(...A).u, end = onTunnel(...B).u, f = new LocalFrame(A[0], A[1], Math.atan2(-n[0], n[1]), 0);
        const put = (board: typeof BIKE, u: number, y: number) => boards.hang(b.m, f, board, T.ceiling + y, 0.05, (((u - c) * D) / (end - c)) * out);
        const s = out < 0 ? 0.35 : -0.4;
        put(STRIPES, s - 1.5, 0.06);
        put(STRIPES, s + 1.5, 0.06);
        put(HEIGHT, s, 0.04);
        put(BIKE, out < 0 ? 6.5 : 3.9, 0.12);
        put(WALK, out < 0 ? 8 : 7.5, 0.12);
        if (out < 0) put(NAME, 4.5, 0.12);
    }
}

// ---- inside

/** Where the pictures on the north wall are: x on the street's middle line. */
export const PICTURES = [38.5, 44, 49, 54.2, 60.2];
export const PICTURE = { w: 2.7, h: 1.95 };
/** The wall they hang on, from x0 to x1, `o` metres out from it. */
export const onNorthWall = (x: number, y: number, o = 0.02): V3 => at(x, north(x) - o, y);

/** A round lamp on a wall: its ring into `m`, its glass into `glass`. */
function wallLamp(m: MeshBuilder, glass: MeshBuilder, p: V3, n: P2, r: number, lit: boolean) {
    const t: P2 = [-n[1], n[0]], on = (a: number, q: number, o: number): V3 => [p[0] + t[0] * Math.cos(a) * q + n[0] * o, p[1] + Math.sin(a) * q, p[2] + t[1] * Math.cos(a) * q + n[1] * o], out: V3 = [n[0], 0, n[1]];
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2, c = ((i + 1) / 12) * Math.PI * 2, e: V3 = [t[0] * Math.cos((a + c) / 2), Math.sin((a + c) / 2), t[1] * Math.cos((a + c) / 2)];
        m.quad(on(a, r, 0), on(c, r, 0), on(c, r, 0.06), on(a, r, 0.06), RIM, e);
        m.quad(on(a, r, 0.06), on(c, r, 0.06), on(c, r * 0.84, 0.08), on(a, r * 0.84, 0.08), RIM, out);
        (lit ? glass : m).tri(on(a, r * 0.84, 0.08), on(c, r * 0.84, 0.08), [p[0] + n[0] * 0.13, p[1], p[2] + n[1] * 0.13], lit ? WHITE : DULL, out);
    }
}

function inside(b: Yard, glass: MeshBuilder): Lamp[] {
    const lamps: Lamp[] = [];
    const toS = (x: number): P2 => { const p = tunnelPoint(x, 0), q = tunnelPoint(x, 1); return [q[0] - p[0], q[1] - p[1]]; };
    for (let x = WEST(-4.2) + 1.2; x < EAST(-4.2) - 0.8; x += 4.4) wallLamp(b.m, glass, at(x, south(x), tunnelFloor(x) + 2.45), toS(x), 0.22, false);
    const n0 = WEST(8.5), n1 = EAST(8.5), over = (x: number) => Math.min(tunnelPath(x) + 2.7, T.ceiling - 0.34);
    for (let x = n0 + 1; x < n1; x += (n1 - n0 - 2) / 6 - 0.001) {
        const d = toS(x), p = at(x, north(x), over(x));
        wallLamp(b.m, glass, p, [-d[0], -d[1]], 0.19, true);
        lamps.push({ x: p[0] - d[0], y: p[1], z: p[2] - d[1], r: 6, k: 0.7 });
    }
    // a pipe and two strip lights under the ceiling
    for (const [x0, x1] of [[n0 + 0.5, (n0 + n1) / 2], [(n0 + n1) / 2, n1 - 0.5]]) bar(b.m, at(x0, north(x0) - 1.3, T.ceiling - 0.07), at(x1, north(x1) - 1.3, T.ceiling - 0.07), 0.04, RIM, 5);
    for (const x of [42.5, 51.5]) {
        const p = at(x, north(x) - 0.7, 0), q = at(x + 1, north(x + 1) - 0.7, 0);
        frameBox(glass, new LocalFrame(p[0], p[2], Math.atan2(q[2] - p[2], q[0] - p[0]), T.ceiling), -0.6, 0.6, -0.05, 0.05, -0.1, -0.02, WHITE);
    }
    // the painted line that waves along the wall, and the dark wood that leans on it
    const wave = (x: number) => tunnelPath(x) + 0.75 + 0.13 * Math.sin(x * 0.9) + 0.06 * Math.sin(x * 2.3);
    const stripe = (x0: number, x1: number, u: (x: number) => number, y: (x: number) => number, r: number) => {
        for (let x = x0; x < x1 - 0.01; x += 0.5) {
            const e = Math.min(x1, x + 0.5), d = toS(x);
            b.m.quad(at(x, u(x) - 0.02, y(x) - r), at(e, u(e) - 0.02, y(e) - r), at(e, u(e) - 0.02, y(e) + r), at(x, u(x) - 0.02, y(x) + r), TEAL, [-d[0], 0, -d[1]]);
        }
    };
    stripe(n0 + 0.2, n1 - 0.2, north, wave, 0.035);
    stripe(n1 + 0.1, n1 + 5.5, north, (x) => Math.min(wave(x), wallN(x) - 0.08), 0.035);
    for (const [x, h, r] of [[41.2, 1.1, 0.06], [46.5, 0.6, 0.11], [57.2, 0.65, 0.1], [62, 0.5, 0.13]]) {
        bar(b.m, at(x, north(x) - 0.35, tunnelPath(x) - 0.02), at(x + 0.06, north(x) - 0.08, tunnelPath(x) + h), r, WOOD, 5);
        bar(b.m, at(x + 0.12, north(x) - 0.3, tunnelPath(x) - 0.02), at(x + 0.02, north(x) - 0.06, tunnelPath(x) + h * 0.7), r * 0.7, WOOD, 5);
    }
    return lamps;
}

// ---- the footbridge and the stairs

function footbridge(b: Yard, boards: BoardSheet, screens: MeshBuilder) {
    const { south: s, north: e, h } = T.bridge, L = Math.hypot(e[0] - s[0], e[1] - s[1]), t: P2 = [(e[0] - s[0]) / L, (e[1] - s[1]) / L];
    // k along it from the south; o to the right of that, the town's side
    const P = (k: number, o: number, y: number): V3 => [s[0] + t[0] * k - t[1] * o, mix(h[0], h[1], k / L) + y, s[1] + t[1] * k + t[0] * o];
    const box = (a: V3, c: V3, r: number, col: Color) => bar(b.m, a, c, r, col, 4);
    const BAYS = 8, TOP = 1.75, FOOT = -0.22;
    for (const o of [-1.33, 1.33]) {
        box(P(-0.1, o, TOP), P(L + 0.1, o, TOP), 0.13, BLUE);
        box(P(-0.1, o, FOOT), P(L + 0.1, o, FOOT), 0.15, BLUE);
        for (const k of [0, L]) box(P(k, o, FOOT), P(k, o, TOP), 0.12, BLUE);
        for (let i = 0; i < BAYS; i++) {
            const k = (L * i) / BAYS, m = (L * (i + 0.5)) / BAYS, z = (L * (i + 1)) / BAYS;
            box(P(k, o, FOOT), P(m, o, TOP), 0.085, BLUE);
            box(P(m, o, TOP), P(z, o, FOOT), 0.085, BLUE);
        }
        railing(b, [P(0, o * 0.9, 0.02), P(L, o * 0.9, 0.02)], { h: 1.2, post: L / 8, col: RED, gap: 0.15 });
    }
    // the beams under the deck
    for (let k = 0.5; k < L; k += 0.8) box(P(k, -1.25, -0.38), P(k, 1.25, -0.38), 0.09, RIM);
    // the panes on the railway's side
    for (let i = 0; i < 12; i++) {
        const [k0, k1] = [(L * i) / 12 + 0.03, (L * (i + 1)) / 12 - 0.03];
        screens.quad(P(k0, -1.5, 0.1), P(k1, -1.5, 0.1), P(k1, -1.5, 2.1), P(k0, -1.5, 2.1), new Color('#b7b0ab'), [t[1], 0, -t[0]]);
        box(P(k0 - 0.03, -1.5, -0.2), P(k0 - 0.03, -1.5, 2.15), 0.035, STEEL);
    }
    box(P(0, -1.5, 2.15), P(L, -1.5, 2.15), 0.035, STEEL);
    // its name, on the side towards the town
    const [x, y, z] = P(11, 1.33, 0), n: P2 = [-t[1], t[0]];
    boards.hang(b.m, new LocalFrame(x, z, Math.atan2(-n[0], n[1]), y), NAME, -0.32, 0.16, 0);
}

function stairs(b: Yard) {
    for (const s of T.stairs) {
        const l = s.line.slice(0, s.line.findIndex((p) => p[2] >= s.line[s.line.length - 1][2]) + 1);
        const dir = (i: number): P2 => { const [p, q] = [l[i], l[i + 1]], d = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; };
        for (const side of [-1, 1]) {
            const edge = (o: number, y: number): V3[] => l.slice(1).map((p, k): V3 => {
                const i = k + 1, a = dir(Math.max(1, i - 1)), c = dir(Math.min(l.length - 2, i)), m: P2 = [-a[1] - c[1], a[0] + c[0]], d = m[0] * -a[1] + m[1] * a[0];
                return [p[0] + (m[0] / d) * o * side, p[2] + y, p[1] + (m[1] / d) * o * side];
            });
            const rail = edge(0.9, 0.9), wall = edge(1.12, 0);
            for (let i = 0; i + 1 < rail.length; i++) {
                bar(b.m, rail[i], rail[i + 1], 0.026, BLUE, 5);
                for (const k of [0.1, 0.9]) bar(b.m, [0, 1, 2].map((j) => mix(rail[i][j], rail[i + 1][j], k)) as V3, [mix(wall[i][0], wall[i + 1][0], k), mix(rail[i][1], rail[i + 1][1], k) - 0.06, mix(wall[i][2], wall[i + 1][2], k)], 0.015, BLUE);
            }
            // where one could fall in from above
            let run: V3[] = [];
            const flush = () => { if (run.length > 4) railing(b, run, { h: 0.95 }); run = []; };
            for (let i = 0; i + 1 < wall.length; i++) {
                const d = Math.hypot(wall[i + 1][0] - wall[i][0], wall[i + 1][2] - wall[i][2]), N = Math.max(1, Math.round(d / 0.6));
                for (let k = 0; k <= N; k++) {
                    const x = mix(wall[i][0], wall[i + 1][0], k / N), z = mix(wall[i][2], wall[i + 1][2], k / N), y = mix(wall[i][1], wall[i + 1][1], k / N), o = onTunnel(x, z), g = b.y(x, z);
                    if (o.u > outN(o.x) - 0.5 && g - y > 0.3) run.push([x, g + 0.08, z]); else flush();
                }
            }
            flush();
        }
    }
}

// ---- the banks

/** Where along a bank something is: between two x, or up to a face of the tunnel. */
type End = number | ((u: number) => number);
const reach = (e: End, side: Side, k: number, back: number): number => {
    if (typeof e === 'number') return e;
    let x = e(side * 8);
    for (let i = 0; i < 6; i++) x = e(bank(side, x, k).u);
    return x + back;
};
/** In the stairs, or right by them? */
const byStairs = (x: number, u: number, pad = 0) => { const p = tunnelPoint(x, u); return tunnelStairs(p[0], p[1]).d < 1.3 + pad; };

/** What lies on a bank: earth, gravel. */
function cover(m: MeshBuilder, side: Side, from: End, to: End, col: Color, k0 = 0, k1 = 1) {
    const ROWS = 4, put = (x: number, k: number): V3 => { const { u, y } = bank(side, x, k); return at(x, u, y + 0.09); };
    const N = Math.max(2, Math.ceil(Math.abs(reach(to, side, 0.5, -0.1) - reach(from, side, 0.5, 0.1)) / 0.5));
    for (let r = 0; r < ROWS; r++) {
        const [a, c] = [mix(k0, k1, r / ROWS), mix(k0, k1, (r + 1) / ROWS)], ends = [a, c].map((k) => [reach(from, side, k, 0.1), reach(to, side, k, -0.1)]);
        for (let i = 0; i < N; i++) {
            const x = (j: number, n: number) => mix(ends[j][0], ends[j][1], n / N);
            const xm = (x(0, i) + x(1, i + 1)) / 2;
            if (byStairs(xm, bank(side, xm, (a + c) / 2).u, 0.15)) continue;
            const shade = col.clone().multiplyScalar(0.88 + 0.24 * placeChance(Math.floor(i / 3) * 3.1 + r * 7.7, r));
            m.quad(put(x(0, i), a), put(x(0, i + 1), a), put(x(1, i + 1), c), put(x(1, i), c), shade, [0, 1, 0]);
        }
    }
}

type Plant = { k: [number, number]; every: number; rows: number; r: [number, number]; h: [number, number]; col: string[] };

/** Shrubs on a bank, in rows up it, none quite like the next. */
function shrubs(b: Yard, side: Side, from: End, to: End, p: Plant) {
    const summer = blooming(b), bare = new Color('#5d543c');
    for (let row = 0; row < p.rows; row++) {
        const k = mix(p.k[0], p.k[1], p.rows > 1 ? row / (p.rows - 1) : 0.5), x0 = reach(from, side, k, 0.5), x1 = reach(to, side, k, -0.5);
        for (let i = 0; x0 + (i + 0.5) * p.every < x1; i++) {
            const c = (n: number) => placeChance(i * 1.7 + row * 9.1 + side, x0 + n, n);
            const x = x0 + (i + 0.5 + (row % 2 ? 0.5 : 0) + (c(1) - 0.5) * 0.6) * p.every, q = bank(side, x, Math.min(1, Math.max(0, k + (c(2) - 0.5) * 0.12)));
            if (byStairs(x, q.u, 0.7)) continue;
            const [px, , pz] = at(x, q.u, 0), r = mix(p.r[0], p.r[1], c(3)), h = mix(p.h[0], p.h[1], c(4)), col = new Color(p.col[Math.floor(c(5) * p.col.length)]);
            if (!summer) col.lerp(bare, 0.7);
            leaves(b, new LocalFrame(px, pz, c(6) * 6.28, q.y), 0, 0, r, r * mix(0.8, 1, c(7)), -0.25, h + 0.25, col, null, 7);
        }
    }
}

/** Slabs from the stairs' tops to the paths that lead there. */
function slabs(b: Yard) {
    for (const [p, q] of [[[21.5, -265.4], [23.2, -262.9]], [[74.6, -277.4], [72, -277.6]]] as [P2, P2][]) {
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(L / 0.5), d: P2 = [(q[0] - p[0]) / L, (q[1] - p[1]) / L];
        const on = (k: number, o: number): V3 => { const x = mix(p[0], q[0], k / n) - d[1] * o, z = mix(p[1], q[1], k / n) + d[0] * o; return [x, b.y(x, z) + 0.07, z]; };
        for (let k = 0; k < n; k++) b.m.quad(on(k, -0.78), on(k + 1, -0.78), on(k + 1, 0.78), on(k, 0.78), PAVING.clone().multiplyScalar(k % 2 ? 1 : 0.95), [0, 1, 0]);
    }
}

/** The banks, a part at a time (a yield between: world/steps.ts). */
function* banks(b: Yard): Generator<void, void, undefined> {
    slabs(b);
    // west of the railway, to the north: rows of small shrubs in bark, ivy at the foot
    cover(b.m, 1, -38, 20.9, MULCH, 0.04, 0.9); yield;
    shrubs(b, 1, -38, 21, { k: [0.1, 0.1], every: 0.8, rows: 1, r: [0.45, 0.65], h: [0.12, 0.25], col: ['#6f9440', '#7da048'] }); yield;
    shrubs(b, 1, -36, 21, { k: [0.3, 0.55], every: 1.25, rows: 2, r: [0.38, 0.52], h: [0.35, 0.55], col: ['#4a5f35', '#53683a', '#5b5a3a'] }); yield;
    shrubs(b, 1, -30, 20.5, { k: [0.8, 0.8], every: 1.7, rows: 1, r: [0.4, 0.6], h: [0.3, 0.6], col: ['#6f7a3f', '#8a7a45', '#5d7a3c'] }); yield;
    // to the south: thick shrubs
    shrubs(b, -1, -40, 19, { k: [0.2, 0.95], every: 1.5, rows: 3, r: [0.9, 1.25], h: [0.6, 1.1], col: ['#5f8a3a', '#567f38', '#6a9140', '#4e7636'] }); yield;
    // east of it, to the south: thick shrubs, right down to the wall
    shrubs(b, -1, 65.5, 107, { k: [0.12, 0.95], every: 1.3, rows: 3, r: [0.8, 1.15], h: [0.5, 1], col: ['#5f8f35', '#6b9a3a', '#54822f'] }); yield;
    // and to the north: low brown ones by the stairs, then flower beds
    cover(b.m, 1, 73, 101, MULCH, 0.04, 0.9); yield;
    shrubs(b, 1, 73, 86, { k: [0.2, 0.68], every: 1.1, rows: 2, r: [0.7, 0.95], h: [0.35, 0.6], col: ['#6b6a40', '#75693f', '#667040'] }); yield;
    shrubs(b, 1, 86, 106, { k: [0.2, 0.75], every: 1, rows: 2, r: [0.45, 0.7], h: [0.25, 0.55], col: ['#6c9240', '#83a04c', '#5b8238', '#8f8a4a'] }); yield;
    // gravel by the faces of the tunnel
    cover(b.m, 1, 21, WEST, GRAVEL); yield;
    cover(b.m, -1, 19.5, WEST, GRAVEL); yield;
    cover(b.m, 1, EAST, 72.9, BARK); yield;
    cover(b.m, -1, EAST, 66.5, BARK); yield;
    // the bed between the street and the cycle path, where the low wall ends: one thick mound of small leaves
    for (let x = 98; x < 110.5; x += 0.95) for (let u = low(x) + 1; u < along(T.inner, x) - 0.75; u += 0.95) {
        const c = (n: number) => placeChance(x * 3.3 + u, u, n), k = (u - low(x)) / (along(T.inner, x) - low(x)), [px, , pz] = at(x + (c(1) - 0.5) * 0.5, u + (c(2) - 0.5) * 0.3, 0);
        if (Math.hypot(x - 107.6, u - 5.2) < 0.8 || px > 109.3 + Math.max(0, -258.43 - pz) * 1.3) continue;
        leaves(b, new LocalFrame(px, pz, c(3) * 6.28, mix(wallL(x), tunnelPath(x), k)), 0, 0, 0.72, 0.66, -0.3, 0.75 + 0.3 * c(4), new Color(blooming(b) ? ['#4f7034', '#587a38', '#476630'][Math.floor(c(5) * 3)] : '#5a5238'), null, 7);
    }
    // a steel cabinet among the plants
    const c = bank(1, 91.5, 0.25), [cx, , cz] = at(91.5, c.u, 0), [ex, , ez] = at(92.5, c.u, 0), f = new LocalFrame(cx, cz, Math.atan2(ez - cz, ex - cx), c.y);
    frameBox(b.m, f, -0.55, 0.55, -0.22, 0.22, -0.3, 1.25, STEEL);
    frameBox(b.m, f, -0.58, 0.58, -0.25, 0.25, 1.25, 1.29, RIM);
    frameBox(b.m, f, -0.95, -0.65, -0.15, 0.15, -0.3, 0.75, GREY);
    frameBox(b.solid, f, -0.95, 0.55, -0.22, 0.22, -0.3, 1.25, STEEL);
}

/** The bank's height at x on the street's middle line, u north of it. */
function bankY(b: Yard, x: number, u: number): number {
    const side: Side = u > 0 ? 1 : -1, lo = bank(side, x, 0), hi = bank(side, x, 1), k = (u - lo.u) / (hi.u - lo.u);
    const [px, , pz] = at(x, u, 0);
    return k >= 1 ? b.y(px, pz) : k <= 0 ? lo.y : mix(lo.y, hi.y, k);
}

/** The trees by the banks: x on the street's middle line, u north of it, size. Whitebeams, all of them. */
export const TREES: [x: number, u: number, size: number][] = [
    [-22, 9.8, 0.5], [-9, 10.1, 0.5], [2, 10.4, 0.55], [14.5, 10.6, 0.55],
    [75.4, 10, 0.5], [81, 13.6, 0.55], [87, 14.2, 0.55], [94.5, 14.6, 0.6], [100.2, 5.3, 0.65],
    [77, -6.3, 0.6], [85, -8.6, 0.55], [92, -7.4, 0.5], [99, -6.6, 0.5],
    [-34, -7.5, 0.6], [-27, -9.5, 0.65], [-20, -8, 0.6], [-13, -10.5, 0.7], [-6, -8.5, 0.6], [1, -10.8, 0.7], [8, -9, 0.65], [14.5, -11, 0.65],
];
export const treeFoot = (b: Yard, [x, u]: readonly [number, number, number]): V3 => at(x, u, bankY(b, x, u));

// ---- lamps

/** A blue post with an orange bell on an arm towards the street; some have a banner. */
function bellLamp(b: Yard, boards: BoardSheet, x: number, u: number, banner = false): Lamp {
    const p = at(x, u, bankY(b, x, u)), q = at(x, u + (u > 0 ? -1 : 1), 0), f = new LocalFrame(p[0], p[2], Math.atan2(q[2] - p[2], q[0] - p[0]), p[1]), m = b.m;
    cylinder(m, f, 0, 0, 0.085, -0.4, 1.5, 0, Math.PI * 2, BLUE, 8);
    cylinder(m, f, 0, 0, 0.05, 1.5, 5, 0, Math.PI * 2, BLUE, 6);
    bar(m, f.P(0, 0, 4.75), f.P(1.15, 0, 4.75), 0.035, BLUE, 4);
    bar(m, f.P(0, 0, 4.95), f.P(0.55, 0, 4.77), 0.014, BLUE);
    lathe(m, f, 1.15, 0, [[0.07, 4.82], [0.07, 4.4], [0.13, 4.32]], ORANGE, 8);
    lathe(m, f, 1.15, 0, [[0.43, 4.33], [0.44, 4.3], [0.1, 4.26]], RIM, 14);
    lathe(m, f, 1.15, 0, [[0.16, 4.28], [0.26, 4.1], [0.29, 4.03]], ORANGE, 12);
    frameBox(b.solid, f, -0.08, 0.08, -0.08, 0.08, -0.3, 2.5, BLUE);
    if (banner) for (const [g, e] of [[f, 1], [f.sub(0, 0, Math.PI), -1]] as const) boards.hang(m, g, BANNER, 3.4, 0.01, 0.42 * e);
    const [lx, ly, lz] = f.P(1.15, 0, 4.05);
    return { x: lx, y: ly, z: lz, r: 12, k: 0.8 };
}

function lampRow(b: Yard, boards: BoardSheet): Lamp[] {
    const n = (x: number) => north(x) + 0.75, s = (x: number) => south(x) - 1.6;
    return [
        bellLamp(b, boards, -24, n(-24)), bellLamp(b, boards, 1, n(1)), bellLamp(b, boards, 27.6, n(27.6), true), bellLamp(b, boards, -12, s(-12)), bellLamp(b, boards, 12, s(12)),
        bellLamp(b, boards, 79, n(79), true), bellLamp(b, boards, 98, n(98), true), bellLamp(b, boards, 81, s(81)), bellLamp(b, boards, 105, s(105)),
    ];
}

// ---- by Eriksgatan, and at the western end

function post(b: Yard, x: number, z: number, h: number, r: number, col: Color) {
    const f = new LocalFrame(x, z, 0, b.y(x, z));
    cylinder(b.m, f, 0, 0, r, -0.2, h, 0, Math.PI * 2, col, 8);
    lathe(b.m, f, 0, 0, [[r, h], [r * 0.7, h + r * 0.4], [0.001, h + r * 0.5]], col, 8);
    frameBox(b.solid, f, -r, r, -r, r, -0.2, h, col);
}

function corners(b: Yard, boards: BoardSheet) {
    // red posts where the paths begin, so no car goes in
    for (const x of [-24, -27]) { const p = at(x, low(x) + 1, 0); post(b, p[0], p[2], 0.9, 0.07, RED); }
    for (const [x, z] of [[119.9, -257.2], [117.2, -255.3], [119.6, -245.2]]) post(b, x, z, 0.95, 0.08, RED);
    // the red pipes round the bicycles' stand
    const PIPES: P2[] = [[113.35, -254.61], [110.3, -258.43], [112.65, -260.29]];
    for (let i = 0; i + 1 < PIPES.length; i++) {
        const [p, q] = [PIPES[i], PIPES[i + 1]], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 2.5));
        for (const y of [0.1, 0.54, 1]) beamBetween(b.m, p, q, b.y(...p) + y, b.y(...q) + y, 0.09, 0.14, RED);
        for (let k = 0; k <= n; k++) { const x = mix(p[0], q[0], k / n), z = mix(p[1], q[1], k / n); frameBox(b.m, new LocalFrame(x, z, 0, b.y(x, z)), -0.07, 0.07, -0.07, 0.07, -0.1, 1.15, RED); }
    }
    // the height again, on two black posts, for who comes from Eriksgatan
    const [x, , z] = at(107.6, 5.2, 0), [ex, , ez] = at(108.6, 5.2, 0), n: P2 = [ex - x, ez - z], f = new LocalFrame(x, z, Math.atan2(-n[0], n[1]), b.y(x, z));
    for (const u of [-0.42, 0.42]) cylinder(b.m, f, u, 0, 0.055, -0.4, 1.95, 0, Math.PI * 2, BLACK, 8);
    cylinder(b.m, f.sub(0, 0, 0), 0, 0, 0.001, 0, 0.01, 0, Math.PI * 2, BLACK, 3);
    for (let i = 0; i < 16; i++) {   // the black plate behind it
        const a = (i / 16) * Math.PI * 2, c = ((i + 1) / 16) * Math.PI * 2, e = (w: number): V3 => f.P(Math.cos(w) * 0.47, 0.06, 1.95 + Math.sin(w) * 0.47);
        for (const d of [-1, 1]) b.m.tri(f.P(0, 0.06, 1.95), e(a), e(c), BLACK, f.N(0, d, 0));
    }
    boards.hang(b.m, f, HEIGHT, 1.63, 0.09, 0);
    // who may go on the path
    const [bx, , bz] = at(104.5, 13.9, 0), g = new LocalFrame(bx, bz, Math.atan2(-n[0], n[1]), b.y(bx, bz));
    cylinder(b.m, g, 0, 0, 0.045, -0.2, 1.9, 0, Math.PI * 2, BLUE, 8);
    boards.hang(b.m, g, CYCLE_TOTEM, 0.5, 0.06, 0);
    // the black column with the town's signs
    const [tx, , tz] = at(101.4, 15.2, 0), h = new LocalFrame(tx, tz, Math.atan2(-n[0], n[1]), b.y(tx, tz));
    frameBox(b.m, h, -0.24, 0.24, -0.06, 0.06, -0.1, 2.35, BLACK);
    for (let i = 0; i < 4; i++) lathe(b.m, h, 0, 0.0, [[0.001, 0.4 + i * 0.45], [0.001, 0.41 + i * 0.45]], TEAL, 3);
    frameBox(b.solid, h, -0.24, 0.24, -0.06, 0.06, -0.1, 2.35, BLACK);
    for (const y of [1.95, 1.5, 1.05]) frameBox(b.m, h, -0.1, 0.1, 0.055, 0.075, y, y + 0.2, new Color('#9bbf3f'));
    // tubs of flowers on the terrace
    [85.4, 87.1, 92.6, 94.3].forEach((v, i) => {
        const [px, , pz] = at(v, outN(v) + 0.9, 0), o = new LocalFrame(px, pz, 0, b.y(px, pz));
        lathe(b.m, o, 0, 0, [[0.26, 0], [0.36, 0.6], [0.33, 0.6], [0.3, 0.52], [0.001, 0.52]], STEEL, 10);
        leaves(b, o, 0, 0, 0.32, 0.32, 0.5, 0.25, new Color(blooming(b) ? '#5f7d3c' : '#57553a'), blooming(b) ? new Color(['#8a5bb8', '#e3e0ee', '#c9537d', '#e3b93a'][i]) : null, 8);
        frameBox(b.solid, o, -0.34, 0.34, -0.34, 0.34, -0.1, 0.6, STEEL);
    });
    redFence(b, [[120.2, -278.3], [119.9, -276.4], [109.7, -278.1], [90.4, -281.6], [76.9, -284.1], [77.8, -288.3]]);
}

/** The red board fence round the car park, over the one the map has there. */
function redFence(b: Yard, pts: P2[], h = 1.32) {
    for (let i = 0; i + 1 < pts.length; i++) {
        const [p, q] = [pts[i], pts[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 2.4)), a = Math.atan2(q[1] - p[1], q[0] - p[0]);
        const on = (k: number): P2 => [mix(p[0], q[0], k / n), mix(p[1], q[1], k / n)];
        for (let k = 0; k < n; k++) {
            const [s, e] = [on(k), on(k + 1)], ys = b.y(...s), ye = b.y(...e);
            beamBetween(b.m, s, e, ys + 0.1, ye + 0.1, 0.22, h - 0.1, BOARDS);
            beamBetween(b.m, s, e, ys + h, ye + h, 0.27, 0.06, BOARDS);
            const d = (L / n) / 0.16, dark = BOARDS.clone().multiplyScalar(0.8);
            for (let j = 1; j < d; j++) {   // between the boards
                const f = new LocalFrame(mix(s[0], e[0], j / d), mix(s[1], e[1], j / d), a, mix(ys, ye, j / d));
                for (const v of [-1, 1]) b.m.quad(f.P(-0.012, v * 0.113, 0.14), f.P(0.012, v * 0.113, 0.14), f.P(0.012, v * 0.113, h - 0.01), f.P(-0.012, v * 0.113, h - 0.01), dark, f.N(0, v, 0));
            }
        }
        for (let k = i ? 1 : 0; k <= n; k++) {
            const [x, z] = on(k), f = new LocalFrame(x, z, a, b.y(x, z));
            frameBox(b.m, f, -0.1, 0.1, -0.14, 0.14, -0.1, h + 0.13, BOARDS);
            frameBox(b.m, f, -0.13, 0.13, -0.17, 0.17, h + 0.13, h + 0.18, BOARDS);
        }
    }
}

/** Dashes along the cycle path. */
function dashes(m: MeshBuilder) {
    for (let x = -36; x < 100; x += 6) {
        const u = (v: number) => (along(T.inner, v) + north(v) - 1.35) / 2, e = x + 1.1, y = (v: number) => tunnelPath(v) + 0.015;
        if (along(T.inner, x) < low(x) + 0.3) continue;
        m.quad(at(x, u(x) - 0.05, y(x)), at(e, u(e) - 0.05, y(e)), at(e, u(e) + 0.05, y(e)), at(x, u(x) + 0.05, y(x)), WHITE, [0, 1, 0]);
    }
}

/** All of it, a part at a time (world/steps.ts: a yield between parts, so no frame waits for all of
 *  it); gives its lamps at the end. The parts come in the same order as ever, so it comes out the same. */
export function* kopmantunneln(b: Yard, boards: BoardSheet, glass: MeshBuilder, screens: MeshBuilder): Generator<void, { posts: Lamp[]; walls: Lamp[] }, undefined> {
    yield* railings(b); yield;
    faces(b, boards); yield;
    footbridge(b, boards, screens); yield;
    stairs(b); yield;
    yield* banks(b);
    corners(b, boards); yield;
    dashes(b.m); yield;
    const posts = lampRow(b, boards); yield;
    return { posts, walls: inside(b, glass) };
}

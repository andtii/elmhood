// Köpmantunneln (protocol tunnel.ts): Köpmangatan and the cycle path beside it, down between banks and
// under the railway. One cross-section, street to bank top, swept along the street; by the tunnel's
// faces it leans over with them, as they follow the tracks. The stairs up from the cycle path and the
// footbridge's deck are here too. What is fixed to all this (railings, signs, lamps, plants) is the
// tile's (town/tiles/+0_+1). Each tile draws the pieces whose middle it has.
import { ASPHALT, PAVEMENT } from './asphalt.ts';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { KOPMANTUNNELN as T, along, onTunnel, tunnelFloor, tunnelLine, tunnelPath, tunnelPoint, tunnelStairs } from '@elmhood/protocol';
import { SurfaceBuilder, tint, type Tint } from './builder.ts';
import { SURF, type Cut } from './surf.ts';
import { sampleGrid } from '../terrain.ts';

type P3 = [number, number, number];
type Look = { c: Tint; type: number; rough?: number };
const tones = {
    asphalt: { c: tint(ASPHALT), type: SURF.asphalt, rough: 0.92 }, path: { c: tint(PAVEMENT), type: SURF.asphalt, rough: 0.92 }, tiles: { c: tint('#96705f'), type: SURF.slabs },
    concrete: { c: tint('#a3a09a'), type: SURF.granite }, wall: { c: tint('#b3b0a9'), type: SURF.granite }, dark: { c: tint('#8a8781'), type: SURF.granite },
    bank: { c: tint('#5c7a3d'), type: SURF.grass, rough: 1 }, steel: { c: tint('#2f5f9a'), type: SURF.plain, rough: 0.5 },
} satisfies Record<string, Look>;

const STEP = 2;          // m between cross-sections
const LOW = 0.35, WALL = 0.3;   // how thick the low wall and the walls along the sides are
const LEAN = 25;         // how far from the tunnel's faces the cross-sections still lean
const SLOPE = 0.95;      // metres out per metre up, on the banks
const TILED = 1.35;      // the tiled strip of the cycle path
const BEAM = 0.7, CAP = 0.26, WINGS = 5.5;   // the faces over the openings: how thick; the cap on them; how far out they go
const CUT = 2, EVERY = 1.8, PAST = 0.5;   // where the ground is cut away: bands this wide either way, this far apart, this far past the banks
const STAIR_W = 1, TREAD = 0.29;
const ROAD_LIFT = 0.06;  // as in roads.ts

const [X0, X1] = T.ends, P = T.pathEast;
const bounds = (b: GenTile['bounds'], pad = 0) => X0 - 5 < b.maxX + pad && X1 + 5 > b.minX - pad && -282 < b.maxZ + pad && -222 > b.minZ - pad;

// --- where the faces stand: x on the street's middle line, by metres north of it
const face = ({ p, dir }: { p: XZ; dir: XZ }) => {
    const at = Array.from({ length: 26 }, (_, k) => onTunnel(p[0] + dir[0] * (k * 2 - 22), p[1] + dir[1] * (k * 2 - 22)));
    return (u: number) => {
        let i = 0;
        while (i + 2 < at.length && at[i + 1].u < u) i++;
        return at[i].x + ((at[i + 1].x - at[i].x) * (u - at[i].u)) / (at[i + 1].u - at[i].u);
    };
};
const west = face({ p: T.portals.west, dir: T.portals.dir }), east = face({ p: T.portals.east, dir: T.portals.dir });
const W0 = west(0), E0 = east(0);

/** The cross-section at x on the middle line leans: how far along it is, u metres out. */
function lean(x: number, u: number): number {
    const w = west(u) - W0, e = east(u) - E0, ease = (d: number) => { const k = Math.max(0, 1 - d / LEAN); return k * k * (3 - 2 * k); };
    if (x <= W0) return x + w * ease(W0 - x);
    if (x >= E0) return x + e * ease(x - E0);
    return x + w + ((e - w) * (x - W0)) / (E0 - W0);
}

// --- the cross-section
const south = (x: number) => along(T.south, x), low = (x: number) => along(T.low, x), inner = (x: number) => Math.max(low(x) + LOW, along(T.inner, x));
const hasPath = (x: number) => x <= T.pathEast + 0.01;
const wallS = (x: number) => tunnelFloor(x) + along(T.walls.south, x), wallL = (x: number) => tunnelFloor(x) + along(T.walls.low, x);
/** the outermost wall to the north: its inner face and its top */
const north = (x: number) => (hasPath(x) ? along(T.north, x) : low(x)), wallN = (x: number) => (hasPath(x) ? tunnelPath(x) + along(T.walls.north, x) : wallL(x));
const topS = (x: number) => Math.max(along(T.top.south, x), wallS(x)), topN = (x: number) => Math.max(along(T.top.north, x), wallN(x));
const outS = (x: number) => south(x) - WALL - Math.max(0.6, SLOPE * (topS(x) - wallS(x))), outN = (x: number) => north(x) + WALL + Math.max(0.6, SLOPE * (topN(x) - wallN(x)));

/** How high the ground by the street is at a point: the cycle path, the banks and what is beyond them. */
export function groundBy(px: number, pz: number): number {
    const { x, u } = onTunnel(px, pz);
    const up = (a: number, c: number, y0: number, y1: number) => y0 + (y1 - y0) * Math.max(0, Math.min(1, (u - a) / (c - a)));
    if (u < south(x)) return up(outS(x), south(x) - WALL, topS(x), wallS(x));
    if (u < low(x)) return tunnelFloor(x);
    if (hasPath(x) && u < north(x)) return tunnelPath(x);
    return up(north(x) + WALL, outN(x), wallN(x), topN(x));
}

/** The stairs: their middle line up to where they reach the ground, cleared of earth. */
const flights = T.stairs.map(({ line }) => line.slice(0, line.findIndex((p) => p[2] >= line[line.length - 1][2]) + 1));
/** Inside the stairs, between their walls. */
function onStairs(x: number, z: number): boolean {
    for (const line of flights) for (let i = 1; i + 1 < line.length; i++) {
        const [a, c] = [line[i], line[i + 1]], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz);
        const s = ((x - a[0]) * dx + (z - a[1]) * dz) / L, o = Math.abs((x - a[0]) * dz - (z - a[1]) * dx) / L;
        if (o < STAIR_W + 0.1 && s > (i > 1 ? -STAIR_W : -0.25) && s < L + 1.1) return true;
    }
    return false;
}

class Draw {
    // (Plain fields, not parameter properties: Node runs this file as it is, only without its types.)
    private t: GenTile;
    private b: SurfaceBuilder;
    constructor(t: GenTile, b: SurfaceBuilder) { this.t = t; this.b = b; }

    ground(x: number, z: number) { return sampleGrid(this.t.terrain[0], x, z); }

    /** A four-sided piece, its face towards `to`, if its middle is in this tile. */
    quad(a: P3, c: P3, d: P3, e: P3, to: P3, look: Look, solid = true) {
        const mx = (a[0] + c[0] + d[0] + e[0]) / 4, mz = (a[2] + c[2] + d[2] + e[2]) / 4, { minX, maxX, minZ, maxZ } = this.t.bounds;
        if (mx < minX || mx >= maxX || mz <= minZ || mz > maxZ) return;
        const ux = d[0] - a[0], uy = d[1] - a[1], uz = d[2] - a[2], vx = e[0] - c[0], vy = e[1] - c[1], vz = e[2] - c[2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const L = Math.hypot(nx, ny, nz);
        if (L < 1e-5) return;
        const flip = nx * to[0] + ny * to[1] + nz * to[2] < 0, s = (flip ? -1 : 1) / L;
        nx *= s; ny *= s; nz *= s;
        const flat = Math.abs(ny) > 0.6, side = Math.abs(nx) > Math.abs(nz);
        const v = [a, c, d, e].map(([x, y, z]) => this.b.v(x, y, z, nx, ny, nz, look.c, flat ? x : side ? z : x, flat ? z : y, look.type, look.rough ?? 0.85));
        if (flip) v.reverse();
        this.b.tri(v[0], v[1], v[2], solid); this.b.tri(v[0], v[2], v[3], solid);
    }

    /** The same, without what of it lies in the stairs. */
    earth(a: P3, c: P3, d: P3, e: P3, to: P3, look: Look) {
        const mx = (a[0] + c[0] + d[0] + e[0]) / 4, mz = (a[2] + c[2] + d[2] + e[2]) / 4;
        if (tunnelStairs(mx, mz).d > 6) { this.quad(a, c, d, e, to, look); return; }
        const mix = (p: P3, q: P3, k: number): P3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
        const dist = (p: P3, q: P3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        const n = Math.ceil(Math.max(dist(a, c), dist(e, d)) / 0.25), m = Math.ceil(Math.max(dist(a, e), dist(c, d)) / 0.25);
        const at = (i: number, j: number) => mix(mix(a, c, i / n), mix(e, d, i / n), j / m);
        // (as long pieces as there is room for)
        for (let j = 0; j < m; j++) for (let i = 0, from = -1; i <= n; i++) {
            const [x, , z] = i < n ? at(i + 0.5, j + 0.5) : [0, 0, 0], open = i === n || onStairs(x, z);
            if (!open && from < 0) from = i;
            if (open && from >= 0) { this.quad(at(from, j), at(i, j), at(i, j + 1), at(from, j + 1), to, look); from = -1; }
        }
    }

    /** A block on the ground plan `ring` (four corners in order), up to each corner's height. */
    block(ring: XZ[], y0: number, y1: number[], look: Look, below = false) {
        const cx = ring.reduce((s, p) => s + p[0], 0) / 4, cz = ring.reduce((s, p) => s + p[1], 0) / 4;
        ring.forEach((p, i) => {
            const j = (i + 1) % 4, q = ring[j], ex = q[0] - p[0], ez = q[1] - p[1], o = (p[0] - cx) * ez - (p[1] - cz) * ex >= 0 ? 1 : -1;
            this.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1[j], q[1]], [p[0], y1[i], p[1]], [ez * o, 0, -ex * o], look);
        });
        const top = ring.map((p, i): P3 => [p[0], y1[i], p[1]]);
        this.quad(top[0], top[1], top[2], top[3], [0, 1, 0], look);
        if (below) { const v = ring.map((p): P3 => [p[0], y0, p[1]]); this.quad(v[0], v[1], v[2], v[3], [0, -1, 0], look); }
    }
}

/** A part of the cross-section: from one place in it to another (metres north, height). */
type Edge = (x: number) => [u: number, y: number];
type Part = { a: Edge; b: Edge; look: Look; to: 'up' | 'down' | 'north' | 'south'; earth?: boolean; meets?: boolean; lands?: 0 | 1 };

const up = (a: Edge, b: Edge, look: Look, earth = false): Part => ({ a, b, look, to: 'up', earth });
const road: Part[] = [
    { ...up((x) => [south(x), tunnelFloor(x)], (x) => [low(x), tunnelFloor(x)], tones.asphalt), meets: true },
    { a: (x) => [low(x), tunnelFloor(x) - 0.05], b: (x) => [low(x), wallL(x)], look: tones.concrete, to: 'south' },
    up((x) => [low(x), wallL(x)], (x) => [low(x) + LOW, wallL(x)], tones.concrete),
];
const behind = (x: number) => Math.min(tunnelPath(x), wallL(x));
/** the grass between the low wall and the cycle path, which comes up to the ground where the path does */
const verge = (x: number) => { const k = Math.max(0, Math.min(1, (x - P + 6) / 5)); return behind(x) + (topN(P + 1) - behind(x)) * k * k * (3 - 2 * k); }, edge = (x: number) => Math.min(inner(x), low(x) + LOW + 0.9);
const path: Part[] = [
    { a: (x) => [low(x) + LOW, behind(x) - 0.05], b: (x) => [low(x) + LOW, wallL(x)], look: tones.concrete, to: 'north' },
    { a: (x) => [inner(x), behind(x) - 0.05], b: (x) => [inner(x), tunnelPath(x)], look: tones.concrete, to: 'south' },
    up((x) => [low(x) + LOW, behind(x)], (x) => [edge(x), verge(x)], tones.bank),
    up((x) => [edge(x), verge(x)], (x) => [inner(x), Math.max(verge(x), tunnelPath(x) - 0.05)], tones.bank),
    { a: (x) => [inner(x), tunnelPath(x) - 0.06], b: (x) => [inner(x), Math.max(verge(x), tunnelPath(x) - 0.05)], look: tones.bank, to: 'north' },
    up((x) => [inner(x), tunnelPath(x)], (x) => [north(x) - TILED, tunnelPath(x)], tones.path),
    up((x) => [north(x) - TILED, tunnelPath(x)], (x) => [north(x), tunnelPath(x)], tones.tiles),
];
const openS: Part[] = [
    { a: (x) => [south(x), tunnelFloor(x) - 0.05], b: (x) => [south(x), wallS(x)], look: tones.concrete, to: 'north' },
    up((x) => [south(x) - WALL, wallS(x)], (x) => [south(x), wallS(x)], tones.concrete),
    up((x) => [outS(x), topS(x)], (x) => [south(x) - WALL, wallS(x)], tones.bank, true),
    { ...up((x) => [outS(x) - 1, topS(x)], (x) => [outS(x), topS(x)], tones.bank, true), lands: 0 },
];
const openN: Part[] = [
    { a: (x) => [north(x), (hasPath(x) ? tunnelPath(x) : tunnelFloor(x)) - 0.05], b: (x) => [north(x), wallN(x)], look: tones.concrete, to: 'south', earth: true },
    up((x) => [north(x), wallN(x)], (x) => [north(x) + WALL, wallN(x)], tones.concrete, true),
    up((x) => [north(x) + WALL, wallN(x)], (x) => [outN(x), topN(x)], tones.bank, true),
    { ...up((x) => [outN(x), topN(x)], (x) => [outN(x) + 1, topN(x)], tones.bank, true), lands: 1 },
];
const inside: Part[] = [
    { a: (x) => [south(x), tunnelFloor(x) - 0.05], b: (x) => [south(x), T.ceiling + 0.4], look: tones.wall, to: 'north' },
    { a: (x) => [north(x), tunnelPath(x) - 0.05], b: (x) => [north(x), T.ceiling + 0.4], look: tones.wall, to: 'south' },
    { a: (x) => [south(x) - 0.4, T.ceiling], b: (x) => [north(x) + 0.4, T.ceiling], look: tones.dark, to: 'down' },
];

/** Where a part's edge is in the cross-section at x. */
function place(e: Edge, x: number): P3 {
    let at = x;
    for (let k = 0; k < 4; k++) at = lean(x, e(at)[0]);
    const [u, y] = e(at), p = tunnelPoint(at, u);
    return [p[0], y, p[1]];
}

function sweep(d: Draw, parts: Part[], from: number, to: number) {
    const n = Math.ceil((to - from) / STEP);
    for (const q of parts) {
        let was: [P3, P3] | null = null;
        for (let i = 0; i <= n; i++) {
            const x = from + ((to - from) * i) / n, is: [P3, P3] = [place(q.a, x), place(q.b, x)];
            // at its ends the street lies on the ground, as it goes on there (roads.ts)
            const k = q.meets ? Math.max(0, 1 - Math.min(x - X0, X1 - x) / 4) : 0;
            // the top of a bank goes on a little into the ground
            if (q.lands !== undefined) is[q.lands][1] = d.ground(is[q.lands][0], is[q.lands][2]) - 0.03;
            if (k) for (const p of is) p[1] += (d.ground(p[0], p[2]) + ROAD_LIFT - p[1]) * k;
            if (was) {
                const [tx, tz] = [is[0][0] - was[0][0], is[0][2] - was[0][2]];
                const facing: P3 = q.to === 'up' ? [0, 1, 0] : q.to === 'down' ? [0, -1, 0] : q.to === 'north' ? [tz, 0, -tx] : [-tz, 0, tx];
                d[q.earth ? 'earth' : 'quad'](was[0], is[0], is[1], was[1], facing, q.look);
            }
            was = is;
        }
    }
}

/** Closes what stands a little over the ground where it ends: the cycle path, the low walls. */
function ends(d: Draw) {
    const shut = (a: Edge, c: Edge, x: number, to: 1 | -1, look: Look) => {
        const [p, q] = [place(a, x), place(c, x)], { t } = tunnelLine(x);
        d.quad([p[0], p[1] - 0.5, p[2]], [q[0], q[1] - 0.5, q[2]], q, p, [t[0] * to, 0, t[1] * to], look);
    };
    for (const [x, to] of [[X0, -1], [P, 1]] as const) {
        for (const q of path.slice(2)) shut(q.a, q.b, x, to, q.look);
        shut((v) => [north(v), wallN(v)], (v) => [north(v) + WALL, wallN(v)], x, to, tones.concrete);
    }
    for (const [x, to] of [[X0, -1], [X1, 1]] as const) {
        shut((v) => [south(v) - WALL, wallS(v)], (v) => [south(v), wallS(v)], x, to, tones.concrete);
        shut((v) => [low(v), wallL(v)], (v) => [low(v) + LOW, wallL(v)], x, to, tones.concrete);
    }
}

/** A face of the tunnel: the beam over the openings, its cap, and the walls that hold the banks back beside it. */
function portal(d: Draw, at: (u: number) => number, out: 1 | -1) {
    const [a, c] = [(u: number) => tunnelPoint(at(u), u), south(at(-4.2))];
    const end = north(at(8.5)), A = a(c), B = a(end), [dx, dz] = T.portals.dir, n: XZ = [-dz * out, dx * out];   // n: out of the tunnel
    const on = (p: XZ, k: number, o: number): XZ => [p[0] + dx * k + n[0] * o, p[1] + dz * k + n[1] * o];
    const ring = (k0: number, k1: number, o0: number, o1: number, p = A, q = B): XZ[] => [on(p, k0, o0), on(q, k1, o0), on(q, k1, o1), on(p, k0, o1)];
    d.block(ring(-0.3, 0.3, -BEAM, 0), T.ceiling, Array(4).fill(T.cap - CAP), tones.concrete, true);
    d.block(ring(-0.4, 0.4, -BEAM, 0.16), T.cap - CAP, Array(4).fill(T.cap), tones.concrete, true);
    const foot = tunnelFloor(at(0)) - 0.6, lo = [topS(at(c)) + 0.12, topN(at(end)) + 0.12];
    d.block(ring(-WINGS, 0, -BEAM, 0, A, A), foot, [lo[0], T.cap - CAP, T.cap - CAP, lo[0]], tones.concrete);
    d.block(ring(0, WINGS, -BEAM, 0, B, B), foot, [T.cap - CAP, lo[1], lo[1], T.cap - CAP], tones.concrete);
}

function stairs(d: Draw) {
    for (const line of flights) {
        const dir = (i: number): XZ => { const [p, q] = [line[i], line[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / L, (q[1] - p[1]) / L]; };
        for (let i = 1; i + 1 < line.length; i++) {
            const [p, q] = [line[i], line[i + 1]], t = dir(i), L = Math.hypot(q[0] - p[0], q[1] - p[1]);
            const ring = (s0: number, s1: number, w = STAIR_W): XZ[] => [[s0, -1], [s1, -1], [s1, 1], [s0, 1]].map(([s, o]) => [p[0] + t[0] * s - t[1] * o * w, p[1] + t[1] * s + t[0] * o * w]);
            const turn = (k: number) => k > 1 && k + 1 < line.length && dir(k - 1)[0] * dir(k)[0] + dir(k - 1)[1] * dir(k)[1] < 0.9 ? STAIR_W : 0;
            if (q[2] - p[2] < 0.1) { d.block(ring(-turn(i), L + turn(i + 1)), p[2] - 0.6, Array(4).fill(p[2]), tones.concrete); continue; }
            const n = Math.round(L / TREAD);
            // the foot, up to the cycle path's tiles
            if (i === 1) { const r = ring(-0.6, 0.1); d.block(r, p[2] - 0.6, r.map((c) => tunnelPath(onTunnel(c[0], c[1]).x) - 0.03), tones.concrete); }
            for (let k = 0; k < n; k++) d.block(ring((L * k) / n, L), p[2] + ((q[2] - p[2]) * k) / n - 0.4, Array(4).fill(p[2] + ((q[2] - p[2]) * (k + 1)) / n), tones.concrete);
            // the top step reaches out to the ground
            if (i + 2 === line.length) d.block(ring(L, L + 1.3, STAIR_W + 0.25), q[2] - 1.6, Array(4).fill(q[2]), tones.concrete);
        }
        // a wall along either side, up to the ground it holds back
        for (const side of [-1, 1]) {
            const edge = (o: number) => line.slice(1).map((p, k): P3 => {
                const i = k + 1, a = dir(Math.max(1, i - 1)), c = dir(Math.min(line.length - 2, i)), m: XZ = [-a[1] - c[1], a[0] + c[0]], l = m[0] * -a[1] + m[1] * a[0];
                const back = k === 0 ? 0.2 : 0;   // from the face of the wall the stairs go up behind
                return [p[0] + (m[0] / l) * o * side - a[0] * back, p[2], p[1] + (m[1] / l) * o * side - a[1] * back];
            });
            const [near, far] = [edge(STAIR_W), edge(STAIR_W + 0.25)];
            for (let i = 0; i + 1 < near.length; i++) {
                const L = Math.hypot(near[i + 1][0] - near[i][0], near[i + 1][2] - near[i][2]), n = Math.max(1, Math.ceil(L / 0.6));
                const at = (l: P3[], k: number): P3 => [0, 1, 2].map((j) => l[i][j] + ((l[i + 1][j] - l[i][j]) * k) / n) as P3;
                const top = (p: P3, y: number): P3 => [p[0], y, p[2]], by = (p: P3) => { const { x, u } = onTunnel(p[0], p[2]); const y = groundBy(p[0], p[2]); return y + Math.max(0, d.ground(p[0], p[2]) - y) * Math.max(0, Math.min(1, (u - outN(x)) / 0.4 + 1)) + 0.08; }, high = (p: P3, q: P3) => Math.max(p[1] + 0.18, by(p), by(q));
                for (let k = 0; k < n; k++) {
                    const [a, c, e, f] = [at(near, k), at(near, k + 1), at(far, k + 1), at(far, k)], [y0, y1, yl] = [high(f, a), high(e, c), Math.min(a[1], c[1]) - 0.6];
                    const out: P3 = [f[0] - a[0], 0, f[2] - a[2]], into: P3 = [-out[0], 0, -out[2]], fwd: P3 = [c[0] - a[0], 0, c[2] - a[2]];
                    d.quad(top(a, yl), top(c, yl), top(c, y1), top(a, y0), into, tones.concrete);
                    d.quad(top(f, yl), top(e, yl), top(e, y1), top(f, y0), out, tones.concrete);
                    d.quad(top(a, y0), top(c, y1), top(e, y1), top(f, y0), [0, 1, 0], tones.concrete);
                    if (i === 0 && k === 0) d.quad(top(a, yl), top(f, yl), top(f, y0), top(a, y0), [-fwd[0], 0, -fwd[2]], tones.concrete);
                    if (i + 2 === near.length && k + 1 === n) d.quad(top(c, yl), top(e, yl), top(e, y1), top(c, y1), fwd, tones.concrete);
                }
            }
        }
    }
}

/** The footbridge's deck, on its abutments. */
function footbridge(d: Draw) {
    const { south: s, north: n, h } = T.bridge, L = Math.hypot(n[0] - s[0], n[1] - s[1]), t: XZ = [(n[0] - s[0]) / L, (n[1] - s[1]) / L];
    const at = (k: number, o: number): XZ => [s[0] + t[0] * k - t[1] * o, s[1] + t[1] * k + t[0] * o], y = (k: number) => h[0] + (h[1] - h[0]) * (k / L);
    const N = 10;
    for (let i = 0; i < N; i++) {
        const [a, c] = [(L * i) / N, (L * (i + 1)) / N], P = (k: number, o: number, dy: number): P3 => { const p = at(k, o); return [p[0], y(k) + dy, p[1]]; };
        d.quad(P(a, -1.2, 0), P(c, -1.2, 0), P(c, 1.2, 0), P(a, 1.2, 0), [0, 1, 0], tones.path);
        d.quad(P(a, -1.2, -0.3), P(c, -1.2, -0.3), P(c, 1.2, -0.3), P(a, 1.2, -0.3), [0, -1, 0], tones.dark);
        for (const o of [-1.2, 1.2]) d.quad(P(a, o, -0.3), P(c, o, -0.3), P(c, o, 0), P(a, o, 0), [-t[1] * o, 0, t[0] * o], tones.steel);
    }
    for (const [k, out] of [[0, -1], [L, 1]] as const) {
        const a = at(k, -1.6), c = at(k, 1.6), e = at(k + out * 1, 1.6), f = at(k + out * 1, -1.6);
        d.block([a, c, e, f], y(k) - 2, Array(4).fill(y(k) - 0.01), tones.concrete);
    }
}

/** The tunnel's part of a tile; gives where its ground is cut away. */
export function buildUnderpass(t: GenTile, b: SurfaceBuilder): Cut[] {
    if (!bounds(t.bounds)) return [];
    const d = new Draw(t, b);
    sweep(d, [...road, ...path, ...openS, ...openN], X0, W0);
    sweep(d, [...road, ...path, ...inside], W0, E0);
    sweep(d, [...road, ...openS], E0, X1);
    sweep(d, [...path, ...openN], E0, P);
    sweep(d, openN, P + 0.02, X1);
    sweep(d, path.slice(2, 4), P, P + 0.8);   // (the grass on into the ground)
    ends(d);
    portal(d, west, -1);
    portal(d, east, 1);
    stairs(d);
    footbridge(d);

    const cuts: Cut[] = [];
    const cut = (a: XZ, c: XZ, hw: number) => {
        const { minX, maxX, minZ, maxZ } = t.bounds, pad = hw + 1;
        if (Math.max(a[0], c[0]) > minX - pad && Math.min(a[0], c[0]) < maxX + pad && Math.max(a[1], c[1]) > minZ - pad && Math.min(a[1], c[1]) < maxZ + pad) cuts.push({ a, b: c, hw });
    };
    const across = (x: number, hw = CUT) => {
        // (not into the ground the cycle path has come up to)
        const n = Math.abs(x - P) < hw ? P + 1 : x;
        const [a, c] = [place((v) => [outS(v) - PAST + hw, 0], x), place((v) => [outN(n === x ? v : n) + PAST - hw, 0], x)];
        cut([a[0], a[2]], [c[0], c[2]], hw);
    };
    // the faces lean 33° off the street's way
    for (let x = W0 - (CUT - 0.5) / 0.837; x > X0 + CUT; x -= EVERY) across(x);
    for (let x = E0 + (CUT - 0.5) / 0.837; x < X1 - CUT; x += EVERY) across(x);
    for (const [off, hw] of [[2.2, 1], [1.05, 1], [0.55, 0.5]]) across(P - off, hw);
    for (const line of flights) for (let i = 1; i + 1 < line.length; i++) {
        const [p, q] = [line[i], line[i + 1]], last = i + 2 === line.length, L = Math.hypot(q[0] - p[0], q[1] - p[1]), k = last ? 1 - 0.4 / L : 1;
        cut([p[0], p[1]], [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], STAIR_W + 0.24);
        // where they turn, out into the corner
        if (i > 1) {
            const o = line[i - 1], M = Math.hypot(p[0] - o[0], p[1] - o[1]), x = (p[0] - o[0]) / M - (q[0] - p[0]) / L, z = (p[1] - o[1]) / M - (q[1] - p[1]) / L;
            if (Math.hypot(x, z) > 1) cut([p[0] + x * 0.45, p[1] + z * 0.45], [p[0] + x * 0.76, p[1] + z * 0.76], 0.4);
        }
    }
    return cuts;
}

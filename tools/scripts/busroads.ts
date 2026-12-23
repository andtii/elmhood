// The buses' paths on the roads: takes the timetable busgtfs.ts makes, whose shapes are the GTFS
// feed's (rough: straight cuts, through the terminal, out to each stop's post and back), and lays
// each on the town's road network instead. Pure (no files); `pnpm buses` (buses.ts) runs it.
// Tested in busroads.test.ts, which also checks the committed town/buses.json.
//
// 1. Matching: the sequence of roads and directions that follows the feed's shape best, with the
//    roads' one-way rules and no U-turns (a hidden Markov model over points along the shape). At
//    the bus terminal it must run through the trip's bay (bus-terminal.ts).
// 2. The reference: each road's lane, on the right of its middle line, as the cars' lanes are
//    (packages/traffic/src/graph.ts); along the kerb at a stop.
// 3. The path: the reference bent so that a bus can drive it. No tighter than MIN_R, on the
//    asphalt (`depth`: how far inside the kerb), as near the lane as those two allow.
import type { BusShape, BusTimetable, BusTrip } from '../../packages/protocol/src/buses.ts';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { STOP_ALONG } from './busgtfs.ts';
import { BAYS, DRIVES, INSTEAD, NO_TURN, ONLY_NORTH, REPLACED, STATION, TURNS } from './bus-terminal.ts';

export type XZ = [number, number];

/** The radius (m) paths are bent to: a 12 m bus turns its front corner on about 12 m with this. */
export const MIN_R = 9.5;
/** Half a bus's width, and the room it keeps to the kerb while driving (m). */
export const HALF_BUS = 1.28, KERB_ROOM = 0.25;
/** The path runs this far on before its first call and after its last one (m): buses queue there. */
export const RUN_IN = 45, RUN_OUT = 12;

export type RoadsFile = {
    nodes: { id: string; x: number; z: number }[];
    edges: { id: string; from: string; to: string; kind: string; drivable: boolean; oneway: boolean; lanes: number; width: number; roundabout?: boolean; pts: number[][] }[];
};

/** Metres inside the asphalt's edge at a point (negative: off it), or null where the map ends. */
export type Depth = (x: number, z: number) => number | null;

// ---------------------------------------------------------------- polylines

export type Poly = { pts: XZ[]; cum: number[]; len: number };
const dist = (a: XZ, b: XZ) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp = (a: XZ, b: XZ, u: number): XZ => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];

export function poly(pts: XZ[]): Poly {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
    return { pts, cum, len: cum[cum.length - 1] };
}

export function at(p: Poly, s: number): XZ {
    s = Math.max(0, Math.min(p.len, s));
    let lo = 0, hi = p.pts.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p.cum[m] <= s) lo = m; else hi = m; }
    const L = p.cum[hi] - p.cum[lo];
    return lerp(p.pts[lo], p.pts[hi], L > 0 ? (s - p.cum[lo]) / L : 0);
}

/** Nearest place on a polyline to q, between s0 and s1 along it. */
export function nearest(p: Poly, q: XZ, s0 = -Infinity, s1 = Infinity): { s: number; d: number } {
    let best = { s: 0, d: Infinity };
    let first = 1;
    for (let hi = p.pts.length - 1; s0 > 0 && first < hi;) { const m = (first + hi) >> 1; if (p.cum[m] < s0) first = m + 1; else hi = m; }
    for (let i = first; i < p.pts.length && p.cum[i - 1] <= s1; i++) {
        const a = p.pts[i - 1], b = p.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz, L = Math.sqrt(L2);
        if (!L) continue;
        const u = Math.max(0, (s0 - p.cum[i - 1]) / L, Math.min(1, (s1 - p.cum[i - 1]) / L, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / L2));
        const s = p.cum[i - 1] + u * L;
        const d = Math.hypot(q[0] - a[0] - u * dx, q[1] - a[1] - u * dz);
        if (d < best.d) best = { s, d };
    }
    return best;
}

/** A polyline moved `off` metres to its right (x east, z south), mitred. */
function offsetRight(pts: XZ[], off: number): XZ[] {
    const dir = (a: XZ, b: XZ): XZ => { const l = dist(a, b) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    return pts.map((p, i) => {
        const a = i > 0 ? dir(pts[i - 1], p) : dir(p, pts[i + 1]), b = i + 1 < pts.length ? dir(p, pts[i + 1]) : a;
        let nx = -a[1] - b[1], nz = a[0] + b[0];
        const l = Math.hypot(nx, nz) || 1;
        nx /= l; nz /= l;
        const cos = Math.max(0.5, nx * -a[1] + nz * a[0]);
        return [p[0] + (nx * off) / cos, p[1] + (nz * off) / cos];
    });
}

/** The part of a polyline from s0 to s1. */
function part(p: Poly, s0: number, s1: number): XZ[] {
    const out: XZ[] = [at(p, s0)];
    for (let i = 0; i < p.pts.length; i++) if (p.cum[i] > s0 + 0.01 && p.cum[i] < s1 - 0.01) out.push(p.pts[i]);
    out.push(at(p, s1));
    return out;
}

function resample(pts: XZ[], step: number): XZ[] {
    const p = poly(pts), n = Math.max(1, Math.round(p.len / step));
    return Array.from({ length: n + 1 }, (_, i) => at(p, (p.len * i) / n));
}

// ---------------------------------------------------------------- the network

/** A road driven one way. */
export type Drive = {
    from: string; to: string;
    id: string;
    line: Poly;                // the road's middle line, the way it is driven
    box: [number, number, number, number];
    off: number;               // the lane's distance right of it
    rev: number;               // the same road the other way (-1: one way)
    service: boolean;
    terminal: boolean;
};

export type Net = { drives: Drive[]; out: Map<string, number[]>; noTurn?: Set<string> };

/** What a town of the region says of its buses' roads (tools/scripts/bus-towns/<key>.ts). */
export type TownRoads = {
    /** roads no bus takes (a car park's aisle beside the bus lane) */
    avoid?: string[];
    /** turns no bus makes: from one road onto another where they meet ("<from id>><to id>") */
    noTurns?: string[];
    /** yards a bus turns in that are paved far wider than the one road OSM maps through them: its path
     *  there keeps off no kerb (the asphalt as drawn would hold it to tighter turns than it makes), and
     *  busroads.test.ts counts no turn share in them and no wheel over the drawn kerb; the hard limit holds */
    yards?: { x: number; z: number; r: number; what: string }[];
    /** stops ("<name> <code>") where the bus stands at a side road's mouth: no kerb on its right to measure */
    mouths?: string[];
};

/** What a town of the region says of its buses' roads (tools/scripts/bus-towns/<key>.ts), if anything. */
export async function townRoads(key: string): Promise<TownRoads> {
    const f = join(import.meta.dirname, 'bus-towns', `${key}.ts`);
    return key && existsSync(f) ? ((await import(f)) as { town: TownRoads }).town : {};
}

const ROADS = new Set(['motorway', 'trunk', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link',
    'unclassified', 'residential', 'road', 'living_street', 'service']);

/** `home`: Älmhult's, with its bus terminal's drives (bus-terminal.ts); a town of the region's has none,
 *  but may have roads no bus takes and turns none makes (`town`). */
export function network(roads: RoadsFile, home = true, town: TownRoads = {}): Net {
    const avoid = new Set(town.avoid ?? []);
    const drives: Drive[] = [], out = new Map<string, number[]>();
    const add = (b: Omit<Drive, 'box'>) => {
        const xs = b.line.pts.map((p) => p[0]), zs = b.line.pts.map((p) => p[1]);
        const d: Drive = { ...b, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
        const l = out.get(d.from); if (l) l.push(drives.length); else out.set(d.from, [drives.length]); drives.push(d);
    };
    for (const e of roads.edges) {
        if (!e.drivable || !ROADS.has(e.kind) || e.pts.length < 2 || (home && REPLACED.has(e.id.split(':')[0])) || avoid.has(e.id)) continue;
        const pts = e.pts as XZ[], service = e.kind === 'service', lanes = Math.max(1, e.lanes), w = e.width || lanes * 3.25;
        // as the traffic's lanes (graph.ts); a service road's one lane runs down its middle
        let off = 0;
        if (!service && !e.oneway) off = lanes >= 4 ? w / 2 - w / (2 * lanes) : Math.max(1.4, w / 4);
        else if (!service && lanes >= 2) off = w / 2 - w / (2 * lanes);
        const base = { id: e.id, off, service, terminal: false };
        const k = drives.length;
        add({ ...base, from: e.from, to: e.to, line: poly(pts), rev: e.oneway ? -1 : k + 1 });
        if (!e.oneway) add({ ...base, from: e.to, to: e.from, line: poly([...pts].reverse()), rev: k });
    }
    if (home) for (const d of DRIVES) add({ from: d.from, to: d.to, id: `terminal:${d.from}>${d.to}`, line: poly(d.pts), off: 0, rev: -1, service: false, terminal: true });
    return { drives, out, noTurn: new Set(town.noTurns ?? []) };
}

const headingAt = (p: Poly, s: number): XZ => {
    const a = at(p, s - 0.5), b = at(p, s + 0.5), l = dist(a, b) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

// ---------------------------------------------------------------- matching

/** A point the path should pass; `bay`: it must run through that bay of the terminal. `call`: a stop's. */
export type Sample = { p: XZ; bay?: string; call?: number };
/** The roads, and where the calls came out: on which step of the route, and how far along that road. */
export type Match = { route: number[]; calls: { step: number; s: number }[] };

const NEAR = 30;               // m: roads this far from a point of the shape may be what it follows
const SIGMA = 5;               // m: how far off the road the feed's points usually are
const BETA = 4;                // m: how much longer or shorter the road between two points may well be
const BACK = 15;               // m: a shape's small step backwards (out to a stop's post and back)

type Cand = { d: number; s: number; cost: number };

/** The roads reachable from the end of one, with the way there, up to `max` m. */
function reach(net: Net, from: number, max: number): Map<number, { d: number; prev: number }> {
    const best = new Map<number, { d: number; prev: number }>();
    const queue: { k: number; d: number; prev: number }[] = [{ k: from, d: -net.drives[from].line.len, prev: -1 }];
    const done = new Set<number>();
    while (queue.length) {
        let bi = 0;
        for (let i = 1; i < queue.length; i++) if (queue[i].d < queue[bi].d) bi = i;
        const { k, d } = queue.splice(bi, 1)[0];
        const first = k === from && !best.size && !done.size;
        if (!first && done.has(k)) continue;
        if (!first) done.add(k);
        const D = net.drives[k], end = d + D.line.len;
        if (end > max) continue;
        for (const n of net.out.get(D.to) ?? []) {
            if (n === D.rev || done.has(n) || barred(D, net.drives[n]) || net.noTurn?.has(`${D.id}>${net.drives[n].id}`)) continue;
            // a corner no bus takes
            const a = headingAt(D.line, D.line.len), b = headingAt(net.drives[n].line, 0), cos = a[0] * b[0] + a[1] * b[1];
            if (cos < -0.85 && !D.terminal) continue;
            const nd = end + (net.drives[n].service ? 8 + net.drives[n].line.len : 0) + (!first && D.terminal && BAYS[D.to] ? 40 : 0) + (cos < -0.3 ? 15 : 0);
            const was = best.get(n);
            if (was && was.d <= nd) continue;
            best.set(n, { d: nd, prev: k });
            queue.push({ k: n, d: nd, prev: k });
        }
    }
    return best;
}

/** Turns between the terminal and Knutsgatan no bus can make. */
const barred = (a: Drive, b: Drive) => a.terminal !== b.terminal && a.to === NO_TURN.at && (a.id === NO_TURN.road || b.id === NO_TURN.road);

export function match(net: Net, all: Sample[]): Match {
    const samples = [...all], call = (q: Sample) => q.call !== undefined;
    const bayCands = (c: string): Cand[] => net.drives.flatMap((D, k) => {
        const n = nearest(D.line, [BAYS[c].x, BAYS[c].z]);
        // a bay is the end of the drives into it: stood at there, left along any drive from it
        return D.terminal && D.to === c && n.d < 0.1 ? [{ d: k, s: D.line.len, cost: 0 }] : [];
    });
    const cands: Cand[][] = samples.map((q) => {
        if (q.bay) return bayCands(q.bay);
        const out: Cand[] = [];
        net.drives.forEach((D, k) => {
            const [x0, z0, x1, z1] = D.box;
            if (D.terminal || q.p[0] < x0 - NEAR || q.p[0] > x1 + NEAR || q.p[1] < z0 - NEAR || q.p[1] > z1 + NEAR) return;
            const n = nearest(D.line, q.p);
            if (n.d > NEAR) return;
            const x = n.d / (q.call === undefined ? SIGMA : 2 * SIGMA);
            out.push({ d: k, s: n.s, cost: x * x + (D.service ? 1.5 : 0) });
        });
        return out.sort((a, b) => a.cost - b.cost).slice(0, 14);
    });
    const trees = new Map<string, Map<number, { d: number; prev: number }>>();
    const tree = (k: number, max: number) => {
        const key = `${k}|${max}`;
        let t = trees.get(key);
        if (!t) trees.set(key, t = reach(net, k, max));
        return t;
    };
    let cost = cands[0].map((c) => c.cost);
    const back: number[][] = [[]], maxes = [0];
    for (let i = 1; i < samples.length; i++) {
        const crow = dist(samples[i - 1].p, samples[i].p), jump = !!samples[i].bay || !!samples[i - 1].bay;
        let max = jump ? 1500 : crow * 3 + 150;
        let bk: number[] = [];
        const step = (max: number) => cands[i].map((c, j) => {
            let best = Infinity;
            bk[j] = -1;
            for (let h = 0; h < cands[i - 1].length; h++) {
                if (!Number.isFinite(cost[h])) continue;
                const b = cands[i - 1][h];
                let way = Infinity;
                if (b.d === c.d && c.s >= b.s - BACK) way = Math.max(0, c.s - b.s);
                else {
                    const r = tree(b.d, Math.ceil(max / 50) * 50).get(c.d);
                    if (r) way = r.d + net.drives[b.d].line.len - b.s + c.s;
                }
                if (way > max + 40) continue;
                const v = cost[h] + c.cost + (jump ? way / 10 : Math.abs(way - crow) / BETA);
                if (v < best - 1e-6) { best = v; bk[j] = h; }
            }
            return best;
        });
        let nc = step(max);
        // where the roads don't go as the feed does (a street one-way since), the feed's points there
        // are let go; before a stop, the way round is taken however long it is
        if (!nc.some(Number.isFinite) && i + 1 < samples.length && samples[i].call === undefined) {
            samples.splice(i, 1); cands.splice(i, 1); i--;
            continue;
        }
        if (!nc.some(Number.isFinite)) { max = 2500; bk = []; nc = step(max); }
        maxes.push(max);
        if (!nc.some(Number.isFinite)) throw new Error(`busroads: no way by road from ${samples[i - 1].p} to ${samples[i].p}`);
        cost = nc; back.push(bk);
    }
    // the best chain, then the roads along it
    const pick: number[] = new Array(samples.length);
    pick[samples.length - 1] = cost.indexOf(Math.min(...cost));
    for (let i = samples.length - 1; i > 0; i--) pick[i - 1] = back[i][pick[i]];
    const first = cands[0][pick[0]], route = [first.d], where = [{ step: 0, s: first.s }];
    for (let i = 1; i < samples.length; i++) {
        const b = cands[i - 1][pick[i - 1]], c = cands[i][pick[i]];
        if (!(b.d === c.d && c.s >= b.s - BACK)) {
            const t = tree(b.d, Math.ceil(maxes[i] / 50) * 50);
            const way: number[] = [];
            for (let k = c.d; ;) { way.push(k); const p = t.get(k)!.prev; if (p === b.d) break; k = p; }
            route.push(...way.reverse());
        }
        where.push({ step: route.length - 1, s: c.s });
    }
    return { route, calls: where.filter((_, i) => call(samples[i])) };
}

// ---------------------------------------------------------------- the reference line

type Ref = { pts: XZ[]; s: number[] };         // s: of each asked-for place along it

/** The lanes of a route as one line, cut where it starts and ends; places (step, s) on it as distances. */
export function reference(net: Net, route: number[], from: number, to: number, places: { step: number; s: number }[]): Ref {
    const pts: XZ[] = [], first: number[] = [], t0s: number[] = [], lanes: Poly[] = [];
    route.forEach((k, i) => {
        const D = net.drives[k];
        // back from a corner, as the traffic's lanes are
        const corner = (a: number, b: number) => {
            const A = net.drives[a], B = net.drives[b];
            if (A.terminal && B.terminal) return 0;
            const p = headingAt(A.line, A.line.len), q = headingAt(B.line, 0);
            return p[0] * q[0] + p[1] * q[1] < 0.94 ? 5 : 0;
        };
        const lane = poly(offsetRight(D.line.pts, D.off));
        const t0 = i > 0 ? Math.min(corner(route[i - 1], k), lane.len * 0.35) : Math.min(from, lane.len);
        const t1 = i + 1 < route.length ? Math.min(corner(k, route[i + 1]), lane.len * 0.35) : Math.max(0, lane.len - to);
        first.push(Math.max(0, pts.length - 1)); t0s.push(t0); lanes.push(lane);
        for (const p of part(lane, t0, Math.max(t0 + 0.05, lane.len - t1))) if (!pts.length || dist(pts[pts.length - 1], p) > 0.05) pts.push(p);
    });
    const whole = poly(pts);
    const s = places.map(({ step, s }) => {
        const D = net.drives[route[step]], q = at(lanes[step], (s / D.line.len) * lanes[step].len);
        const a = whole.cum[Math.min(first[step], pts.length - 1)], b = step + 1 < first.length ? whole.cum[Math.min(first[step + 1], pts.length - 1)] : whole.len;
        return nearest(whole, q, a - 8, b + 8).s;
    });
    return { pts, s };
}

/** Goes on before the first road and after the last, straight on: so a bus has road behind and before it. */
function lengthen(net: Net, route: number[], at: { step: number; s: number }[]): { route: number[]; at: { step: number; s: number }[]; from: number; to: number } {
    const r = [...route], bits: number[] = [];
    let behind = at[0].s;
    for (let guard = 0; behind < RUN_IN && guard < 8; guard++) {
        const k = r[0], D = net.drives[k], h = headingAt(D.line, 0);
        let best = -1, bc = 0.2;
        net.drives.forEach((E, j) => {
            if (E.to !== D.from || j === D.rev) return;
            const g = headingAt(E.line, E.line.len), cos = g[0] * h[0] + g[1] * h[1] - (E.terminal === D.terminal ? 0 : 0.1);
            if (cos > bc) { bc = cos; best = j; }
        });
        if (best < 0) break;
        r.unshift(best); bits.push(best);
        behind += net.drives[best].line.len;
    }
    const last = at[at.length - 1];
    const places = at.map((p) => ({ step: p.step + bits.length, s: p.s }));
    let ahead = net.drives[r[r.length - 1]].line.len - last.s;
    for (let guard = 0; ahead < RUN_OUT && guard < 8; guard++) {
        const D = net.drives[r[r.length - 1]], h = headingAt(D.line, D.line.len);
        let best = -1, bc = 0.2;
        for (const j of net.out.get(D.to) ?? []) {
            if (j === D.rev) continue;
            const g = headingAt(net.drives[j].line, 0), cos = g[0] * h[0] + g[1] * h[1];
            if (cos > bc) { bc = cos; best = j; }
        }
        if (best < 0) break;
        r.push(best);
        ahead += net.drives[best].line.len;
    }
    const L = net.drives[r[r.length - 1]].line.len;
    return { route: r, at: places, from: Math.max(0, behind - RUN_IN), to: Math.max(1, L - Math.max(0, ahead - RUN_OUT)) };
}

// ---------------------------------------------------------------- bending

/** What the bent path gives up most unwillingly, first to last: the turning circle, the asphalt, an even bend, the lane
 *  (held more firmly beyond the map, `out`, where no asphalt is drawn to keep to). */
const W = { turn: 2e5, kerb: 25, even: 60, step: 200, lane: 0.03, out: 1, stop: 6 };
/** Beyond this far from its lane (m) a path pays no more per metre than up to there: a turn may swing out. */
const SWING = 0.4;

/**
 * The reference bent so that a bus can drive it: the line that is cheapest by the weights above,
 * found by solving for all its points at once, again and again (Gauss-Newton; the points are a
 * metre apart and each equation has at most four neighbours in it, so the matrix is a narrow band).
 * `stops`: places (m along it) where it keeps to the line.
 */
export function bend(ref: XZ[], depth: Depth, stops: number[]): XZ[] {
    // first free to grow shorter (a line held to its first length buckles where its lanes jog),
    // then held to a metre a step, without which the points would bunch up in the bends
    const n = Math.max(1, Math.round(poly(ref).len)), L = poly(ref).len;
    const loose = pass(resample(ref, 1), Array.from({ length: n + 1 }, (_, i) => (i * L) / n), ref, depth, stops, true);
    const was = poly(loose.P), P = resample(loose.P, 1);
    let k = 0;
    const s = P.map((_, i) => {
        const d = (was.len * i) / (P.length - 1);
        while (k < loose.s.length - 2 && was.cum[k + 1] < d) k++;
        return loose.s[k] + (loose.s[k + 1] - loose.s[k]) * Math.min(1, (d - was.cum[k]) / (was.cum[k + 1] - was.cum[k]));
    });
    return pass(P, s, ref, depth, stops, false).P;
}

/** bend(), in pieces where `regionOf` changes along `ref` (none: whole). The pieces meet at their ends, which bend holds. */
function bendIn(ref: XZ[], depth: Depth, stops: number[], regionOf?: (p: XZ) => number): XZ[] {
    if (!regionOf) return bend(ref, depth, stops);
    const line = poly(ref), out: XZ[] = [];
    let from = 0, r = regionOf(ref[0]);
    const piece = (a: number, b: number) => {
        const pts = ref.slice(a, b + 1), s0 = line.cum[a], s1 = line.cum[b];
        const P = bend(pts, depth, stops.filter((v) => v >= s0 && v <= s1).map((v) => v - s0));
        out.push(...(out.length ? P.slice(1) : P));
    };
    for (let i = 1; i < ref.length; i++) {
        const q = regionOf(ref[i]);
        if (q === r) continue;
        if (i - from >= 2) { piece(from, i); from = i; }
        r = q;
    }
    piece(from, ref.length - 1);
    return out;
}

/** `s`: how far along the reference each point of P belongs. */
function pass(P: XZ[], s: number[], ref: XZ[], depth: Depth, stops: number[], free: boolean): { P: XZ[]; s: number[] } {
    const line = poly(ref), n = P.length, want = HALF_BUS + KERB_ROOM, step = poly(P).len / (n - 1), kMax = (step * step) / MIN_R;
    s = [...s];
    const hold = s.map((v) => stops.some((q) => v > q - 13 && v < q + 4));
    const N = 2 * n, B = 8;                               // unknowns x0 z0 x1 z1 ..., and the band: M[i * B + (i - j)]
    const M = new Float64Array(N * B), y = new Float64Array(N);
    /** Adds w (Σ c·x - v)². */
    const eq = (w: number, at: number[], c: number[], v: number) => {
        for (let a = 0; a < at.length; a++) {
            y[at[a]] += w * c[a] * v;
            for (let b = 0; b < at.length; b++) if (at[b] <= at[a]) M[at[a] * B + at[a] - at[b]] += w * c[a] * c[b];
        }
    };
    for (let it = 0; it < 150; it++) {
        M.fill(0); y.fill(0);
        // how much each point clings to where it is: more and more, so that they come to rest
        const stay = 0.02 * 1.12 ** Math.max(0, it - 20);
        for (let i = 0; i < n; i++) {
            const X = 2 * i, Z = X + 1, [x, z] = P[i];
            const g = nearest(line, P[i], s[i] - 6, s[i] + 6), q = at(line, g.s), h = headingAt(line, g.s);
            s[i] += (g.s - s[i]) * 0.3;
            const far = Math.abs((x - q[0]) * -h[1] + (z - q[1]) * h[0]);
            // beyond the map (no asphalt drawn: between the towns) nothing calls the path off its lane but a turn
            const d = depth(x, z), e = 0.5;
            const w = i === 0 || i === n - 1 ? 1e3 : hold[i] ? W.stop : (d === null ? W.out : W.lane) * Math.min(1, SWING / (far || 1));
            eq(w, [X, Z], [-h[1], h[0]], q[0] * -h[1] + q[1] * h[0]);
            // where it is now, loosely (along the line too, or the points would bunch up)
            eq(stay, [X], [1], x); eq(stay, [Z], [1], z);
            if (i === 0 || i === n - 1) { eq(1e3, [X], [1], x); eq(1e3, [Z], [1], z); }
            // and a step from the one before it, or half way between its neighbours
            if (free && i > 0 && i < n - 1) { const l = dist(P[i - 1], P[i + 1]) || 1, u = (P[i + 1][0] - P[i - 1][0]) / l, v = (P[i + 1][1] - P[i - 1][1]) / l; eq(W.step, [X - 2, Z - 2, X, Z, X + 2, Z + 2], [u, v, -2 * u, -2 * v, u, v], 0); }
            if (!free && i > 0) { const l = dist(P[i - 1], P[i]) || 1, u = (x - P[i - 1][0]) / l, v = (z - P[i - 1][1]) / l; eq(W.step, [X, Z, X - 2, Z - 2], [u, v, -u, -v], step); }
            if (d !== null && d < want) {
                const gx = (depth(x + e, z) ?? d) - (depth(x - e, z) ?? d), gz = (depth(x, z + e) ?? d) - (depth(x, z - e) ?? d), l = Math.hypot(gx, gz);
                if (l > 1e-3) eq(W.kerb, [X, Z], [gx / l, gz / l], (x * gx + z * gz) / l + Math.min(0.5, want - d));
            }
            if (i > 0 && i < n - 1) {
                const dx = P[i - 1][0] - 2 * x + P[i + 1][0], dz = P[i - 1][1] - 2 * z + P[i + 1][1], k = Math.hypot(dx, dz);
                if (k > kMax) { const u = dx / k, v = dz / k; eq(W.turn, [X - 2, Z - 2, X, Z, X + 2, Z + 2], [u, v, -2 * u, -2 * v, u, v], kMax); }
            }
            if (i > 0 && i < n - 2) for (const o of [X, Z]) eq(W.even, [o - 2, o, o + 2, o + 4], [-1, 3, -3, 1], 0);
        }
        // banded Cholesky, then the two substitutions
        for (let i = 0; i < N; i++) for (let j = Math.max(0, i - B + 1); j <= i; j++) {
            let v = M[i * B + i - j];
            for (let k = Math.max(0, i - B + 1); k < j; k++) v -= M[i * B + i - k] * M[j * B + j - k];
            M[i * B + i - j] = i === j ? Math.sqrt(Math.max(v, 1e-12)) : v / M[j * B];
        }
        for (let i = 0; i < N; i++) { let v = y[i]; for (let k = Math.max(0, i - B + 1); k < i; k++) v -= M[i * B + i - k] * y[k]; y[i] = v / M[i * B]; }
        for (let i = N - 1; i >= 0; i--) { let v = y[i]; for (let k = i + 1; k < Math.min(N, i + B); k++) v -= M[k * B + k - i] * y[k]; y[i] = v / M[i * B]; }
        let most = 0;
        P = P.map((p, i): XZ => {
            const dx = y[2 * i] - p[0], dz = y[2 * i + 1] - p[1], l = Math.hypot(dx, dz), f = l > 0.8 ? 0.8 / l : 1;
            most = Math.max(most, l);
            return [p[0] + dx * f, p[1] + dz * f];
        });
        if (most < 0.015) break;
    }
    return { P, s };
}

/** Douglas-Peucker. */
export function thin(pts: XZ[], tol: number): XZ[] {
    const keep = new Uint8Array(pts.length);
    keep[0] = keep[pts.length - 1] = 1;
    const stack: [number, number][] = [[0, pts.length - 1]];
    while (stack.length) {
        const [a, b] = stack.pop()!, L = dist(pts[a], pts[b]);
        let worst = -1, wd = tol;
        for (let i = a + 1; i < b; i++) {
            const d = L > 1e-6 ? Math.abs((pts[i][0] - pts[a][0]) * (pts[b][1] - pts[a][1]) - (pts[i][1] - pts[a][1]) * (pts[b][0] - pts[a][0])) / L : dist(pts[a], pts[i]);
            if (d > wd) { wd = d; worst = i; }
        }
        if (worst >= 0) { keep[worst] = 1; stack.push([a, worst], [worst, b]); }
    }
    return pts.filter((_, i) => keep[i]);
}

// ---------------------------------------------------------------- the timetable

/** The bay a call at the terminal is made in (undefined: not at the terminal, or at A, a stop on Knutsgatan). */
function bayOf(tt: BusTimetable, trip: BusTrip, k: number, home = true): string | undefined {
    if (!home) return undefined;
    const stop = tt.stops[trip.c[4 * k]];
    if (stop && TURNS[stop.name]) return TURNS[stop.name];
    if (!stop || stop.name !== STATION) return undefined;
    // a bus ending at A from the south would stand on the wrong side of Knutsgatan
    if (stop.code === 'A') {
        const p = tt.shapes[trip.sh].pts, n = p.length;
        return k > 0 && k === trip.c.length / 4 - 1 && p[n - 1] < p[n - 5] ? INSTEAD.A : undefined;
    }
    const code = INSTEAD[stop.code] ?? stop.code;
    return BAYS[code] ? code : undefined;
}

/** One path: the GTFS shape's points with the trip's calls along it. */
export function samplesOf(tt: BusTimetable, trip: BusTrip, home = true): Sample[] {
    const flat = tt.shapes[trip.sh].pts, raw = poly(Array.from({ length: flat.length / 2 }, (_, i): XZ => [flat[2 * i], flat[2 * i + 1]]));
    const calls = Array.from({ length: trip.c.length / 4 }, (_, k) => ({ stop: trip.c[4 * k], s: trip.c[4 * k + 3], k }));
    const list: (Sample & { s: number })[] = [];
    const n = Math.max(2, Math.round(raw.len / 12));
    const s0 = calls[0].s, s1 = calls[calls.length - 1].s;
    for (let i = 0; i <= n; i++) { const s = (raw.len * i) / n; if (s > s0 + 6 && s < s1 - 6) list.push({ p: at(raw, s), s }); }
    for (const c of calls) {
        const bay = bayOf(tt, trip, c.k, home);
        // in a town of the region the call is aimed at the stop's sign (or the stop) where the feed's
        // rough line passes 8..60 m from it: a stop in a station's car park is then driven into
        const st = c.stop >= 0 ? tt.stops[c.stop] : undefined, sign: XZ | null = st ? (st.pole.length === 3 ? [st.pole[0], st.pole[1]] : [st.x, st.z]) : null;
        const off = sign ? dist(sign, at(raw, c.s)) : 0;
        const p = bay ? [BAYS[bay].x, BAYS[bay].z] as XZ : !home && sign && off > 8 && off < 60 ? sign : at(raw, c.s);
        list.push({ p, s: c.s, bay, call: c.k });
    }
    list.sort((a, b) => a.s - b.s || (a.call ?? -1) - (b.call ?? -1));
    // within the terminal the feed's line says nothing: the bay decides
    const bays = calls.filter((c) => bayOf(tt, trip, c.k, home));
    return list.filter((q) => q.call !== undefined || !bays.some((b) => {
        const bay = bayOf(tt, trip, b.k, home)!, c: XZ = tt.stops[b.stop].name === STATION ? [50, 32] : [BAYS[bay].x, BAYS[bay].z];
        if (q.s > b.s && ONLY_NORTH.has(bay)) return q.s < b.s + 900 && dist(q.p, c) < 330;
        return Math.abs(q.s - b.s) < 260 && dist(q.p, c) < 78;
    }));
}

/** The timetable with every path laid on the roads. `home`: Älmhult's (its terminal); false for a town of the region, with what it says of its roads (`town`). */
/** `regionOf`: a way through several towns (busline.ts) is bent in pieces, cut where it goes from one town's area to
 *  the next or out of it (region -1), so a town's part is bent as its own timetable's is. */
export function onRoads(tt: BusTimetable, roads: RoadsFile, depth: Depth, home = true, town: TownRoads = {}, regionOf?: (p: XZ) => number): BusTimetable {
    const net = network(roads, home, town);
    // a yard is paved far wider than the asphalt drawn: no kerb there to keep off, so the bus turns as wide as it needs
    const yards = town.yards ?? [], paved: Depth = yards.length ? (x, z) => (yards.some((y) => Math.hypot(x - y.x, z - y.z) < y.r) ? null : depth(x, z)) : depth;
    const shapes: BusShape[] = [], byKey = new Map<string, { sh: number; s: number[] }>(), byWay = new Map<string, number>();
    const trips = tt.trips.map((t) => {
        const stops = t.c.filter((_, i) => i % 4 === 0), dists = t.c.filter((_, i) => i % 4 === 3);
        const key = `${t.sh}|${stops.join()}|${dists.join()}`;
        let laid = byKey.get(key);
        if (!laid) {
            const m = match(net, samplesOf(tt, t, home)), L = lengthen(net, m.route, m.calls);
            const ids = L.route.map((k) => net.drives[k].id + (net.drives[k].rev >= 0 && net.drives[k].rev < k ? '-' : ''));
            const wayKey = `${ids.join()}|${stops.join()}|${L.from}|${L.to}`;
            const ref = reference(net, L.route, L.from, L.to, L.at);
            let sh = byWay.get(wayKey);
            if (sh === undefined) {
                const P = thin(bendIn(ref.pts, paved, ref.s.filter((_, k) => stops[k] >= 0), regionOf), 0.03);
                sh = shapes.length;
                shapes.push({ pts: P.flatMap(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]) });
                byWay.set(wayKey, sh);
            }
            const flat = shapes[sh].pts, line = poly(Array.from({ length: flat.length / 2 }, (_, i): XZ => [flat[2 * i], flat[2 * i + 1]]));
            const scale = line.len / poly(ref.pts).len;
            const s = stops.map((st, k) => {
                const est = ref.s[k] * scale;
                if (st < 0) return est;
                const stop = tt.stops[st], bay = bayOf(tt, t, k, home);
                const spot: XZ = bay ? [BAYS[bay].x, BAYS[bay].z] : spotOf(stop, line, est);
                // the feed's point in a side road's mouth: the bus stands a little along from it (STOP_ALONG)
                const s = nearest(line, spot, est - 45, est + 45).s + (bay ? 0 : STOP_ALONG[stop.id] ?? 0);
                return bay ? s : straightAt(line, s);
            }).map((v) => Math.round(v * 10) / 10);
            laid = { sh, s };
            byKey.set(key, laid);
        }
        const c = [...t.c];
        laid.s.forEach((v, k) => { c[4 * k + 3] = k > 0 ? Math.max(v, c[4 * k - 1]) : v; });
        return { ...t, sh: laid.sh, c };
    });
    return { ...tt, shapes, trips };
}

/** From a stop in a bend, a little on: to where the bus has come round it and stands straight. */
function straightAt(line: Poly, s: number): number {
    for (let d = 0; d <= 15; d++) {
        const a = headingAt(line, s + d - 10), b = headingAt(line, s + d);
        if (a[0] * b[0] + a[1] * b[1] > 0.98) return s + d;
    }
    return s;
}

/** Where the front door stops: at the map's sign for the stop if it is on this side of the road, else where the timetable says. */
function spotOf(stop: { x: number; z: number; pole: number[] }, line: Poly, est: number): XZ {
    if (stop.pole.length === 3) {
        const p: XZ = [stop.pole[0], stop.pole[1]], n = nearest(line, p, est - 45, est + 45);
        const q = at(line, n.s), h = headingAt(line, n.s);
        const right = (p[0] - q[0]) * -h[1] + (p[1] - q[1]) * h[0];
        if (right > 0.5 && n.d < 6) return p;
    }
    return [stop.x, stop.z];
}

/** Every lane as a line. */
export function lanesOf(net: Net): XZ[][] {
    return net.drives.map((D) => offsetRight(D.line.pts, D.off));
}

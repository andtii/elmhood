// The passenger boat's way over Möckeln and where each boat is at a moment (pure, tested in route.test.ts on the real
// lake): Bökhult, Möckelns badplats, Diö and back, a round in 40 minutes, two boats half a round apart. Nothing is sent:
// every page reckons it from the shared clock (docs/design/boat.md).
import { onJetty, type Jetty } from '../swim/jetty.ts';
import { BATHS } from '../swim/places.ts';
import type { CabinFrame } from '../vehicles/cabin.ts';
import { GAP, GATE_Z, HALF_W } from './plan.ts';

type P = readonly [number, number];
export type Stop = { id: string; name: string; /** the deck it lies at */ deck: Jetty; /** the boat's middle there, and the way it points (unit) */ at: P; h: P };

/** A round, and between two boats (s). */
export const ROUND = 2400, BOATS = 2;
/** Its speed over the lake, near a jetty, and how near that is (m/s, m). */
export const FAST = 18, SLOW = 3.5, SLOW_IN = 60;
const PUSH = 0.7, SIDE = 1.2, STEP = 4;   // m/s² ahead and in a bend; m between the samples

/** Alongside, its port gate at the jetty: at the end of its deck `k`, or `a` m out along its left side. */
function stop(id: string, name: string, k: number, a?: number): Stop {
    const deck = BATHS.find((b) => b.id === id)!.decks[k]!, ux = -Math.sin(deck.yaw), uz = -Math.cos(deck.yaw), off = GAP + HALF_W;
    // `t`: the way from the jetty to the boat; its bow with that on its right hand
    const side = a == null ? [ux, uz] as const : [uz, -ux] as const, h: P = [side[1], -side[0]];
    const [x, z] = onJetty(deck, a ?? deck.len, a == null ? 0 : -deck.wid / 2);
    return { id, name, deck, h, at: [x + side[0] * off + h[0] * GATE_Z, z + side[1] * off + h[1] * GATE_Z] };
}
export const STOPS: readonly Stop[] = [stop('bokhult', 'Bökhult', 3), stop('mockeln', 'Möckelns badplats', 1), stop('dio', 'Diö', 1, 6.5)];

/** Straight in to a jetty and out from it. */
const berth = (s: Stop): P[] => [-45, 0, 28].map((d) => [s.at[0] + s.h[0] * d, s.at[1] + s.h[1] * d] as const);
/** `pts` moved `off` m to the right of the way they go. */
function lane(pts: P[], off: number): P[] {
    return pts.map((p, i) => {
        const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [p[0] - ((b[1] - a[1]) / l) * off, p[1] + ((b[0] - a[0]) / l) * off] as const;
    });
}
// found by a search over the lake for the way farthest from the shores (over 100 m, but for the sound by Diö: 90)
const SOUTH: P[] = [[30, -2520], [240, -2640], [330, -2880], [800, -3320]];
const NORTH: P[] = [[480, -5970], [150, -6330], [150, -6720], [-30, -7080], [0, -8400], [255, -8530], [810, -11640], [2010, -12840], [2550, -13260], [3600, -13140], [3690, -12990], [3668, -12690], [3662, -12600], [3605, -12490], [3600, -12270], [4680, -11370]];
const LANE = 30;
const [B, M, D] = STOPS as [Stop, Stop, Stop];
/** The whole round's corners, closed, from Bökhult. */
const CORNERS: P[] = [
    ...berth(B).slice(1), [-500, -2030], [-490, -2110], [-300, -2330], ...lane(SOUTH, LANE), [985, -3405],
    ...berth(M), [925, -3320], [880, -3480], ...lane(NORTH, LANE), [5170, -10750],
    ...berth(D), [5135, -10612], [5110, -10700], ...lane([...NORTH].reverse(), LANE), [985, -3405],
    ...berth(M), [925, -3320], ...lane([...SOUTH].reverse(), LANE), [-405, -2150],
    berth(B)[0]!,
];

/** A boat, or its jetty, can be within `m` of (x, z): farther off nothing is worked out of them (nobody in town pays for it). */
export const byLake = (x: number, z: number, m: number) => x > BOX[0] - m && x < BOX[1] + m && z > BOX[2] - m && z < BOX[3] + m;
const BOX = [Math.min(...CORNERS.map((p) => p[0])), Math.max(...CORNERS.map((p) => p[0])), Math.min(...CORNERS.map((p) => p[1])), Math.max(...CORNERS.map((p) => p[1]))] as const;

export type Way = {
    /** every STEP m: x, z, the bow's yaw (running on, never wrapped), the speed, the time from the round's start with no stops */
    x: Float64Array; z: Float64Array; yaw: Float64Array; v: Float64Array; t: Float64Array; n: number;
    /** the calls of a round: which stop, where along the way, when it comes and goes (s into the round) */
    calls: { stop: number; i: number; arr: number; dep: number }[];
};

/** The corners rounded: along each straight, then an arc as wide as it has room for. */
function rounded(c: P[]): P[] {
    const out: P[] = [];
    c.forEach((p, i) => {
        const a = c[(i + c.length - 1) % c.length]!, b = c[(i + 1) % c.length]!;
        const la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
        const u = [(p[0] - a[0]) / la, (p[1] - a[1]) / la] as const, w = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb] as const;
        const turn = Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1]), tan = Math.tan(Math.abs(turn) / 2);
        if (Math.abs(turn) < 1e-6) { out.push(p); return; }
        const cut = Math.min(0.47 * la, 0.47 * lb, 300 * tan), r = cut / tan, s = Math.sign(turn), x0 = p[0] - u[0] * cut, z0 = p[1] - u[1] * cut;
        const n = Math.max(2, Math.ceil((Math.abs(turn) * r) / STEP));
        for (let k = 0; k <= n; k++) {
            const f = (turn * k) / n, along = Math.sin(Math.abs(f)) * r, over = (1 - Math.cos(f)) * r * s;
            out.push([x0 + u[0] * along - u[1] * over, z0 + u[1] * along + u[0] * over]);
        }
    });
    return out;
}

let made: Way | null = null;
/** The way, made the first time it is asked for (some 9 000 samples, a few ms). */
export function way(): Way {
    if (made) return made;
    const pts = rounded(CORNERS), first = pts.findIndex((p) => Math.hypot(p[0] - B.at[0], p[1] - B.at[1]) < 0.01), ring = [...pts.slice(first), ...pts.slice(0, first + 1)];
    const xs: number[] = [], zs: number[] = [], stops: { stop: number; i: number }[] = [];
    // even steps between the calls, so that each call is a sample
    let from = 0;
    const calls = ring.map((p, i) => ({ i, stop: STOPS.findIndex((s) => Math.hypot(p[0] - s.at[0], p[1] - s.at[1]) < 0.01) })).filter((c) => c.stop >= 0);
    for (const c of calls.slice(1)) {
        const part = ring.slice(from, c.i + 1), len = part.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - part[i]![0], p[1] - part[i]![1]), 0), n = Math.round(len / STEP);
        stops.push({ stop: calls[stops.length]!.stop, i: xs.length });
        let k = 0, s0 = 0;
        for (let i = 0; i < n; i++) {
            const s = (i / n) * len;
            for (;;) { const l = Math.hypot(part[k + 1]![0] - part[k]![0], part[k + 1]![1] - part[k]![1]); if (s0 + l >= s || k + 2 >= part.length) { const u = l ? (s - s0) / l : 0; xs.push(part[k]![0] + (part[k + 1]![0] - part[k]![0]) * u); zs.push(part[k]![1] + (part[k + 1]![1] - part[k]![1]) * u); break; } s0 += l; k++; }
        }
        from = c.i;
    }
    const n = xs.length, x = Float64Array.from([...xs, xs[0]!]), z = Float64Array.from([...zs, zs[0]!]), yaw = new Float64Array(n + 1), v = new Float64Array(n + 1).fill(FAST), t = new Float64Array(n + 1);
    const at = (i: number) => (i + n) % n;
    for (let i = 0; i <= n; i++) {
        const y = Math.atan2(-(x[at(i + 1)]! - x[at(i - 1)]!), -(z[at(i + 1)]! - z[at(i - 1)]!));
        yaw[i] = i ? yaw[i - 1]! + Math.atan2(Math.sin(y - yaw[i - 1]!), Math.cos(y - yaw[i - 1]!)) : y;
    }
    // no faster than the bends let it (over 16 m of them), slow by the jetties, standing at them; and eased in and out
    for (let i = 0; i <= n; i++) {
        const bend = Math.abs(Math.atan2(Math.sin(yaw[at(i + 2)]! - yaw[at(i - 2)]!), Math.cos(yaw[at(i + 2)]! - yaw[at(i - 2)]!))) / (4 * STEP);
        v[i] = Math.min(FAST, Math.sqrt(SIDE / Math.max(bend, 1e-6)));
    }
    for (const c of [...stops, { i: n }]) for (let i = Math.max(0, c.i - SLOW_IN / STEP); i <= Math.min(n, c.i + SLOW_IN / STEP); i++) v[i] = i === c.i ? 0 : Math.min(v[i]!, SLOW);
    for (let i = 1; i <= n; i++) v[i] = Math.min(v[i]!, Math.sqrt(v[i - 1]! ** 2 + 2 * PUSH * STEP));
    for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[i + 1]! ** 2 + 2 * PUSH * STEP));
    for (let i = 1; i <= n; i++) t[i] = t[i - 1]! + (2 * Math.hypot(x[i]! - x[i - 1]!, z[i]! - z[i - 1]!)) / (v[i]! + v[i - 1]!);
    // it leaves both ends on the round's halves and Möckeln on whole minutes; what is over it lies at the jetties
    let dep = 0;
    const timed = stops.map((c, k) => {
        const arr = k ? dep + t[c.i]! - t[stops[k - 1]!.i]! : ROUND - 1;
        dep = k === 0 ? 0 : c.stop === 2 ? ROUND / 2 : Math.ceil((arr + 30) / 60) * 60;
        return { ...c, arr, dep };
    });
    timed[0]!.arr = dep + t[n]! - t[stops.at(-1)!.i]! - ROUND;
    return (made = { x, z, yaw, v, t, n, calls: timed });
}

/** Where a boat is: its frame, its speed, the call it lies at (-1: none), and the next one (its place in `calls`). */
export type BoatFrame = CabinFrame & { v: number; standing: boolean; call: number; next: number; /** m from the nearest jetty along the way, at most 1000 */ from: number };
export const newBoatFrame = (): BoatFrame => ({ x: 1e9, y: 0, z: 1e9, yaw: 0, slope: 0, v: 0, standing: false, call: -1, next: 0, from: 0 });

/** `?boat=<s>`: the boats are so many seconds further on in their round (riding.ts), to try a jetty without waiting. */
export const ahead = { s: 0 };
const phase = (boat: number, ms: number) => { const s = (ms / 1000 + ahead.s + (boat * ROUND) / BOATS) % ROUND; return s < 0 ? s + ROUND : s; };

/** Boat `boat` at the server's time `ms`, on water at `level`. */
export function boatAt(boat: number, ms: number, level: number, out: BoatFrame): BoatFrame {
    const w = way(), s = phase(boat, ms), c = w.calls;
    let k = 0;
    while (k + 1 < c.length && c[k + 1]!.arr <= s) k++;
    const last = k === c.length - 1, home = last && s >= ROUND + c[0]!.arr, call = c[home ? 0 : k]!;
    const lies = home || s < call.dep, end = last ? w.n : c[k + 1]!.i;
    out.call = lies ? (home ? 0 : k) : -1;
    out.next = home ? 1 : (k + 1) % c.length;
    out.standing = lies;
    let i = home ? 0 : call.i, u = 0;
    if (lies) out.v = 0;
    else {
        // the sample before that time, and on from it as it speeds up or slows down
        const t = Math.min(w.t[call.i]! + s - call.dep, w.t[end]!);
        let a = i, b = end;
        while (b - a > 1) { const m = (a + b) >> 1; if (w.t[m]! <= t) a = m; else b = m; }
        i = a;
        const d = w.t[i + 1]! - w.t[i]!, dt = t - w.t[i]!, v0 = w.v[i]!, v1 = w.v[i + 1]!, acc = (v1 - v0) / d;
        u = Math.min(1, (v0 * dt + (acc * dt * dt) / 2) / (((v0 + v1) / 2) * d));
        out.v = v0 + acc * dt;
    }
    out.from = lies ? 0 : Math.min(1000, (i - call.i) * STEP, (end - i) * STEP);
    const j = i + 1;
    out.x = w.x[i]! + (w.x[j]! - w.x[i]!) * u; out.z = w.z[i]! + (w.z[j]! - w.z[i]!) * u;
    out.yaw = w.yaw[i]! + (w.yaw[j]! - w.yaw[i]!) * u;
    // the lake moves it a little, and its bow lifts as it goes
    const go = out.v / FAST, T = ms / 1000;
    out.y = level + 0.02 * Math.sin(T * 1.1 + boat) * (0.4 + go);
    out.slope = 0.028 * go * go + 0.004 * Math.sin(T * 0.83 + boat * 2) * (0.5 + go);
    return out;
}

/** The next boats from stop `stop`, by the way they go: when each leaves (ms), and the stops it calls at after. */
export function departures(stop: number, ms: number): { at: number; to: number[] }[] {
    const c = way().calls, out: { at: number; to: number[] }[] = [];
    c.forEach((q, k) => {
        if (q.stop !== stop) return;
        let wait = Infinity;
        for (let b = 0; b < BOATS; b++) { const s = q.dep - phase(b, ms); wait = Math.min(wait, s < 0 ? s + ROUND : s); }
        // on to the end of the lake it goes towards
        const to: number[] = [];
        for (let i = 1; i < c.length; i++) { const n = c[(k + i) % c.length]!.stop; to.push(n); if (n !== 1) break; }
        out.push({ at: ms + wait * 1000, to });
    });
    return out.sort((a, b) => a.at - b.at);
}
/** When the boat that is on its way to call `next` comes there (ms). */
export function comes(boat: number, next: number, ms: number): number {
    const c = way().calls[next]!, s = (c.arr - phase(boat, ms) + 2 * ROUND) % ROUND;
    return ms + s * 1000;
}

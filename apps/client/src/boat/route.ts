// The passenger boat's way over Möckeln and where each boat is at a moment (pure, tested in route.test.ts on the real
// lake): Bökhult, Möckelns badplats, Diö and back, a round in 40 minutes, two boats half a round apart. Nothing is sent:
// every page reckons it from the shared clock (docs/design/boat.md).
import { onJetty, type Jetty } from '../swim/jetty.ts';
import { BATHS } from '../swim/places.ts';
import type { CabinFrame } from '../vehicles/cabin.ts';
import { afloat, type Surface } from '../vehicles/float.ts';
import { bendAt, paced, placeOn, rounded, sampled, spotAt, type Loop, type P, type Spot } from '../vehicles/loop.ts';
import { GAP, GATE_Z, HALF_L, HALF_W } from './plan.ts';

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

export type Way = Loop & {
    /** the calls of a round: which stop, where along the way, when it comes and goes (s into the round) */
    calls: { stop: number; i: number; arr: number; dep: number }[];
};

let made: Way | null = null;
/** The way, made the first time it is asked for (some 9 000 samples, a few ms). */
export function way(): Way {
    if (made) return made;
    const near = (p: P, q: P) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01;
    const pts = rounded(CORNERS, STEP), first = pts.findIndex((p) => near(p, B.at)), ring = [...pts.slice(first), ...pts.slice(0, first + 1)];
    const at = ring.map((p, i) => ({ i, stop: STOPS.findIndex((s) => near(p, s.at)) })).filter((c) => c.stop >= 0);
    const l = paced(sampled(ring, STEP, at.map((c) => c.i)), { fast: FAST, side: SIDE, push: PUSH, calls: { slow: SLOW, within: SLOW_IN } }), { t, n } = l;
    // it leaves both ends on the round's halves and Möckeln on whole minutes; what is over it lies at the jetties
    let dep = 0;
    const calls = l.marks.map((i, k) => {
        const arr = k ? dep + t[i]! - t[l.marks[k - 1]!]! : ROUND - 1, stop = at[k]!.stop;
        dep = k === 0 ? 0 : stop === 2 ? ROUND / 2 : Math.ceil((arr + 30) / 60) * 60;
        return { stop, i, arr, dep };
    });
    calls[0]!.arr = dep + t[n]! - t[l.marks.at(-1)!]! - ROUND;
    return (made = { ...l, calls });
}

/** Where a boat is: its frame, its speed, the call it lies at (-1: none), and the next one (its place in `calls`). */
export type BoatFrame = CabinFrame & { roll: number; v: number; standing: boolean; call: number; next: number; /** m from the nearest jetty along the way, at most 1000 */ from: number };
export const newBoatFrame = (): BoatFrame => ({ x: 1e9, y: 0, z: 1e9, yaw: 0, slope: 0, roll: 0, v: 0, standing: false, call: -1, next: 0, from: 0 });

/** `?boat=<s>`: the boats are so many seconds further on in their round (riding.ts), to try a jetty without waiting. */
export const ahead = { s: 0 };
const phase = (boat: number, ms: number) => { const s = (ms / 1000 + ahead.s + (boat * ROUND) / BOATS) % ROUND; return s < 0 ? s + ROUND : s; };

const spot: Spot = { i: 0, u: 0, v: 0 };
/** Boat `boat` at the server's time `ms`, on water at `level`. */
export function boatAt(boat: number, ms: number, level: number, out: BoatFrame, surface?: Surface): BoatFrame {
    const w = way(), s = phase(boat, ms), c = w.calls;
    let k = 0;
    while (k + 1 < c.length && c[k + 1]!.arr <= s) k++;
    const last = k === c.length - 1, home = last && s >= ROUND + c[0]!.arr, call = c[home ? 0 : k]!;
    const lies = home || s < call.dep, end = last ? w.n : c[k + 1]!.i;
    out.call = lies ? (home ? 0 : k) : -1;
    out.next = home ? 1 : (k + 1) % c.length;
    out.standing = lies;
    spot.i = home ? 0 : call.i; spot.u = spot.v = 0;
    if (!lies) spotAt(w, w.t[call.i]! + s - call.dep, call.i, end, spot);
    out.v = spot.v;
    out.from = lies ? 0 : Math.min(1000, (spot.i - call.i) * STEP, (end - spot.i) * STEP);
    placeOn(w, spot, out);
    out.y = level; out.slope = out.roll = 0;
    // The map and the ski lane only need the horizontal position.
    if (surface) afloat(out, surface, ms / 1000, level, out.x, out.z, out.yaw,
        HALF_L, HALF_W, out.v, bendAt(w.yaw, w.step, spot.i, spot.u));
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

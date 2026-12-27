// What the road ahead allows whoever drives fast: down to a lower limit before its sign, and to a bend before
// the bend. Only down to 50 km/h: slower than that one brakes oneself, as in town. Pure, tested.
import { wrapAngle } from '@elmhood/protocol';
import type { Graph } from '@elmhood/traffic';
import { TOP, TOWN } from './ahead.ts';

/** It rolls down to a lower speed at this much (m/s²; car.ts CAR's coast does a little more), so from TOP to TOWN in FAR m. */
const ROLL = 2, FAR = (TOP * TOP - TOWN * TOWN) / (2 * ROLL);
/** In a bend it goes no faster than this much to the side (m/s²; its tyres do 5), its corner spread over at most this much on each side (m). */
const ASIDE = 3.5, SPREAD = 15;

const before = (v: number, d: number) => Math.sqrt(v * v + 2 * ROLL * d);

/** How fast the bend at point `k` of a line may be taken (m/s). */
export function bendSpeed(xs: readonly number[], zs: readonly number[], k: number): number {
    const ax = xs[k]! - xs[k - 1]!, az = zs[k]! - zs[k - 1]!, bx = xs[k + 1]! - xs[k]!, bz = zs[k + 1]! - zs[k]!;
    const turn = Math.abs(wrapAngle(Math.atan2(bz, bx) - Math.atan2(az, ax)));
    return Math.sqrt((ASIDE * (Math.min(SPREAD, Math.hypot(ax, az)) + Math.min(SPREAD, Math.hypot(bx, bz)))) / 2 / Math.max(turn, 1e-4));
}

/** The most speed now (m/s) for what comes along lane `lane` from `s` m on it; where the way parts, for the quickest of them. */
export function mostAhead(g: Graph, lane: number, s: number): number {
    const from = (i: number, at: number, d: number): number => {
        const p = g.paths[i]!;
        let most = Infinity;
        for (let k = 1; k < p.xs.length - 1; k++) {
            const to = d + p.cum[k]! - at;
            if (p.cum[k]! >= at && to < FAR) most = Math.min(most, before(bendSpeed(p.xs, p.zs, k), to));
        }
        const end = d + p.len - at;
        if (end >= FAR || !p.next.length) return most;
        let on = 0;
        for (const n of p.next) on = Math.max(on, Math.min(before(g.paths[n]!.speed, end), from(n, 0, end)));
        return Math.min(most, on);
    };
    return Math.max(TOWN, from(lane, s, 0));
}

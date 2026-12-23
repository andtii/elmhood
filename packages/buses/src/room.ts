// A bus comes to a closed level crossing where cars stand already: it stops behind them, not in them. Only the server
// knows its cars, so it settles how far back each bus stands, once for each closing, right before the bus begins to
// brake, and tells the pages (`queue` in messages.ts); all of them then work the bus out by it (waits.ts). Pure; Velt compiles it.
import type { QueueRoom } from '../../protocol/src/buses.ts';
import type { CarThere } from '../../traffic/src/sim.ts';
import { DOOR, schedOf, poseOf, type BusPose, type Line, type Prepared } from './plan.ts';
import { stopBack, type BusWaits, type Wait } from './waits.ts';

/** Between two cars that stand, and behind the last (m): as the cars themselves (packages/traffic sim.ts GAP). */
const BETWEEN = 2;
/** Each car before it lets it off so much later (ms). */
const EACH_CAR = 1900;
/** It is settled this long before the bus would begin to brake (ms): the pages must hear of it first. */
const AHEAD = 1500;
/** No queue is looked for farther back than this (m). */
export const LONGEST = 90;
/** A car's middle within this of the bus's way is on it (m). */
const ON_WAY = 1.8;
/** One that would have to brake harder than this as the light comes on goes on over (m/s², sim.ts CROSS_BRAKE), and is over so long after (ms). */
const HARD = 4, GOING_OVER = 4000;

const pose: BusPose = { s: 0, v: 0, stop: -1, standing: false };

/** How far along `l`, between `from` and `to`, car `c` is on it, going its way; -1: it isn't. */
function along(l: Line, c: CarThere, from: number, to: number): number {
    let best = ON_WAY, at = -1;
    for (let i = 1; i < l.xs.length; i++) {
        if (l.s[i] < from || l.s[i - 1] > to) continue;
        const ax = l.xs[i - 1], az = l.zs[i - 1], dx = l.xs[i] - ax, dz = l.zs[i] - az, len = l.s[i] - l.s[i - 1];
        if (len <= 0 || dx * c.dx + dz * c.dz < 0.5 * len) continue;
        const u = Math.max(0, Math.min(1, ((c.x - ax) * dx + (c.z - az) * dz) / (len * len)));
        const ex = c.x - ax - dx * u, ez = c.z - az - dz * u, d = Math.sqrt(ex * ex + ez * ez);
        if (d < best) { best = d; at = l.s[i - 1] + len * u; }
    }
    return at >= from && at <= to ? at : -1;
}

/** How long until wait `w` must be settled with `back` m of cars before it (ms). */
const left = (w: Wait, back: number, t: number): number => w.due - t - w.line.soft * 1000 - AHEAD - (back / w.line.v) * 1000;

/** Where cars are to be looked for at `t` (settleRoom): x and z of the line of each crossing a bus will soon brake for, one after the other. */
export function askedAt(p: Prepared, waits: BusWaits, t: number): number[] {
    const out: number[] = [];
    for (const u of waits.unsettled(p, t)) if (left(u.w, LONGEST, t) <= 0) { out.push(u.w.line.x); out.push(u.w.line.z); }
    return out;
}

/** What is settled at epoch ms `t`: for each bus about to brake for a closed crossing with cars before it. `cars`: those round where it is askedAt. */
export function settleRoom(p: Prepared, waits: BusWaits, t: number, cars: CarThere[]): QueueRoom[] {
    const out: QueueRoom[] = [];
    for (const u of waits.unsettled(p, t)) {
        const w = u.w;
        if (left(w, LONGEST, t) > 0) continue;
        const of = u.key.split('|'), ti = Number(of[0]), sc = schedOf(p, ti), now = w.line.tau - (w.due - t) / 1000;
        if (!poseOf(sc, now, pose)) continue;
        // from its nose to the line
        const nose = pose.s + DOOR, line = w.line.s + DOOR;
        let n = 0, back = 0;
        for (const c of cars) {
            const s = along(sc.line, c, nose, line + 1);
            if (s < 0 || (t < w.warn + GOING_OVER && c.v * c.v > 2 * HARD * Math.max(0, line - s - c.len / 2))) continue;
            n++;
            back += c.len + BETWEEN;
        }
        if (left(w, back, t) > 0) continue;
        w.cars = 0;
        // (nearer, when it can't stop so soon)
        while (back > 0) {
            const at = stopBack(sc, w, back);
            if (at.tau - at.soft >= now + 0.2) break;
            back = Math.max(0, back - 1);
        }
        if (n > 0) out.push({ trip: p.tt.trips[ti].id, date: of[1], crossing: w.line.crossing, warn: w.warn, back, after: n * EACH_CAR });
    }
    return out;
}

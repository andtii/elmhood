// A bus at a closed level crossing: it brakes, stands at the line until the barriers go up, drives on and
// makes up the time. A bus is where its timetable has it (plan.ts), so a wait is worked out in the
// timetable's time: how far on in it the bus is at a moment, and how fast that runs. From the closings
// and the delays alone, so it is the same for everyone. One on its way over when the light comes on goes on.
// Pure, tested in waits.test.ts.
import { exp } from '../../protocol/src/trig.ts';
import type { QueueRoom } from '../../protocol/src/buses.ts';
import type { Closing, Crossing } from '../../protocol/src/crossings.ts';
import { DOOR, EASE_RATE, GAP, LENGTH, passes, pointAt, poseOf, type BusPose, type Point, type Prepared, type Sched } from './plan.ts';

/** How hard a bus brakes for one, and speeds up after it (m/s²). */
const SOFT = 1.2;
/** It stops with its nose this far short of the line, as the cars do (m). */
const SHORT = 1;
/** A bus's path within this of a crossing's middle goes over it (m). */
const ON = 8;
/** Closings this long over still tell in how late a bus is (ms): it has made up the time of the longest by then. */
export const REMEMBER = 10 * 60000;

/** The server's closing and the page's are the same when they begin within this of each other (ms). */
const SAME = 60000;

/** One waiting behind another sets off this long after it (ms). */
const NEXT = 2500;

/** A place on a trip's way: how far along, when it is there (in its timetable, s), and how long before that it
 *  starts to brake for it (s). */
export type Halt = { s: number; tau: number; soft: number };
/** Where a trip stops for a crossing: at the line; as one behind others there, farther back. */
export type LineAt = Halt & { crossing: string; x: number; z: number; /** how fast it comes there (m/s) */ v: number };

const pose: BusPose = { s: 0, v: 0, stop: -1, standing: false };
function placeAt(sc: Sched, s: number): Halt {
    // (along its way it only ever goes on)
    let tau = sc.from, until = sc.to;
    for (let i = 0; i < 40; i++) {
        const mid = (tau + until) / 2;
        if (poseOf(sc, mid, pose) && pose.s < s) tau = mid; else until = mid;
    }
    poseOf(sc, tau, pose);
    return { s, tau, soft: Math.max(1, pose.v / (2 * SOFT)) };
}

/** The crossings on a trip's way. */
export function linesOn(sc: Sched, crossings: readonly Crossing[]): LineAt[] {
    if (sc.gates !== null) return sc.gates;
    const out: LineAt[] = [];
    const p: Point = { x: 0, z: 0, dx: 0, dz: 0 };
    for (const c of crossings) {
        let last = -Infinity;
        for (const at of passes(sc.line, c.x, c.z, ON)) {
            if (at.s - last < 2 * c.line) continue;      // the same pass, at a bend of the path
            last = at.s;
            const s = at.s - c.line - SHORT - DOOR;
            if (s <= sc.s[0]! || s >= sc.s[sc.s.length - 1]!) continue;
            pointAt(sc.line, s, p);
            const h = placeAt(sc, s);
            out.push({ s: h.s, tau: h.tau, soft: h.soft, crossing: c.id, x: p.x, z: p.z, v: Math.max(1, pose.v) });
        }
    }
    out.sort((a, b) => a.tau - b.tau);
    sc.gates = out;
    return out;
}

/** One closing a run meets. `held`: it stops for it if it gets there before `up`, when it may go (ms); else it was too
 *  near to stop. `at`: where it stands. `due`: when it gets there (ms), as far as it was known when the light came on.
 *  `lag`: how far behind it is when it sets off again (s), with `rate` of its speed; null until then. */
export type Wait = { line: LineAt; at: Halt; warn: number; opens: number; up: number; held: boolean; due: number; queue: number; lag: number | null; rate: number;
    /** so much later than its own turn it sets off, for the cars before it (ms); -1 until that is settled (room.ts) */
    cars: number };
/** Where a run is in its timetable's time, and how fast that goes (1: as the clock). */
export type Going = { tau: number; rate: number };

/** The last of it is made up ever more gently, over about this long (s). */
const GENTLY = 5;
/** How far behind a bus still is at `t` after wait `w`: it speeds up evenly, drives somewhat faster than its timetable
 *  to make up the time (no more than when a delay changes: EASE_RATE), and eases back into it. */
function behind(w: Wait, t: number): { lag: number; rate: number } {
    const e = (t - w.up) / 1000, T = 2 * w.at.soft, most = w.lag! + (T * (1 - w.rate) * (1 - w.rate)) / 2;
    const R = Math.min(EASE_RATE, most / (T + GENTLY)), E = (1 + R - w.rate) * T;
    if (e < E) return { lag: w.lag! + (1 - w.rate) * e - (e * e) / (2 * T), rate: w.rate + e / T };
    const left = most - (T * R * R) / 2, last = R * GENTLY, steady = R > 0 ? (left - last) / R : 0;
    if (e - E < steady) return { lag: left - R * (e - E), rate: 1 + R };
    const z = (e - E - steady) / GENTLY, lag = z > 25 ? 0 : last * exp(-z);
    return lag > 0.02 ? { lag, rate: 1 + lag / GENTLY } : { lag: 0, rate: 1 };
}

/** Where a run is at `t` (ms) that would be at `free` without any closing: after the first `n` of its waits. */
export function going(waits: readonly Wait[], free: number, t: number, out: Going, n: number = waits.length): Going {
    let lag = 0, rate = 1;
    for (let i = 0; i < n; i++) {
        const w = waits[i]!;
        if (t < w.warn) break;
        if (!w.held) continue;
        if (t >= w.up) {
            if (w.lag !== null) ({ lag, rate } = behind(w, t));
            continue;
        }
        // it would be there in y s: from `soft` before it slows down evenly, and stands when it would be as far past it
        const y = w.at.tau - (free - lag), h = w.at.soft;
        if (y >= h) continue;
        out.tau = y <= -h ? w.at.tau : w.at.tau - ((y + h) * (y + h)) / (4 * h);
        out.rate = y <= -h ? 0 : (rate * (y + h)) / (2 * h);
        return out;
    }
    out.tau = free - lag; out.rate = rate;
    return out;
}

/** The closings (on the buses' clock, ms) that tell now, in order of time. */
export type ClosingsAt = (t: number) => readonly Closing[];
/** A run that may be on the road: `free`, where it would be in its timetable at a moment if nothing held it (s). `id`: its trip's and its date, the same in every
 *  timetable it is in. */
export type OnWay = { key: string; id: string; sc: Sched; free: (t: number) => number };

/** Where wait `w` of `sc` stands with `back` m of cars before it. */
export const stopBack = (sc: Sched, w: Wait, back: number): Halt => placeAt(sc, Math.max(sc.s[0]!, w.at.s - back));

const NONE: Wait[] = [], G: Going = { tau: 0, rate: 1 };

let made = 0;

/** What each run does at each closing. It is settled when the light comes on, and how far behind it is when it sets off
 *  again, and stands from then on: a new delay moves the bus after it, but never back over the track. */
export class BusWaits {
    private readonly crossings: readonly Crossing[];
    private readonly closings: ClosingsAt;
    private readonly rooms: () => readonly QueueRoom[];
    /** which of a timetable's `met` is this one's */
    private readonly id: number;

    /** `rooms`: what the server has settled of the cars before the buses (room.ts), all that still tells. */
    constructor(crossings: readonly Crossing[], closings: ClosingsAt, rooms: () => readonly QueueRoom[] = () => []) {
        this.rooms = rooms;
        this.crossings = crossings;
        this.closings = closings;
        this.id = ++made;
    }

    /** The waits of each of `all`, every run that may be on the road at `t`. */
    of(p: Prepared, all: readonly OnWay[], t: number): (readonly Wait[])[] {
        let m = p.met.get(this.id);
        if (m === undefined) { m = new Map<string, Wait[]>(); p.met.set(this.id, m); }
        if (m.size > 400) m.clear();
        const told = this.closings(t).filter((c) => c.warn <= t && c.up > t - REMEMBER);
        const out = all.map(({ key, sc, free }) => {
            const on = linesOn(sc, this.crossings);
            if (!on.length) return NONE;
            let mine = m.get(key);
            if (!mine) m.set(key, mine = []);
            for (const c of told) for (const line of on) if (line.crossing === c.id) this.meet(mine, line, c, free);
            return mine;
        });
        // who stands behind whom, settled once; then how late each is as it sets off
        for (let k = 0; k < out.length; k++) for (let i = 0; i < out[k]!.length; i++) if (out[k]![i]!.queue < 0) this.queue(k, i, out, all);
        const rooms = this.rooms();
        if (rooms.length) for (let k = 0; k < out.length; k++) for (const w of out[k]!) if (w.held && w.lag === null && w.cars <= 0) this.behindCars(p, all[k]!, w, rooms);
        out.forEach((mine, i) => this.leave(mine, all[i]!.free, t));
        return out;
    }

    private meet(mine: Wait[], line: LineAt, c: Closing, free: (t: number) => number) {
        const had = mine.find((x) => x.line === line && c.warn < x.opens && c.up > x.warn);
        if (had) {
            // a second train before it was open: it stays closed
            if (had.lag === null) { had.up += c.up - had.opens; had.opens = c.up; }
            return;
        }
        const i = mine.findIndex((x) => x.warn > c.warn), n = i < 0 ? mine.length : i;
        const togo = line.tau - going(mine, free(c.warn), c.warn, G, n).tau;
        mine.splice(n, 0, { line, at: { s: line.s, tau: line.tau, soft: line.soft }, warn: c.warn, opens: c.up, up: c.up, held: togo > line.soft, due: c.warn + togo * 1000, queue: -1, lag: null, rate: 0, cars: -1 });
    }

    /** How many stand before the `k`th run at the line of its `i`th wait: as many places behind, and as much later off. */
    private queue(k: number, i: number, waits: readonly Wait[][], all: readonly OnWay[]) {
        const w = waits[k]![i]!;
        w.queue = 0;
        if (!w.held) return;
        const sc = all[k]!.sc;
        for (let j = 0; j < waits.length; j++) {
            if (j === k) continue;
            for (const o of waits[j]!) {
                if (!o.held || o.line.crossing !== w.line.crossing || o.warn >= w.opens || o.opens <= w.warn || Math.hypot(o.line.x - w.line.x, o.line.z - w.line.z) > 6) continue;
                if (o.due < w.due || (o.due === w.due && all[j]!.id < all[k]!.id)) w.queue++;
            }
        }
        if (!w.queue) return;
        w.at = placeAt(sc, Math.max(sc.s[0]!, w.line.s - w.queue * (LENGTH.regional + GAP)));
        w.up = w.opens + w.queue * NEXT;
    }

    /** Wait `w` of `run` is so much farther back, and later off, as the server has settled. */
    private behindCars(p: Prepared, run: OnWay, w: Wait, rooms: readonly QueueRoom[]) {
        const of = run.key.split('|');
        for (const r of rooms) {
            if (r.crossing !== w.line.crossing || r.date !== of[1] || Math.abs(r.warn - w.warn) > SAME || r.trip !== p.tt.trips[Number(of[0])]!.id) continue;
            w.at = stopBack(run.sc, w, r.back);
            w.cars = r.after;
            w.up += r.after;
            return;
        }
    }

    /** The waits at closed crossings whose room for the cars before them isn't settled yet, with their runs' keys. */
    unsettled(p: Prepared, t: number): { key: string; w: Wait }[] {
        const out: { key: string; w: Wait }[] = [], m = p.met.get(this.id);
        if (m === undefined || !this.closings(t).some((c) => t >= c.warn && t < c.up)) return out;
        for (const [key, mine] of m) for (const w of mine) if (w.held && w.cars < 0 && w.queue >= 0 && t >= w.warn && t < w.opens) out.push({ key, w });
        return out;
    }

    private leave(mine: Wait[], free: (t: number) => number, t: number) {
        for (let i = 0; i < mine.length; i++) {
            const w = mine[i]!;
            if (!w.held || w.lag !== null || t < w.up) continue;
            const f = free(w.up), would = going(mine, f, w.up, G, i).tau;
            if (would < w.at.tau - w.at.soft) { w.held = false; continue; }     // it wasn't there yet
            going(mine, f, w.up - 1e-3, G, i + 1);
            w.lag = f - G.tau; w.rate = Math.min(1, G.rate);
        }
        if (mine.length && mine[0]!.up < t - 2 * REMEMBER) mine.shift();
    }
}

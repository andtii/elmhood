// From a timetable entry to "where is the train at time t": a route over the track graph and a
// kinematic profile along it. Everything is a pure function of the timetable and the (server)
// clock, so every client computes the same positions.
//
//   stopping train  approaches at line speed, brakes at DEC m/s² to stop by the way onto the
//                   platform (stand.ts) on the
//                   announced track, waits until it leaves (`go`, settled by the server: trainGo.ts),
//                   accelerates away
//   passing train   runs through at line speed (its own, by its GPS), passing the station at the
//                   announced time
//   terminating     arrives and waits; a train that starts here later on the same track within
//                   90 min is the same set (turnsBack): a few minutes after it came in it stops being
//                   the arriving train and is the departing one, a plan of its own that takes over
//                   where it stands, the same cars with their doors open (changesAt). Otherwise it
//                   vanishes after 8 min.
//   originating     appears standing 8 min before departure (unless it came in as above)
//
// A train whose GPS the server follows comes when that says (`arrives`).
import { arrives, changesAt, FREIGHT_SPEED, leaves, runs, STOOD, turnsBack, type FreightRun, type TrainCall } from '@elmhood/protocol';
import { at, line, project, type Line } from '../world/rail/railData.ts';
import { route, stopOn, stationOn } from './route.ts';
import { consist, turned, type Car } from './consist.ts';

export type Profile = { V: number; acc: number; dec: number; vPass: number };
export const PROFILE: Record<string, Profile> = {
    oresund: { V: 44, acc: 0.8, dec: 0.7, vPass: 44 },
    pagatag: { V: 39, acc: 0.9, dec: 0.7, vPass: 39 },
    krosatag: { V: 39, acc: 0.9, dec: 0.7, vPass: 39 },
    regional: { V: 39, acc: 0.8, dec: 0.7, vPass: 39 },
    sj: { V: 50, acc: 0.45, dec: 0.7, vPass: 55 },
    freight: { V: FREIGHT_SPEED, acc: 0.15, dec: 0.4, vPass: FREIGHT_SPEED },
};

/** Distance covered from standstill (or to standstill) in tau seconds. */
function dist(tau: number, V: number, a: number) {
    const T = V / a;
    return tau <= T ? 0.5 * a * tau * tau : (V * V) / (2 * a) + V * (tau - T);
}
function speed(tau: number, V: number, a: number) {
    return Math.min(V, a * tau);
}

import type { RideStop } from './ride.ts';

export type Phase = { line: Line; from: number; to: number; head: (t: number) => number; v: (t: number) => number; stand?: boolean;
    /** the station it stands at */
    at?: string;
    /** when the set came in, if that was as another train (its doors have been open since), and whether
     *  it stays on as another when this phase ends (its doors don't close then) */
    came?: number; stays?: boolean };

export type Plan = {
    call: TrainCall; cars: Car[]; length: number;
    phases: Phase[];
    /** one name for the set it is, as the train it came in as and the one it goes back as (its sound) */
    set: string;
    /** time window in which the train exists anywhere on the routes */
    t0: number; t1: number;
    /** every station we know it calls at, in order (carPose.ts; none: not known) */
    calls?: string[];
    /** the same with where they are: where a rider could get on or off if there were ground (ride.ts) */
    stops?: RideStop[];
};

/** `stand`: standing at the platform, `since` ms after stopping and `until` ms before
 *  leaving (doors); `stays`: nothing leaves then, it is another train from that moment (Phase). */
export type Pose = { line: Line; head: number; v: number; flipped: boolean; stand?: boolean; since?: number; until?: number; stays?: boolean };

const MIN = 60000;
const pick = (...v: (number | undefined)[]) => v.find((x) => x != null && x > 0);

/** A freight train (made up: packages/protocol/src/freight.ts) as a call that passes: for its plan alone, in no list of trains. */
export function freightCall(r: FreightRun): TrainCall {
    return { id: r.id, ident: r.id, kind: 'freight', product: r.load, operator: 'Green Cargo', from: '', to: '', dir: r.dir, track: '', arr: r.at, dep: r.at, pass: true, speed: FREIGHT_SPEED, cars: r.wagons };
}

/** `p`, nowhere from `off` on (a freight train that gave way). */
export const goneFrom = (p: Plan, off: number | undefined): Plan => (off == null || off >= p.t1 ? p : { ...p, t1: off });

export function makePlans(calls: TrainCall[]): Plan[] {
    const plans: Plan[] = [];
    const back = turnsBack(calls), from = new Map<string, TrainCall>();
    for (const c of calls) { const b = back.get(c.id); if (b) from.set(b.id, c); }
    for (const c of calls) {
        if (!runs(c)) continue;
        const p = plan(c, from.get(c.id), back.get(c.id));
        if (p) plans.push(p);
    }
    return plans;
}

const dirOf = (c: TrainCall) => (c.dir === 'N' || c.dir === 'S' ? c.dir : parseInt(c.ident, 10) % 2 === 0 ? 'N' : 'S');

/** When a set came in and when it goes back, as `c` and then `back`, and from when it is `back`. */
function turning(c: TrainCall, back: TrainCall): { came: number; change: number; go: number } {
    // (as for any stop: `go` stands, else it waits for a train that comes late)
    let came = arrives(c), go = leaves(back);
    if (go < came + MIN) { if (back.go) came = go - MIN; else go = came + MIN; }
    // (settled by the server: an arrival reported past it doesn't take the train back)
    const change = c.turns ?? changesAt(came, go);
    return { came: Math.min(came, change - 30000), change, go };
}

/** `from`: the train this one's set came in as; `back`: the one it goes back as (turnsBack). */
function plan(c: TrainCall, from?: TrainCall, back?: TrainCall): Plan | null {
    const pr = PROFILE[c.kind] ?? PROFILE.regional;
    // (the cars are the departing train's: it is on the board the whole time, the arriving one isn't)
    const cars = back ? turned(consist(back)) : consist(c), set = from?.id ?? c.id;
    const len = cars.length ? cars[cars.length - 1].offset + cars[cars.length - 1].len : 60;
    const dir = dirOf(c), track = c.track || (dir === 'N' ? '2' : '1');
    const phases: Phase[] = [];

    // freight trains pass without stopping
    if (c.pass || c.kind === 'freight') {
        const l = route(dir, '', 'through');
        const tp = pick(c.arrGps, c.arrAct, c.depAct, c.arrEst, c.depEst, c.arr, c.dep);
        if (!l || tp == null) return null;
        const sRef = stationOn(l), V = c.speed ? Math.max(15, Math.min(56, c.speed)) : pr.vPass;
        const t0 = tp - ((sRef + 100) / V) * 1000, t1 = tp + ((l.len - sRef + len + 100) / V) * 1000;
        phases.push({ line: l, from: t0, to: t1, head: (t) => sRef + (V * (t - tp)) / 1000, v: () => V });
        return { call: c, cars, length: len, phases, set, t0, t1 };
    }

    // (it goes back from a track with a way out, so that plan is there when this one ends)
    const out = back && route(dirOf(back), track, 'out') ? turning(c, back) : null, came = from ? turning(from, c) : null;
    let ta = out?.came ?? (arrives(c) || undefined), td = came?.go ?? (leaves(c) || undefined);
    // a stop lasts about a minute at least: the server has seen to that in `go`, which stands whatever
    // the arrival is reported as afterwards
    if (ta != null && td != null && td < ta + MIN) { if (c.go) ta = td - MIN; else td = ta + MIN; }

    // arriving part (and leaving in the same direction when the route continues)
    const through = ta != null && td != null ? route(dir, track, 'through') : null;
    const inLine = through ?? (ta != null ? route(dir, track, 'in') : null);
    let standLine: Line | null = null, standHead = 0;
    if (inLine && ta != null) {
        const S = stopOn(inLine, track, len) ?? stationOn(inLine) + len / 2;
        standLine = inLine; standHead = S;
        phases.push({ line: inLine, from: ta - approachTime(S, pr) * 1000, to: ta, head: (t) => S - dist((ta - t) / 1000, pr.V, pr.dec), v: (t) => speed((ta - t) / 1000, pr.V, pr.dec) });
        if (through && td != null) {
            phases.push({ line: inLine, from: ta, to: td, head: () => S, v: () => 0, stand: true, at: 'Älmhult' });
            const end = td + leaveTime(inLine.len - S + len, pr) * 1000;
            phases.push({ line: inLine, from: td, to: end, head: (t) => S + dist((t - td) / 1000, pr.V, pr.acc), v: (t) => speed((t - td) / 1000, pr.V, pr.acc) });
            return { call: c, cars, length: len, phases, set, t0: phases[0].from, t1: end };
        }
    }
    // leaving: originating (or a train that goes on where no track takes it through)
    const outLine = td != null ? route(dir, track, 'out') : null;
    if (standLine && ta != null) {
        const until = out ? out.change - 0.001 : (td != null && outLine ? td : ta + STOOD);
        phases.push({ line: standLine, from: ta, to: until, head: () => standHead, v: () => 0, stand: true, at: 'Älmhult', stays: !!out });
    }
    if (outLine && td != null) {
        let S: number;
        if (standLine) {
            // the same physical set: its old tail becomes the new head
            const tail = at(standLine, standHead - len, { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 });
            const head = at(standLine, standHead, { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 });
            S = Math.max(project(outLine, tail.x, tail.z).s, project(outLine, head.x, head.z).s);
        } else {
            S = stopOn(outLine, track, len) ?? stationOn(outLine) + len / 2;
            phases.push({ line: outLine, from: came?.change ?? td - STOOD, to: td, head: () => S, v: () => 0, stand: true, at: 'Älmhult', came: came?.came });
        }
        const end = td + leaveTime(outLine.len - S + len, pr) * 1000;
        phases.push({ line: outLine, from: td, to: end, head: (t) => S + dist((t - td) / 1000, pr.V, pr.acc), v: (t) => speed((t - td) / 1000, pr.V, pr.acc) });
    }
    if (!phases.length) return null;
    phases.sort((a, b) => a.from - b.from);
    return { call: c, cars, length: len, phases, set, t0: phases[0].from, t1: phases[phases.length - 1].to };
}

/** Seconds to cover distance S ending at standstill (or from it). */
function approachTime(S: number, p: Profile) {
    const D = (p.V * p.V) / (2 * p.dec);
    return S <= D ? Math.sqrt((2 * S) / p.dec) : p.V / p.dec + (S - D) / p.V;
}
function leaveTime(S: number, p: Profile) {
    const D = (p.V * p.V) / (2 * p.acc);
    return S <= D ? Math.sqrt((2 * S) / p.acc) : p.V / p.acc + (S - D) / p.V;
}

/** Where the train is at t (ms), or null when it is not on the modelled tracks. */
export function poseAt(p: Plan, t: number, out: Pose): Pose | null {
    if (t < p.t0 || t > p.t1) return null;
    for (const ph of p.phases) {
        if (t >= ph.from && t <= ph.to) {
            out.line = ph.line; out.head = ph.head(t); out.v = ph.v(t); out.flipped = false;
            out.stand = !!ph.stand; out.since = t - (ph.came ?? ph.from); out.until = ph.to - t; out.stays = !!ph.stays;
            return out;
        }
    }
    return null;
}

export { line };

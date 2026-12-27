// When the trains go by a place along the line (the lookout towers: world/lookout/), read out of the very plans they are drawn
// from (plan.ts, line.ts), so what a board says is what one sees; and what a board there says of each. Pure, tested.
import { type TrainCall } from '@elmhood/protocol';
import { at, project, type Line } from '../world/rail/railData.ts';
import { due, newTime } from './due.ts';
import type { Phase, Plan } from './plan.ts';

/** `from`: its front is there (ms); `to`: its last car has gone by; `north`: which way it goes there; `left`: it has been at Älmhult by then. */
export type Passing = { call: TrainCall; from: number; to: number; north: boolean; left: boolean };

/** A place is by a track no farther off than this (m): both of a double track, none that turns off. */
const BY = 9;

const o = { x: 0, y: 0, z: 0, tx: 0, tz: 1, i: 0 };
type On = { s: number; north: boolean } | null;
const places = new WeakMap<Line, Map<string, On>>();
/** How far along `l` the place is, and whether one goes north there; null: `l` doesn't go by it. */
function placeOn(l: Line, x: number, z: number): On {
    let m = places.get(l);
    if (!m) places.set(l, (m = new Map()));
    const key = `${x},${z}`;
    let on = m.get(key);
    if (on === undefined) {
        const p = project(l, x, z);
        on = p.d > BY ? null : { s: p.s, north: at(l, p.s, o).tz < 0 };
        m.set(key, on);
    }
    return on;
}

/** When the front gets to `s` in this part of the run, or null: a train never goes back, so the moment is found by halving. */
function reaches(ph: Phase, s: number): number | null {
    let a = ph.from, b = ph.to;
    if (ph.stand || ph.head(a) > s || ph.head(b) < s) return null;
    while (b - a > 20) { const t = (a + b) / 2; if (ph.head(t) < s) a = t; else b = t; }
    return b;
}

/** When train `p` goes by (x, z); null: it doesn't (it ends before, takes another track, or is gone by then). */
export function passingOf(p: Plan, x: number, z: number): Passing | null {
    for (const ph of p.phases) {
        const on = placeOn(ph.line, x, z), from = on && reaches(ph, on.s);
        if (!on || from == null || from < p.t0 || from > p.t1) continue;
        // its last car may go by in a later part of the run
        let to = Infinity;
        for (const q of p.phases) { const w = placeOn(q.line, x, z), t = w && reaches(q, w.s + p.length); if (t != null && t >= from) to = Math.min(to, t); }
        return { call: p.call, from, to: to < Infinity ? to : from + (p.length / Math.max(1, ph.v(from))) * 1000, north: on.north,
            // (the world's middle is Älmhult's station)
            left: on.north === z < 0 };
    }
    return null;
}

/** The trains that go by (x, z), those there now and those to come, the first one first. */
export function passings(plans: readonly Plan[], x: number, z: number, now: number): Passing[] {
    return plans.flatMap((p) => { const g = passingOf(p, x, z); return g && g.to > now ? [g] : []; }).sort((a, b) => a.from - b.from || (a.call.id < b.call.id ? -1 : 1));
}

/** `soon`: it is here, or in a moment. */
export type PassRow = { time: string; left: string; soon: boolean; north: boolean; to: string; train: string; station: string; news: string; made: boolean };

/** Nearer than this a train's time hardly changes (its arrival and departure are settled: trainCame.ts, trainGo.ts); before, it is "ca". */
export const SURE = 3;
const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' });
const hm = (t: number) => fmt.format(new Date(t));

/** What the board says of each. `told`: the trains are Trafikverket's and fresh (due.ts). `station`: its time in Älmhult's timetable;
 *  a freight train has none, and its time here is made up (`made`). */
export function passRows(list: readonly Passing[], now: number, told: boolean, most: number): PassRow[] {
    return list.slice(0, most).map(({ call: c, from, north, left }) => {
        const min = Math.ceil((from - now) / 60_000), made = c.kind === 'freight';
        // when it left Älmhult, or when it gets there
        const d = made ? null : due(c, !left && c.arr ? 'arr' : c.dep ? 'dep' : 'arr', now, told), t = d?.t ?? (left ? c.dep ?? c.arr : c.arr ?? c.dep);
        return {
            time: hm(from), left: from <= now ? 'Nu!' : min <= 1 ? 'Strax' : min <= SURE ? `${min} min` : `ca ${min} min`, soon: from - now <= 60_000, north,
            to: c.to || (north ? 'Norrut' : 'Söderut'), train: made ? 'Godståg' : `${c.product} ${c.ident}`.trim(),
            station: made || !t ? '' : hm(t), made,
            news: d?.late ? 'Försenat' : d && newTime(d) ? `Ny tid ${hm(d.est)}` : c.pass && !made ? 'Stannar ej' : '',
        };
    });
}

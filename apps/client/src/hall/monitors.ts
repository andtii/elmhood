// What the monitors in the station's waiting hall show (pure, tested): the next trains and buses,
// and where they all are at this moment. Drawn by monitorDraw.ts.
import { arrives, changesAt, leaves, turnsBack, type TrainCall, type TrainNear } from '@elmhood/protocol';
import { due, newTime } from '../trains/due.ts';
import { departures, pointAt, seenAt, type Live, type Prepared } from '../buses/plan.ts';

const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' });
export const clock = (ms: number) => fmt.format(new Date(ms));

/** A row on the trains' monitor. `news`: a new time, or (`word`) that it is late or cancelled (`off`). */
export type TrainRow = { time: string; place: string; track: string; train: string; news: string; off: boolean; word: boolean };

/** Trains that stop here: the next to leave and the next to come. One stays up until it has gone, and half a minute more (`told`: due.ts). */
export function trainRows(calls: TrainCall[], now: number, leave: number, come: number, told: boolean): { leaving: TrainRow[]; coming: TrainRow[] } {
    const rows = (which: 'dep' | 'arr', most: number) => calls
        .flatMap((c) => { const d = c.pass ? null : due(c, which, now, told); return d ? [{ c, d }] : []; })
        .sort((a, b) => a.d.est - b.d.est || (a.c.id < b.c.id ? -1 : 1))
        .slice(0, most)
        .map(({ c, d }) => ({
            time: clock(d.t), place: which === 'dep' ? c.to : c.from, track: c.track, train: c.product, off: !!c.canceled, word: !!c.canceled || d.late,
            news: c.canceled ? 'Inställt' : d.late ? 'Försenat' : newTime(d) ? clock(d.est) : '',
        }));
    return { leaving: rows('dep', leave), coming: rows('arr', come) };
}

/** The station's stops all have this name in the timetable. */
export const STATION = 'Älmhult station';
export type BusRow = { time: string; line: string; town: boolean; to: string; bay: string; news: string; off: boolean };

/** The town's loops say "Älmhult station via Haganäs": from the station only the way round says anything. */
const onwards = (head: string) => (head.startsWith(`${STATION} via `) ? `V${head.slice(STATION.length + 2)}` : head);

/** The next buses from the station. One that only says the station itself is at its end here, so it is left out. */
export function busRows(p: Prepared, live: Live, now: number, most: number): BusRow[] {
    const stops = new Set(p.tt.stops.flatMap((s, i) => (s.name === STATION ? [i] : [])));
    return departures(p, stops, now, live, most * 3).filter((d) => d.head !== STATION).slice(0, most).map((d) => {
        const off = Number.isNaN(d.delay);
        return {
            time: clock(d.time), line: d.line, town: p.tt.routes[d.trip.r]!.town, to: onwards(d.head), bay: p.tt.stops[d.stop]!.code, off,
            news: off ? 'Inställd' : d.delay >= 60 ? clock(d.time + d.delay * 1000) : '',
        };
    });
}

export type BusDot = { key: string; line: string; town: boolean; x: number; z: number };

/** Where every bus in town is, as it is drawn in the streets. */
export function busDots(p: Prepared, live: Live, now: number): BusDot[] {
    const at = { x: 0, z: 0, dx: 0, dz: 0 };
    return seenAt(p, now, live).map(({ run, s }) => {
        const t = p.tt.trips[run.trip]!, r = p.tt.routes[t.r]!;
        pointAt(p.lines[t.sh]!, s, at);
        return { key: run.key, line: r.short, town: r.town, x: at.x, z: at.z };
    });
}

/** A train on the line through town: `s` metres from the station, north positive. */
export type OnLine = { ident: string; product: string; s: number; dir: number; say: string };
/** The strip beside the map reaches this far each way (m). */
export const REACH = 16_000;
/** A fix is carried on by the train's speed for at most this long (ms). */
const CARRY = 60_000;

const minutes = (ms: number) => Math.max(1, Math.round(ms / 60_000));

/**
 * The trains on the line now, within `reach` m of the station (the town map: the whole line). From their GPS; where there is none (no key, or a train that isn't
 * heard of), from when they are due: `fast` m/s on the line and slower in.
 */
export function trainsOnLine(calls: TrainCall[], near: TrainNear[], now: number, fast = 42, reach = REACH): OnLine[] {
    const out: OnLine[] = [], known = new Set<string>();
    // a set that turns back in Älmhult is one train at a time: the one that came in, then the one it goes back as
    const other = new Set<string>(), backs = turnsBack(calls);
    for (const c of calls) { const b = backs.get(c.id); if (b) other.add(now < changesAt(arrives(c), leaves(b)) ? b.ident : c.ident); }
    const say = (c: TrainCall | undefined, s: number, dir: number): string => {
        const here = Math.abs(s) < 400;
        if (c && !c.pass && here && (c.depAct ?? Infinity) > now) return c.track ? `står på spår ${c.track}` : 'är inne';
        const to = c ? arrives(c) : 0;
        if (s * dir < 0 && to > now) return `${c!.pass ? 'passerar' : 'här'} om ${minutes(to - now)} min`;
        if (c?.to && s * dir >= 0) return `mot ${c.to}`;
        return dir > 0 ? 'norrut' : dir < 0 ? 'söderut' : '';
    };
    for (const n of near) {
        const c = calls.find((x) => x.ident === n.ident && !x.canceled);
        const carried = n.s + n.dir * Math.max(0, n.v) * (Math.min(CARRY, Math.max(0, now - n.at)) / 1000);
        // one that stops here doesn't run on through the station on what it did before
        const s = c && !c.pass && n.s * n.dir < 0 && carried * n.dir > 0 ? 0 : carried;
        known.add(n.ident);
        if (Math.abs(s) <= reach && !other.has(n.ident)) out.push({ ident: n.ident, product: n.product || 'Tåg', s, dir: n.dir, say: say(c, s, n.dir) });
    }
    for (const c of calls) {
        if (known.has(c.ident) || other.has(c.ident) || c.canceled) continue;
        const dir = c.dir === 'N' ? 1 : -1, come = arrives(c), gone = leaves(c) || (come ? come + 120_000 : 0);
        const v = c.pass ? (c.speed ?? fast) : fast, slow = c.pass ? 0 : 40;
        let s: number;
        if (come && now < come) s = -dir * Math.max(0, ((come - now) / 1000 - slow) * v);
        else if (gone && now < gone) s = 0;
        else if (gone) s = dir * Math.max(0, ((now - gone) / 1000 - slow) * v);
        else continue;
        // one that starts here isn't anywhere before it has come in; one that ends here isn't after
        if ((!c.arr && now < gone - 600_000) || (!c.dep && now > come + (backs.has(c.id) ? 600_000 : 120_000))) continue;
        if (Math.abs(s) <= reach) out.push({ ident: c.ident, product: c.product, s, dir, say: say(c, s, dir) });
    }
    return out.sort((a, b) => b.s - a.s || (a.ident < b.ident ? -1 : 1));
}

/** Where labels of height `h` go so that none meet, each as near its place as it can; `ys` from the top down. */
export function spread(ys: number[], h: number, top: number, bottom: number): number[] {
    const out = [...ys];
    for (let i = 0; i < out.length; i++) out[i] = Math.max(out[i]!, i ? out[i - 1]! + h : top);
    for (let i = out.length - 1; i >= 0; i--) out[i] = Math.min(out[i]!, i < out.length - 1 ? out[i + 1]! - h : bottom);
    return out;
}

/** The main line's heading past the station, as the server has it (server/src/trainpos.velt). */
const ALONG = [0.4226, -0.9063] as const;

/** The place on the main line `s` metres from the station, or null beyond the town's rails. */
export function railAt(s: number, edges: { kind: string; pts: [number, number, number][] }[]): [number, number] | null {
    const along = (p: readonly number[]) => p[0]! * ALONG[0] + p[2]! * ALONG[1];
    for (const e of edges) {
        if (e.kind !== 'main') continue;
        for (let i = 1; i < e.pts.length; i++) {
            const a = e.pts[i - 1]!, b = e.pts[i]!, sa = along(a), sb = along(b);
            if ((s - sa) * (s - sb) > 0 || sa === sb) continue;
            const f = (s - sa) / (sb - sa);
            return [a[0] + f * (b[0] - a[0]), a[2] + f * (b[2] - a[2])];
        }
    }
    return null;
}

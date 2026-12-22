// The buses on the town map (map/Map.tsx): every bus on the road at a moment, where it is and which
// way it drives, with what its card says (line, where to, next stop, how late, live or timetable).
// From the same timetable, delays and clock as the buses in the streets (seenAt, plan.ts), so the map
// and the street agree. Pure.
import type { BusTimetable } from '@elmhood/protocol';
import { headAt, pointAt, schedOf, seenAt, type Live, type Prepared } from '@elmhood/buses';
import region from '../../../../town/region.json';
import grid from '../../../../town/grid.json';
import { areaKey } from '../world/stream/towns.ts';
import { LINE_TOWNS } from './line.ts';
import { watched } from '../version/watch.ts';

/** A timetable the map can show: its key ('' Älmhult's), the box its buses drive in, and how to fetch it. */
export type BusSource = { key: string; minX: number; maxX: number; minZ: number; maxZ: number; load: () => Promise<BusTimetable> };

const townFiles = import.meta.glob<{ default: unknown }>('../../../../town/areas/*/buses.json');
const lineFiles = import.meta.glob<{ default: unknown }>('../../../../town/bus-lines/*.json');
/** How far out of its town a line that leaves the kommun is looked for (m). */
const OUT = 4000;
const asTimetable = (m: { default: unknown }) => m.default as BusTimetable;

/** Every timetable the map can show buses from: Älmhult's (town/buses.json) and each town's of the
 *  region with buses of its own (town/areas/<key>/buses.json). One place: a timetable of another kind
 *  (lines between the towns) is one more entry here, with the box its buses drive in. */
export function busSources(): BusSource[] {
    const home = { minX: grid.area.txMin * 250, maxX: (grid.area.txMax + 1) * 250, minZ: -(grid.area.tyMax + 1) * 250, maxZ: -grid.area.tyMin * 250 };
    const out: BusSource[] = [{ key: '', ...home, load: () => watched(() => import('../../../../town/buses.json'))().then(asTimetable) }];
    for (const t of region.towns) {
        const file = townFiles[`../../../../town/areas/${areaKey(t.name)}/buses.json`];
        if (file) out.push({ key: areaKey(t.name), minX: t.minX, maxX: t.maxX, minZ: t.minZ, maxZ: t.maxZ, load: () => file().then(asTimetable) });
    }
    // the lines between the towns (line.ts): their buses the whole way, in the box round the towns they join (one that
    // drives out of the kommun from its only town: OUT round that one)
    for (const [name, keys] of Object.entries(LINE_TOWNS)) {
        const file = lineFiles[`../../../../town/bus-lines/${name}.json`];
        const boxes = out.filter((s) => keys.includes(s.key));
        const m = boxes.length === 1 ? OUT : 0;
        if (file && boxes.length) out.push({ key: `line:${name}`, minX: Math.min(...boxes.map((b) => b.minX)) - m, maxX: Math.max(...boxes.map((b) => b.maxX)) + m, minZ: Math.min(...boxes.map((b) => b.minZ)) - m, maxZ: Math.max(...boxes.map((b) => b.maxZ)) + m, load: () => file().then(asTimetable) });
    }
    return out;
}

export type BusMark = {
    /** the run (`trip|date`) and its town (''), which stays the same while it drives: what a tap keeps */
    key: string;
    town: string;
    /** the bus whatever timetable it is in: its GTFS trip id and date (a line's trip is in several: one mark) */
    bus: string;
    /** how many calls that timetable has of it (the one with most drives it the whole way) */
    calls: number;
    /** where its front door is, and the way it drives (a unit vector) */
    x: number; z: number; dx: number; dz: number;
    /** the number on the bus */
    line: string;
    /** where it is going, as its sign says at its next stop */
    head: string;
    /** the stop it stands at, or comes to next ('' when it leaves the town next) */
    next: string;
    /** whether it stands at `next` */
    standing: boolean;
    /** how late it is (s; less than 0: early) */
    delay: number;
    /** whether that comes from the live feed (a GPS fix or a prediction), else the timetable */
    live: boolean;
};

const A = { x: 0, z: 0, dx: 0, dz: 0 };

/** The buses of `p` on the road at epoch ms t, as the map draws them. */
export function busMarks(p: Prepared, t: number, live: Live, town: string): BusMark[] {
    const out: BusMark[] = [];
    for (const seen of seenAt(p, t, live)) {
        const { run, pose } = seen, trip = p.tt.trips[run.trip], sc = schedOf(p, run.trip);
        pointAt(sc.line, seen.s, A);
        const len = Math.hypot(A.dx, A.dz) || 1;
        // the next call: the one it stands at, else the first ahead of it
        let k = pose.standing && pose.stop >= 0 ? sc.stop.indexOf(pose.stop) : -1;
        if (k < 0) for (let j = 0; j < sc.stop.length; j++) if (sc.s[j] > pose.s + 0.5) { k = j; break; }
        const si = k >= 0 ? sc.stop[k]! : -1;
        out.push({
            key: run.key, town, bus: `${trip.id}|${run.date}`, calls: trip.c.length / 4,
            x: A.x, z: A.z, dx: A.dx / len, dz: A.dz / len,
            line: p.tt.routes[trip.r]!.short,
            head: headAt(p, trip, Math.max(0, k)),
            next: si >= 0 ? p.tt.stops[si]!.name : '',
            standing: pose.standing && si >= 0 && pose.stop === si,
            delay: run.delay,
            live: live.delay.has(run.key),
        });
    }
    return out;
}

/** What the card says about how late a bus is: "i tid", "3 min sen", "1 min före". */
export function lateText(delay: number): string {
    const m = Math.round(delay / 60);
    return m === 0 ? 'i tid' : m > 0 ? `${m} min sen` : `${-m} min före`;
}

/** The card of a bus: line, where to, next stop and how late (live or timetable). */
export function busCard(b: BusMark): string {
    const next = b.next ? `${b.standing ? 'står vid' : 'nästa'} ${b.next}` : 'på väg ut ur stan';
    return `🚌 Linje ${b.line} mot ${b.head} · ${next} · ${b.live ? `${lateText(b.delay)} (realtid)` : 'enligt tidtabellen'}`;
}

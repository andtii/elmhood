// Where people stop on their way: in front of the event billboard for a look, and outside the venue
// of an event that is on now (one the town's calendar really lists). Pure, tested.
import type { TownEvent } from '@elmhood/protocol';
import { SCREEN_FOOT, SPOT, toLocal } from '../events/place.ts';
import { chance } from './mood.ts';
import type { Net, Place } from '@elmhood/walk';
import { outOf, pathAt, type Path, type Spot } from '@elmhood/walk';

/** A stop on a walk: after s m, for ms, facing yaw (NaN: as they came). */
export type Pause = { s: number; ms: number; yaw: number };

/** Every third passer-by or so stops in front of the billboard's screen. */
export function look(id: string, path: Path): Pause | null {
    if (chance(`look:${id}`) > 0.4) return null;
    const o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
    // each at a place of their own
    const want = -5 - 4 * chance(`spot:${id}`);
    let best = Infinity, at = -1, yaw = 0;
    for (let s = 2; s < path.len - 2; s += 0.5) {
        pathAt(path, s, o);
        // the place before the screen is within 16 m of it: from farther off, straight on to where the way may come so near
        const far = Math.hypot(o.x - SPOT.x, o.z - SPOT.z) - 17;
        if (far > 0) { s += Math.floor(far * 2) / 2; continue; }
        const [x, z] = toLocal(o.x, o.z);
        if (z > -3.5 || z < -14 || Math.abs(x) > 7) continue;
        if (path.cross.some((c) => s > c.from - 1 && s < c.to + 1)) continue;
        const d = Math.abs(z - want) + Math.abs(x) * 0.3;
        if (d < best) { best = d; at = s; yaw = facing(o.x, o.z, SCREEN_FOOT[0], SCREEN_FOOT[1]); }
    }
    return at < 0 ? null : { s: at, ms: 5000 + 9000 * chance(`long:${id}`), yaw };
}

export const facing = (x: number, z: number, tx: number, tz: number) => Math.atan2(-(tx - x), -(tz - z));

const MIN = 60_000;
/** No celebrations: nobody gathers for these. */
const FESTIVE = /jul|lucia|advent|påsk|pask|midsommar|valborg|nyår|högtid|nationaldag|halloween|allhelgona|fest\b/i;
/** Guests come from this long before it starts (ms), and the last leave that long after it ends. */
export const BEFORE = 35 * MIN, AFTER = 30 * MIN;

/** Is it one people stand about for at moment t? */
export function drawing(e: TownEvent, t: number): boolean {
    if (e.allDay || e.end <= e.start || e.end - e.start > 8 * 60 * MIN) return false;
    if ([e.title, ...e.categories].some((c) => FESTIVE.test(c))) return false;
    return t > e.start - BEFORE && t < e.end + AFTER;
}

const plain = (s: string) => s.toLowerCase().replace(/^älmhults? /, '').replace(/[^a-zåäöé0-9]+/g, ' ').trim();
/** The middle of Stortorget. */
const SQUARE: [number, number] = [146, -62];

/** The network's vertex on the ground nearest (x, z), within `r` m; -1: none. */
export function vertexBy(net: Net, x: number, z: number, r: number): number {
    let v = -1, best = r;
    for (let i = 0; i < net.n; i++) {
        const d = Math.hypot(net.x[i] - x, net.z[i] - z);
        if (d < best && Number.isNaN(net.y[i])) { best = d; v = i; }
    }
    return v;
}

/** The network vertex people gather at for something at `venue`; -1: unknown. */
export function venueAt(net: Net, venue: string): { v: number; door: number } | null {
    const name = plain(venue);
    if (!name) return null;
    if (name.includes('stortorget')) {
        const v = vertexBy(net, SQUARE[0], SQUARE[1], 30);
        return v < 0 ? null : { v, door: -1 };
    }
    let found: Place | null = null;
    for (const p of net.places) {
        if (!p.n || p.k === 'home') continue;
        const n = plain(p.n);
        if (n === name) { found = p; break; }
        if (n.length > 4 && name.length > 4 && (name.includes(n) || n.includes(name))) found ??= p;
    }
    // on the pavement outside its door
    return found && { v: outOf(net, found.v).pop()!, door: found.v };
}

/** Whether the people of town `key` gather at the calendar's events: Älmhult's calendar is Älmhult's,
 *  so only Älmhult's people (''), and only for real events (`source` live), never the sample's. */
export const gathersAt = (key: string, source: string) => key === '' && source === 'live';

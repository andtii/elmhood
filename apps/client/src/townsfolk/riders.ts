// The townsfolk who take the bus: who waits at a stop for which bus, who gets off it, and how one steps aboard
// (docs/design/townsfolk.md, "The bus"). Everything follows from the timetable, the date and the place, so every
// client has the same people at the same stop. Pure, tested; busFolk.ts
// asks for these near the player.
import { hashString, swedishDay, townTime } from '@elmhood/protocol';
import { delayAt, leadsOn, onSet, pointAt, prevDate, runKey, schedOf, serviceBase, tripsOn, MIN_DWELL, type Live, type Point, type Prepared } from '@elmhood/buses';
import type { Net } from '@elmhood/walk';
import { rng } from '../world/nature/rand.ts';
import { pickNear, walk, type Person, type Walk } from './plan.ts';

/** A bus somebody takes: its run (and its service day's time 0, ms), when they are at the stop (ms, the townsfolk's clock), which of the trip's calls, and the how many-th they are on or off there. */
export type BusTie = { key: string; base: number; there: number; k: number; i: number; off: boolean };
/** One call of a bus: when it is due (ms, the buses' clock), and where its front door stops. */
export type Call = { id: string; key: string; trip: number; base: number; k: number; due: number; x: number; z: number; dx: number; dz: number; last: boolean; first: boolean };

const MIN = 60_000;
/** They are there this long before the bus is due, at most (ms); and live this near the stop (m). */
const EARLY = 6 * MIN, REACH = 420;
/** Calls are looked for so far ahead: the longest walk there and the longest wait (ms). */
export const AHEAD = 15 * MIN;
/** At most so many get on, or off, at a stop: they are through the door before it shuts. */
export const MOST = 5;
/** From the middle of the bus's way: the row they wait in, and the next one behind it (m); how far back from the front door they stand. */
const ROWS = [2.75, 3.6] as const, BACK = 4.6;

/** How full the buses are at this hour of a weekday (0..1); at weekends a third. */
export function busy(ms: number): number {
    const { day, min } = townTime(ms), h = min / 60;
    const f = h < 5.5 || h > 23 ? 0 : h < 6.5 ? 0.5 : h < 8.5 ? 1 : h < 13 ? 0.45 : h < 17.5 ? 0.9 : h < 20 ? 0.45 : 0.25;
    return day > 4 ? f / 3 : f;
}

/** How many wait at a call, or get off there: more where more buses go, most at the station. */
export function howMany(p: Prepared, c: Call, off: boolean): number {
    const s = p.tt.stops[schedOf(p, c.trip).stop[c.k]!]!, r = rng(hashString(`${off ? 'off' : 'on'}:${c.id}`));
    const pull = 0.35 + Math.min(1.1, s.deps / 40) + (/station/i.test(s.name) ? 1.6 : 0);
    const n = Math.min(MOST, Math.floor(busy(c.due) * pull * (0.5 + r()) + r()));
    // a short stop between the towns: two at most are through the door in time
    const sc = schedOf(p, c.trip);
    return !c.first && !c.last && sc.dep[c.k]! - sc.arr[c.k]! < MIN_DWELL - 1 ? Math.min(2, n) : n;
}

const at: Point = { x: 0, z: 0, dx: 0, dz: -1 };
/** The calls within `view` m of (x, z) whose bus hasn't gone yet and is due within AHEAD. */
export function callsNear(p: Prepared, t: number, live: Live, x: number, z: number, view: number): Call[] {
    const out: Call[] = [], today = swedishDay(t);
    for (const date of [today, prevDate(today)]) {
        const di = p.dateIdx.get(date);
        if (di === undefined) continue;
        const base = serviceBase(date), tau = (t - base) / 1000, on = onSet(p, di);
        for (const ti of tripsOn(p, di)) {
            const key = runKey(ti, date), sc = schedOf(p, ti);
            if (live.canceled.has(key) || sc.from - tau > AHEAD / 1000 || tau - sc.to > 3700) continue;
            // the second bus of two that go together is let go by
            if (leadsOn(p, ti, on, date, live.canceled).length) continue;
            const late = delayAt(live, key, t), n = sc.stop.length;
            for (let k = 0; k < n; k++) {
                if (sc.stop[k]! < 0 || sc.dep[k]! + late + 240 < tau || sc.arr[k]! - tau > AHEAD / 1000) continue;
                pointAt(sc.line, sc.s[k]!, at);
                if (Math.hypot(at.x - x, at.z - z) > view) continue;
                out.push({ id: `${key}:${k}`, key, trip: ti, base, k, due: base + sc.dep[k]! * 1000, ...at, first: k === 0, last: k === n - 1 });
            }
        }
    }
    return out;
}

/** The nearest vertex of the walking network on the stop's own side of the road; -1: none. A straight pavement has few: so up to
 *  40 m along the road, but there only one right beside it. */
export function kerbVertex(net: Net, c: Pick<Call, 'x' | 'z' | 'dx' | 'dz'>): number {
    let v = -1, best = 40;
    for (let i = 0; i < net.n; i++) {
        const ex = net.x[i]! - c.x, ez = net.z[i]! - c.z;
        if (ex > best || ex < -best || ez > best || ez < -best || !Number.isNaN(net.y[i]!)) continue;
        const right = -ex * c.dz + ez * c.dx, d = Math.hypot(ex, ez);
        if (right > 1.3 && d < best && (d < 15 || right < 7)) { best = d; v = i; }
    }
    return v;
}

/** A place to stand (the ground's height there); null: something is there. */
export type Stand = (x: number, z: number) => number | null;

/** Where up to `n` people wait: by the front door's place and back along the kerb, off what stands there. */
export function waitSpots(c: Pick<Call, 'id' | 'x' | 'z' | 'dx' | 'dz'>, n: number, stand: Stand): { x: number; y: number; z: number; yaw: number }[] {
    const out: { x: number; y: number; z: number; yaw: number }[] = [], r = rng(hashString(`spot:${c.id}`));
    const rx = -c.dz, rz = c.dx, road = Math.atan2(rx, rz);   // to the right of the bus's way; facing the road
    for (let j = 0; j < 14 && out.length < n; j++) {
        const back = 0.4 + ((j >> 1) / 6) * BACK + r() * 0.35, side = ROWS[j & 1]! + r() * 0.3, turn = (r() - 0.5) * 1.1;
        const x = c.x - c.dx * back + rx * side, z = c.z - c.dz * back + rz * side;
        if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 0.75)) continue;
        const y = stand(x, z);
        if (y !== null) out.push({ x, y, z, yaw: road + turn });
    }
    return out;
}

const MOVE = 1.35;
type Who = (id: number) => Person | null;
/** A grown resident for a draw, or null. */
function someone(person: Who, people: number, r: () => number): Person | null {
    for (let i = 0; i < 6; i++) { const p = person(Math.floor(r() * people)); if (p && p.role !== 'child') return p; }
    return null;
}

/** Those who come to take the bus at call `c`: from a door near the stop's vertex `v`, to wait each on their spot. `shift`: from the buses' clock to the townsfolk's (ms). */
export function comers(net: Net, person: Who, people: number, c: Call, v: number, spots: ReturnType<typeof waitSpots>, shift: number): Walk[] {
    const doors = net.places.filter((p) => p.k !== 'bench' && Math.hypot(net.x[p.v]! - net.x[v]!, net.z[p.v]! - net.z[v]!) > 20), out: Walk[] = [];
    spots.forEach((s, i) => {
        const r = rng(hashString(`on:${c.id}:${i}`)), p = someone(person, people, r), from = pickNear(net, doors, v, r, REACH);
        if (!p || !from) return;
        const span = Math.hypot(net.x[from.v]! - net.x[v]!, net.z[from.v]! - net.z[v]!), there = c.due - (1 + r() * (EARLY / MIN - 1)) * MIN;
        out.push(walk({
            id: `b${c.id}.${i}`, p: { ...p, home: from }, from: from.v, to: from.v, via: [v], day: 0, must: true, speed: p.speed, hurry: 1,
            start: there - ((span * MOVE) / p.speed) * 1000 + shift, until: c.due + 75 * MIN + shift, back: 0, stand: { x: s.x, z: s.z, yaw: s.yaw, y: s.y },
            bus: { key: c.key, base: c.base, k: c.k, i, off: false, there: there + shift }, span: span * 2, near: 0,
        }));
    });
    return out;
}

/** When the i-th one is at the door, getting on or off (s after the bus has come). */
export const TURN = (i: number) => 2 + i * 1.25;

/** Those who get off at call `c` by the door at `door` (the floor's height there): home, or where they are going. `came`: when the bus came (ms, the townsfolk's clock). */
export function leavers(net: Net, person: Who, people: number, c: Call, v: number, n: number, door: { x: number; y: number; z: number }, came: number): Walk[] {
    const doors = net.places.filter((p) => p.k !== 'bench' && Math.hypot(net.x[p.v]! - net.x[v]!, net.z[p.v]! - net.z[v]!) > 20), out: Walk[] = [];
    for (let i = 0; i < n; i++) {
        const r = rng(hashString(`off:${c.id}:${i}`)), p = someone(person, people, r), to = pickNear(net, doors, v, r, REACH);
        if (!p || !to) continue;
        out.push(walk({
            id: `o${c.id}.${i}`, p: { ...p, home: to }, from: v, to: to.v, day: 0, must: true, speed: p.speed, hurry: 1, start: came + TURN(i) * 1000,
            stand: { x: door.x, z: door.z, yaw: 0, y: door.y }, bus: { key: c.key, base: c.base, k: c.k, i, off: true, there: came }, span: Math.hypot(net.x[to.v]! - net.x[v]!, net.z[to.v]! - net.z[v]!), near: 0,
        }));
    }
    return out;
}

type XYZ = { x: number; y: number; z: number };
/** On their way aboard: from where they waited to before the door and in, `gone` m of it. */
export type Boarding = XYZ & { yaw: number; /** m left to go */ left: number };
/** Where somebody getting on is, `gone` m from `spot`, by way of `out` before the door to `within`. */
export function aboardAt(spot: XYZ, out: XYZ, within: XYZ, gone: number, to: Boarding): Boarding {
    const a = Math.hypot(out.x - spot.x, out.z - spot.z), b = Math.hypot(within.x - out.x, within.z - out.z);
    const first = gone < a, p = first ? spot : out, q = first ? out : within, l = first ? a : b, u = l > 0 ? Math.min(1, (first ? gone : gone - a) / l) : 1;
    to.x = p.x + (q.x - p.x) * u; to.z = p.z + (q.z - p.z) * u;
    // up the step at the bus's side, not all the way across the pavement
    to.y = p.y + (q.y - p.y) * (first ? u : Math.min(1, u * 1.6));
    if (l > 0.01) to.yaw = Math.atan2(p.x - q.x, p.z - q.z);
    to.left = Math.max(0, a + b - gone);
    return to;
}
/** How fast one walks who has `left` m to the seat and `time` s until the doors shut: as always, or hurrying. */
export const paceTo = (left: number, time: number) => Math.max(1.35, Math.min(3.2, left / Math.max(0.4, time - 1.2)));

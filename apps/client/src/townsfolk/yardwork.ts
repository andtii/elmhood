// Those who work in their gardens: who is out, with what, and where they are at a moment. At which houses, when and with what follows
// from the house's id, the day and the weather of that hour, so everybody sees the same; nothing is sent. Nobody lives there by name:
// whoever comes out is one of the townsfolk's figures. The places are worked out in the tile worker (world/gardens/room.ts). Pure, tested.
import { sitsOut } from '../sky/season.ts';
import { hashString, wrapAngle } from '@elmhood/protocol';
import { buildingFacade, houseLook, isHouse, outOfDoor, type GenTile, type XZ } from '@elmhood/town-kit';
import { liftAt } from '@elmhood/walk';
import { sampleGrid } from '../../../../packages/protocol/src/pastEdge.ts';
import { gardenRoom } from '../world/gardens/room.ts';
import type { Garden } from '../world/gardens/plan.ts';
import { rng } from '../world/nature/rand.ts';
import type { Site } from '../world/site.ts';
import type { Weather } from '../sky/weather.ts';
import { chance } from './mood.ts';
import { weekend } from './clock.ts';
import { EACH, piecesOn, restIn, washing, type Line, type Table } from './terrace.ts';

/** With what one works. */
export type Work = 'shovel' | 'broom' | 'rake' | 'can' | 'mower' | 'wash' | 'sit';
/** A garden as somebody works in it: before its door, and the way there from right outside it, over its landing and down its steps (each point's third: m over the ground); places on its lawn, each seen from the door and from the others; two ends of a
 *  strip of lawn to mow, and the way to its side; places along its path or drive, from the house out. */
export type Yard = { id: string; door: XZ; out?: [number, number, number][]; lawn: XZ[]; mow: { a: XZ; b: XZ; side: XZ } | null; way: XZ[]; table?: Table; line?: Line };

const PLACES = 6, TRIES = 50;
/** So wide is a swath (m), so many are mown side by side, and so much room the mower wants beside its middle. */
const SWATH = 0.5, SWATHS = 5, BESIDE = 0.35;
/** Along a path or a drive they move on so far at a time (m). */
const STEP = 1.1;
/** Round the house one goes so far off its walls (m). */
const ROUND = 0.95;

/** The gardens of a tile somebody may work in: never at a house made by hand (it has none of ours), nor in one that was seen in life. */
export function yardsOf(t: Pick<GenTile, 'bounds' | 'buildings'>, gardens: readonly Garden[], site: Site): Yard[] {
    const out: Yard[] = [], seen = new Set(t.buildings.filter((b) => b.garden).map((b) => b.id));
    for (const g of gardens) {
        if (seen.has(g.id)) continue;
        const room = gardenRoom(t, gardens, site, g), door = room?.byDoor([0.3, 0.9], [0, 0.6, -0.6, 1.3, -1.3], room.free, true);
        if (!room || !door) continue;
        const r = rng(hashString(`yard:${g.id}`)), lawn: XZ[] = [], { x0, x1, z0, z1 } = room, all = () => [door, ...lawn];
        for (let i = 0; i < TRIES && lawn.length < PLACES; i++) {
            const p: XZ = [x0 + r() * (x1 - x0), z0 + r() * (z1 - z0)];
            if (all().every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.8) && room.lawn(p[0], p[1], 0.2) && all().every((q) => room.walks(p, q))) lawn.push(p);
        }
        // to mow: the longest way between two of them with room for the swaths beside it
        let mow: Yard['mow'] = null;
        const ways = lawn.flatMap((a) => lawn.flatMap((b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return l > 3.5 ? [{ a, b, l }] : []; })).sort((p, q) => q.l - p.l);
        for (const { a, b, l } of ways) {
            const side: XZ = [-(b[1] - a[1]) / l * SWATH, (b[0] - a[0]) / l * SWATH];
            let ok = true;
            // (the outermost first: that is where there is no room)
            for (let k = SWATHS - 1; ok && k >= 0; k--) for (let u = 0; ok && u <= l + 0.3; u += 0.4) { const f = Math.min(1, u / l); ok = room.lawn(a[0] + (b[0] - a[0]) * f + side[0] * k, a[1] + (b[1] - a[1]) * f + side[1] * k, BESIDE); }
            if (ok) { mow = { a, b, side }; break; }
        }
        // the path or the drive they can be all along, the longest
        let way: XZ[] = [];
        for (const s of g.strips) {
            const l = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), n = Math.floor(l / STEP);
            let run: XZ[] = [];
            const ends = () => {
                if (run.length && Math.hypot(run[0]![0] - door[0], run[0]![1] - door[1]) > Math.hypot(run.at(-1)![0] - door[0], run.at(-1)![1] - door[1])) run.reverse();
                if (run.length > Math.max(2, way.length) && room.walks(door, run[0]!)) way = run;
                run = [];
            };
            for (let k = 0; k <= n; k++) {
                const p: XZ = [s.a[0] + ((s.b[0] - s.a[0]) * k * STEP) / l, s.a[1] + ((s.b[1] - s.a[1]) * k * STEP) / l];
                if (room.free(p[0], p[1]) && (!run.length || room.walks(run.at(-1)!, p))) run.push(p); else ends();
            }
            ends();
        }
        const { cx, cz, len, wid, angle } = t.buildings.find((b) => b.id === g.id)!.obb, c = Math.cos(angle), s = Math.sin(angle);
        const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([p, q]): XZ => { const u = p! * (len / 2 + ROUND), v = q! * (wid / 2 + ROUND); return [cx + u * c - v * s, cz + u * s + v * c]; });
        const rest = restIn(g, room, door, lawn, corners), out0 = wayOut(t.buildings.find((b) => b.id === g.id)!, site);
        const from = out0 && room.passes([out0.at(-1)![0], out0.at(-1)![1]], door) ? { out: out0 } : {};
        if (lawn.length >= 3 || way.length || rest.table || rest.line) out.push({ id: g.id, door, ...from, lawn: lawn.length >= 3 ? lawn : [], mow, way, ...rest });
    }
    return out;
}

/** From right outside the front door of `b` to the foot of its steps; null: nobody knows. */
function wayOut(b: GenTile['buildings'][0], site: Site): Yard['out'] | null {
    if (!isHouse(b) || !site.terrain) return null;
    const how = site.door(b), f = buildingFacade(b, { ...how, style: houseLook(b).style });
    return (f && outOfDoor(b, f, how))?.map(({ x, z, y }) => [x, z, y === null ? 0 : Math.max(0, b.base + y - sampleGrid(site.terrain!, x, z))]) ?? null;
}

/** They may come out once in so long (ms), and are out for so long at most. */
export const TURN = 40 * 60_000, OUT = 18 * 60_000;
/** From when anybody does (h), and until when by the month: nobody comes out when it is soon dark. */
const FROM = 9, UNTIL = [15, 16, 17, 19, 19, 19, 19, 19, 18, 17, 15, 15], until = (month: number) => UNTIL[month - 1]!;

/** What there is to do in a garden in month `month` (1..12) and weather `a`, and how many of the houses do it in a turn. */
export function workNow(month: number, a: Pick<Weather, 'rain' | 'snowfall' | 'snowCover' | 'airTemperature' | 'wind'>): [Work, number][] {
    if (a.rain > 0.08 || a.snowfall > 0.6 || a.airTemperature < -14 || a.wind > 14) return [];
    if (a.snowCover > 0.25) return [['shovel', 0.22]];
    if (a.airTemperature < 1) return [['broom', 0.06]];
    if (month >= 10) return [['rake', month === 12 ? 0.07 : 0.2], ['broom', 0.04]];
    if (month <= 3) return [['broom', 0.08], ...(month === 3 ? [['rake', 0.08] as [Work, number]] : [])];
    return [['mower', month === 4 ? 0.04 : 0.09], ['can', 0.09], ['rake', 0.03], ...(sitsOut(month) && a.airTemperature >= 15 && a.wind < 9 && a.rain < 0.02 ? [['sit', a.airTemperature >= 19 ? 0.14 : 0.08] as [Work, number]] : [])];
}

export type Leg = { a: XZ; b: XZ; from: number; until: number; /** at it, not just on their way */ works: boolean; yaw: number; /** m over the ground at either end, by the front door */ up?: [number, number]; /** sits down on it (1), sits (0) or gets up (-1) */ sits?: 1 | 0 | -1 };
/** Somebody out in a garden, from `start` (ms) on, along `legs` (s from then). */
export type Outing = { key: string; yard: Yard; work: Work; start: number; legs: Leg[]; seed: number; /** the washing is taken in, not hung up */ fetch?: boolean; /** at which chair */ chair?: number };
const WALK = 1.15, MOWS = 0.75;

/** Who is out at yard `y` in the turn that holds moment `t` (ms); `day`, `month` and `hour`: of the turn's start; `air`: the weather then. `only`: for looking at them, everybody who can, or all with one tool. */
export function outingAt(y: Yard, t: number, when: { day: number; month: number; hour: number }, air: Parameters<typeof workNow>[1], only: Work | 'all' | null = null): Outing | null {
    const n = Math.floor(t / TURN), key = `${y.id}:${n}`;
    if (when.hour < FROM || when.hour >= until(when.month)) return null;
    let u = chance(`garden:${key}`) / (weekend(when.day) ? 1.5 : 1), work: Work | null = null;
    const what = workNow(when.month, air);
    if (only === 'all') u *= what.reduce((n, [, share]) => n + share, 0);
    else if (only) work = only;
    if (!work) for (const [w, share] of what) { if (u < share) { work = w; break; } u -= share; }
    if (!work || !(work === 'mower' ? y.mow : work === 'shovel' || work === 'broom' ? y.way.length : work === 'sit' ? y.table : y.lawn.length)) return null;
    if (work === 'wash') return null;   // (`washOut`)
    const seed = hashString(`gardener:${key}`), legs = legsOf(y, work, rng(seed));
    return { key, yard: y, work, start: n * TURN + (only ? 0 : (seed >>> 8) % 1000) / 1000 * (TURN - OUT), legs, seed };
}

/** Who keeps somebody who sits at the table company, on its other side: at every other one; they come a little after. */
export function company(o: Outing): Outing | null {
    if (o.work !== 'sit' || (o.yard.table?.chairs.length ?? 0) < 2 || o.seed % 2) return null;
    const seed = hashString(`${o.key} too`);
    return { ...o, key: `${o.key}+`, start: o.start + 9000, legs: legsOf(o.yard, 'sit', rng(seed), 1), seed, chair: 1 };
}

type When = { day: number; month: number; hour: number; air: Parameters<typeof workNow>[1] };
/** The washing at yard `y` in the turn that holds moment `t`: whether some hangs there, and who hangs it up or takes it in. `of`: what a turn's start is like. */
export function washOut(y: Yard, t: number, of: (n: number) => When, always = false): { hung: boolean; out: Outing | null } | null {
    if (!y.line) return null;
    const n = Math.floor(t / TURN), what = washing(y.id, n, of, [FROM, until(of(n).month)], always);
    if (!what) return null;
    if (what === 'hangs') return { hung: true, out: null };
    const key = `${y.id}:${n}`, seed = hashString(`gardener:${y.id}:${what === 'fetch' ? n - 3 : n}`), fetch = what === 'fetch';
    return { hung: fetch, out: { key, yard: y, work: 'wash', start: n * TURN + (always ? 0 : ((seed >>> 8) % 1000) / 1000 * (TURN - OUT)), legs: legsOf(y, 'wash', rng(seed)), seed, fetch } };
}
/** How many pieces hang there at moment `t` (all of them: piecesOn). */
export function hanging(line: Line, w: { hung: boolean; out: Outing | null }, t: number): number {
    if (!w.out) return w.hung ? piecesOn(line) : 0;
    const s = (t - w.out.start) / 1000, done = w.out.legs.reduce((n, l) => n + (l.works && s >= (w.out!.fetch ? l.from + 1 : l.until - 1) ? 1 : 0), 0);
    return w.out.fetch ? piecesOn(line) - done : done;
}

function legsOf(y: Yard, work: Work, r: () => number, chair = 0): Leg[] {
    const legs: Leg[] = [];
    const way = y.out ?? [];
    let at: XZ = way.length ? [way[0]![0], way[0]![1]] : y.door, s = 0, yaw = 0;
    const go = (b: XZ, works = false, v = WALK, up?: [number, number]) => {
        const d = Math.hypot(b[0] - at[0], b[1] - at[1]);
        if (d < 0.01) return;
        yaw = Math.atan2(at[0] - b[0], at[1] - b[1]);
        legs.push({ a: at, b, from: s, until: s += d / v, works, yaw, ...(up && { up }) });
        at = b;
    };
    const stay = (time: number, turn = 0) => { yaw += turn; legs.push({ a: at, b: at, from: s, until: s += time, works: true, yaw }); };
    way.forEach(([x, z, up], i) => i && go([x, z], false, WALK, [way[i - 1]![2], up]));
    if (way.length) go(y.door, false, WALK, [way.at(-1)![2], 0]);
    const home = 60, last = OUT / 1000 - home;
    if (work === 'sit') {
        const { way, beside, seat, yaw: faces } = y.table!.chairs[chair]!, to = 9 * 60 + r() * 6 * 60;
        for (const p of way) go(p);
        go(beside);
        yaw = faces;
        for (const [a, b, sits, time] of [[beside, seat, 1, 1], [seat, seat, 0, to], [seat, beside, -1, 1]] as const) legs.push({ a, b, from: s, until: s += time, works: sits === 0, yaw, sits });
        for (const p of [...way].reverse()) go(p);
    } else if (work === 'wash') {
        const { at: mid, way, round } = y.line!;
        for (const p of way) go(p);
        for (let i = 0; i < piecesOn(y.line!); i++) {
            // (from side to side round its corner)
            if (i && i % EACH === 0) { const k = (i / EACH) * 2; go(round[k - 1]!); go(round[k]!); }
            yaw = Math.atan2(at[0] - mid[0], at[1] - mid[1]);
            stay(11 + r() * 6);
        }
        for (const p of [...round].reverse()) go(p);
        for (const p of [...way].reverse()) go(p);
    } else if (work === 'mower') {
        const { a, b, side } = y.mow!, lane = (e: XZ, k: number): XZ => [e[0] + side[0] * k, e[1] + side[1] * k];
        go(a);
        for (let round = 0; s < last; round++) {
            const k = round % (2 * SWATHS - 2), n = k < SWATHS ? k : 2 * SWATHS - 2 - k;
            go(lane(round % 2 ? b : a, n), true, MOWS);
            if (s < last) go(lane(round % 2 ? a : b, n), true, MOWS);
        }
        // (back to where the door is seen from)
        go(a);
    } else if (work === 'shovel' || work === 'broom') {
        for (let k = 0, by = 1; s < last; k += by) {
            go(y.way[k]!);
            stay(9 + r() * 7, 0);
            if (y.way.length < 2) continue;
            if (k + by < 0 || k + by >= y.way.length) by = -by;
        }
        for (let k = y.way.indexOf(at) - 1; k >= 0; k--) go(y.way[k]!);
    } else {
        // never the same place twice running; the can is poured outwards, where the beds and the hedges are
        for (let k = Math.floor(r() * y.lawn.length); s < last; k += 1 + Math.floor(r() * (y.lawn.length - 1))) {
            go(y.lawn[k % y.lawn.length]!);
            const rounds = work === 'rake' ? 3 : 2;
            for (let i = 0; i < rounds; i++) stay(8 + r() * 8, i ? 0.5 + r() * 0.5 : 0);
        }
    }
    go(y.door);
    for (let i = way.length - 1, up = 0; i >= 0; i--) { const p = way[i]!; go([p[0], p[1]], false, WALK, [up, p[2]]); up = p[2]; }
    return legs;
}

export type At = { x: number; z: number; yaw: number; speed: number; works: boolean; /** out of the door, and in again (0..1) */ out: number; /** m along their way from the front door, or back to it; Infinity: not by one */ home: number; /** on their way in again */ back: boolean; /** m over the ground */ lift: number; /** sits (0..1) */ sit: number };
/** Where they are `ms` into it; false: not out. They turn from one leg to the next in a moment. */
export function gardenerAt(o: Outing, ms: number, out: At): boolean {
    const s = ms / 1000, { legs } = o, end = legs.at(-1)!.until;
    if (!(s >= 0 && s < end)) return false;
    let i = 0;
    for (let lo = 0, hi = legs.length - 1; lo <= hi;) { i = (lo + hi) >> 1; if (s < legs[i]!.from) hi = i - 1; else if (s >= legs[i]!.until) lo = i + 1; else break; }
    const l = legs[i]!, before = legs[i - 1], u = (s - l.from) / (l.until - l.from), turn = Math.min(1, (s - l.from) / 0.5);
    out.x = l.a[0] + (l.b[0] - l.a[0]) * u; out.z = l.a[1] + (l.b[1] - l.a[1]) * u;
    out.yaw = before && turn < 1 ? before.yaw + wrapAngle(l.yaw - before.yaw) * turn : l.yaw;
    out.speed = l.a === l.b ? 0 : Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) / (l.until - l.from);
    out.works = l.works;
    out.sit = l.sits === undefined ? 0 : l.sits === 0 ? 1 : l.sits > 0 ? u * u * (3 - 2 * u) : 1 - u * u * (3 - 2 * u);
    if (l.sits !== undefined) out.speed = 0;
    out.lift = l.up ? liftAt(l.up[0], l.up[1], Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]), u) : 0;
    out.home = o.yard.out ? Math.min(s, end - s) * WALK : Infinity;
    out.back = s > end / 2;
    out.out = Math.min(1, s / 0.7, (end - s) / 0.7);
    return true;
}

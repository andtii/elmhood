// Buses between the towns (town/bus-lines/<name>.json): a regional line whose trips call in several towns of the
// region is in each of those towns' timetables cut to the town. Here the same trips are joined into one: its way
// through all the towns and between them, laid in the lane of the towns' road graphs joined at their links
// (town/links.gen.json: the roads between the towns), with every stop on the way, the ones out there too.
// The client lays each such trip over the town's cut one (buses/line.ts), so one bus drives the whole way.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { BusTimetable } from '../../packages/protocol/src/buses.ts';
import { withLinks, type LinkFile } from '../../packages/traffic/src/links.ts';
import type { RoadsJson } from '../../packages/traffic/src/graph.ts';
import { MARGIN, parseCsv, secs, withoutOneOffs } from './busgtfs.ts';
import { townRoads, type TownRoads } from './busroads.ts';
import { areaKey } from '../pipeline/src/town-tiles.ts';

/** A line between the towns: the operator whose feed it is laid from, the towns it joins (the first is where the way is
 *  laid from, any order; each has a timetable), the towns whose road graphs it also drives (`via`: no buses of their
 *  own), its routes, and `fold`: the other towns' timetables have the same buses from another operator's feed under
 *  ids of their own, each folded into the line's trip it is (foldTrips), so there is one bus. */
export type BusLine = { name: string; op: string; towns: string[]; routes: string[]; via?: string[]; fold?: boolean };

/** The lines and their files (town/bus-lines/<name>.json). */
export const LINES: BusLine[] = [
    // 123 and 157, Ljungby - Liatorp - Diö - Älmhult: 53 trips a day through all three
    { name: '123-157', op: 'krono', towns: ['Älmhult', 'Diö', 'Liatorp'], routes: ['123', '157'] },
    // 539, Osby - Lönsboda (Skånetrafiken): every trip through both, on the primary road east
    { name: '539', op: 'skane', towns: ['Osby', 'Lönsboda'], routes: ['539'] },
    // 562, Lönsboda - Hökön - Loshult - Älmhult: in Skånetrafiken's feed and in Kronoberg's, each under ids of its own.
    // Laid from Skånetrafiken's (it has every stop both ways; Kronoberg's westbound trips only their timepoints), its
    // stops in Älmhult known by Älmhult's ids (sameStops), Kronoberg's copies folded in; from Loshult on Killeberg's
    // graph's halves of the links (Killeberg itself has no buses)
    { name: '562', op: 'skane', towns: ['Lönsboda', 'Älmhult'], routes: ['562'], via: ['Killeberg'], fold: true },
];

/** One stop in two operators' feeds: no farther apart than this (m); the names needn't agree (Skånetrafiken's
 *  "Älmhult IKEA CL Syd" is Kronoberg's "Centrallager syd"). */
export const SAME_STOP_M = 35;

/** `tt`'s stops (one operator's feed) that `others` (another's) know by ids of their own: by those ids, where one of
 *  theirs is within SAME_STOP_M (the nearest), so the line meets the towns' own stops and signs. */
export function sameStops(tt: BusTimetable, others: BusTimetable[]): BusTimetable {
    const theirs = others.flatMap((o) => o.stops);
    return {
        ...tt, stops: tt.stops.map((s) => {
            let best = null as (typeof theirs)[number] | null, d = SAME_STOP_M;
            for (const o of theirs) { const e = Math.hypot(o.x - s.x, o.z - s.z); if (e <= d) { best = o; d = e; } }
            return best ? { ...s, id: best.id } : s;
        }),
    };
}

/** After foldTrips: each of the line's stops in the other towns by the quay its twins really call at there (the stop of
 *  a twin's call within SAME_STOP_M and FOLD_S of the line trip's call, by most votes), so a line's stop on one side
 *  of a street is the town's on that side, not the one across it that sameStops may have found nearer. */
export function twinStops(tt: BusTimetable, fold: Map<string, string[]>, others: BusTimetable[]): BusTimetable {
    const votes = new Map<number, Map<string, number>>();
    for (const t of tt.trips) {
        const twins = fold.get(t.id);
        if (!twins) continue;
        twins.forEach((w, i) => {
            const o = others[i]!, u = o.trips.find((x) => x.id === w);
            if (!u) return;
            for (let k = 0; k < u.c.length; k += 4) {
                if (u.c[k]! < 0) continue;
                const os = o.stops[u.c[k]!]!;
                let best = -1, d = Infinity;
                for (let j = 0; j < t.c.length; j += 4) {
                    if (t.c[j]! < 0) continue;
                    const ls = tt.stops[t.c[j]!]!, e = Math.hypot(ls.x - os.x, ls.z - os.z);
                    if (e <= SAME_STOP_M && Math.abs(t.c[j + 1]! - u.c[k + 1]!) <= FOLD_S && e < d) { d = e; best = t.c[j]!; }
                }
                if (best < 0) continue;
                const v = votes.get(best) ?? votes.set(best, new Map()).get(best)!;
                v.set(os.id, (v.get(os.id) ?? 0) + 1);
            }
        });
    }
    return {
        ...tt, stops: tt.stops.map((s, i) => {
            const v = votes.get(i);
            if (!v) return s;
            const id = [...v.entries()].sort((a, b) => b[1] - a[1])[0]![0];
            return { ...s, id };
        }),
    };
}

/** Two copies of one bus call at the stops both have no more than this far apart (s). */
export const FOLD_S = 180;

/** For a line with `fold`: each of `tt`'s trips' twins, one in each of `others` (another operator's copy of the
 *  same bus): the trip of the line's routes that runs on a day this one does and calls at every stop both have
 *  (two at least) within FOLD_S of it. A trip without a twin in each is left out of the map. */
export function foldTrips(line: BusLine, tt: BusTimetable, others: BusTimetable[]): Map<string, string[]> {
    const out = new Map<string, string[]>(), taken = new Set<string>();
    const days = (x: BusTimetable, svc: number) => new Set(x.services[svc]!.map((d) => x.dates[d]!));
    for (const t of tt.trips) {
        const mine = new Map<string, number[]>();
        for (let k = 0; k < t.c.length; k += 4) if (t.c[k]! >= 0) { const id = tt.stops[t.c[k]!]!.id; (mine.get(id) ?? mine.set(id, []).get(id)!).push(t.c[k + 1]!); }
        const on = days(tt, t.svc), twins: string[] = [];
        for (const o of others) {
            let best = '', bestOff = Infinity;
            for (const u of o.trips) {
                if (taken.has(u.id) || !line.routes.includes(o.routes[u.r]!.short)) continue;
                let n = 0, off = 0;
                for (let k = 0; k < u.c.length; k += 4) {
                    if (u.c[k]! < 0) continue;
                    const ts = mine.get(o.stops[u.c[k]!]!.id);
                    if (!ts) continue;
                    n++;
                    off = Math.max(off, Math.min(...ts.map((x) => Math.abs(x - u.c[k + 1]!))));
                }
                if (n < 2 || off > FOLD_S || off >= bestOff) continue;
                if (![...days(o, u.svc)].some((d) => on.has(d))) continue;
                best = u.id; bestOff = off;
            }
            if (!best) break;
            twins.push(best);
        }
        if (twins.length !== others.length) continue;
        for (const w of twins) taken.add(w);
        out.set(t.id, twins);
    }
    return out;
}

/** The ids of the trips of `line` that every one of its towns' timetables has. */
export function sharedTrips(line: BusLine, towns: BusTimetable[]): Set<string> {
    const ids = new Set<string>();
    const [first, ...rest] = towns;
    for (const t of first!.trips) {
        if (!line.routes.includes(first!.routes[t.r]!.short)) continue;
        if (rest.every((o) => o.trips.some((u) => u.id === t.id))) ids.add(t.id);
    }
    return ids;
}

/** The trips of `tt` with ids in `ids`, and only the stops, routes and services they use. */
export function onlyTrips(tt: BusTimetable, ids: Set<string>): BusTimetable {
    return withoutOneOffs({ ...tt, trips: tt.trips.filter((t) => ids.has(t.id)) }, 0);
}

/** One road graph of the towns (keys: '' Älmhult's, else town/areas/<key>/; `boxes` theirs), each with its halves of the
 *  links, so they meet at the hand-over nodes. Each graph reaches past its town (cut out with a margin), so two may
 *  hold the same street, split differently: a town's own road is taken only where its box is the nearest; the roads
 *  of the links are all taken. */
export function lineRoads(root: string, keys: string[], boxes: Box[]): RoadsJson {
    const links = JSON.parse(readFileSync(join(root, 'town/links.gen.json'), 'utf8')) as LinkFile;
    const linked = new Set(links.graphs.flatMap((g) => g.edges.map((e) => e.id)));
    const away = (b: Box, x: number, z: number) => Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ));
    const nodes = new Map<string, RoadsJson['nodes'][number]>(), edges: RoadsJson['edges'] = [];
    keys.forEach((k, i) => {
        const g = withLinks(JSON.parse(readFileSync(join(root, k ? `town/areas/${k}/roads.gen.json` : 'town/roads.gen.json'), 'utf8')), k, links);
        for (const e of g.edges) {
            const m = e.pts[Math.floor(e.pts.length / 2)]!, d = boxes.map((b) => away(b, m[0]!, m[1]!));
            if (linked.has(e.id) || !d.some((v, j) => v < d[i]! || (v === d[i]! && j < i))) edges.push(e);
        }
        for (const n of g.nodes) if (!nodes.has(n.id)) nodes.set(n.id, n);
    });
    return { nodes: [...nodes.values()], edges };
}

/** What the towns say of their buses' roads (bus-towns/<key>.ts), all together. */
export async function lineTownRoads(keys: string[]): Promise<TownRoads> {
    const all = await Promise.all(keys.map((k) => townRoads(k)));
    return {
        avoid: all.flatMap((t) => t.avoid ?? []), noTurns: all.flatMap((t) => t.noTurns ?? []),
        yards: all.flatMap((t) => t.yards ?? []), mouths: all.flatMap((t) => t.mouths ?? []),
    };
}

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };

/** A line's towns: each one's key ('' Älmhult, else its folder in town/areas/) and box (Älmhult's: its tiles' area). */
export function lineTowns(root: string, line: BusLine): (Box & { key: string })[] {
    const grid = JSON.parse(readFileSync(join(root, 'town/grid.json'), 'utf8')), T = grid.tileSize;
    const region = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8')) as { towns: (Box & { name: string })[] };
    return line.towns.map((name) => {
        if (name === grid.name) return { key: '', minX: grid.area.txMin * T, maxX: (grid.area.txMax + 1) * T, minZ: -(grid.area.tyMax + 1) * T, maxZ: -grid.area.tyMin * T };
        const t = region.towns.find((x) => x.name === name)!;
        return { key: areaKey(name), minX: t.minX, maxX: t.maxX, minZ: t.minZ, maxZ: t.maxZ };
    });
}

/** Which of the towns' areas (their boxes and the margin a town's timetable reaches past it) a point is in, else -1. */
export function regionIn(boxes: Box[]): (p: [number, number]) => number {
    return ([x, z]) => boxes.findIndex((b) => x >= b.minX - MARGIN && x <= b.maxX + MARGIN && z >= b.minZ - MARGIN && z <= b.maxZ + MARGIN);
}

/** The box round all the line's towns (the area its trips are cut to: they come in and leave at its edge). */
export function lineArea(boxes: Box[]) {
    return { minX: Math.min(...boxes.map((b) => b.minX)), maxX: Math.max(...boxes.map((b) => b.maxX)), minZ: Math.min(...boxes.map((b) => b.minZ)), maxZ: Math.max(...boxes.map((b) => b.maxZ)) };
}

/** A stop out there has no sign on the map: its own pole (the client's, BusStops.tsx) goes where the bus stands at it,
 *  `side` m to its right on the verge, so whoever waits there stands by the bus's front door. */
export function polesOutThere(tt: BusTimetable, side = 3.2): BusTimetable {
    const stops = tt.stops.map((s) => ({ ...s }));
    const done = new Set<number>();
    for (const t of tt.trips) for (let k = 0; k < t.c.length; k += 4) {
        const i = t.c[k]!;
        if (i < 0 || done.has(i) || stops[i]!.pole.length === 3) continue;
        done.add(i);
        const pts = tt.shapes[t.sh]!.pts, at = t.c[k + 3]!;
        let run = 0;
        for (let j = 2; j < pts.length; j += 2) {
            const ax = pts[j - 2]!, az = pts[j - 1]!, bx = pts[j]!, bz = pts[j + 1]!, l = Math.hypot(bx - ax, bz - az);
            if (run + l < at && j + 2 < pts.length) { run += l; continue; }
            const u = Math.max(0, Math.min(1, (at - run) / (l || 1))), hx = (bx - ax) / (l || 1), hz = (bz - az) / (l || 1);
            // to the right of the way it drives: (-hz, hx), x east and z south
            stops[i]!.x = Math.round((ax + (bx - ax) * u - hz * side) * 10) / 10;
            stops[i]!.z = Math.round((az + (bz - az) * u + hx * side) * 10) / 10;
            break;
        }
    }
    return { ...tt, stops };
}

/** Marks each trip's calls whose times are timepoints in the feed (stop_times `timepoint` 1): between two of them the
 *  feed's times are estimates, which the client spreads by what each hop takes to drive (buses/plan.ts schedOf). */
export function withTimepoints(tt: BusTimetable, stopTimes: string): BusTimetable {
    const ids = new Set(tt.trips.map((t) => t.id)), tp = new Map<string, Set<string>>();
    for (const r of parseCsv(stopTimes)) {
        if (r.timepoint !== '1' || !ids.has(r.trip_id!)) continue;
        (tp.get(r.trip_id!) ?? tp.set(r.trip_id!, new Set()).get(r.trip_id!)!).add(`${r.stop_id}@${secs(r.arrival_time || r.departure_time!)}`);
    }
    return {
        ...tt, trips: tt.trips.map((t) => {
            const mine = tp.get(t.id) ?? new Set<string>(), at: number[] = [];
            for (let k = 0; k < t.c.length; k += 4) if (t.c[k]! >= 0 && mine.has(`${tt.stops[t.c[k]!]!.id}@${t.c[k + 1]}`)) at.push(k / 4);
            return { ...t, tp: at };
        }),
    };
}

/** The stops of `tt` that are in none of `towns`' timetables: out on the roads between them. */
export function betweenTowns(tt: BusTimetable, towns: BusTimetable[]): BusTimetable {
    const own = new Set(towns.flatMap((t) => t.stops.map((s) => s.id)));
    return { ...tt, between: tt.stops.flatMap((s, i) => (own.has(s.id) ? [] : [i])) };
}

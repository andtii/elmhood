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
import { BEYOND, within, type Border } from '../pipeline/src/border.ts';

/** A line between the towns: the operator whose feed it is laid from, the towns it joins (the first is where the way is
 *  laid from, any order; each has a timetable) and its routes. `out`: it goes on out of the kommun; its way is cut
 *  some way past the border (LINE_OUT), where the roads end. */
export type BusLine = { name: string; op: string; towns: string[]; routes: string[]; out?: boolean };

/** The lines and their files (town/bus-lines/<name>.json). */
export const LINES: BusLine[] = [
    // 123, Växjö - Eneryda - Liatorp - Diö - Älmhult, and 157, Ljungby - Liatorp - Diö - Älmhult
    { name: '123-157', op: 'krono', towns: ['Älmhult', 'Diö', 'Liatorp', 'Eneryda'], routes: ['123', '157'] },
    // 129, Virestad - Liatorp: a school bus, one trip each way on school days; the afternoon one goes on from Virestad
    // back past Liatorp and north on riksväg 23 through Eneryda (no stop there) out of the kommun
    { name: '129', op: 'krono', towns: ['Liatorp', 'Virestad', 'Eneryda'], routes: ['129'] },
    // 130, Ryd - Häradsbäck - Älmhult: riksväg 120, and between them the old road by Bråthult, Kåraböke and Möllekulla
    // (a link of its own, build-links.ts); joined through both towns and on out of the kommun towards Ryd
    { name: '130', op: 'krono', towns: ['Häradsbäck', 'Älmhult'], routes: ['130'], out: true },
    // 148, Älmhult - Pjätteryd - Ljungby on Ljungbyvägen: joined through both towns and on out of the kommun
    { name: '148', op: 'krono', towns: ['Älmhult', 'Pjätteryd'], routes: ['148'], out: true },
    // 149, Älmhult - Delary - Göteryd - Traryd on Hallandsvägen and Nya Älmhultsvägen: school-day trips; joined through
    // all three towns and on out of the kommun towards Traryd
    { name: '149', op: 'krono', towns: ['Älmhult', 'Delary', 'Göteryd'], routes: ['149'], out: true },
    // 562, Älmhult - Loshult - Hökön - Lönsboda: of it only Älmhult is in the kommun, so it drives out past the border
    { name: '562', op: 'krono', towns: ['Älmhult'], routes: ['562'], out: true },
];

/** The ids of the trips of `line`'s routes that call in two of its towns at least (all of them, a line of one town):
 *  157 never comes to Eneryda, and a 123 that turns in Eneryda never comes to Älmhult. */
export function sharedTrips(line: BusLine, towns: BusTimetable[]): Set<string> {
    const seen = new Map<string, number>();
    for (const tt of towns) for (const t of tt.trips) if (line.routes.includes(tt.routes[t.r]!.short)) seen.set(t.id, (seen.get(t.id) ?? 0) + 1);
    const need = Math.min(2, towns.length);
    return new Set([...seen].filter(([, n]) => n >= need).map(([id]) => id).sort());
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

/** A line that goes on out of the kommun is cut this far past its border (m): where its roads end (BEYOND.roads), a
 *  few metres short, so the last of the way still has a road under it. */
export const LINE_OUT = BEYOND.roads - 10;

/** For a line that goes on out of the kommun: the box its trips are cut to, what of the box it keeps, and where it
 *  stops (inside only). */
export function outArea(k: Border & Box) {
    return { area: { minX: k.minX - LINE_OUT, maxX: k.maxX + LINE_OUT, minZ: k.minZ - LINE_OUT, maxZ: k.maxZ + LINE_OUT }, keep: (x: number, z: number) => within(k, x, z, LINE_OUT), stopAt: (x: number, z: number) => within(k, x, z) };
}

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

/** What of lineArea a line keeps: the box round each two of its towns that a road joins (town/links.gen.json's
 *  `links`; keys as lineTowns'), with MARGIN, and each town's own. Not one box round them all: Liatorp and Eneryda's
 *  would hold half the way to Ljungby, where line 157 goes on. `roads` (the line's roads, lineRoads' edges' points):
 *  between the towns only where a trip is within ON_ROAD m of one of them, so a trip that turns off onto a road no
 *  graph holds ends where it turns (line 129's afternoon trip, back past Liatorp onto riksväg 23), never on no road. */
export function lineKeep(towns: (Box & { key: string })[], links: { a: string; b: string }[], roads?: number[][][]): (x: number, z: number) => boolean {
    const between: Box[] = [];
    for (const l of links) {
        const a = towns.find((t) => t.key === l.a), b = towns.find((t) => t.key === l.b);
        if (a && b) between.push(lineArea([a, b]));
    }
    const inBox = (b: Box, x: number, z: number) => x >= b.minX - MARGIN && x <= b.maxX + MARGIN && z >= b.minZ - MARGIN && z <= b.maxZ + MARGIN;
    const onRoad = roads ? nearRoads(roads, ON_ROAD) : () => true;
    return (x, z) => towns.some((b) => inBox(b, x, z)) || (between.some((b) => inBox(b, x, z)) && onRoad(x, z));
}

/** m: how far from one of the line's roads a trip's shape may lie between the towns (the feed's shapes are rough). */
export const ON_ROAD = 40;

/** Whether a point lies within `r` m of one of `roads` (polylines of [x, z]): a grid of their segments. */
export function nearRoads(roads: number[][][], r: number): (x: number, z: number) => boolean {
    const cell = 100, grid = new Map<string, number[][]>();
    for (const pts of roads) for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1]!, [bx, bz] = pts[i]!;
        for (let cx = Math.floor((Math.min(ax!, bx!) - r) / cell); cx <= Math.floor((Math.max(ax!, bx!) + r) / cell); cx++)
            for (let cz = Math.floor((Math.min(az!, bz!) - r) / cell); cz <= Math.floor((Math.max(az!, bz!) + r) / cell); cz++) {
                const k = `${cx},${cz}`;
                (grid.get(k) ?? grid.set(k, []).get(k)!).push([ax!, az!, bx!, bz!]);
            }
    }
    return (x, z) => (grid.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) ?? []).some(([ax, az, bx, bz]) => {
        const dx = bx! - ax!, dz = bz! - az!, L = dx * dx + dz * dz;
        const t = L ? Math.max(0, Math.min(1, ((x - ax!) * dx + (z - az!) * dz) / L)) : 0;
        return Math.hypot(ax! + t * dx - x, az! + t * dz - z) <= r;
    });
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
 *  feed's times are estimates, which the client spreads by what each hop takes to drive (packages/buses/src/plan.ts schedOf). */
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

// `pnpm buses`: rebuild town/buses.json, the bus timetable every client reads, from Trafiklab's
// GTFS Regional feeds for Länstrafiken Kronoberg ("krono") and Skånetrafiken ("skane"). Run it after a timetable change
// (mid-December and mid-August), or after town/roads.gen.json has changed, and commit the result.
// See packages/protocol/src/buses.ts. The feed's rough shapes are laid on the town's roads
// (busroads.ts): that takes a minute.
//
//   pnpm buses                    download (TRAFIKLAB_GTFS_KEY, else the Mobility Database mirror)
//   pnpm buses --op skane         only that operator's towns (OPERATORS)
//   pnpm buses --town Diö         only that town (town/areas/<key>/buses.json; again for more), or
//                                 --town Älmhult for town/buses.json alone
//   --zip <file>                  use a GTFS zip you already have (with one operator's towns only)
//
// Without --town it makes every town in OPERATORS from its operator's feed: each its own file,
// cut to its own box (town/region.json), laid on its own roads, its stops' plates on its own
// tiles' signs. Only Älmhult has a bus terminal (bus-terminal.ts). A file not of krono's says
// its operator (`op`), for the live data.
//
// Key: a free "GTFS Regional Static" key from https://developer.trafiklab.se, in the environment
// or as TRAFIKLAB_GTFS_KEY=... in server/.env (git-ignored). Without one it uses the copy that the
// Mobility Database keeps of the same feed (https://files.mobilitydatabase.org/mdb-3242/latest.zip,
// refreshed daily-ish). The data is CC0 (Trafiklab / Samtrafiken).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { asphalt } from './asphalt.ts';
import { buildTimetable, unzip, withoutOneOffs } from './busgtfs.ts';
import { onRoads, townRoads } from './busroads.ts';
import { almhultTileIds, areaKey, townTileIds } from '../pipeline/src/town-tiles.ts';
import { LINES, betweenTowns, polesOutThere, withTimepoints, regionIn, lineArea, lineRoads, lineTowns, lineTownRoads, onlyTrips, sharedTrips, foldTrips, sameStops, twinStops, type BusLine } from './busline.ts';
import type { BusTimetable } from '../../packages/protocol/src/buses.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
/** Who runs the buses of which towns: each operator's GTFS Regional feed (Trafiklab's name for it,
 *  and the Mobility Database's copy when there is no key) and its towns (Älmhult's is town/buses.json). */
export const OPERATORS: Record<string, { mirror: string; towns: string[] }> = {
    krono: { mirror: 'https://files.mobilitydatabase.org/mdb-3242/latest.zip', towns: ['Älmhult', 'Diö', 'Liatorp'] },
    // (Killeberg has a stop, but only rail replacement buses on a day or two: none here)
    skane: { mirror: 'https://files.mobilitydatabase.org/mdb-3246/latest.zip', towns: ['Osby', 'Lönsboda'] },
};

function envKey(name: string): string {
    const v = process.env[name]?.trim();
    if (v) return v;
    for (const f of [join(ROOT, 'server', '.env'), join(ROOT, '.env')]) {
        if (!existsSync(f)) continue;
        for (const line of readFileSync(f, 'utf8').split('\n')) {
            const m = new RegExp(`^\\s*${name}\\s*=\\s*"?([^"\\s]*)"?`).exec(line);
            if (m && m[1]) return m[1];
        }
    }
    return '';
}

async function download(op: string): Promise<Buffer> {
    const key = envKey('TRAFIKLAB_GTFS_KEY');
    const url = key ? `https://opendata.samtrafiken.se/gtfs/${op}/${op}.zip?key=${encodeURIComponent(key)}` : OPERATORS[op].mirror;
    console.log(`buses: downloading ${key ? `Trafiklab GTFS Regional (${op})` : OPERATORS[op].mirror}`);
    const r = await fetch(url, { headers: { 'accept-encoding': 'gzip' } });
    if (!r.ok) throw new Error(`download failed: HTTP ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
}

/** A service on fewer days than this is a one-off (a rail replacement bus): not in a town of the region's timetable. */
const ONE_OFF_DAYS = 5;

const argv = process.argv.slice(2);
const arg = (name: string) => argv.flatMap((a, i) => (a === name ? [argv[i + 1]] : []));
type Files = { text: (n: string) => string | undefined; need: (n: string) => string };
function feedOf(zip: Buffer): Files {
    const files = unzip(zip, (n) => /^(feed_info|stops|routes|trips|stop_times|shapes|calendar|calendar_dates)\.txt$/.test(n));
    const text = (n: string) => files.get(n)?.toString('utf8');
    return { text, need: (n: string) => { const t = text(n); if (t == null) throw new Error(`GTFS zip has no ${n}`); return t; } };
}

const grid = JSON.parse(readFileSync(join(ROOT, 'town', 'grid.json'), 'utf8'));
const region = JSON.parse(readFileSync(join(ROOT, 'town', 'region.json'), 'utf8')) as { towns: { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[] };
const T = grid.tileSize;
// keep dates from yesterday on (Swedish date), so a trip running past midnight is still there
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(Date.now() - 86400000)).replaceAll('-', '');

/** The map's bus stop signs in a town's tiles (OSM highway=bus_stop, tile props): a stop's name plate goes on its sign. */
function polesOf(key: string) {
    const poles: { x: number; z: number; a: number }[] = [];
    for (const id of key === '' ? almhultTileIds(ROOT) : townTileIds(ROOT, key)) {
        const f = join(ROOT, 'town', 'tiles', id, 'tile.gen.json');
        if (!existsSync(f)) continue;
        for (const pr of JSON.parse(readFileSync(f, 'utf8')).props ?? []) {
            if (pr.kind === 'bus_stop') poles.push({ x: pr.p[0], z: pr.p[1], a: pr.a ?? 0 });
        }
    }
    return poles;
}

/** Joins a line's trips that call in all its towns into one each, the whole way (busline.ts): town/bus-lines/<name>.json. */
async function buildLine(line: BusLine, { text, need }: Files) {
    const towns = lineTowns(ROOT, line), keys = towns.map((t) => t.key);
    // the towns whose roads it drives only (no timetable of their own)
    const via = lineTowns(ROOT, { ...line, towns: line.via ?? [] }), all = [...towns, ...via], allKeys = all.map((t) => t.key);
    const tts = keys.map((k) => JSON.parse(readFileSync(join(ROOT, 'town', ...(k ? ['areas', k] : []), 'buses.json'), 'utf8')) as BusTimetable);
    // folded: the first town's trips of the line (its operator's), each to be paired with its twins in the others'
    let ids = line.fold ? new Set(tts[0]!.trips.filter((t) => line.routes.includes(tts[0]!.routes[t.r]!.short)).map((t) => t.id)) : sharedTrips(line, tts);
    const built = buildTimetable({
        feedInfo: text('feed_info.txt'), stops: need('stops.txt'), routes: need('routes.txt'), trips: need('trips.txt'),
        stopTimes: need('stop_times.txt'), shapes: need('shapes.txt'), calendar: text('calendar.txt'), calendarDates: text('calendar_dates.txt'),
    }, { origin: grid.origin, area: lineArea(all), today, poles: keys.flatMap(polesOf) });
    let feed = onlyTrips(built, ids);
    if (feed.trips.length !== ids.size) throw new Error(`buses: line ${line.name}: ${ids.size} trips in its towns, ${feed.trips.length} in the feed`);
    if (line.fold) feed = sameStops(feed, tts.slice(1));
    const fold = line.fold ? foldTrips(line, feed, tts.slice(1)) : null;
    if (fold) {
        feed = twinStops(feed, fold, tts.slice(1));
        console.log(`buses: line ${line.name}: ${fold.size} of ${ids.size} trips have their twins in ${line.towns.slice(1).join(', ')}`);
        ids = new Set(fold.keys());
        feed = onlyTrips(feed, ids);
    }
    console.log(`buses: line ${line.name}: laying ${feed.shapes.length} shapes of ${feed.trips.length} trips on ${[...line.towns, ...(line.via ?? [])].join(', ')} and the roads between`);
    let tt = betweenTowns(withTimepoints(polesOutThere(onlyTrips(onRoads(feed, lineRoads(ROOT, allKeys, all), asphalt(join(ROOT, 'town')), true, await lineTownRoads(allKeys), regionIn(all)), ids)), need('stop_times.txt')), tts);
    if (fold) tt = { ...tt, trips: tt.trips.map((t) => ({ ...t, also: fold.get(t.id) })) };
    const out = join(ROOT, 'town', 'bus-lines', `${line.name}.json`);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(line.op === 'krono' ? tt : { ...tt, op: line.op }) + '\n');
    console.log(`buses: wrote ${out} (${(readFileSync(out).length / 1024).toFixed(0)} KiB): ${tt.stops.length} stops, ${tt.shapes.length} shapes`);
}

/** Makes one town's timetable from its operator's feed: Älmhult's (town/buses.json), or a town of the region's. */
async function build(name: string, op: string, { text, need }: Files) {
    const home = name === grid.name, key = home ? '' : areaKey(name), dir = home ? join(ROOT, 'town') : join(ROOT, 'town', 'areas', key);
    const out = join(dir, 'buses.json');
    const t = region.towns.find((x) => x.name === name);
    if (!home && (!t || !existsSync(join(dir, 'roads.gen.json')))) throw new Error(`buses: ${name} isn't a built town of the region`);
    const area = home ? { minX: grid.area.txMin * T, maxX: (grid.area.txMax + 1) * T, minZ: -(grid.area.tyMax + 1) * T, maxZ: -grid.area.tyMin * T }
        : { minX: t!.minX, maxX: t!.maxX, minZ: t!.minZ, maxZ: t!.maxZ };

    const poles = polesOf(key);

    const built = buildTimetable({
        feedInfo: text('feed_info.txt'), stops: need('stops.txt'), routes: need('routes.txt'), trips: need('trips.txt'),
        stopTimes: need('stop_times.txt'), shapes: need('shapes.txt'), calendar: text('calendar.txt'), calendarDates: text('calendar_dates.txt'),
    }, { origin: grid.origin, area, today, poles });
    // a town of the region leaves out one-off runs (Älmhult's timetable is as it always was)
    const feed = home ? built : withoutOneOffs(built, ONE_OFF_DAYS);
    console.log(`buses: ${name}: laying ${feed.shapes.length} shapes on the roads`);
    const tt = onRoads(feed, JSON.parse(readFileSync(join(dir, 'roads.gen.json'), 'utf8')), asphalt(join(ROOT, 'town')), home, await townRoads(key));

    // the operator, for the live data (none: krono's, as Älmhult's always was)
    writeFileSync(out, JSON.stringify(op === 'krono' ? tt : { ...tt, op }) + '\n');
    const lines = [...new Set(tt.routes.map((r) => r.short))].sort((a, b) => Number(a) - Number(b));
    console.log(`buses: ${name}: ${tt.trips.length} trips on lines ${lines.join(', ')}; ${tt.stops.length} stops, ${tt.shapes.length} shapes, `
        + `${tt.dates[0]}..${tt.dates[tt.dates.length - 1]}; feed ${tt.feed}`);
    console.log(`buses: ${name}: ${tt.stops.filter((x) => x.pole.length).length} of ${tt.stops.length} stops have a sign on the map (${poles.length} signs)`);
    console.log(`buses: wrote ${out} (${(readFileSync(out).length / 1024).toFixed(0)} KiB)`);
}

// --town <name> (again for more), else every town of --op <operator> (again for more), else all
const towns = arg('--town'), ops = arg('--op');
for (const [op, o] of Object.entries(OPERATORS)) {
    const mine = towns.length ? o.towns.filter((t) => towns.includes(t)) : !ops.length || ops.includes(op) ? o.towns : [];
    if (!mine.length) continue;
    const zip = arg('--zip')[0];
    const feed = feedOf(zip ? readFileSync(zip) : await download(op));
    for (const name of mine) await build(name, op, feed);
    // the lines through its towns, once all of them are made (from the files: --town makes only some)
    for (const line of LINES) if (line.op === op && line.towns.some((t) => mine.includes(t))) await buildLine(line, feed);
}
for (const t of towns) if (!Object.values(OPERATORS).some((o) => o.towns.includes(t))) throw new Error(`buses: no operator for ${t}`);

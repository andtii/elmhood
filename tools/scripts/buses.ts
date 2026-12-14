// `pnpm buses`: rebuild town/buses.json, the bus timetable every client reads, from Trafiklab's
// GTFS Regional feed for Länstrafiken Kronoberg ("krono"). Run it after a timetable change
// (mid-December and mid-August), or after town/roads.gen.json has changed, and commit the result.
// See packages/protocol/src/buses.ts. The feed's rough shapes are laid on the town's roads
// (busroads.ts): that takes a minute.
//
//   pnpm buses                    download (TRAFIKLAB_GTFS_KEY, else the Mobility Database mirror)
//   pnpm buses --zip krono.zip    use a GTFS zip you already have
//   pnpm buses --town Diö         only that town of the region (town/areas/<key>/buses.json; again
//                                 for more), or --town Älmhult for town/buses.json alone
//
// Without --town it makes Älmhult's and those of the towns of the region in TOWNS: each its own
// file, cut to its own box (town/region.json), laid on its own roads, its stops' plates on its
// own tiles' signs. Only Älmhult has a bus terminal (bus-terminal.ts).
//
// Key: a free "GTFS Regional Static" key from https://developer.trafiklab.se, in the environment
// or as TRAFIKLAB_GTFS_KEY=... in server/.env (git-ignored). Without one it uses the copy that the
// Mobility Database keeps of the same feed (https://files.mobilitydatabase.org/mdb-3242/latest.zip,
// refreshed daily-ish). The data is CC0 (Trafiklab / Samtrafiken).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { asphalt } from './asphalt.ts';
import { buildTimetable, unzip } from './busgtfs.ts';
import { onRoads } from './busroads.ts';
import { almhultTileIds, areaKey, townTileIds } from '../pipeline/src/town-tiles.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const OUT = join(ROOT, 'town', 'buses.json');
const OPERATOR = 'krono';
/** The towns of the region Länstrafiken Kronoberg's buses serve (the others are Skånetrafiken's). */
const TOWNS = ['Diö', 'Liatorp'];
const MIRROR = 'https://files.mobilitydatabase.org/mdb-3242/latest.zip';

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

async function download(): Promise<Buffer> {
    const key = envKey('TRAFIKLAB_GTFS_KEY');
    const url = key ? `https://opendata.samtrafiken.se/gtfs/${OPERATOR}/${OPERATOR}.zip?key=${encodeURIComponent(key)}` : MIRROR;
    console.log(`buses: downloading ${key ? `Trafiklab GTFS Regional (${OPERATOR})` : MIRROR}`);
    const r = await fetch(url, { headers: { 'accept-encoding': 'gzip' } });
    if (!r.ok) throw new Error(`download failed: HTTP ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
}

const argv = process.argv.slice(2);
const zi = argv.indexOf('--zip');
const zip = zi >= 0 ? readFileSync(argv[zi + 1]) : await download();
const files = unzip(zip, (n) => /^(feed_info|stops|routes|trips|stop_times|shapes|calendar|calendar_dates)\.txt$/.test(n));
const text = (n: string) => files.get(n)?.toString('utf8');
const need = (n: string) => { const t = text(n); if (t == null) throw new Error(`GTFS zip has no ${n}`); return t; };

const grid = JSON.parse(readFileSync(join(ROOT, 'town', 'grid.json'), 'utf8'));
const region = JSON.parse(readFileSync(join(ROOT, 'town', 'region.json'), 'utf8')) as { towns: { name: string; minX: number; maxX: number; minZ: number; maxZ: number }[] };
const T = grid.tileSize;
// keep dates from yesterday on (Swedish date), so a trip running past midnight is still there
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(Date.now() - 86400000)).replaceAll('-', '');

/** Makes one town's timetable: '' is Älmhult's (town/buses.json), else a town of the region's. */
function build(name: string) {
    const home = name === grid.name, key = home ? '' : areaKey(name), dir = home ? join(ROOT, 'town') : join(ROOT, 'town', 'areas', key);
    const out = join(dir, 'buses.json');
    const t = region.towns.find((x) => x.name === name);
    if (!home && (!t || !existsSync(join(dir, 'roads.gen.json')))) throw new Error(`buses: ${name} isn't a built town of the region`);
    const area = home ? { minX: grid.area.txMin * T, maxX: (grid.area.txMax + 1) * T, minZ: -(grid.area.tyMax + 1) * T, maxZ: -grid.area.tyMin * T }
        : { minX: t!.minX, maxX: t!.maxX, minZ: t!.minZ, maxZ: t!.maxZ };

    // the map's bus stop signs (OSM highway=bus_stop, tile props): a stop's name plate goes on its sign
    const poles: { x: number; z: number; a: number }[] = [];
    for (const id of home ? almhultTileIds(ROOT) : townTileIds(ROOT, key)) {
        const f = join(ROOT, 'town', 'tiles', id, 'tile.gen.json');
        if (!existsSync(f)) continue;
        for (const pr of JSON.parse(readFileSync(f, 'utf8')).props ?? []) {
            if (pr.kind === 'bus_stop') poles.push({ x: pr.p[0], z: pr.p[1], a: pr.a ?? 0 });
        }
    }

    const feed = buildTimetable({
        feedInfo: text('feed_info.txt'), stops: need('stops.txt'), routes: need('routes.txt'), trips: need('trips.txt'),
        stopTimes: need('stop_times.txt'), shapes: need('shapes.txt'), calendar: text('calendar.txt'), calendarDates: text('calendar_dates.txt'),
    }, { origin: grid.origin, area, today, poles });
    console.log(`buses: ${name}: laying ${feed.shapes.length} shapes on the roads`);
    const tt = onRoads(feed, JSON.parse(readFileSync(join(dir, 'roads.gen.json'), 'utf8')), asphalt(join(ROOT, 'town')), home);

    writeFileSync(out, JSON.stringify(tt) + '\n');
    const lines = [...new Set(tt.routes.map((r) => r.short))].sort((a, b) => Number(a) - Number(b));
    console.log(`buses: ${name}: ${tt.trips.length} trips on lines ${lines.join(', ')}; ${tt.stops.length} stops, ${tt.shapes.length} shapes, `
        + `${tt.dates[0]}..${tt.dates[tt.dates.length - 1]}; feed ${tt.feed}`);
    console.log(`buses: ${name}: ${tt.stops.filter((x) => x.pole.length).length} of ${tt.stops.length} stops have a sign on the map (${poles.length} signs)`);
    console.log(`buses: wrote ${out} (${(readFileSync(out).length / 1024).toFixed(0)} KiB)`);
}

const chosen = argv.flatMap((a, i) => (a === '--town' ? [argv[i + 1]] : []));
for (const name of chosen.length ? chosen : [grid.name, ...TOWNS]) build(name);

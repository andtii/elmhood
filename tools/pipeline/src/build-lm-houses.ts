// The buildings OSM lacks in a town (lm-houses.ts): from Lantmäteriet's Byggnad (pnpm run fetch lm-houses) and the
// town's OSM (pnpm run fetch --area <town> osm), into town/areas/<key>/houses.gen.json. Committed: outline, kind and
// an id of our own, nothing else of theirs. build.ts puts them among OSM's buildings: run it after this.
//   node src/build-lm-houses.ts Liatorp [Diö ...]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { loadRegion, resolveArea } from './area.ts';
import { frame, loadGrid } from './proj.ts';
import { centroid, loadOsm, pointInRing, type XZ } from './osm.ts';
import { KOMMUNER, housesFile } from './fetch-lm-houses.ts';
import { isDrive, missing, onStreet, polygonsOf, type Theirs } from './lm-houses.ts';
import { buildRoadGraph } from './roads.ts';
import { writeLines } from './lines.ts';
import { HAND_DRAWN, type HandDrawn } from './hand-drawn.ts';

const grid = loadGrid(), region = loadRegion(), { e, n } = grid.origin;
const theirs: Theirs[] = [];
let day = '';
for (const k of KOMMUNER) {
    if (!existsSync(housesFile(k))) throw new Error(`${housesFile(k)} isn't there: pnpm run fetch lm-houses`);
    const db = new DatabaseSync(housesFile(k), { readOnly: true });
    // only these three fields are ever read
    for (const r of db.prepare('select geometri g, objekttyp t, andamal1 a from byggnad').all() as { g: Uint8Array; t: string; a: string | null }[])
        for (const p of polygonsOf(r.g)) theirs.push({ ring: p[0]!.slice(0, -1).map(([x, y]): XZ => [x - e, n - y]), type: r.t, use: r.a ?? '' });
    const at = String((db.prepare('select max(last_change) d from gpkg_contents').get() as { d: string }).d).slice(0, 10);
    if (at > day) day = at;
}
for (const name of process.argv.slice(2)) {
    const area = resolveArea(name, grid, region), a = area.grid.area, s = grid.tileSize;
    const osm = loadOsm(frame(area.grid).lonLatToWorld, join(area.raw, 'osm.json')), roads = buildRoadGraph(osm);
    const streets = roads.edges.filter((r) => r.drivable && !r.tunnel), drive = (r: { kind: string }) => isDrive(r.kind);
    const bands = streets.filter((r) => !drive(r)).map((r) => ({ pts: r.pts, r: r.width / 2 }));
    // a drive or a path may end in or at a building (its garage, its door), not run through it, unless it is a hall (onStreet, cutDrives)
    const drives = [...streets.filter(drive), ...roads.edges.filter((r) => !r.drivable && !r.tunnel)].map((r) => r.pts);
    const rails = osm.ways.filter((w) => w.tags.railway === 'rail').map((w) => ({ pts: w.pts, r: 3 }));
    const pumps = (JSON.parse(readFileSync(area.placesFile, 'utf8')) as { places: { kind: string; x: number; z: number }[] }).places.filter((p) => p.kind === 'fuel').map((p): XZ => [p.x, p.z]);
    // in the town's box, and not on a street or a track (OSM's line is somewhere else than theirs then)
    const left: string[] = [], drawn = new Set<HandDrawn>();
    const list = missing(theirs, osm.areas.filter((q) => q.tags.building && q.tags.building !== 'no').map((q) => q.outer), (ring) => {
        const [x, z] = centroid(ring);
        if (x < a.txMin * s || x >= (a.txMax + 1) * s || z <= -(a.tyMax + 1) * s || z > -a.tyMin * s) return false;
        const hand = HAND_DRAWN.find((h) => pointInRing(h.at, ring));
        if (hand) { drawn.add(hand); return false; }
        const on = onStreet(ring, [...bands, ...rails], drives);
        if (on) left.push(`${Math.round(x)},${Math.round(z)}`);
        return !on;
    }, pumps);
    if (!area.key) for (const h of HAND_DRAWN) if (!drawn.has(h)) throw new Error(`hand-drawn.ts: ${h.what} at ${h.at} (${h.by}) is none of theirs that OSM lacks any more: take the line away`);
    const kinds = new Map<string, number>();
    for (const h of list) kinds.set(h.kind, (kinds.get(h.kind) ?? 0) + 1);
    const file = join(area.roadsFile, '../houses.gen.json');
    writeFileSync(file, writeLines({
        generated: 'tools/pipeline - do not edit', source: 'Byggnad © Lantmäteriet, processed, CC BY 4.0', of: day,
        note: 'Buildings OSM lacks (build-lm-houses.ts): an id of where it stands, what it is, its outline in world metres. build.ts adds them to the town\'s tiles.',
    }, { houses: list }));
    console.log(`${area.grid.name}: ${list.length} buildings OSM lacks (${[...kinds].sort((p, q) => q[1] - p[1]).map(([k, c]) => `${c} ${k}`).join(', ')}); ${left.length} left out on a street or a track${left.length ? `: ${left.slice(0, 12).join(' ')}` : ''} -> ${file}`);
}

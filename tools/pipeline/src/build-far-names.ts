// The names on the map between the towns (far-names.ts): the places' and lakes' from the region's OSM
// (data/raw/region/names.json: pnpm run fetch-region names), the roads' from the far roads (town/far/r*.json,
// build-far-roads.ts: run that first). Written to town/far/names.json (committed: the raw data isn't).
// Deterministic: the same data give the same bytes.
//   node src/build-far-names.ts
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import type { Region } from './region.ts';
import type { FarRoad } from './far-roads.ts';
import { placeNames, roadNames } from './far-names.ts';

const root = join(import.meta.dirname, '../../..');
const region: Region = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8'));
const raw = join(RAW, 'region', 'names.json');
if (!existsSync(raw)) { console.error('names: no data/raw/region/names.json (pnpm run fetch-region names)'); process.exit(1); }
const f = frame(loadGrid());
type El = { tags: Record<string, string>; lat?: number; lon?: number; center?: { lat: number; lon: number }; bounds?: { minlat: number; minlon: number; maxlat: number; maxlon: number } };
const places: { n: string; k: string; x: number; z: number; size?: number }[] = [];
for (const e of (JSON.parse(readFileSync(raw, 'utf8')) as { elements: El[] }).elements) {
    const name = e.tags.name;
    if (!name) continue;
    const b = e.bounds;
    const lat = e.lat ?? e.center?.lat ?? (b ? (b.minlat + b.maxlat) / 2 : undefined), lon = e.lon ?? e.center?.lon ?? (b ? (b.minlon + b.maxlon) / 2 : undefined);
    if (lat === undefined || lon === undefined) continue;
    const [x, z] = f.lonLatToWorld(lon, lat);
    if (e.tags.place) places.push({ n: name, k: e.tags.place, x, z });
    else if (e.tags.natural === 'water' && b) {
        const [x0, z0] = f.lonLatToWorld(b.minlon, b.minlat), [x1, z1] = f.lonLatToWorld(b.maxlon, b.maxlat);
        places.push({ n: name, k: 'water', x, z, size: Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) });
    }
}
const roads: FarRoad[] = [];
for (const n of readdirSync(join(root, 'town/far')).sort()) if (/^r-?\d+_-?\d+\.json$/.test(n)) roads.push(...(JSON.parse(readFileSync(join(root, 'town/far', n), 'utf8')) as { roads: FarRoad[] }).roads);
const towns = region.towns.map((t) => ({ minX: t.minX, maxX: t.maxX, minZ: t.minZ, maxZ: t.maxZ }));
const out = { note: 'Names on the map between the towns: tools/pipeline/src/build-far-names.ts. Never by hand.', places: placeNames(places, towns, region), roads: roadNames(roads, towns) };
writeFileSync(join(root, 'town/far/names.json'), JSON.stringify(out) + '\n');
console.log(`names: ${out.places.length} places and lakes, ${out.roads.length} road names (${roads.filter((r) => r.n).length} named roads) -> town/far/names.json`);

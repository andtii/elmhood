// The names on the map between the towns (far-names.ts): the places' and lakes' from the region's OSM
// (data/raw/region/names.json) and the named roads' (data/raw/region/roadnames.json), both from pnpm run
// fetch-region names. Written to town/far/names.json (committed: the raw data isn't).
// Deterministic: the same data give the same bytes.
//   node src/build-far-names.ts
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import type { Region } from './region.ts';
import { placeNames, roadNames, type NamedRoad } from './far-names.ts';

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
// the named roads: their lines, in the far roads' form (far-roads.ts: points in dm)
const roadsRaw = join(RAW, 'region', 'roadnames.json');
if (!existsSync(roadsRaw)) { console.error('names: no data/raw/region/roadnames.json (pnpm run fetch-region names --fresh)'); process.exit(1); }
const roads: NamedRoad[] = [];
type Way = { id: number; tags: Record<string, string>; geometry?: { lat: number; lon: number }[] };
for (const w of (JSON.parse(readFileSync(roadsRaw, 'utf8')) as { elements: Way[] }).elements.toSorted((a, b) => a.id - b.id)) {
    if (!w.tags.name || !w.geometry || w.geometry.length < 2) continue;
    const p: number[] = [];
    for (const g of w.geometry) { const [x, z] = f.lonLatToWorld(g.lon, g.lat); p.push(Math.round(x * 10), Math.round(z * 10)); }
    roads.push({ k: w.tags.highway!, n: w.tags.name, p });
}
const towns = region.towns.map((t) => ({ minX: t.minX, maxX: t.maxX, minZ: t.minZ, maxZ: t.maxZ }));
const out = { note: 'Names on the map between the towns: tools/pipeline/src/build-far-names.ts. Never by hand.', places: placeNames(places, towns, region), roads: roadNames(roads, towns) };
writeFileSync(join(root, 'town/far/names.json'), JSON.stringify(out) + '\n');
console.log(`names: ${out.places.length} places and lakes, ${out.roads.length} road names (${roads.filter((r) => r.n).length} named roads) -> town/far/names.json`);

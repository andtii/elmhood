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
import { loadBorder, within } from './border.ts';
import { labelPoint, placeNames, roadNames, type NamedRoad } from './far-names.ts';

const root = join(import.meta.dirname, '../../..');
const region: Region = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8'));
const raw = join(RAW, 'region', 'names.json');
if (!existsSync(raw)) { console.error('names: no data/raw/region/names.json (pnpm run fetch-region names)'); process.exit(1); }
const f = frame(loadGrid());
// the lakes' outlines: a big lake's name at its widest water, not the middle of its box (which may be land)
const lakesRaw = join(RAW, 'region', 'lakes.json'), shores = new Map<string, [number, number][][]>();
type Geo = { lat: number; lon: number };
if (existsSync(lakesRaw)) for (const e of (JSON.parse(readFileSync(lakesRaw, 'utf8')) as { elements: { type: string; id: number; geometry?: Geo[]; members?: { geometry?: Geo[] }[] }[] }).elements) {
    const lines = e.geometry ? [e.geometry] : (e.members ?? []).map((m) => m.geometry ?? []).filter((g) => g.length > 1);
    shores.set(`${e.type}${e.id}`, lines.map((g) => g.map((p) => f.lonLatToWorld(p.lon, p.lat) as [number, number])));
}
type El = { type: string; id: number; tags: Record<string, string>; lat?: number; lon?: number; center?: { lat: number; lon: number }; bounds?: { minlat: number; minlon: number; maxlat: number; maxlon: number } };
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
        const size = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)), shore = shores.get(`${e.type}${e.id}`);
        const at = size >= 300 && shore ? labelPoint(shore) : null;
        places.push({ n: name, k: 'water', x: at ? at[0] : x, z: at ? at[1] : z, size });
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
// the kommun's own names: what is named outside it isn't in the game
const border = loadBorder(), inside = (n: { x: number; z: number }) => within(border, n.x, n.z);
const out = { note: 'Names on the map between the towns: tools/pipeline/src/build-far-names.ts. Never by hand.', places: placeNames(places, towns, region).filter(inside), roads: roadNames(roads, towns).filter(inside) };
writeFileSync(join(root, 'town/far/names.json'), JSON.stringify(out) + '\n');
console.log(`names: ${out.places.length} places and lakes, ${out.roads.length} road names (${roads.filter((r) => r.n).length} named roads) -> town/far/names.json`);

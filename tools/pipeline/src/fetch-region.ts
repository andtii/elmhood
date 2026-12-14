// Downloads the region round the town (town/region.json, and the blocks outside it seen from
// inside the kommun: border.ts) into data/raw/region (gitignored), for the far layer and the region's towns.
// Overpass is asked in pieces of PIECE m, one at a time with a pause between, and a piece already
// there is skipped, so a run that stops goes on where it was. Re-run with --fresh to fetch again.
//   node src/fetch-region.ts [osm] [dem] [roads] [buildings] [names] [--fresh]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import type { Region } from './region.ts';
import { farPieces, loadBorder } from './border.ts';

const UA = 'elmhood-pipeline/0.1 (https://elmhood.com)';
const OVERPASS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
/** Seconds to wait between pieces: one query at a time, politely. */
const PAUSE = 8;

const region: Region = JSON.parse(readFileSync(join(import.meta.dirname, '../../../town/region.json'), 'utf8'));
const dir = join(RAW, 'region');
const fresh = process.argv.includes('--fresh');
const sleep = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

/** What the far layer and the towns need from the countryside. */
const QUERY = (bb: string) => `[out:json][timeout:180][bbox:${bb}];
(
  way["landuse"]; relation["landuse"];
  way["natural"]; relation["natural"];
  way["leisure"]; relation["leisure"];
  way["waterway"];
  way["highway"];
  way["railway"]; node["railway"~"station|halt"];
  way["building"]; relation["building"];
  node["place"];
);
(._;>;);
out body qt;`;

/** Only the roads (for the light ground's roads, build-far-roads.ts): a far lighter query. */
const ROADS = (bb: string) => `[out:json][timeout:180][bbox:${bb}];
way["highway"];
(._;>;);
out body qt;`;

/** Only the buildings (for the houses on the light ground, build-far-houses.ts): lighter than a piece's whole data. */
const BUILDINGS = (bb: string) => `[out:json][timeout:180][bbox:${bb}];
way["building"];
(._;>;);
out body qt;`;

async function fetchOsm(kind: 'osm' | 'roads' | 'buildings' = 'osm') {
  const pieces = farPieces(region, loadBorder());
  mkdirSync(dir, { recursive: true });
  let done = 0;
  for (const p of pieces) {
    const out = join(dir, `${kind}_${p.id}.json`);
    done++;
    if (!fresh && existsSync(out)) continue;
    console.log(`${kind} ${done}/${pieces.length}: ${p.id}`);
    writeFileSync(out, await fetchBox(p, 0, kind === 'roads' ? ROADS : kind === 'buildings' ? BUILDINGS : QUERY));
    await sleep(PAUSE);
  }
}

/** The places' and the lakes' names (for the map, build-far-names.ts): the whole region at once, centres only. */
const NAMES = (bb: string) => `[out:json][timeout:180][bbox:${bb}];
(
  node["place"]["name"];
  way["place"]["name"]; relation["place"]["name"];
  way["natural"="water"]["name"]; relation["natural"="water"]["name"];
);
out tags center bb qt;`;

/** The named roads (their names on the map, build-far-names.ts): the whole region at once, with their lines. */
const ROAD_NAMES = (bb: string) => `[out:json][timeout:180][bbox:${bb}];
way["highway"]["name"]["highway"!~"^(footway|path|cycleway|steps|track|service|bridleway|pedestrian|platform|corridor)$"];
out tags geom qt;`;

/** The bigger named lakes' outlines (their names' label point, build-far-names.ts). */
const LAKES = (bb: string) => `[out:json][timeout:180][bbox:${bb}];
(
  way["natural"="water"]["name"];
  relation["natural"="water"]["name"];
);
out geom qt;`;

async function fetchNames() {
  mkdirSync(dir, { recursive: true });
  const out = join(dir, 'names.json');
  if (!fresh && existsSync(out) && existsSync(join(dir, 'roadnames.json')) && existsSync(join(dir, 'lakes.json'))) { console.log('names: cached'); return; }
  writeFileSync(out, await fetchBox(region, 0, NAMES));
  const roads = join(dir, 'roadnames.json');
  if (fresh || !existsSync(roads)) writeFileSync(roads, await fetchBox(region, 0, ROAD_NAMES));
  const lakes = join(dir, 'lakes.json');
  if (fresh || !existsSync(lakes)) writeFileSync(lakes, await fetchBox(region, 0, LAKES));
  console.log('names: ok');
}

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };

/** A box's data: asked whole, and when that fails, as four quarters (down to 1.25 km) put together. */
async function fetchBox(b: Box, depth: number, query = QUERY): Promise<string> {
  const f = frame(loadGrid());
  const [w, s] = f.worldToLonLat(b.minX, b.maxZ), [e, n] = f.worldToLonLat(b.maxX, b.minZ);
  const [w2, n2] = f.worldToLonLat(b.minX, b.minZ), [e2, s2] = f.worldToLonLat(b.maxX, b.maxZ);
  const bb = `${Math.min(s, s2)},${Math.min(w, w2)},${Math.max(n, n2)},${Math.max(e, e2)}`;
  try {
    return await overpass(query(bb), depth < 2 ? 2 : 5);
  } catch (err) {
    if (depth >= 2) throw err;
    console.log(`  split ${(b.maxX - b.minX) / 1000} km in four`);
    const mx = (b.minX + b.maxX) / 2, mz = (b.minZ + b.maxZ) / 2, seen = new Set<string>(), elements: { type: string; id: number }[] = [];
    let head: Record<string, unknown> = {};
    for (const q of [{ ...b, maxX: mx, maxZ: mz }, { ...b, minX: mx, maxZ: mz }, { ...b, maxX: mx, minZ: mz }, { ...b, minX: mx, minZ: mz }]) {
      const part = JSON.parse(await fetchBox(q, depth + 1, query)) as { elements: { type: string; id: number }[] };
      for (const el of part.elements) { const k = `${el.type}${el.id}`; if (!seen.has(k)) { seen.add(k); elements.push(el); } }
      head = { ...part, elements: undefined };
      await sleep(PAUSE);
    }
    return JSON.stringify({ ...head, elements });
  }
}

async function overpass(query: string, rounds = 5): Promise<string> {
  for (let round = 0; round < rounds; round++) for (const url of OVERPASS) {
    if (round) await sleep(20 * round);
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(query) });
      const text = await res.text();
      if (res.ok && text.startsWith('{') && text.includes('"elements"')) return text;
      console.log(`  ${url}: ${res.status} ${text.slice(0, 80).replace(/\s+/g, ' ')}`);
    } catch (e) {
      console.log(`  ${url}: ${e instanceof Error ? e.message : e}`);
    }
  }
  throw new Error('all Overpass endpoints failed; run again later (pieces fetched so far are kept)');
}

/** Copernicus GLO-30 tiles (1° each) the region touches. */
async function fetchDem() {
  const f = frame(loadGrid());
  const out = join(RAW, 'dem');
  mkdirSync(out, { recursive: true });
  const [w, s] = f.worldToLonLat(region.minX, region.maxZ), [e, n] = f.worldToLonLat(region.maxX, region.minZ);
  for (let lat = Math.floor(s); lat <= Math.floor(n); lat++) for (let lon = Math.floor(w); lon <= Math.floor(e); lon++) {
    const name = `Copernicus_DSM_COG_10_N${String(lat).padStart(2, '0')}_00_E${String(lon).padStart(3, '0')}_00_DEM`;
    const file = join(out, `${name}.tif`);
    if (existsSync(file)) { console.log('dem: cached', name); continue; }
    const res = await fetch(`https://copernicus-dem-30m.s3.amazonaws.com/${name}/${name}.tif`, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`dem ${name}: ${res.status}`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    console.log('dem: ok', name);
  }
}

const what = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!what.length || what.includes('dem')) await fetchDem();
if (!what.length || what.includes('osm')) await fetchOsm();
// only the roads (for build-far-roads.ts, where a piece's whole data isn't there): not part of a plain run
if (what.includes('roads')) await fetchOsm('roads');
// only the buildings (for build-far-houses.ts): not part of a plain run either
if (what.includes('buildings')) await fetchOsm('buildings');
// the places' and lakes' names, for the map (build-far-names.ts): not part of a plain run
if (what.includes('names')) await fetchNames();

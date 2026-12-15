// The region round the town (town/region.json, and the blocks outside it seen from inside the kommun: border.ts) into
// data/raw/region (gitignored), for the far layer and the region's towns: OpenStreetMap's part out of the extract
// (osm-extract.ts), a file for each piece of 5 km. A piece already there is skipped. --fresh takes them again.
//   node src/fetch-region.ts [osm] [dem] [roads] [buildings] [names] [--new | <px>_<py> ...] [--fresh]
// --new: only the pieces that have no far block yet (town/far), as when the region has grown; or only those named.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import type { Region } from './region.ts';
import { farPieces, loadBorder, wanted } from './border.ts';
import { degrees, loadExtract } from './osm-extract.ts';
import type { Tags } from './osm-pbf.ts';

const UA = 'elmhood-pipeline/0.1 (https://elmhood.com)';

const region: Region = JSON.parse(readFileSync(join(import.meta.dirname, '../../../town/region.json'), 'utf8'));
const dir = join(RAW, 'region');
const fresh = process.argv.includes('--fresh');

/** What the far layer and the towns need from the countryside. */
const COUNTRY = (type: string, t: Tags) => !!((type !== 'node' && (t.landuse || t.natural || t.leisure || t.building)) || (type === 'way' && (t.waterway || t.highway || t.railway))
  || (type === 'node' && (t.place || /station|halt/.test(t.railway ?? ''))));
/** Only the roads (build-far-roads.ts), or only the buildings (build-far-houses.ts). */
const ONLY = { roads: (type: string, t: Tags) => type === 'way' && !!t.highway, buildings: (type: string, t: Tags) => type === 'way' && !!t.building };

function fetchOsm(kind: 'osm' | 'roads' | 'buildings' = 'osm') {
  const want = wanted(process.argv, (id) => join(import.meta.dirname, `../../../town/far/f${id}.bin`)), pieces = farPieces(region, loadBorder()).filter((p) => want(p.id));
  mkdirSync(dir, { recursive: true });
  let done = 0;
  for (const p of pieces) {
    const out = join(dir, `${kind}_${p.id}.json`);
    done++;
    if (!fresh && existsSync(out)) continue;
    console.log(`${kind} ${done}/${pieces.length}: ${p.id}`);
    writeFileSync(out, loadExtract().pick(degrees(p), kind === 'osm' ? COUNTRY : ONLY[kind]));
  }
}

/** The places' and the lakes' names, the named roads and the lakes' outlines, for the map (build-far-names.ts): the whole region at once. */
function fetchNames() {
  mkdirSync(dir, { recursive: true });
  const x = loadExtract(), box = degrees(region), water = (type: string, t: Tags) => type !== 'node' && t.natural === 'water' && !!t.name;
  const put = (name: string, text: () => string) => { const out = join(dir, `${name}.json`); if (fresh || !existsSync(out)) writeFileSync(out, text()); };
  put('names', () => x.pick(box, (type, t) => (!!t.place && !!t.name) || water(type, t), 'bounds'));
  put('roadnames', () => x.pick(box, (type, t) => type === 'way' && !!t.name && !!t.highway && !/^(footway|path|cycleway|steps|track|service|bridleway|pedestrian|platform|corridor)$/.test(t.highway), 'geom'));
  put('lakes', () => x.pick(box, water, 'geom'));
  console.log('names: ok');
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
const all = !what.some((a) => /^[a-z]/.test(a));
if (all || what.includes('dem')) await fetchDem();
if (all || what.includes('osm')) fetchOsm();
// only the roads (for build-far-roads.ts, where a piece's whole data isn't there): not part of a plain run
if (what.includes('roads')) fetchOsm('roads');
// only the buildings (for build-far-houses.ts): not part of a plain run either
if (what.includes('buildings')) fetchOsm('buildings');
// the places' and lakes' names, for the map (build-far-names.ts): not part of a plain run
if (what.includes('names')) fetchNames();

// Downloads the kommun's trails into data/raw/trails/ (gitignored): two requests, nothing more.
//   node src/fetch-trails.ts            fetch what isn't there yet
//   node src/fetch-trails.ts --force    fetch again (a few times a year is plenty)
// Sources: OpenStreetMap's route relations in Älmhults kommun and the paths round the lit tracks (Overpass), and Naturvårdsverket's
// trail register (WFS, CC0) in a box round the kommun. See trails.ts.
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';

const UA = 'elmhood-pipeline/0.1';
const DIR = join(RAW, 'trails');
export const KOMMUN = 'Älmhult';
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
// the kommun with a margin (SWEREF 99 TM, north and east), for the register; it says which kommun each trail is in
const BOX = { s: 6235000, w: 415000, n: 6295000, e: 480000 };
const OSM_QUERY = `[out:json][timeout:120];
area["name"="Älmhults kommun"]["admin_level"="7"]->.k;
(
  relation(area.k)[type=route][route~"^(hiking|foot|walking|running|fitness_trail|nordic_walking)$"];
  relation(area.k)[type=route][route=piste]["piste:type"=nordic];
  way(area.k)[highway~"^(path|track|footway)$"][name~"(spår|spåret|rundan|slingan)$"];
  // the paths round each lit track's start (lit.ts routes the track over them)
  node(3976131112)->.c;
  way(around.c:1500)[highway~"^(path|track|footway|cycleway|bridleway|service)$"];
);
out body geom;`;
const WFS = 'https://geodata.naturvardsverket.se/leder_friluftsliv/wfs?service=WFS&version=2.0.0&request=GetFeature'
  + `&typeNames=Leder_friluftsliv_WFS:LED&srsName=EPSG:3006&bbox=${BOX.s},${BOX.w},${BOX.n},${BOX.e},urn:ogc:def:crs:EPSG::3006`;

const force = process.argv.includes('--force');
mkdirSync(DIR, { recursive: true });

async function osm() {
  const file = join(DIR, 'osm.json');
  if (existsSync(file) && !force) return console.log('osm: cached', file);
  for (let round = 0; round < 3; round++) for (const url of OVERPASS) {
    if (round) await new Promise((r) => setTimeout(r, 20000 * round));
    console.log('overpass:', url);
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(OSM_QUERY) });
      const text = await res.text();
      if (!res.ok || !text.trimStart().startsWith('{')) { console.warn('  failed:', res.status, text.slice(0, 160).replace(/\s+/g, ' ')); continue; }
      const json = JSON.parse(text);
      if (json.remark && !json.elements?.length) { console.warn('  failed:', json.remark); continue; }
      writeFileSync(file, text);
      return console.log(`  ok: ${json.elements.length} elements -> ${file}`);
    } catch (e) { console.warn('  error:', (e as Error).message); }
  }
  throw new Error('all Overpass endpoints failed; try again later');
}

async function nv() {
  const file = join(DIR, 'nv.gml');
  if (existsSync(file) && !force && !/numberReturned="0"/.test(readFileSync(file, 'utf8'))) return console.log('nv: cached', file);
  console.log('naturvårdsverket:', WFS);
  const res = await fetch(WFS, { headers: { 'User-Agent': UA } });
  const text = await res.text();
  if (!res.ok || !text.includes('wfs:FeatureCollection') || /numberReturned="0"/.test(text)) throw new Error(`naturvårdsverket: HTTP ${res.status} ${text.slice(0, 200)}`);
  writeFileSync(file, text);
  console.log(`  ok: ${(text.match(/<wfs:member>/g) ?? []).length} features -> ${file}`);
}

await osm();
await nv();

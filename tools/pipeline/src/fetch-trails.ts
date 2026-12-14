// Puts the kommun's trails into data/raw/trails/ (gitignored).
//   node src/fetch-trails.ts            what isn't there yet
//   node src/fetch-trails.ts --force    again (a few times a year is plenty)
// Sources: OpenStreetMap's route relations in Älmhults kommun and the paths round the lit tracks, from the extract
// (osm-extract.ts), and Naturvårdsverket's trail register (one request, WFS, CC0) in a box round the kommun. See trails.ts.
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import { loadBorder, within } from './border.ts';
import { loadExtract, type Element } from './osm-extract.ts';

const UA = 'elmhood-pipeline/0.1';
const DIR = join(RAW, 'trails');
export const KOMMUN = 'Älmhult';
// the kommun with a margin (SWEREF 99 TM, north and east), for the register; it says which kommun each trail is in
const BOX = { s: 6235000, w: 415000, n: 6295000, e: 480000 };
/** Where the lit tracks start (the clubhouse, lit.ts), and how far round it their paths are taken (m). */
const CLUB = 3976131112, ROUND = 1500;
const WFS = 'https://geodata.naturvardsverket.se/leder_friluftsliv/wfs?service=WFS&version=2.0.0&request=GetFeature'
  + `&typeNames=Leder_friluftsliv_WFS:LED&srsName=EPSG:3006&bbox=${BOX.s},${BOX.w},${BOX.n},${BOX.e},urn:ogc:def:crs:EPSG::3006`;

const force = process.argv.includes('--force');
mkdirSync(DIR, { recursive: true });

function osm() {
  const file = join(DIR, 'osm.json');
  if (existsSync(file) && !force) return console.log('osm: cached', file);
  const x = loadExtract(), f = frame(loadGrid()), k = loadBorder(), club = x.cut.nodes.find((n) => n.id === CLUB);
  if (!club) throw new Error(`osm: node ${CLUB}, where the lit tracks start, is gone`);
  const c = f.lonLatToWorld(club.lon, club.lat), points = (e: Element) => x.points(e).map((p) => f.lonLatToWorld(p.lon, p.lat));
  const here = (e: Element) => points(e).some(([a, b]) => within(k, a, b));
  const text = x.pick(null, (type, t, e) => {
    if (type === 'relation') return t.type === 'route' && (/^(hiking|foot|walking|running|fitness_trail|nordic_walking)$/.test(t.route ?? '') || (t.route === 'piste' && t['piste:type'] === 'nordic')) && here(e);
    if (type !== 'way') return false;
    if (/^(path|track|footway)$/.test(t.highway ?? '') && /(spår|spåret|rundan|slingan)$/.test(t.name ?? '') && here(e)) return true;
    return /^(path|track|footway|cycleway|bridleway|service)$/.test(t.highway ?? '') && points(e).some(([a, b]) => Math.hypot(a - c[0], b - c[1]) <= ROUND);
  }, 'geom');
  writeFileSync(file, text);
  console.log(`osm: ${JSON.parse(text).elements.length} elements -> ${file}`);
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

osm();
await nv();

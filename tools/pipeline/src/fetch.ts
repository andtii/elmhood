// Downloads raw data into data/raw (gitignored). Re-run to refresh.
//   node src/fetch.ts [osm] [places] [dem]
//   node src/fetch.ts lm [--dry-run] [--fresh]   Lantmäteriet's ground (fetch-lm.ts; needs a login, not part of a plain run)
//   node src/fetch.ts lm-houses [--fresh]       Lantmäteriet's buildings (fetch-lm-houses.ts; the same login)
//   node src/fetch.ts --area Diö [osm] [places]   a town of the region, into data/raw/areas/<key>/ (area.ts)
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { loadGrid, frame } from './proj.ts';
import { areaArg, loadRegion, resolveArea } from './area.ts';
import { fetchLm } from './fetch-lm.ts';
import { fetchLmHouses } from './fetch-lm-houses.ts';

const UA = 'elmhood-pipeline/0.1';
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const BUFFER = 300; // metres beyond the area, so roads/terrain at the edge are complete

const { name: areaName, rest: what } = areaArg(process.argv.slice(2));
const area = resolveArea(areaName, loadGrid(), loadRegion());

function bbox() {
  const g = area.grid;
  const f = frame(g);
  const s = g.tileSize;
  const minX = g.area.txMin * s - BUFFER, maxX = (g.area.txMax + 1) * s + BUFFER;
  const minZ = -(g.area.tyMax + 1) * s - BUFFER, maxZ = -g.area.tyMin * s + BUFFER;
  const [w, south] = f.worldToLonLat(minX, maxZ);
  const [e, north] = f.worldToLonLat(maxX, minZ);
  const [w2, north2] = f.worldToLonLat(minX, minZ);
  const [e2, south2] = f.worldToLonLat(maxX, maxZ);
  return {
    s: Math.min(south, south2), w: Math.min(w, w2),
    n: Math.max(north, north2), e: Math.max(e, e2),
  };
}

async function fetchOsm() {
  const b = bbox();
  const bb = `${b.s},${b.w},${b.n},${b.e}`;
  await overpass(`[out:json][timeout:180][bbox:${bb}];
(
  way["building"]; relation["building"];
  way["building:part"];
  way["highway"];
  way["railway"];
  way["landuse"]; relation["landuse"];
  way["leisure"]; relation["leisure"];
  way["natural"]; relation["natural"];
  way["amenity"="parking"];
  way["waterway"];
  way["barrier"];
  node["natural"="tree"];
  node["highway"~"street_lamp|traffic_signals|crossing|stop|give_way"];
  node["amenity"~"bench|waste_basket|bicycle_parking"];
  nwr["addr:housenumber"];
  node["place"];
);
(._;>;);
out body qt;`, 'osm.json');
}

// The town's places (places.ts): shops, cafés, services, schools ..., and the mapped entrances of
// buildings. A file of its own, so refreshing it never moves the town's geometry.
async function fetchPlaces() {
  const b = bbox();
  await overpass(`[out:json][timeout:180][bbox:${b.s},${b.w},${b.n},${b.e}];
(
  nwr["shop"]; nwr["amenity"]; nwr["office"]; nwr["craft"]; nwr["healthcare"];
  nwr["tourism"~"museum|hotel|hostel|caravan_site"];
  nwr["leisure"~"sports_centre|fitness_centre|swimming_pool"];
  node["entrance"];
);
out geom qt;`, 'places.json');
}

/** Runs an Overpass query and saves the answer in data/raw. */
async function overpass(query: string, file: string) {
  for (let round = 0; round < 4; round++) for (const url of OVERPASS) {
    if (round) await new Promise((r) => setTimeout(r, 15000 * round));
    console.log('overpass:', url);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query),
      });
      const text = await res.text();
      if (!res.ok || !text.trimStart().startsWith('{')) {
        console.warn('  failed:', res.status, text.slice(0, 200).replace(/\s+/g, ' '));
        continue;
      }
      const json = JSON.parse(text);
      writeFileSync(join(area.raw, file), text);
      console.log(`  ok: ${json.elements.length} elements -> ${join(area.raw, file)}`);
      return;
    } catch (e) {
      console.warn('  error:', (e as Error).message);
    }
  }
  throw new Error('all Overpass endpoints failed; try again later');
}

// Copernicus GLO-30 (30 m, open): the ground of every area that doesn't have Lantmäteriet's (lm.ts).
async function fetchDem() {
  const dir = join(RAW, 'dem');
  mkdirSync(dir, { recursive: true });
  const name = 'Copernicus_DSM_COG_10_N56_00_E014_00_DEM';
  const out = join(dir, `${name}.tif`);
  if (existsSync(out)) return console.log('dem: cached', out);
  const url = `https://copernicus-dem-30m.s3.amazonaws.com/${name}/${name}.tif`;
  console.log('dem:', url);
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`dem download failed: ${res.status}`);
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log('  ok ->', out);
}

mkdirSync(area.raw, { recursive: true });
const all = what.length === 0;
if (all || what.includes('dem')) await fetchDem();
if (all || what.includes('osm')) await fetchOsm();
if (all || what.includes('places')) await fetchPlaces();
if (what.includes('lm')) await fetchLm(what);
if (what.includes('lm-houses')) await fetchLmHouses(what);

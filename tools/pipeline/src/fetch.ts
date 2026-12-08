// Downloads raw data into data/raw (gitignored). Re-run to refresh.
//   node src/fetch.ts [osm] [dem]
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { loadGrid, frame } from './proj.ts';

const UA = 'elmhood-pipeline/0.1';
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const BUFFER = 300; // metres beyond the area, so roads/terrain at the edge are complete

function bbox() {
  const g = loadGrid();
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
  const query = `[out:json][timeout:180][bbox:${bb}];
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
out body qt;`;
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
      writeFileSync(join(RAW, 'osm.json'), text);
      console.log(`  ok: ${json.elements.length} elements -> data/raw/osm.json`);
      return;
    } catch (e) {
      console.warn('  error:', (e as Error).message);
    }
  }
  throw new Error('all Overpass endpoints failed; try again later');
}

// Copernicus GLO-30 (30 m, open) as the default terrain. Lantmäteriet's 1 m Markhöjdmodell
// (GeoTIFF, EPSG:3006) is preferred: drop the files in data/raw/lm/dem/ and build.ts uses them.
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

mkdirSync(RAW, { recursive: true });
const what = process.argv.slice(2);
const all = what.length === 0;
if (all || what.includes('dem')) await fetchDem();
if (all || what.includes('osm')) await fetchOsm();

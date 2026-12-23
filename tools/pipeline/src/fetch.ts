// Puts raw data into data/raw (gitignored). OpenStreetMap's comes out of one downloaded file (osm-extract.ts):
// `extract --fresh` first for today's map, then the others.
//   node src/fetch.ts extract [--fresh]   the file itself (1.1 GB)
//   node src/fetch.ts [osm] [places] [dem]
//   node src/fetch.ts lm [--dry-run] [--fresh]   Lantmäteriet's ground (fetch-lm.ts; needs a login, not part of a plain run)
//   node src/fetch.ts lm-houses [--fresh]       Lantmäteriet's buildings (fetch-lm-houses.ts; the same login)
//   node src/fetch.ts lm-laser [--dry-run]      its laser points over Älmhult, for the roofs (fetch-lm-laser.ts; the same login)
//   node src/fetch.ts --area Diö [osm] [places]   a town of the region, into data/raw/areas/<key>/ (area.ts)
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { loadGrid } from './proj.ts';
import { degrees, fetchExtract, loadExtract } from './osm-extract.ts';
import { areaArg, loadRegion, resolveArea } from './area.ts';
import { fetchLm } from './fetch-lm.ts';
import { fetchLmHouses } from './fetch-lm-houses.ts';
import { fetchLmLaser } from './fetch-lm-laser.ts';

const UA = 'elmhood-pipeline/0.1';
const BUFFER = 300; // metres beyond the area, so roads/terrain at the edge are complete

const { name: areaName, rest: what } = areaArg(process.argv.slice(2));
const area = resolveArea(areaName, loadGrid(), loadRegion());

/** The area with its margin, in longitudes and latitudes. */
function bbox() {
  const g = area.grid, s = g.tileSize;
  return degrees({ minX: g.area.txMin * s - BUFFER, maxX: (g.area.txMax + 1) * s + BUFFER, minZ: -(g.area.tyMax + 1) * s - BUFFER, maxZ: -g.area.tyMin * s + BUFFER });
}

function save(file: string, text: string) {
  writeFileSync(join(area.raw, file), text);
  console.log(`${file}: ${JSON.parse(text).elements.length} elements -> ${join(area.raw, file)}`);
}

function fetchOsm() {
  save('osm.json', loadExtract().pick(bbox(), (type, t) => !!(t['addr:housenumber']
    || (type !== 'node' && (t.building || t.landuse || t.leisure || t.natural))
    || (type === 'way' && (t['building:part'] || t.highway || t.railway || t.amenity === 'parking' || t.waterway || t.barrier))
    || (type === 'node' && (t.natural === 'tree' || t.place || /street_lamp|traffic_signals|crossing|stop|give_way/.test(t.highway ?? '') || /bench|waste_basket|bicycle_parking/.test(t.amenity ?? ''))))));
}

// The town's places (places.ts): shops, cafés, services, schools ..., and the mapped entrances of
// buildings. A file of its own, so refreshing it never moves the town's geometry.
function fetchPlaces() {
  save('places.json', loadExtract().pick(bbox(), (type, t) => !!(t.shop || t.amenity || t.office || t.craft || t.healthcare
    || /museum|hotel|hostel|caravan_site/.test(t.tourism ?? '') || /sports_centre|fitness_centre|swimming_pool/.test(t.leisure ?? '')
    || (type === 'node' && t.entrance)), 'geom'));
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
if (what.includes('extract')) await fetchExtract(what.includes('--fresh'));
if (all || what.includes('dem')) await fetchDem();
if (all || what.includes('osm')) fetchOsm();
if (all || what.includes('places')) fetchPlaces();
if (what.includes('lm')) await fetchLm(what);
if (what.includes('lm-houses')) await fetchLmHouses(what);
if (what.includes('lm-laser')) await fetchLmLaser(what);

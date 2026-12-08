// One-off: freezes the world origin (Älmhult station, OSM node 7781275781) into town/grid.json.
// Never re-run once content exists: every coordinate in town/ is relative to this origin.
import { existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { GRID_FILE, TOWN } from './paths.ts';
import { toSweref, type Grid } from './proj.ts';
import { TILE_SIZE } from '@elmhood/protocol';

if (existsSync(GRID_FILE) && !process.argv.includes('--force')) {
  console.error('town/grid.json exists; the origin is frozen. (--force only if town/ is empty)');
  process.exit(1);
}
const lat = 56.5509334, lon = 14.1369001;
const [e, n] = toSweref(lon, lat);
const grid: Grid = {
  name: 'Älmhult',
  crs: 'EPSG:3006',
  origin: { lat, lon, e: Math.round(e), n: Math.round(n), osm: 'node/7781275781' },
  tileSize: TILE_SIZE,
  area: { txMin: -4, txMax: 3, tyMin: -4, tyMax: 3 }, // central town, 2 x 2 km
};
mkdirSync(TOWN, { recursive: true });
writeFileSync(GRID_FILE, JSON.stringify(grid, null, 2) + '\n');
console.log('wrote', GRID_FILE, grid.origin);

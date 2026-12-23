// The far layer (apps/client/src/world/mid/): the region round the town (town/region.json) in
// blocks of 5 km, as seen from 1..4 km away: the ground every 50 m from the terrain model, its
// colours (fields, forest, bog, lakes, roads, rails) as a picture at 10 m a pixel, the forest's share
// of each 50 m cell for a canopy, and the buildings big enough to see as boxes with their roofs.
// From data/raw/region (pnpm run fetch-region), written to town/far/f<px>_<py>.bin (committed:
// the raw data isn't). Deterministic: the same data give the same bytes.
//   node src/build-far.ts [<px>_<py> ... | --new]     all pieces fetched, only these, or only those with no file yet
//   node src/build-far.ts --ground all|<px>_<py> ...   only the ground of these, from the terrain model
//     alone (a new landform, another model): colours and forest stay as they are, buildings go with it
//   node src/build-far.ts --colours        the pictures of all of them in today's colours (MID_PALETTE), nothing else: needs no
//     raw data. After a change to a colour there (far.test.ts says so)
// After new blocks run it once more with `--ground all`: a lake that reaches a town has the town's own ground all over
// (ease.ts), and how far it reaches is read from the blocks' pictures, the new ones too.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { loadGrid, frame, type Grid } from './proj.ts';
import { loadDem, type Dem } from './dem.ts';
import { loadOsm, centroid, type OsmData, type XZ } from './osm.ts';
import { landAreas } from './land.ts';
import { genBuilding } from './buildings.ts';
import type { Piece, Region } from './region.ts';
import { BEYOND, farPieces, loadBorder, wanted, within } from './border.ts';
import { Raster, draw, palettePng, type MapTile } from '../../scripts/mapimage.ts';
import { MID_PALETTE, midBuilding } from '../../scripts/midblocks.ts';
import { decodeMid, encodeMid, type MidBuilding } from '../../../apps/client/src/world/mid/format.ts';
import { recolour } from '../../../apps/client/src/world/mid/palette.ts';
import { withLandforms } from './landforms.ts';

/** A far block: 5 km, 20 x 20 sub-cells of a tile each (all land), heights every 50 m, 10 m a pixel. */
export const FAR = 5000, FAR_SUBS = 20, FAR_N = 101, FAR_MPP = 10;
/** Buildings smaller than this (m², oriented rectangle) aren't seen from a kilometre away; where the
 *  town has its tiles (the mid layer draws every house within a kilometre) only the big ones, its
 *  silhouette from afar. */
export const FAR_MIN_AREA = 60, FAR_MIN_AREA_TOWN = 200;

const FOREST = 3, WATER = 12;
const ROAD_W: Record<string, number> = {
  motorway: 14, trunk: 11, primary: 8, secondary: 7, tertiary: 6.5, unclassified: 5, residential: 5,
  motorway_link: 6, trunk_link: 6, primary_link: 6, secondary_link: 6, tertiary_link: 5, living_street: 5, service: 3.5, track: 3,
};
const RIVER_W: Record<string, number> = { river: 14, canal: 8, stream: 3 };

/** The map-like parts of a piece's data, for the picture (mapimage.ts draw). */
export function farMapTile(osm: OsmData): MapTile {
  const areas = landAreas(osm.areas).map(({ area, kind }) => ({ kind, ring: area.outer, holes: area.holes }));
  const roads: MapTile['roads'] = [];
  const rails: MapTile['rails'] = [];
  for (const w of osm.ways) {
    const h = w.tags.highway;
    if (h && ROAD_W[h] && w.tags.tunnel !== 'yes' && w.tags.area !== 'yes') roads.push({ kind: h, width: ROAD_W[h], pts: w.pts });
    if (w.tags.railway === 'rail' && w.tags.tunnel !== 'yes') rails.push({ kind: 'rail', pts: w.pts });
  }
  return { areas, roads, rails, buildings: [] };
}

/** One block's bytes. `height` is the terrain at a world point. */
export function buildFar(p: Piece, osm: OsmData, height: (x: number, z: number) => number, dem: Dem | null, inTown: (x: number, z: number) => boolean = () => false, shown: (x: number, z: number) => boolean = () => true): Uint8Array {
  const n = FAR_N, step = FAR / (n - 1);
  const heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) heights[j * n + i] = height(p.minX + i * step, p.minZ + j * step);
  const r = new Raster({ minX: p.minX, minZ: p.minZ, maxX: p.maxX, maxZ: p.maxZ }, FAR_MPP);
  draw(r, [farMapTile(osm)]);
  for (const w of osm.ways) { const k = RIVER_W[w.tags.waterway ?? '']; if (k && w.tags.tunnel !== 'yes') r.line(w.pts, k, WATER); }
  const cn = n - 1, per = step / FAR_MPP, forest = new Uint8Array(cn * cn);
  for (let j = 0; j < cn; j++) for (let i = 0; i < cn; i++) {
    let f = 0;
    for (let y = 0; y < per; y++) for (let x = 0; x < per; x++) if (r.px[(j * per + y) * r.w + i * per + x] === FOREST) f++;
    forest[j * cn + i] = Math.round((f / (per * per)) * 255);
  }
  const buildings: MidBuilding[] = [];
  if (dem) for (const a of osm.areas) {
    if (!a.tags.building || a.tags.building === 'no') continue;
    const [cx, cz] = centroid(a.outer);
    if (cx < p.minX || cx >= p.maxX || cz < p.minZ || cz >= p.maxZ || !shown(cx, cz)) continue;
    const g = genBuilding(a, dem);
    if (!g || g.obb.len * g.obb.wid < (inTown(cx, cz) ? FAR_MIN_AREA_TOWN : FAR_MIN_AREA)) continue;
    const m = midBuilding(g);
    if (m) buildings.push(m);
  }
  buildings.sort((a, b) => a.cx - b.cx || a.cz - b.cz);
  return encodeMid({
    bx: p.px, by: p.py, n, size: FAR, subs: FAR_SUBS, cells: 0xffffffff, heights, forest, buildings,
    png: new Uint8Array(palettePng(r, 0, 0, r.w, r.h, MID_PALETTE)),
  });
}

/** A block made before, its ground read anew from `height`: the rest of it stays, and a building goes up or
 *  down with the ground drawn under its middle. */
export function regroundFar(bytes: Uint8Array, height: (x: number, z: number) => number): Uint8Array {
  const b = decodeMid(bytes), step = b.size / (b.n - 1), minX = b.bx * b.size, minZ = -(b.by + 1) * b.size;
  const heights = b.heights.map((_, k) => height(minX + (k % b.n) * step, minZ + Math.floor(k / b.n) * step));
  const at = (h: Float32Array, x: number, z: number) => {
    const fx = Math.min(Math.max((x - minX) / step, 0), b.n - 1.001), fz = Math.min(Math.max((z - minZ) / step, 0), b.n - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * b.n + i;
    return (h[k]! * (1 - u) + h[k + 1]! * u) * (1 - v) + (h[k + b.n]! * (1 - u) + h[k + b.n + 1]! * u) * v;
  };
  const buildings = b.buildings.map((g) => {
    const d = at(heights, g.cx, g.cz) - at(b.heights, g.cx, g.cz);
    return Math.abs(d) < 0.02 ? g : { ...g, base: g.base + d };   // (less is the file's own rounding)
  });
  return encodeMid({ ...b, heights, buildings });
}

/** A block made before, its picture in today's colours: which class each pixel is of stays. */
export function recolourFar(bytes: Uint8Array): Uint8Array {
  const b = decodeMid(bytes);
  return encodeMid({ ...b, png: MID_PALETTE.reduce((png, rgb, k) => recolour(png, k, rgb), b.png) });
}

if (import.meta.main && process.argv.includes('--colours')) {
  const dir = join(import.meta.dirname, '../../../town/far');
  let changed = 0;
  for (const f of readdirSync(dir).filter((n) => /^f.*\.bin$/.test(n))) {
    const was = readFileSync(join(dir, f)), b = recolourFar(new Uint8Array(was));
    if (!was.equals(b)) { writeFileSync(join(dir, f), b); changed++; }
  }
  console.log(`far: ${changed} blocks in new colours`);
} else if (import.meta.main) {
  const root = join(import.meta.dirname, '../../..');
  const region: Region = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8'));
  const grid = loadGrid(), f = frame(grid);
  // the terrain model over the whole region (dem.ts reads it for the grid's area)
  // (the pieces reach past the region's edges to whole 5 km squares)
  const t = grid.tileSize, border = loadBorder(), ps = farPieces(region, border);
  const minX = Math.min(...ps.map((p) => p.minX)), maxX = Math.max(...ps.map((p) => p.maxX)), minZ = Math.min(...ps.map((p) => p.minZ)), maxZ = Math.max(...ps.map((p) => p.maxZ));
  // and 2 km more: dem.ts takes its window from two corners, and lon/lat lies skewed on the grid
  const big: Grid = { ...grid, area: { txMin: Math.floor(minX / t) - 8, txMax: Math.ceil(maxX / t) + 8, tyMin: Math.floor(-maxZ / t) - 8, tyMax: Math.ceil(-minZ / t) + 8 } };
  const dem = withLandforms(await loadDem(big, 'far'));
  const ground = process.argv.includes('--ground'), named = process.argv.slice(2).filter((a) => a !== '--ground');
  if (ground && !named.length) throw new Error('--ground: which blocks, or all?');
  // the tiles there are (town/tiles/<id>/tile.gen.json)
  const tiles = new Set(readdirSync(join(root, 'town/tiles')).filter((d) => existsSync(join(root, 'town/tiles', d, 'tile.gen.json'))));
  const inTown = (x: number, z: number) => { const tx = Math.floor(x / t), ty = Math.floor(-z / t); return tiles.has(`${tx < 0 ? '-' : '+'}${Math.abs(tx)}_${ty < 0 ? '-' : '+'}${Math.abs(ty)}`); };
  const out = join(root, 'town/far');
  mkdirSync(out, { recursive: true });
  const want = wanted(named, (id) => join(out, `f${id}.bin`));
  let made = 0, bytes = 0, fresh = 0;
  for (const p of ps) {
    if (!want(p.id)) continue;
    if (ground) {
      const file = join(out, `f${p.id}.bin`), b = regroundFar(new Uint8Array(readFileSync(file)), (x, z) => dem.height(x, z));
      writeFileSync(file, b);
      made++; bytes += b.length;
      console.log(`far ${p.id}: the ground`);
      continue;
    }
    const raw = join(RAW, 'region', `osm_${p.id}.json`);
    if (!existsSync(raw)) { console.log(`far ${p.id}: not fetched yet`); continue; }
    const t0 = Date.now();
    const osm = loadOsm(f.lonLatToWorld, raw);
    const b = buildFar(p, osm, (x, z) => dem.height(x, z), dem, inTown, (x, z) => within(border, x, z, BEYOND.houses));
    if (!existsSync(join(out, `f${p.id}.bin`))) fresh++;
    writeFileSync(join(out, `f${p.id}.bin`), b);
    made++; bytes += b.length;
    console.log(`far ${p.id}: ${(b.length / 1024).toFixed(0)} kB, ${Date.now() - t0} ms`);
  }
  console.log(`far: ${made} blocks, ${(bytes / 1024 / 1024).toFixed(1)} MB -> town/far`);
  if (fresh) console.log(`far: ${fresh} of them are new: run it again with --ground all, so that the lakes that go on into them lie at one level`);
}

export type { XZ };

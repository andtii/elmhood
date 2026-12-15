// Terrain height sampling. Two sources:
//   data/raw/lm/dem/   Lantmäteriet's Markhöjdmodell (the bare ground, lm.ts): `pnpm run fetch lm`.
//                      Only for the areas in LM_AREAS.
//   data/raw/dem/*.tif Copernicus GLO-30 (30 m, EPSG:4326): `pnpm run fetch dem`. All the others.
// Copernicus is a surface model (includes trees/buildings), so it is smoothed a little.
import { fromFile } from 'geotiff';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { RAW, TOWN } from './paths.ts';
import type { Grid } from './proj.ts';
import { frame, fromSweref } from './proj.ts';
import { loadRegion } from './area.ts';
import { areaKey } from './town-tiles.ts';
import { hillShare, oldShare, reaches } from './ease.ts';
import { LANDFORMS } from '@elmhood/protocol';
import { farBlocks, lakeShapes } from './build-lakes.ts';
import { levelLakes, splitLakes } from './lake-squares.ts';
import { COARSE, FINE, LM_AREAS, SQUARE, lmHeights, type Res } from './lm.ts';

export type Raster = {
  crs: 'EPSG:4326';
  originX: number; originY: number; resX: number; resY: number; // resY negative (north-up)
  width: number; height: number; data: Float32Array;
};

/** `eased`: this ground is two grounds, `from` where `share` is 1 and `to` where it is 0 (ease.ts). Whoever
 *  needs more than a height at a point (the railway's profile, rail.ts) reads each for itself. */
export type Dem = { source: string; height(x: number, z: number): number; eased?: Eased };
export type Eased = { from: Dem; to: Dem; share(x: number, z: number): number; source?: string };

/** A ground made from another by a rule (landforms.ts, ground-fixes.ts), in both its parts if it has two. */
export function mapDem(dem: Dem, rule: (h: number, x: number, z: number) => number): Dem {
  const e = dem.eased;
  if (e) return easeDem(mapDem(e.from, rule), mapDem(e.to, rule), e.share, e.source);
  return { source: dem.source, height: (x, z) => rule(dem.height(x, z), x, z) };
}

/** `from` where `share` is 1, `to` where it is 0. Neither is asked where it has no say. `source`: what it is
 *  called (the rail goes by it, rail.ts), when `from` is only a patch of it. */
export function easeDem(from: Dem, to: Dem, share: Eased['share'], source?: string): Dem {
  return {
    source: source ?? `${to.source}, ${from.source} round the towns`, eased: { from, to, share, source },
    height(x, z) { const w = share(x, z); return w >= 1 ? from.height(x, z) : w <= 0 ? to.height(x, z) : from.height(x, z) * w + to.height(x, z) * (1 - w); },
  };
}

/** The mean of a ground within `r` metres of a point: for a grid so wide that a ditch or a bank between two
 *  of its points would else count for all the land round it. */
export function meanDem(dem: Dem, r: number, step: number): Dem {
  const at: number[] = [];
  for (let v = -r; v <= r; v += step) at.push(v);
  return { source: dem.source, height(x, z) { let s = 0; for (const a of at) for (const b of at) s += dem.height(x + a, z + b); return s / at.length ** 2; } };
}

async function loadRasters(dir: string, crs: Raster['crs'], window?: [number, number, number, number]) {
  if (!existsSync(dir)) return [];
  const out: Raster[] = [];
  for (const f of readdirSync(dir).filter((f) => /\.tiff?$/i.test(f)).sort()) {
    const tiff = await fromFile(join(dir, f));
    const img = await tiff.getImage();
    const [ox, oy] = img.getOrigin();
    const [rx, ry] = img.getResolution();
    let x0 = 0, y0 = 0, x1 = img.getWidth(), y1 = img.getHeight();
    if (window) { // [minX, minY, maxX, maxY] in the raster's CRS
      x0 = Math.max(0, Math.floor((window[0] - ox) / rx) - 2);
      x1 = Math.min(img.getWidth(), Math.ceil((window[2] - ox) / rx) + 2);
      y0 = Math.max(0, Math.floor((window[3] - oy) / ry) - 2);
      y1 = Math.min(img.getHeight(), Math.ceil((window[1] - oy) / ry) + 2);
      if (x1 <= x0 || y1 <= y0) continue;
    }
    const [band] = (await img.readRasters({ window: [x0, y0, x1, y1] })) as unknown as Float32Array[];
    out.push({ crs, originX: ox + x0 * rx, originY: oy + y0 * ry, resX: rx, resY: ry,
      width: x1 - x0, height: y1 - y0, data: Float32Array.from(band) });
  }
  return out;
}

/** Bilinear height in `r` at (X, Y), or null outside it or on nodata. */
function sample(r: Raster, X: number, Y: number): number | null {
  const fx = (X - r.originX) / r.resX - 0.5, fy = (Y - r.originY) / r.resY - 0.5;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  if (ix < 0 || iy < 0 || ix + 1 >= r.width || iy + 1 >= r.height) return null;
  const tx = fx - ix, ty = fy - iy;
  const at = (x: number, y: number) => r.data[y * r.width + x];
  const v = (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
  return v < -100 || v > 3000 ? null : v; // nodata
}

/** The value of the pixel of `r` that holds (X, Y), or null. */
function pixel(r: Raster, X: number, Y: number): number | null {
  const ix = Math.floor((X - r.originX) / r.resX), iy = Math.floor((Y - r.originY) / r.resY);
  if (ix < 0 || iy < 0 || ix >= r.width || iy >= r.height) return null;
  const v = r.data[iy * r.width + ix];
  return v < -100 || v > 3000 ? null : v;
}

/** Bilinear across a seam: (X, Y) lies in `r` but its neighbours on one side lie in the raster
 *  next to it. Each of the four pixel centres is taken from whichever raster holds it (`r`'s own
 *  edge pixel when none does). */
function seamSample(rs: readonly Raster[], r: Raster, X: number, Y: number): number | null {
  const fx = (X - r.originX) / r.resX - 0.5, fy = (Y - r.originY) / r.resY - 0.5;
  if (fx < -0.5 || fy < -0.5 || fx > r.width - 0.5 || fy > r.height - 0.5) return null;
  const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
  const at = (i: number, j: number): number | null => {
    if (i >= 0 && j >= 0 && i < r.width && j < r.height) return pixel(r, r.originX + (i + 0.5) * r.resX, r.originY + (j + 0.5) * r.resY);
    const cx = r.originX + (i + 0.5) * r.resX, cy = r.originY + (j + 0.5) * r.resY;
    for (const o of rs) if (o !== r) { const v = pixel(o, cx, cy); if (v != null) return v; }
    return pixel(r, r.originX + (Math.min(r.width - 1, Math.max(0, i)) + 0.5) * r.resX, r.originY + (Math.min(r.height - 1, Math.max(0, j)) + 0.5) * r.resY);
  };
  const a = at(ix, iy), b = at(ix + 1, iy), c = at(ix, iy + 1), d = at(ix + 1, iy + 1);
  if (a == null || b == null || c == null || d == null) return null;
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}

/** The height at (X, Y) from the first raster that has a full bilinear sample there (so heights
 *  inside a tile are as they always were), else across the seam of two rasters that meet. Two
 *  tiles that meet (Copernicus' 1° tiles at 14°E) each stop half a pixel
 *  short of their seam for a sample of their own, so without this a strip along the seam had no
 *  height at all and the terrain fell to 0 m there. */
export function sampleRasters(rs: readonly Raster[], X: number, Y: number): number | null {
  for (const r of rs) { const v = sample(r, X, Y); if (v != null) return v; }
  for (const r of rs) { const v = seamSample(rs, r, X, Y); if (v != null) return v; }
  return null;
}

function boxBlur(r: Raster, radius: number) {
  const { width: w, height: h, data } = r;
  const out = new Float32Array(data.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h) { s += data[yy * w + xx]; n++; }
    }
    out[y * w + x] = s / n;
  }
  r.data = out;
}

/** Lantmäteriet's ground from the cells in `dir`: the fine ones where there are any, else the coarse.
 *  Where there is neither it throws: the other model's ground lies metres off, and must not slip in. */
export function lmDem(grid: Grid, dir = join(RAW, 'lm/dem')): Dem {
  const f = frame(grid), at = (res: Res) => lmHeights(res, (key) => { const p = join(dir, `${res}m`, `${key}.lmh`); return existsSync(p) ? readFileSync(p) : null; });
  const fine = at(FINE), coarse = at(COARSE);
  return {
    source: 'lantmateriet',
    height(x, z) {
      const [E, N] = f.worldToSwe(x, z), h = fine(E, N) ?? coarse(E, N);
      if (h == null) throw new Error(`no height from Lantmäteriet at ${x}, ${z} (E ${E}, N ${N}): run \`pnpm run fetch lm\``);
      return h;
    },
  };
}

/** The ground of an area ('far', 'line', a town's key, 'almhult'): Lantmäteriet's when it is in LM_AREAS;
 *  between the towns eased into Copernicus round each town that isn't (ease.ts). */
export async function loadDem(grid: Grid, area: string, areas: readonly string[] = LM_AREAS): Promise<Dem> {
  if (!areas.includes(area)) return copernicus(grid);
  const dem = await newGround(grid, area, areas);
  // the made hills (landforms) keep the ground they were made on, eased into the new round them (ease.ts)
  const s = grid.tileSize, near = (f: { x: number; z: number; r: number }) => f.x + f.r + HILL_REACH > grid.area.txMin * s && f.x - f.r - HILL_REACH < (grid.area.txMax + 1) * s
    && f.z + f.r + HILL_REACH > -(grid.area.tyMax + 1) * s && f.z - f.r - HILL_REACH < -grid.area.tyMin * s;
  const hills = area === 'line' ? [] : LANDFORMS.filter(near);
  // (named as the new ground: the old is only a patch of it, where no rail runs)
  return hills.length ? easeDem(await copernicus(grid), dem, hillShare(hills), dem.source) : dem;
}

/** How far round a made hill its old ground can reach (m): HILL_EASE and a margin. */
const HILL_REACH = 50;

/** Lantmäteriet's ground `lm` with every lake at one level, also one it has at another in the next square. */
function oneLevel(lm: Dem, grid: Grid, shapes: readonly [number, number][][]): Dem {
  const f = frame(grid), square = (x: number, z: number) => { const [E, N] = f.worldToSwe(x, z); return `${Math.floor(N / SQUARE)}_${Math.floor(E / SQUARE)}`; };
  const split = splitLakes(shapes, lm.height, square);
  for (const l of split) console.log(`lake at ${l.px[0]!.join(', ')}: ${[...l.squares].map(([k, d]) => `${d} m in ${k}`).join(', ')}: all of it at ${l.level} m`);
  return split.length ? { source: lm.source, height: levelLakes(lm.height, split, square) } : lm;
}

async function newGround(grid: Grid, area: string, areas: readonly string[]): Promise<Dem> {
  // a lake has one level, also where two squares have it at two (lake-squares.ts)
  const shapes = lakeShapes(await farBlocks(join(TOWN, 'far'))), lm = oneLevel(lmDem(grid), grid, shapes);
  const old = loadRegion().towns.filter((t) => !areas.includes(areaKey(t.name)));
  if (!old.length) return area === 'far' ? meanDem(lm, 20, 10) : lm;
  const share = oldShare(old, shapes);
  if (area !== 'far' && area !== 'line') {
    // a town by a lake that keeps the old ground (Diö by Möckeln, until Älmhult goes over) keeps it on its shore
    // too, eased as the far blocks round it are, so the lake has one level and one shore. Only where that
    // reaches its tiles: its tracks out of them take the line's heights
    const s = grid.tileSize, box = { minX: grid.area.txMin * s, maxX: (grid.area.txMax + 1) * s, minZ: -(grid.area.tyMax + 1) * s, maxZ: -grid.area.tyMin * s };
    return reaches(share, box, 0, 25) ? easeDem(await copernicus(grid), lm, share) : lm;
  }
  return easeDem(await copernicus(grid), area === 'far' ? meanDem(lm, 20, 10) : lm, share);
}

async function copernicus(grid: Grid): Promise<Dem> {
  const f = frame(grid);
  // the window is taken from two opposite corners, and lon/lat lies skewed on the grid: a long area
  // (the line, the far layer) pads its own (build-line.ts, build-far.ts). Changing it would move
  // every raster's origin by a rounding and so the last digit of heights already built.
  const s = grid.tileSize, pad = 500;
  const [minE, minN] = f.worldToSwe(grid.area.txMin * s - pad, -grid.area.tyMin * s + pad);
  const [maxE, maxN] = f.worldToSwe((grid.area.txMax + 1) * s + pad, -(grid.area.tyMax + 1) * s - pad);
  const [w, sLat] = fromSweref(minE, minN), [e, nLat] = fromSweref(maxE, maxN);
  const cop = await loadRasters(join(RAW, 'dem'), 'EPSG:4326', [w, sLat, e, nLat]);
  cop.forEach((r) => boxBlur(r, 1));
  if (!cop.length) throw new Error('no terrain data: run `pnpm run fetch dem`');
  return {
    source: 'copernicus-glo30',
    height(x, z) {
      const [E, N] = f.worldToSwe(x, z);
      const [lon, lat] = fromSweref(E, N);
      return sampleRasters(cop, lon, lat) ?? 0;
    },
  };
}

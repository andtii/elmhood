// Terrain height sampling. Sources, best first:
//   data/raw/lm/dem/*.tif   Lantmäteriet Markhöjdmodell (1-2 m, EPSG:3006): user-downloaded
//   data/raw/dem/*.tif      Copernicus GLO-30 (30 m, EPSG:4326): fetched automatically
// Copernicus is a surface model (includes trees/buildings), so it is smoothed a little.
import { fromFile } from 'geotiff';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import type { Grid } from './proj.ts';
import { frame, fromSweref } from './proj.ts';

type Raster = {
  crs: 'EPSG:3006' | 'EPSG:4326';
  originX: number; originY: number; resX: number; resY: number; // resY negative (north-up)
  width: number; height: number; data: Float32Array;
};

export type Dem = { source: string; height(x: number, z: number): number };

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

function sample(r: Raster, X: number, Y: number): number | null {
  const fx = (X - r.originX) / r.resX - 0.5, fy = (Y - r.originY) / r.resY - 0.5;
  const ix = Math.floor(fx), iy = Math.floor(fy);
  if (ix < 0 || iy < 0 || ix + 1 >= r.width || iy + 1 >= r.height) return null;
  const tx = fx - ix, ty = fy - iy;
  const at = (x: number, y: number) => r.data[y * r.width + x];
  const v = (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
  return v < -100 || v > 3000 ? null : v; // nodata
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

export async function loadDem(grid: Grid): Promise<Dem> {
  const f = frame(grid);
  const s = grid.tileSize, pad = 500;
  const [minE, minN] = f.worldToSwe(grid.area.txMin * s - pad, -grid.area.tyMin * s + pad);
  const [maxE, maxN] = f.worldToSwe((grid.area.txMax + 1) * s + pad, -(grid.area.tyMax + 1) * s - pad);
  const lm = await loadRasters(join(RAW, 'lm/dem'), 'EPSG:3006', [minE, minN, maxE, maxN]);
  const [w, sLat] = fromSweref(minE, minN), [e, nLat] = fromSweref(maxE, maxN);
  const cop = await loadRasters(join(RAW, 'dem'), 'EPSG:4326', [w, sLat, e, nLat]);
  cop.forEach((r) => boxBlur(r, 1));
  if (!lm.length && !cop.length) throw new Error('no terrain data: run `pnpm fetch dem`');
  const source = lm.length ? 'lantmateriet' : 'copernicus-glo30';
  return {
    source,
    height(x, z) {
      const [E, N] = f.worldToSwe(x, z);
      for (const r of lm) { const v = sample(r, E, N); if (v != null) return v; }
      const [lon, lat] = fromSweref(E, N);
      for (const r of cop) { const v = sample(r, lon, lat); if (v != null) return v; }
      return 0;
    },
  };
}

// Heights where two terrain tiles meet: no hole along the seam (dem.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleRasters, type Raster } from './dem.ts';

/** A north-up raster of `w` × `h` pixels of `res` from (ox, oy), holding the plane 2·X − 3·Y + 50. */
function plane(ox: number, oy: number, w: number, h: number, res: number): Raster {
  const data = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X = ox + (i + 0.5) * res, Y = oy - (j + 0.5) * res;
    data[j * w + i] = 2 * X - 3 * Y + 50;
  }
  return { crs: 'EPSG:4326', originX: ox, originY: oy, resX: res, resY: -res, width: w, height: h, data };
}
const truth = (X: number, Y: number) => 2 * X - 3 * Y + 50;

test('two tiles side by side: every point between them has its height, none falls to nothing', () => {
  // west tile X 0..10, east tile X 10..20, as Copernicus' 1° tiles meet at 14°E
  const rs = [plane(0, 10, 10, 10, 1), plane(10, 10, 10, 10, 1)];
  for (let X = 8; X <= 12; X += 0.05) {
    const v = sampleRasters(rs, X, 5.3);
    assert.ok(v != null, `no height at X ${X.toFixed(2)}`);
    assert.ok(Math.abs(v - truth(X, 5.3)) < 1e-3, `X ${X.toFixed(2)}: ${v} (the plane is ${truth(X, 5.3)})`);
  }
});

test('two tiles one above the other, and the corner where four meet', () => {
  const rs = [plane(0, 20, 10, 10, 1), plane(0, 10, 10, 10, 1), plane(10, 20, 10, 10, 1), plane(10, 10, 10, 10, 1)];
  for (const [X, Y] of [[5.2, 10], [5.2, 9.7], [5.2, 10.4], [10, 10], [9.8, 10.1], [10.3, 9.6]] as const) {
    const v = sampleRasters(rs, X, Y);
    assert.ok(v != null && Math.abs(v - truth(X, Y)) < 1e-3, `(${X}, ${Y}): ${v} (the plane is ${truth(X, Y)})`);
  }
});

test('inside a tile the height is its own bilinear sample, as before', () => {
  const r = plane(0, 10, 10, 10, 1);
  const v = sampleRasters([r], 3.7, 6.2);
  assert.ok(v != null && Math.abs(v - truth(3.7, 6.2)) < 1e-4);
});

test('beyond every tile there is no height', () => {
  assert.equal(sampleRasters([plane(0, 10, 10, 10, 1)], 11, 5), null);
});

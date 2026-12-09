import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wgs84ToSweref, lonLatToWorld } from './sweref.ts';

test('Älmhult station: matches the grid origin (proj4) to a metre', () => {
    // town/grid.json: lat 56.5509334, lon 14.1369001 -> e 446939, n 6267733 (rounded by the pipeline)
    const [e, n] = wgs84ToSweref(56.5509334, 14.1369001);
    assert.ok(Math.abs(e - 446939) < 1, `e ${e}`);
    assert.ok(Math.abs(n - 6267733) < 1, `n ${n}`);
});

test('Stockholm: same as proj4 to a centimetre', () => {
    // proj4 EPSG:4326 -> EPSG:3006 for (59.3293, 18.0686): 674571.87, 6580743.01
    const [e, n] = wgs84ToSweref(59.3293, 18.0686);
    assert.ok(Math.abs(e - 674571.866) < 0.01, `e ${e}`);
    assert.ok(Math.abs(n - 6580743.008) < 0.01, `n ${n}`);
});

test('world frame: north is -z', () => {
    const o = { e: 446939, n: 6267733 };
    const [x0, z0] = lonLatToWorld(o, 14.1369001, 56.5509334);
    const [x1, z1] = lonLatToWorld(o, 14.1369001, 56.5609334);
    assert.ok(Math.abs(x0) < 1 && Math.abs(z0) < 1);
    assert.ok(z1 < z0 - 1000 && Math.abs(x1 - x0) < 20)  // meridian convergence ~0.7°;
});

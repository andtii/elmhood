import test from 'node:test';
import assert from 'node:assert/strict';
import { placeNames, roadNames, PLACE_FROM, MAIN_FROM, ROAD_FROM, ROAD_EVERY } from './far-names.ts';

const region = { minX: -10000, maxX: 10000, minZ: -10000, maxZ: 10000 };
const town = { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 };

test('places: by kind from their zoom, the same name nearby once, none in a town or a town\'s own', () => {
    const got = placeNames([
        { n: 'Råshult', k: 'hamlet', x: 3000, z: 2000 },
        { n: 'Råshult', k: 'isolated_dwelling', x: 3400, z: 2100 },   // the same place: the hamlet stays
        { n: 'Gemön', k: 'neighbourhood', x: 200, z: 100 },          // in the town's box
        { n: 'Älmhult', k: 'town', x: 0, z: 0 },
        { n: 'Möckeln', k: 'water', x: -4000, z: -5000, size: 9000 },
        { n: 'Tjärnen', k: 'water', x: 5000, z: 5000, size: 150 },
        { n: 'Skäret', k: 'islet', x: 5000, z: -5000 },
        { n: 'Långt bort', k: 'village', x: 20000, z: 0 },
    ], [town], region);
    assert.deepEqual(got.map((p) => [p.n, p.s]), [['Möckeln', 0.015], ['Råshult', PLACE_FROM.hamlet], ['Tjärnen', 0.2]]);
});

test('a lake and a place of the same name are both named, however near', () => {
    const got = placeNames([
        { n: 'Möckeln', k: 'water', x: 500, z: -4500, size: 9000 },
        { n: 'Möckeln', k: 'neighbourhood', x: 1057, z: -3254 },
    ], [town], region);
    assert.deepEqual(got.map((p) => p.k).sort(), ['neighbourhood', 'water']);
});

test('roads: a name every ROAD_EVERY along a named road, upright, bigger roads from closer out, none in a town', () => {
    const p = (pts: number[][]) => pts.flat().map((v) => v * 10);
    const got = roadNames([
        { k: 'primary', w: 7, l: 2, n: 'Växjövägen', p: p([[0, 2000], [0, 9000]]) },        // north–south, 7 km
        { k: 'unclassified', w: 4, l: 1, n: 'Byvägen', p: p([[5000, 0], [2000, 0]]) },   // drawn westwards: turned upright
        { k: 'primary', w: 7, l: 2, n: 'Växjövägen', p: p([[0, -1000], [0, 900]]) },      // its label would be at z 500: in the town's box
        { k: 'track', w: 3, l: 1, p: p([[0, 0], [5000, 5000]]) },                          // no name
    ], [town]);
    assert.deepEqual(got.filter((r) => r.n === 'Växjövägen').map((r) => [r.z, r.s]), [[3500, MAIN_FROM], [6500, MAIN_FROM]]);
    const by = got.find((r) => r.n === 'Byvägen')!;
    assert.equal(by.s, ROAD_FROM);
    assert.ok(Math.abs(by.a) < 1e-9, `upright: ${by.a}`);
    assert.equal(by.x, 5000 - ROAD_EVERY / 2);
});

test('a lake\'s name stands where its water is widest, not in the middle of its box', async () => {
    const { labelPoint } = await import('./far-names.ts');
    // an L of water: its box's middle (50, 50) is dry land; the widest water is in the L's foot
    const L: [number, number][] = [[0, 0], [100, 0], [100, 40], [40, 40], [40, 100], [0, 100], [0, 0]];
    const p = labelPoint([L], 5)!;
    const inL = (x: number, z: number) => (z < 40 && x < 100) || (x < 40 && z < 100);
    assert.ok(inL(p[0], p[1]), `${p}`);
    assert.ok(Math.abs(p[1] - 20) < 3, `${p}`);
    // an island in the middle pushes the name off it
    const sq: [number, number][] = [[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]], isle: [number, number][] = [[40, 40], [60, 40], [60, 60], [40, 60], [40, 40]];
    const q = labelPoint([sq, isle], 5)!;
    assert.ok(!(q[0] > 40 && q[0] < 60 && q[1] > 40 && q[1] < 60), `${q}`);
});

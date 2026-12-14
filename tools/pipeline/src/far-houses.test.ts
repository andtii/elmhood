import test from 'node:test';
import assert from 'node:assert/strict';
import { BOX_AREA, countryRoof, farHouse, farHouses, Near, NEAR } from './far-houses.ts';
import type { GenBuilding } from './buildings.ts';

const house = (id: string, cx: number, cz: number, extra: Partial<GenBuilding> = {}): GenBuilding => ({
    id, kind: 'house', footprint: [[cx - 5, cz - 4], [cx + 5, cz - 4], [cx + 5, cz + 4], [cx - 5, cz + 4]], base: 0, ground: 0, height: 3.6, levels: 1,
    roof: { shape: 'gabled', height: 2.5, ridge: 0 }, heightSource: 'default', rect: 1, obb: { cx, cz, angle: 0, len: 10, wid: 8 }, area: 80, ...extra,
});

test('a house in its far block: within NEAR of a road, outside the towns and their tiles, each once', () => {
    const road = new Near();
    road.add(0, -7000, 10000, -7000);
    const town = (x: number, _z: number) => x < 1000;
    const tile = (tx: number, _ty: number) => tx === 20; // x 5000..5250
    const all = [
        house('w1', 3000, -7100),             // 100 m from the road: kept, block 0_1
        house('w2', 3000, -7000 - NEAR - 5),  // just beyond NEAR: left out
        house('w3', 500, -7050),              // in a town: left out
        house('w4', 5100, -7050),             // in a town tile: left out
        house('w5', 6000, -6900),             // block 1_1
        house('w1', 3000, -7100),             // the same building twice (two pieces): once
    ];
    const blocks = farHouses(all, road, town, tile);
    assert.deepEqual([...blocks.keys()].sort(), ['0_1', '1_1']);
    assert.deepEqual(blocks.get('0_1')!.map((h) => h.i), ['w1']);
    assert.deepEqual(blocks.get('1_1')!.map((h) => h.i), ['w5']);
});

test('the same buildings give the same houses, in the order of their ids', () => {
    const road = new Near();
    road.add(0, 0, 1000, 0);
    const a = [house('w9', 100, -10), house('w10', 200, -10), house('w2', 300, -10)];
    const one = JSON.stringify([...farHouses(a, road, () => false, () => false)]), two = JSON.stringify([...farHouses([...a].reverse(), road, () => false, () => false)]);
    assert.equal(one, two);
    assert.deepEqual([...farHouses(a, road, () => false, () => false).values()][0]!.map((h) => h.i), ['w10', 'w2', 'w9']);
});

test('a house in a file: dm, its box, its roof; s only for a height OSM gives', () => {
    const h = farHouse(house('w7', 12.34, -56.78));
    assert.deepEqual(h.p.slice(0, 2), [73, -608]);
    assert.deepEqual(h.o, [123, -568, 0, 100, 80]);
    assert.equal(h.h, 36);
    assert.equal(h.rh, 25);
    assert.equal(h.s, undefined);
    assert.equal(farHouse(house('w8', 0, 0, { heightSource: 'osm' })).s, 1);
});

test('out there a house or a barn has a pitched roof unless OSM says flat; only big boxes stay flat', () => {
    const flat = { shape: 'flat', height: 0 };
    const barn = house('w1', 0, 0, { kind: 'barn', area: 400, roof: flat, obb: { cx: 0, cz: 0, angle: 0, len: 25, wid: 16 } });
    assert.deepEqual(countryRoof(barn, false).roof, { shape: 'gabled', height: 5.12 });
    assert.deepEqual(countryRoof(barn, true).roof, flat);                                       // OSM says flat
    const big = house('w2', 0, 0, { kind: 'yes', area: 300, roof: flat });
    assert.equal(countryRoof(big, false).roof.shape, 'gabled');                                 // a long farmhouse
    assert.equal(countryRoof(house('w3', 0, 0, { kind: 'industrial', area: 300, roof: flat }), false).roof.shape, 'flat');
    assert.equal(countryRoof(house('w4', 0, 0, { kind: 'yes', area: BOX_AREA + 1, roof: flat }), false).roof.shape, 'flat');
    const hipped = house('w5', 0, 0, { roof: { shape: 'hipped', height: 2 } });
    assert.equal(countryRoof(hipped, false), hipped);                                           // pitched already
    assert.equal(countryRoof(house('w6', 0, 0, { kind: 'retail', roof: { shape: 'gabled', height: 2 } }), false).roof.shape, 'flat');
});

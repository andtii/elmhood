import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import type { NetJson } from '../../packages/walk/src/net.ts';
import { PLACES, readTownFile, round } from '../../packages/load/src/index.ts';
import { bikeHomeX, bikeHomeZ } from '../../packages/protocol/src/bikes.ts';
import { buildLoadTown, grounded } from './loadtown.ts';

test('a way over a hill gets points where the ground bends, with the pavement\'s lift; a bridge stays straight', () => {
    const hill = (x: number) => 140 + Math.max(0, 5 - Math.abs(x - 50) / 4);
    const way = (y: [number, number][]): NetJson => ({ v: [0, 0, 10000, 0], lift: [12, 12], y, e: [0, 1, 0], kinds: [[1, 0, 0]], places: [] });
    const t = readTownFile({ walk: grounded(way([]), hill), ride: grounded(way([[0, 14000], [1, 14000]]), hill), bikes: [] });
    assert.ok(t.walk.n > 3 && t.ride.n === 2);
    assert.equal(t.main.walk.length, t.walk.n, 'still one way');
    for (let i = 0; i < t.walk.n; i++) assert.ok(Math.abs(t.walk.y[i]! - hill(t.walk.x[i]!) - 0.12) < 0.011);
    assert.ok([...t.walk.y].some((y) => y > 144.5), 'over the top');
});

test('Älmhult: a height everywhere, nearly all in one piece, people to place at each place, and bicycles', () => {
    const t = readTownFile(buildLoadTown(resolve(import.meta.dirname, '..', '..')));
    for (const n of [t.walk, t.ride]) assert.ok([...n.y].every((y) => y > 120 && y < 200));
    assert.ok(t.main.walk.length > 0.9 * t.walk.n && t.main.ride.length > 0.9 * t.ride.n, `${t.main.walk.length} of ${t.walk.n}, ${t.main.ride.length} of ${t.ride.n}`);
    for (const p of Object.values(PLACES)) assert.ok(t.main.walk.filter((v) => Math.hypot(t.walk.x[v]! - p.x, t.walk.z[v]! - p.z) < 40).length >= 20, `few ways at ${p.name}`);
    assert.ok(round(t.walk, t.main.walk, 5000, 5000, 40).length === 20);
    assert.ok(t.bikes.length >= 10);
    assert.ok(t.taxis.length >= 2, "taxis near enough a point of the network to be got into");
    // the server lends one only to somebody beside it
    for (const [id, x, , z, v] of t.bikes) assert.ok(Math.hypot(bikeHomeX(id) - x, bikeHomeZ(id) - z) < 0.2 && Math.hypot(t.ride.x[v]! - x, t.ride.z[v]! - z) < 6);
});

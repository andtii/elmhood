import assert from 'node:assert/strict';
import { test } from 'vitest';
import town from '../../../../town/places.gen.json';
import type { TownPlace } from '@elmhood/protocol';
import { drawnFronts, frontsOf, isFront, lookedAt, nearFronts, shopSize, wallRoom, type Front } from './fronts.ts';

const shop = (id: string, x: number, z = 0, over: Partial<TownPlace> = {}): TownPlace =>
    ({ id, name: id, kind: 'shop', type: 'clothes', x, z, tile: '+0_+0', hours: '24/7', b: 'w1', door: { x, z, nx: 0, nz: 1 }, ...over });

test('fronts: places with customers and a door on the street', () => {
    assert.equal(isFront(shop('a', 0)), true);
    assert.equal(isFront(shop('a', 0, 0, { door: undefined })), false);
    assert.equal(isFront(shop('a', 0, 0, { level: 1 })), false);
    assert.equal(isFront(shop('a', 0, 0, { kind: 'school', type: 'school' })), false);
    assert.deepEqual(frontsOf([shop('a', 0), shop('b', 1), shop('c', 5)]).map((p) => p.id), ['a', 'c']);   // b shares a's door
});

test('the nearest ones, nearest first, at most so many', () => {
    const all = [shop('far', 100), shop('c', 30), shop('a', 10), shop('b', -20), shop('d', 35)] as Front[];
    const out: Front[] = [];
    assert.deepEqual(nearFronts(all, 0, 0, 50, 10, out).map((p) => p.id), ['a', 'b', 'c', 'd']);
    assert.deepEqual(nearFronts(all, 0, 0, 50, 2, out).map((p) => p.id), ['a', 'b']);
    assert.deepEqual(nearFronts(all, 1000, 0, 50, 2, out), []);
});

test('a building goes without steps of its own only where a front is drawn: not at an office, a school or a tight wall', () => {
    const b = (id: string, wide = 12, height = 4) => ({ id, footprint: [[-wide / 2, 0], [wide / 2, 0], [wide / 2, -8], [-wide / 2, -8]] as [number, number][], base: 100, height });
    assert.deepEqual(drawnFronts([shop('a', 0)], [b('w1')]), [[0, 0]]);
    assert.deepEqual(drawnFronts([shop('a', 0)], [b('w2')]), []);                                             // in another building
    assert.deepEqual(drawnFronts([shop('a', 0, 0, { kind: 'office', type: 'yes' })], [b('w1')]), []);        // (IKANO Bank)
    assert.deepEqual(drawnFronts([shop('a', 0, 0, { kind: 'preschool', type: 'kindergarten' })], [b('w1')]), []);
    assert.deepEqual(drawnFronts([shop('a', 0)], [b('w1', 1.2)]), []);                                        // no room for one
    assert.deepEqual(drawnFronts([shop('a', 0)], [b('w1', 12, 2.2)]), []);                                    // too low for one
});

test('the town centre has a good many fronts', () => {
    const f = frontsOf(town.places as unknown as TownPlace[]);
    assert.ok(nearFronts(f, 150, -100, 250, 200, []).length >= 25);
    for (const n of ['Systembolaget', 'Lindex', 'Kagan']) assert.ok(f.some((p) => p.name === n), n);
});

test('the room for a shop front: the wall, the next shop, the eaves', () => {
    const ring: [number, number][] = [[-10, 0], [10, 0], [10, -8], [-10, -8]];
    const a = shop('a', 0, 0, { b: 'w1' }) as Front, b = shop('b', 3, 0, { b: 'w1' }) as Front, end = shop('e', 9.2, 0, { b: 'w1' }) as Front;
    assert.deepEqual(shopSize(a, ring, 6, [a]), { hw: 2.3, top: 3.05 });
    assert.equal(shopSize(a, ring, 6, [a, b])!.hw, 1.4);
    assert.equal(Math.round(shopSize(end, ring, 2.9, [end])!.hw * 10) / 10, 0.7);
    assert.equal(shopSize(a, ring, 2.5, [a]), null);                                   // too low
    assert.equal(shopSize({ ...a, kind: 'museum' } as Front, ring, 6, [a]), null);     // not a shop
});

test('a wall OpenStreetMap cuts in pieces is one wall: the room goes along all of it', () => {
    // the same 20 m wall as above, cut at x = -2 and x = 6 (Systembolaget in Osby: 4 pieces)
    const whole: [number, number][] = [[-10, 0], [10, 0], [10, -8], [-10, -8]];
    const cut: [number, number][] = [[-10, 0], [-2, 0], [6, 0], [10, 0], [10, -8], [-10, -8]];
    const door = { x: 5.2, z: 0, nx: 0, nz: 1 };                           // 0.8 m from a cut
    assert.ok(Math.abs(wallRoom(door, cut) - wallRoom(door, whole)) < 1e-9);
    assert.ok(Math.abs(wallRoom(door, cut) - 4.8) < 1e-9);
    const a = shop('a', 5.2, 0, { b: 'w1' }) as Front;
    assert.deepEqual(shopSize(a, cut, 6, [a]), { hw: 2.3, top: 3.05 });
    // a corner is still a corner: the run stops where the wall turns
    const bent: [number, number][] = [[-10, 0], [6, 0], [10, 0.5], [10, -8], [-10, -8]];
    assert.ok(Math.abs(wallRoom(door, bent) - 0.8) < 1e-9);
});

test('the place you look at: near, ahead, from the street side', () => {
    const a = shop('a', 0), b = shop('b', 5), list = [a, b, shop('far', 0, -60)];    // doors face +z
    assert.equal(lookedAt(list, 0, 6, 0, 9, 0, -1)?.id, 'a');
    assert.equal(lookedAt(list, 5, 6, 5, 9, 0, -1)?.id, 'b');
    assert.equal(lookedAt(list, 0, 6, 0, 9, 0, 1), null);        // looking away
    assert.equal(lookedAt(list, 0, -6, 0, -9, 0, 1), null);      // from behind the wall
    assert.equal(lookedAt(list, 0, 30, 0, 33, 0, -1), null);     // too far
});

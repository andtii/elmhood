import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { XZ } from '../../packages/protocol/src/street.ts';
import { airFaults, beforeDoor, hangFaults, madeDoorFaults, met, piecesOf, wayFaults } from './madeRules.ts';
import { Heights, type Mesh } from '../../apps/client/src/world/triangles.ts';

/** A box as MeshBuilder leaves one: every side its own corners. */
function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Mesh {
    const position: number[] = [], index: number[] = [], c = (x: number, y: number, z: number) => [x ? x1 : x0, y ? y1 : y0, z ? z1 : z0];
    for (const side of [[[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]]]) {
        const o = position.length / 3;
        for (const [x, y, z] of side) position.push(...c(x!, y!, z!));
        index.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    return { position, index };
}
/** Level ground at 10 m. */
const ground = new Heights().add(box(-50, 50, 9, 10, -50, 50));
const house = { id: 'w1', kind: 'yes', address: 'Gatan 1', footprint: [[0, 0], [10, 0], [10, 8], [0, 8]] as XZ[], base: 10.5 };

test('the height asked for is the highest under the limit, of all that was laid there', () => {
    const h = new Heights().add(box(0, 4, 0, 3, 0, 4)).add(box(1, 2, 5, 6, 1, 2));
    assert.equal(h.top(1.5, 1.5), 6);
    assert.equal(h.top(1.5, 1.5, 4), 3);
    assert.equal(h.top(9, 9), -Infinity);
});

test('a box is one piece, and one far from it another', () => {
    const a = box(0, 1, 0, 1, 0, 1), b = box(5, 6, 0, 1, 0, 1), n = a.position.length / 3;
    assert.equal(piecesOf(a).length, 1);
    assert.equal(piecesOf({ position: [...Array.from(a.position), ...Array.from(b.position)], index: [...Array.from(a.index), ...Array.from(b.index, (i) => i + n)] }).length, 2);
});

test('a thing hangs only when nothing holds it', () => {
    const hang = (...m: Mesh[]) => hangFaults('t', m.flatMap(piecesOf), [], ground);
    const top = box(0, 2, 10.7, 10.75, 0, 1), leg = box(0.9, 1.1, 10, 10.7, 0.4, 0.6);
    assert.deepEqual(hang(top).map((f) => [f.kind, +f.size.toFixed(2)]), [['hangs', 0.7]]);
    assert.equal(hang(top, leg).length, 0);
    // a leg that ends a little under it, and a gap nobody sees
    assert.equal(hang(top, box(0.9, 1.1, 10, 10.6, 0.4, 0.6)).length, 0);
    assert.equal(hang(box(0, 1, 10.1, 11, 0, 1)).length, 0);
    // a lamp on a generated house's wall; a sign on a bridge's deck; beyond the tile
    assert.equal(hangFaults('t', piecesOf(box(4, 4.2, 13, 13.2, -0.2, 0)), piecesOf(box(0, 10, 10, 15, 0, 8)), ground).length, 0);
    assert.equal(hangFaults('t', piecesOf(top), [], ground, () => true).length, 0);
    assert.equal(hang(box(80, 81, 12, 13, 0, 1)).length, 0);
});

test('air under a made wall is seen, on a long wall too; a roof one walks in under is none', () => {
    const wall = (y: number) => [box(0, 10, y, 14, 0, 8)];
    assert.equal(airFaults('t', house, wall(9.8), ground).length, 0);
    assert.equal(airFaults('t', house, wall(10.1), ground).length, 0);
    const [f] = airFaults('t', house, wall(10.6), ground);
    assert.deepEqual([f?.kind, +f!.size.toFixed(1)], ['floating', 0.6]);
    assert.equal(airFaults('t', house, wall(12.5), ground).length, 0);
    const long = { ...house, footprint: [[-40, 0], [40, 0], [40, 8], [-40, 8]] as XZ[] };
    assert.equal(airFaults('t', long, [box(-40, 40, 9.5, 14, 0, 8)], ground).length, 0);
});

test('a made door stands on its steps, not in the air nor in the ground; a balcony\'s is none of ours', () => {
    const door = (y: number, ...made: Mesh[]) => madeDoorFaults('t', house, [{ x: 5, y, z: 0, nx: 0, nz: -1, w: 1, h: 2.1 }], ground, made.reduce((h, m) => h.add(m), new Heights()), () => undefined).map((f) => f.kind);
    assert.deepEqual(door(10.2), []);
    assert.deepEqual(door(10.8), ['door-air']);
    assert.deepEqual(door(10.8, box(4, 6, 10, 10.8, -1, 0)), []);
    assert.deepEqual(door(9.7), ['door-buried']);
    assert.deepEqual(door(13), []);
});

test('what a tile puts before a door, in a street or through a wall is in the way; a step, and what is all inside, isn\'t', () => {
    const d = { x: 5, y: 10.2, z: 0, nx: 0, nz: -1, w: 1.2, h: 2.1 }, corners = (m: Mesh) => met(piecesOf(m), ground);
    const stands = (m: Mesh) => corners(m).some((l) => l.some((p) => beforeDoor(d, ...p)));
    assert.equal(stands(box(4.8, 5.2, 10, 11, -0.8, -0.4)), true);
    assert.equal(stands(box(4.8, 5.2, 10, 10.3, -0.8, -0.4)), false);
    assert.equal(stands(box(7, 7.4, 10, 11, -0.8, -0.4)), false);
    const way = (m: Mesh) => wayFaults('t', corners(m), ([x]) => (x > 20 ? 'in Gatan' : undefined), [house]).map((f) => f.kind);
    assert.deepEqual(way(box(22, 23, 10, 11, 0, 1)), ['on-road']);
    assert.deepEqual(way(box(3, 5, 10, 10.4, -1, 1)), ['thing-house']);
    assert.deepEqual(way(box(3, 5, 10, 10.4, -1, 0.2)), []);
    assert.deepEqual(way(box(3, 5, 10, 10.4, 1, 3)), []);
});

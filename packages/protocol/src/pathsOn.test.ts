import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pathsOn, type PathTile } from './pathsOn.ts';
import type { XZ } from './street.ts';

const DRIVES = new Set(['residential']), bounds = { minX: 0, maxX: 250, minZ: 0, maxZ: 250 };
const box = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const street = { kind: 'residential', width: 6, pts: [[0, 100], [250, 100]] as XZ[] };
/** A path from the street down the map to (50, z). */
const path = (z: number, more: object = {}) => ({ kind: 'path', width: 2, pts: [[50, 100], [50, z]] as XZ[], ...more });
const house = (z: number, more: object = {}) => ({ kind: 'house', area: 100, footprint: box(40, z, 60, z + 10), ...more });
const tile = (p: ReturnType<typeof path>, more: Partial<PathTile> = {}): PathTile => ({ bounds, roads: [street, p], buildings: [], areas: [], ...more });
const end = (t: PathTile) => pathsOn(t, DRIVES)[1]!.pts.at(-1);

describe('pathsOn', () => {
  it('leads a path on to the house, the street or the path ahead of it', () => {
    assert.deepEqual(end(tile(path(130), { buildings: [house(138)] })), [50, 138]);
    assert.deepEqual(end({ ...tile(path(130)), roads: [street, path(130), { ...street, pts: [[0, 140], [250, 140]] }] }), [50, 140]);
    // and to the side of it, the nearest way
    const q = end({ ...tile(path(130)), roads: [street, path(130), { ...street, kind: 'footway', width: 2, pts: [[54, 134], [54, 180]] }] })!;
    assert.equal(q[0], 54);
    assert.ok(q[1] >= 134 && q[1] < 142);
  });
  it('leaves one alone that has come to something, or has nothing to come to: the very same', () => {
    for (const [why, t] of Object.entries({
      'at the wall': tile(path(130), { buildings: [house(130.3)] }), 'almost at a garage': tile(path(130), { buildings: [house(132, { kind: 'garage' })] }), 'at a hedge': tile(path(130), { buildings: [house(138)], barriers: [{ pts: [[30, 131], [70, 131]] }] }),
      'at a bench': tile(path(130), { props: [{ kind: 'bench', p: [52, 133] }] }),
      'in a car park': tile(path(130), { buildings: [house(138)], areas: [{ kind: 'parking', ring: box(45, 125, 55, 136) }] }),
      'steps': tile(path(130, { kind: 'steps' }), { buildings: [house(138)] }), 'a street': tile(path(130, { kind: 'residential' }), { buildings: [house(138)] }),
      'cut at the tile\'s edge': tile(path(250), { buildings: [house(255)] }),
    })) assert.equal(pathsOn(t, DRIVES)[1], t.roads[1], why);
  });
  it('leaves out a flight of steps by itself on a lawn, not one that comes from or to something', () => {
    const steps = { kind: 'steps', width: 2, pts: [[50, 130], [50, 132]] as XZ[] }, n = (more: Partial<PathTile>, ...ways: PathTile['roads']) => pathsOn({ ...tile(path(120)), roads: [street, steps, ...ways], ...more }, DRIVES).length;
    assert.equal(n({}), 1);
    assert.deepEqual([n({ buildings: [house(133)] }), n({}, { ...path(130) }), n({ barriers: [{ pts: [[40, 133], [60, 133]] }] })], [2, 3, 2]);
  });
  it('wears one out that comes to nothing, at that end alone, and leaves its points', () => {
    for (const [why, t] of Object.entries({
      'nothing there': tile(path(130)), 'too far': tile(path(130), { buildings: [house(146)] }), 'a garage': tile(path(130), { buildings: [house(138, { kind: 'garage' })] }), 'a lamp': tile(path(130), { props: [{ kind: 'lamp', p: [52, 133] }] }),
      'a hedge between': tile(path(130), { buildings: [house(138)], barriers: [{ pts: [[30, 134], [70, 134]] }] }), 'a track between': tile(path(130), { buildings: [house(138)], rails: [{ pts: [[0, 134], [250, 134]] }] }),
    })) {
      const r = pathsOn(t, DRIVES)[1]!;
      assert.deepEqual(r.worn, [false, true], why);
      assert.deepEqual(r.pts, t.roads[1]!.pts, why);
    }
  });
  it('leaves the ends of one that comes back to itself whole', () => {
    const ring: XZ[] = [[50, 130], [70, 130], [70, 150], [50, 150], [50, 130]];
    for (const [why, pts, worn] of [['a loop', ring, undefined], ['a loop on a stalk', [[30, 130], ...ring], [true, false]], ['the stalk last', [...ring, [30, 130]], [false, true]]] as const) {
      const p = { kind: 'path', width: 2, pts: pts.map((q) => [...q] as XZ) };
      assert.deepEqual(pathsOn(tile(p), DRIVES)[1]!.worn, worn, why);
    }
  });
  it('leads both ends on, and keeps the points it had', () => {
    const p = { kind: 'path', width: 2, pts: [[50, 120], [50, 130]] as XZ[] };
    const t = { ...tile(p, { buildings: [house(138)] }), roads: [{ ...street, pts: [[0, 110], [250, 110]] as XZ[] }, p] };
    assert.deepEqual(pathsOn(t, DRIVES)[1]!.pts, [[50, 110], [50, 120], [50, 130], [50, 138]]);
  });
});

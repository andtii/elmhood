import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CAP, VERGE, outside, roadBed, type BedHouse, type BedIn } from './road-bed.ts';
import type { RoadEdge } from './roads.ts';
import type { XZ } from './osm.ts';

const street = (id: string, from: string, to: string, pts: XZ[], more: Partial<RoadEdge> = {}): RoadEdge =>
  ({ id, way: id, from, to, kind: 'residential', drivable: true, lanes: 2, oneway: false, maxspeed: 40, width: 6, pts, ...more });
const house = (x0: number, z0: number, x1: number, z1: number, base: number, hand = false): BedHouse => ({ footprint: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], base, hand });
/** A street along x at z = 0, bumps of 0.2 m along it, a ditch 1 m deep 5 to 7 m north of its middle. */
const ground = (x: number, z: number) => 100 + 0.02 * x + 0.2 * Math.sin(x / 3) - (z < -5 && z > -7 ? 1 : 0);
const bed = (more: Partial<BedIn> = {}) => roadBed({
  roads: { nodes: [], edges: [street('a', 'p', 'q', [[-200, 0], [0, 0]]), street('b', 'q', 'r', [[0, 0], [200, 0]])] },
  height: ground, houses: [], graded: new Set(), fixed: [], tight: () => false, bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 }, ...more,
});
const at = (b: ReturnType<typeof bed>, x: number, z: number) => b(x, z, ground(x, z));
const bend = (h: (x: number) => number) => Math.max(...Array.from({ length: 60 }, (_, i) => Math.abs(h(i * 3 - 95) - 2 * h(i * 3 - 90) + h(i * 3 - 85))));

describe('the streets\' bed', () => {
  it('is even along the street, through where two pieces meet, and level across', () => {
    const b = bed();
    assert.ok(bend((x) => ground(x, 0)) > 0.35);
    assert.ok(bend((x) => at(b, x, 0)) < 0.1, `${bend((x) => at(b, x, 0))}`);
    for (let x = -90; x < 90; x += 7) assert.ok(Math.abs(at(b, x, -3) - at(b, x, 3)) < 0.01);
  });
  it('moves the street at most CAP, what is beside it at most VERGE, and nothing farther off', () => {
    const b = bed();
    let ditch = 0;
    for (let x = -90; x < 90; x += 1) for (let z = -30; z <= 30; z += 1) {
      const d = Math.abs(at(b, x, z) - ground(x, z));
      assert.ok(d <= (Math.abs(z) <= 3 || Math.abs(z) >= 8 ? CAP : VERGE) + 1e-9, `${d} at ${x}, ${z}`);
      if (Math.abs(z) >= 12) assert.equal(d, 0);
      ditch = Math.max(ditch, d);
    }
    assert.ok(ditch > CAP);
    const t = bed({ tight: () => true });
    for (let x = -90; x < 90; x += 1) assert.ok(Math.abs(at(t, x, -6) - ground(x, -6)) <= CAP + 1e-9);
  });
  it('never comes over a house\'s floor, and leaves the ground by a hand-made one', () => {
    const low = bed({ houses: [house(-20, -16, 20, -8, 99.9)] }), hand = bed({ houses: [house(-20, 4, 20, 12, 101, true)] });
    for (let x = -18; x < 18; x += 1) {
      assert.ok(at(low, x, -6) <= Math.max(99.9, ground(x, -6)) + 1e-9);
      assert.equal(at(hand, x, 2), ground(x, 2));
    }
  });
  it('stays off what has heights of its own: ramps and bridges, ground set by hand, the area\'s edge', () => {
    const edges = [street('a', 'p', 'q', [[-200, 0], [0, 0]]), street('b', 'q', 'r', [[0, 0], [200, 0]])];
    const g = bed({ roads: { nodes: [], edges }, graded: new Set(['b']) });
    for (let x = 5; x < 180; x += 5) assert.equal(at(g, x, 0), ground(x, 0));
    const ring: XZ[] = [[-60, -10], [-40, -10], [-40, 10], [-60, 10]], f = bed({ fixed: [{ ring, blend: 5 }] });
    for (let x = -64; x < -36; x += 1) assert.equal(at(f, x, 0), ground(x, 0));
    const e = bed({ bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 } });
    assert.equal(at(e, 98, 0), ground(98, 0));
  });
  it('outside: how far off a ring, 0 in it', () => {
    const r: XZ[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
    assert.deepEqual([outside(5, 5, r), outside(13, 14, r)], [0, 5]);
  });
});

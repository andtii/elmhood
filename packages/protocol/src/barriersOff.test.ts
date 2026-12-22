import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { barriersOff, halfThick, StreetSides, type StreetTile } from './barriersOff.ts';
import type { XZ } from './street.ts';

const DRIVES = new Set(['residential', 'service']);
/** A street 6 m wide along x with pavements (0.15 of kerb, 2 m), in built-up land. */
const street = { kind: 'residential', width: 6, surface: 'asphalt', sidewalk: 'both', pts: [[0, 0], [100, 0]] as XZ[] };
const tile = (pts: XZ[], more: Partial<StreetTile> = {}, kind = 'hedge'): StreetTile => ({ roads: [street], areas: [], buildings: [], barriers: [{ kind, h: 1.4, pts }], ...more });
const off = (t: StreetTile) => barriersOff(t, DRIVES).map((b) => b.pts);
const HEDGE = 3 + 0.15 + 2 + 0.51 + 0.1;
const near = (a: number, b: number, by = 0.02) => assert.ok(Math.abs(a - b) <= by, `${a}, not ${b}`);

describe('barriersOff', () => {
  it('leaves what is clear of the streets as it is, the very same', () => {
    const t = tile([[10, 8], [40, 8], [40, 30]]);
    assert.equal(barriersOff(t, DRIVES)[0], t.barriers![0]);
    assert.deepEqual(barriersOff({ roads: [street], areas: [], buildings: [] }, DRIVES), []);
  });
  it('moves one along the pavement, or in the roadway, out to behind the pavement, on its own side', () => {
    near(HEDGE, 3 + 0.15 + 2 + halfThick({ kind: 'hedge', h: 1.4 }) + 0.1, 1e-9);
    for (const [z, side] of [[4, 1], [-4, -1], [2, 1], [-2.2, -1]] as const) {
      const [l, ...more] = off(tile([[10, z], [40, z]]));
      assert.equal(more.length, 0);
      assert.deepEqual(l!.map((p) => p[0]), [10, 40]);
      for (const p of l!) near(p[1], side * HEDGE);
    }
  });
  it('keeps the colours of one it moves or cuts: they come from where the map has its first point', () => {
    const t = tile([[20, 20], [20, -20]]), b = { ...t.barriers![0]!, id: 'w1' };
    assert.deepEqual(barriersOff({ ...t, barriers: [b] }, DRIVES).map((x) => x.seed), ['w120,20', 'w120,20']);
  });
  it('bends one that comes in over the pavement, and keeps the rest of it where it is', () => {
    const [l] = off(tile([[10, 9], [30, 4], [50, 9]]));
    assert.deepEqual([l![0], l!.at(-1)], [[10, 9], [50, 9]]);
    for (const [, z] of l!) assert.ok(z >= HEDGE - 0.04, String(z));
  });
  it('ends one that comes to the street, and opens one across it', () => {
    const [stub] = off(tile([[20, 20], [20, 2]]));
    near(stub!.at(-1)![1], HEDGE, 0.5);
    assert.deepEqual(off(tile([[20, 20], [20, -20]])).map((l) => l.length), [2, 2]);
  });
  it('has a pavement only on the side that has one', () => {
    const left = { ...street, sidewalk: 'left' }, right = { ...street, sidewalk: 'right' };
    // right of the way it runs (east) is +z
    near(off(tile([[10, 3], [40, 3]], { roads: [right] }))[0]![0]![1], HEDGE);
    near(off(tile([[10, 3], [40, 3]], { roads: [left] }))[0]![0]![1], HEDGE - 2);
    near(off(tile([[10, -3], [40, -3]], { roads: [left] }))[0]![0]![1], -HEDGE);
  });
  it('leaves it out where a house leaves no room, and where the way out is too far', () => {
    const house = { footprint: [[20, 5.5], [30, 5.5], [30, 15], [20, 15]] as XZ[] };
    const parts = off(tile([[10, 4], [40, 4]], { buildings: [house] }));
    assert.equal(parts.length, 2);
    assert.ok(parts[0]!.at(-1)![0] <= 20 && parts[1]![0]![0] >= 30);
    assert.deepEqual(off(tile([[10, 0.2], [40, 0.2]])), []);
  });
  it('has an opening where a path goes through it, not where one runs beside it', () => {
    const path = (pts: XZ[]) => ({ kind: 'footway', width: 2, pts });
    const [a, b] = off(tile([[10, 20], [40, 20]], { roads: [path([[25, 10], [25, 30]])] }));
    assert.ok(a!.at(-1)![0] < 24 && a!.at(-1)![0] > 22 && b![0]![0] > 26 && b![0]![0] < 28);
    assert.equal(off(tile([[10, 20], [40, 20]], { roads: [path([[10, 21], [40, 21]])] })).length, 1);
    assert.equal(off(tile([[10, 20], [40, 20]], { roads: [{ ...path([[25, 10], [25, 30]]), tunnel: true }] })).length, 1);
  });
  it('leaves guard rails and what holds the ground up, and stops at a street\'s end', () => {
    assert.deepEqual(off(tile([[10, 4], [40, 4]], {}, 'guard_rail')), [[[10, 4], [40, 4]]]);
    assert.deepEqual(off(tile([[10, 4], [40, 4]], {}, 'retaining_wall')), [[[10, 4], [40, 4]]]);
    assert.deepEqual(off(tile([[101, -9], [101, 9]])), [[[101, -9], [101, 9]]]);
    assert.equal(new StreetSides({ roads: [street], areas: [] }, DRIVES).into(50, 9, 0.5), null);
  });
});

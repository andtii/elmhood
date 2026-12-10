import test from 'node:test';
import assert from 'node:assert/strict';
import { StreetGround } from '@elmhood/protocol';
import { barriers, islands, racks, shelters, type Room } from './street-things.ts';

const street = { id: 'w1:0', way: 'w1', from: 'a', to: 'b', pts: [[-60, 0], [60, 0]], kind: 'residential', width: 7, drivable: true, lanes: 2, oneway: false, maxspeed: 40 };
const roads = { nodes: [], edges: [street] } as never;
const room = (over: Partial<Room> = {}): Room => ({
  roads, ground: new StreetGround({ bands: [{ pts: street.pts as [number, number][], width: 7, street: 'w1' }], crossings: [], buildings: [] }),
  standing: [], taken: () => false, soft: [], ...over,
});

test('a stop without a shelter near gets one beside the street, its open side to the street', () => {
  const at = (have: [number, number][] = [], r = room()) => shelters([{ p: [0, 4.5], deps: 20 }], have, r);
  const [s] = at();
  assert.ok(s.p[1] > 5 && s.p[1] < 9);
  assert.ok(Math.cos(s.a) < -0.99);            // faces -z, where the street is
  assert.equal(at([[10, 6]]).length, 0);       // there is one already
  assert.equal(shelters([{ p: [0, 4.5], deps: 2 }], [], room()).length, 0);   // hardly a bus
  assert.equal(at([], room({ taken: () => true })).length, 0);                 // furnished by hand
});

test('a shelter keeps off what stands there, footways and houses', () => {
  const [free] = shelters([{ p: [0, 4.5], deps: 20 }], [], room());
  const [moved] = shelters([{ p: [0, 4.5], deps: 20 }], [], room({ standing: [free.p] }));
  assert.ok(Math.hypot(moved.p[0] - free.p[0], moved.p[1] - free.p[1]) > 1);
  const path = { ...street, id: 'w2:0', way: 'w2', kind: 'footway', drivable: false, pts: [[-60, 7], [60, 7]], width: 8 };
  assert.equal(shelters([{ p: [0, 4.5], deps: 20 }], [], room({ roads: { nodes: [], edges: [street, path] } as never })).length, 0);
});

test('a refuge has an end on each side of the crossing, only where the traffic leaves room', () => {
  const p = [{ id: 'n1', tags: { highway: 'crossing', 'crossing:island': 'yes' }, p: [10, 0] as [number, number] }];
  const ends = islands(p, roads, ([, z]) => Math.abs(Math.abs(z) - 1.75));
  assert.equal(ends.length, 2);
  for (const e of ends) { assert.equal(e.p[1], 0); assert.ok(Math.abs(Math.abs(e.p[0] - 10) - 2.55) < 0.01); }
  assert.equal(islands(p, roads, () => 1).length, 0);
});

test('barriers leave a way through for whoever walks', () => {
  const out = barriers([{ id: 'n1', tags: { barrier: 'block' }, p: [0, 0] }, { id: 'n2', tags: { barrier: 'cycle_barrier' }, p: [30, 0] }], [], roads);
  assert.deepEqual(out.map((o) => o.k), ['block', 'block', 'hoop', 'hoop']);
  assert.ok(out.every((o) => Math.abs(o.p[1]) > 0.9));
});

test('bicycle stands come beside the door, one for doors close together', () => {
  const doors = [{ x: 0, z: 20, nx: 0, nz: -1 }, { x: 12, z: 20, nx: 0, nz: -1 }];
  const [r, more] = racks(doors, [], room());
  assert.equal(more, undefined);
  assert.ok(Math.abs(r.p[0]) >= 4 && r.p[1] < 20);
  assert.equal(racks(doors, [[3, 18]], room()).length, 0);
});

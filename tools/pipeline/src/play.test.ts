import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inRing } from '../../../packages/protocol/src/ring.ts';
import { PLAY_ROOM } from '../../../packages/town-kit/src/play.ts';
import { has, layOut, saidKind, wayOf, type Placed } from './play.ts';
import type { XZ } from './osm.ts';

const rect = (w: number, h: number): XZ[] => [[0, 0], [w, 0], [w, h], [0, h]], anywhere = () => true;
const reach = (t: Placed) => Math.min(...(t[0] === 'bench' ? [0.7] : PLAY_ROOM[t[0]]));

test('a playground has what its size has, inside it and apart, and benches that look at it', () => {
  const ring = rect(24, 16), { things, seen } = layOut(ring, [], anywhere);
  assert.equal(seen, undefined);
  assert.deepEqual(things.map((t) => t[0]), [...has(384), 'bench', 'bench']);
  for (const [i, a] of things.entries()) {
    assert.ok(inRing(ring, a[1], a[2]), a.join());
    for (const b of things.slice(i + 1)) assert.ok(Math.hypot(a[1] - b[1], a[2] - b[2]) > reach(a) + reach(b), `${a} and ${b}`);
  }
  const rest = things.slice(0, -2), cx = rest.reduce((s, t) => s + t[1], 0) / rest.length, cz = rest.reduce((s, t) => s + t[2], 0) / rest.length;
  for (const [, x, z, a] of things.slice(-2)) assert.ok(Math.sin(a) * (cx - x) + Math.cos(a) * (cz - z) > 0);
});
test('what the map has stands where it is, or a step aside where something is in the way', () => {
  const said = [{ kind: 'swings' as const, p: [5, 5] as XZ }, { kind: 'tower' as const, p: [16, 8] as XZ }];
  assert.deepEqual(layOut(rect(24, 16), said, anywhere), { seen: 2, things: [['swings', 5, 5, 0], ['tower', 16, 8, 0]] });
  const { things: [t] } = layOut(rect(24, 16), said.slice(0, 1), (x) => x > 6);
  assert.equal(t![0], 'swings');
  assert.ok(t![1] > 6 && t![1] < 7.1);
});
test('no room, no things', () => assert.deepEqual(layOut(rect(24, 16), [], () => false), { things: [] }));
test('a bench the map calls a swing is a bench; a word we have nothing for is nothing', () => {
  assert.equal(saidKind({ playground: 'basketswing' }), 'basket');
  assert.equal(saidKind({ amenity: 'bench', playground: 'swing' }), null);
  assert.equal(saidKind({ playground: 'zipwire' }), null);
});
test('a ring\'s way is its longest side\'s', () => assert.ok(Math.abs(wayOf([[0, 0], [3, 3], [2, 4], [-1, 1]]) - Math.PI / 4) < 1e-9));

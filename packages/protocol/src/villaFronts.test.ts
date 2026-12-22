import { it } from 'node:test';
import assert from 'node:assert/strict';
import type { XZ } from './street.ts';
import { stripLines, villaFronts } from './villaFronts.ts';

const box = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** Paving from z = 0 to the walls at z = 4 (0.3 in under them), a point a metre from x = 0 to 20. */
const line = (z: number) => Array.from({ length: 21 }, (_, x): XZ => [x, z]);
const strip = { id: 's', kind: 'paved', road: 'w1:0', ring: [...line(0), ...line(4.3).reverse()] };
const villa = { villa: true, footprint: box(-0.5, 4, 8.5, 12) }, shop = { villa: false, footprint: box(8.6, 4, 20.5, 12) };
const tile = { roads: [{ edge: 'w1:0' }] as { edge: string; paving?: string }[], areas: [strip] as { id: string; kind: string; road?: string; ring: XZ[] }[], buildings: [villa, shop] };
const cut = (t: typeof tile) => villaFronts(t, (b) => b.villa).areas;

it('the garden before a villa isn\'t paved, the shop beside it is', () => {
  const [a, ...more] = cut(tile);
  assert.equal(more.length, 0);
  assert.deepEqual(a!.ring, [...line(0).slice(9), ...line(4.3).slice(9).reverse()]);
});
it('a strip with nothing but villas is gone', () => assert.deepEqual(cut({ ...tile, buildings: [{ ...villa, footprint: box(-1, 4, 21, 12) }] }), []));
it('the centre and the works keep theirs, and a tile without villas is the very same', () => {
  assert.deepEqual(cut({ ...tile, roads: [{ edge: 'w1:0', paving: 'slabs' }] }), [strip]);
  assert.equal(cut({ ...tile, areas: [strip, { id: 'l', kind: 'industrial', ring: box(-50, -50, 50, 50) }] }).length, 2);
  const t = { ...tile, buildings: [shop] };
  assert.equal(villaFronts(t, (b) => b.villa), t);
});
it('a house over the tile\'s edge is as the rest of its strip, or of its street', () => {
  assert.deepEqual(cut({ ...tile, buildings: [{ ...villa, footprint: box(-1, 4, 12, 12) }] }), []);
  const far = { id: 'f', kind: 'paved', road: 'w1:1', ring: [[50, 0], [51, 0], [51, 4.3], [50, 4.3]] as XZ[] }, roads = [{ edge: 'w1:0' }, { edge: 'w1:1' }];
  assert.deepEqual(cut({ roads, areas: [strip, far], buildings: [{ ...villa, footprint: box(-1, 4, 21, 12) }] }), []);
  assert.deepEqual(cut({ roads, areas: [strip, far], buildings: [{ ...shop, footprint: box(-1, 4, 21, 12) }] }), [strip, far]);
});
it('is asked of the next tile, where one knows: only about the points with no house here', () => {
  const half = { ...tile, buildings: [{ ...villa, footprint: box(-1, 4, 10.5, 12) }] }, asked: number[] = [], over = (garden: boolean | undefined) => villaFronts(half, (b) => b.villa, (id, i, p) => { assert.deepEqual([id, p], ['s', [i, 4.3]]); asked.push(i); return garden; }).areas;
  assert.deepEqual(over(false).map((a) => a.ring), [[...line(0).slice(11), ...line(4.3).slice(11).reverse()]]);
  assert.deepEqual(asked, [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  assert.deepEqual([over(true), over(undefined)], [[], []]);
});
it('a strip the tile\'s edge cut aslant is cut as any other, whichever of its lines came out longer and at which end', () => {
  // the strip going 1 m aside for each metre: the edge at x = 0 takes more points off the one line than off the other
  const long = line(0), short = line(4.3), all = { ...villa, footprint: box(-1, 4, 21, 12) };
  for (const ring of [[...long, ...short.slice(0, -1).reverse()], [...long, ...short.slice(1).reverse()], [...long.slice(0, -1), ...short.reverse()]] as XZ[][])
    assert.deepEqual(cut({ ...tile, areas: [{ ...strip, id: 'w1:0:r12', ring }], buildings: [all] }), [], String(ring.length));
  // beside the shop it keeps its paving, each point across from its own
  const { kerb, wall } = stripLines([...line(0), ...line(4.3).slice(1).reverse()])!;
  assert.deepEqual(kerb.slice(1).map((p) => p[0]), wall.slice(1).map((p) => p[0]));
});
it('a corner of a strip goes with the villa there, or stays with the shop; a leftover with an odd number of points stays', () => {
  const corner = { ...strip, id: 'w1:0:l7', ring: [[0, 0], [9, 0], [9, 4.3], [6, 4.3], [0, 1]] as XZ[] }, at = (b: typeof villa, id = corner.id) => cut({ ...tile, areas: [{ ...corner, id }], buildings: [{ ...b, footprint: box(-1, 4, 21, 12) }] });
  assert.equal(stripLines(corner.ring), undefined);
  assert.deepEqual(at(villa), []);
  assert.deepEqual(at(shop), [corner]);
  assert.equal(at(villa, 'gap:3').length, 1);
});

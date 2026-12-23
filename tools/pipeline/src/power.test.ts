import test from 'node:test';
import assert from 'node:assert/strict';
import { powerLines, supportOf, type PowerNode, type PowerWay } from './power.ts';

const at = (x: number, z: number, power = '', more = {}): PowerNode => ({ x, z, tags: power ? { power, ...more } : undefined });
const line = (id: number, nodes: PowerNode[], power = 'line'): PowerWay => ({ id, nodes, tags: { power } });
const all = () => true, flat = () => 140;

test('what stands there goes by its tags, and a point with none is only a bend', () => {
  assert.equal(supportOf({ power: 'tower', structure: 'lattice' }, true), 'mast');
  assert.equal(supportOf({ power: 'tower', design: 'guyed_h-frame', material: 'metal' }, true), 'mast');
  assert.equal(supportOf({ power: 'tower', material: 'wood' }, true), 'frame');
  assert.equal(supportOf({ power: 'pole', material: 'wood' }, true), 'pole');
  assert.equal(supportOf({ power: 'transformer' }, true), undefined);
  assert.equal(supportOf(undefined, true), undefined);
});

test('a line has the masts it has, in their order, with the ground under each', () => {
  const [l, ...more] = powerLines([line(7, [at(0, 0, 'tower'), at(100, 0), at(200.04, 0, 'tower'), at(400, 0, 'tower')])], all, (x) => x / 10);
  assert.equal(more.length, 0);
  assert.deepEqual(l, { id: 'w7', three: true, at: [[0, 0, 0, 'mast'], [200, 0, 20, 'mast'], [400, 0, 40, 'mast']] });
});

test('outside the kommun it is cut, and goes on where it comes back', () => {
  const ls = powerLines([line(7, [0, 1, 2, 3, 4, 5].map((k) => at(k * 100, 0, 'pole')), 'minor_line')], (x) => x < 150 || x > 350, flat);
  assert.deepEqual(ls.map((l) => [l.id, l.three, l.at.map((a) => a[0])]), [['w7', false, [0, 100]], ['w7-1', false, [400, 500]]]);
});

test('a cable in the ground, a lone pole and a second circuit on the same masts are no line', () => {
  const a = [at(0, 0, 'tower'), at(200, 0, 'tower')];
  const ls = powerLines([line(1, a), line(2, [...a].reverse()), line(3, [at(0, 9, 'pole'), at(50, 9)]), line(4, a, 'cable'), { ...line(5, [at(0, 5, 'pole'), at(9, 5, 'pole')]), tags: { power: 'line', location: 'underground' } }], all, flat);
  assert.deepEqual(ls.map((l) => l.id), ['w1']);
});

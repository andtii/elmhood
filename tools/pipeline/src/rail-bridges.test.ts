import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { RAIL_BRIDGES } from '@elmhood/protocol';
import { checkRailBridges, unknownRailBridges } from './rail-bridges.ts';

const way = (id: string, tags: Record<string, string>, x = 0) => ({ id, tags, pts: [[x, 0], [x + 5, 0]] as [number, number][] });
const inside = (x: number) => x < 100;

describe('the railway\'s bridges on the map', () => {
  it('are known: a new one stops the build', () => {
    const rail = { railway: 'rail', bridge: 'yes' };
    const known = RAIL_BRIDGES.flatMap((b) => b.ways).map((w) => way(w, rail));
    assert.deepEqual(unknownRailBridges(known, inside), []);
    assert.deepEqual(unknownRailBridges([...known, way('w1', rail)], inside), ['w1']);
    assert.throws(() => checkRailBridges([way('w1', rail)], inside), /w1/);
  });
  it('outside the kommun, without a bridge, or of another kind don\'t count', () => {
    assert.deepEqual(unknownRailBridges([way('w1', { railway: 'rail', bridge: 'yes' }, 200), way('w2', { railway: 'rail' }), way('w3', { railway: 'rail', bridge: 'no' }), way('w4', { highway: 'primary', bridge: 'yes' })], inside), []);
  });
});

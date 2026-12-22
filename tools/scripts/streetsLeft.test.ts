import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_STREET, streetsLeft, type Home } from './streetsLeft.ts';

const ways = [{ name: 'Storgatan', drivable: true, pts: [[0, 0], [100, 0]] as [number, number][] }, { name: 'Lillgatan', drivable: true, pts: [[0, 60], [100, 60]] as [number, number][] }, { name: 'Gångvägen', drivable: false, pts: [[0, 12], [100, 12]] as [number, number][] }, { drivable: true, pts: [[0, 16], [100, 16]] as [number, number][] }];
const home = (id: string, x: number, z: number, o: Partial<Home> = {}): Home => ({ id, tile: '+0_-1', x, z, hand: false, line: false, openings: false, garden: false, ...o });

test('a home is on the nearest street with a name, or on its address\'s', () => {
  const l = streetsLeft([home('a', 10, 14), home('b', 50, 45), home('c', 50, 45, { address: 'Storgatan 3B' }), home('d', 50, 45, { address: 'Okända gatan 1' }), home('e', 50, 900)], ways);
  assert.deepEqual(Object.fromEntries(l.map((s) => [s.street, s.homes])), { Storgatan: 2, Lillgatan: 2, [NO_STREET]: 1 });
});

test('what is known is counted, the street with most made up first', () => {
  const l = streetsLeft([
    home('a', 10, 14), home('b', 20, 14, { line: true }), home('c', 30, 14, { line: true, openings: true, garden: true }), home('d', 40, 14, { hand: true, line: true }),
    home('e', 10, 50), home('f', 20, 50, { tile: '+1_-1' }), home('g', 30, 50, { tile: '+1_-1' }),
  ], ways);
  assert.deepEqual(l.map(({ street, homes, left, hand, line, openings, garden, tiles }) => ({ street, homes, left, hand, line, openings, garden, tiles })), [
    { street: 'Lillgatan', homes: 3, left: 3, hand: 0, line: 0, openings: 0, garden: 0, tiles: [['+1_-1', 2], ['+0_-1', 1]] },
    { street: 'Storgatan', homes: 4, left: 1, hand: 1, line: 2, openings: 1, garden: 1, tiles: [['+0_-1', 1]] },
  ]);
  // in the middle of those left, seen from the street
  assert.deepEqual([l[0]!.at, l[1]!.at.x], [{ x: 20, z: 50, from: [20, 60] }, 10]);
});

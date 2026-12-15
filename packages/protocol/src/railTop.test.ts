// Heights read against the rail (railTop.ts): the very numbers written while the rail hasn't moved, and all
// moved by the same amount when it does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RAIL_TOP, RAIL_TOP_READ, onRail, railAlong, railLine } from './railTop.ts';
import { HALLANDSBRON, UNDERPASS } from './bridge.ts';
import { KOPMANTUNNELN } from './tunnel.ts';

test('while the rail is where they were read against, a height is the number written, to the last bit', () => {
  assert.equal(RAIL_TOP, RAIL_TOP_READ, 'moving the rail is its own pull request: lm-ground.md, the order');
  for (let c = 13000; c <= 15500; c++) assert.equal(onRail(c / 100), c / 100, `${c / 100}`);
  // the ones in the files read against the rail, as they were written
  assert.deepEqual(HALLANDSBRON.profile.slice(4, 6), [[40, 151.2], [10, 151.45]]);
  assert.deepEqual(UNDERPASS.lines[0][0], [-338.1, -17, 138]);
  assert.deepEqual(KOPMANTUNNELN.floor.slice(6, 10), [[19.5, 137], [27.4, 136.6], [42, 136.3], [57.3, 136.6]]);
  assert.equal(KOPMANTUNNELN.ceiling, 139.9);
});

test('the ends that meet the streets are measured (Lantmäteriet), not read against the rail: written as they are', () => {
  // the bridge's east ramp, Köpmantunneln's open ends, its banks' tops beside them, its footbridge
  assert.deepEqual(HALLANDSBRON.profile.slice(0, 4), [[160, 149.3], [130, 149.3], [100, 149.45], [70, 150.05]]);
  assert.deepEqual(KOPMANTUNNELN.floor[0], [-47, 140.5]);
  assert.deepEqual(KOPMANTUNNELN.floor[15], [112, 140.75]);
  assert.deepEqual(KOPMANTUNNELN.top.south[0], [-50.55, 141.05]);
  assert.deepEqual(KOPMANTUNNELN.bridge.h, [141.05, 140.55]);
});

test('when the rail moves, every height read against it moves by as much, to the centimetre, and nothing else', () => {
  const top = RAIL_TOP_READ - 0.37;
  assert.equal(onRail(149.65, top), 149.28);
  assert.equal(onRail(142.8, top), 142.43);
  assert.deepEqual(railAlong([[160, 150.2], [-362, 141.6]], top), [[160, 149.83], [-362, 141.23]]);
  assert.deepEqual(railLine([[-338.1, -17, 138], [-307.2, -4.8, 142.2]], top), [[-338.1, -17, 137.63], [-307.2, -4.8, 141.83]]);
  assert.equal(onRail(141.8, RAIL_TOP_READ + 2.5), 144.3);
});

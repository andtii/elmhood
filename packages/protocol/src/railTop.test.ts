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
  // the ones in the files, as they were written
  assert.deepEqual(HALLANDSBRON.profile.slice(0, 3), [[160, 150.2], [130, 150.25], [100, 150.45]]);
  assert.deepEqual(UNDERPASS.lines[0][0], [-338.1, -17, 138]);
  assert.deepEqual(KOPMANTUNNELN.floor[0], [-47, 142.51]);
  assert.equal(KOPMANTUNNELN.ceiling, 139.9);
  assert.deepEqual(KOPMANTUNNELN.bridge.h, [141.56, 141.12]);
});

test('when the rail moves, every height read against it moves by as much, to the centimetre, and nothing else', () => {
  const top = RAIL_TOP_READ - 0.37;
  assert.equal(onRail(149.65, top), 149.28);
  assert.equal(onRail(142.8, top), 142.43);
  assert.deepEqual(railAlong([[160, 150.2], [-362, 141.6]], top), [[160, 149.83], [-362, 141.23]]);
  assert.deepEqual(railLine([[-338.1, -17, 138], [-307.2, -4.8, 142.2]], top), [[-338.1, -17, 137.63], [-307.2, -4.8, 141.83]]);
  assert.equal(onRail(141.8, RAIL_TOP_READ + 2.5), 144.3);
});

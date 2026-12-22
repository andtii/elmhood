import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LAMPS_SEEN } from '../../apps/client/src/world/props/lampsSeen.ts';
import { LAMP_SIDES } from '../pipeline/src/area-fixes.ts';

test('the page knows the same streets with lamps seen as the pipeline', () => {
  assert.deepEqual([...LAMPS_SEEN].sort(), Object.keys(LAMP_SIDES).sort());
});

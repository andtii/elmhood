import test from 'node:test';
import assert from 'node:assert/strict';
import { groundLoaded } from './probeState.ts';

test('between the towns the light ground counts as loaded ground, as tiles do in a town', () => {
  assert.equal(groundLoaded({ tilesLoaded: 0, lightShown: 9 }), 9);
  assert.equal(groundLoaded({ tilesLoaded: 7, lightShown: 2 }), 9);
  assert.equal(groundLoaded({ tilesLoaded: 5 }), 5);
  assert.equal(groundLoaded({ tilesLoaded: 0, lightShown: 0 }), 0);
});

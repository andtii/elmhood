// After a release: a game server that still runs the image before is noticed (issue #990).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { join } from 'node:path';
import { roadHashes } from './roadGraph.ts';
import { notBuilt } from './releaseServer.ts';

const built = { build: 'a1b2c3d4e5f6a7b8', roads: { '': 11, dio: 22 } };
const health = (o: object = {}) => JSON.stringify({ ok: true, players: 3, build: 'a1b2c3d4e5f6a7b8', roads: 11, areas: [{ key: 'dio', roads: 22 }], ...o });

test('the server that was built is right', () => assert.equal(notBuilt(health(), built), ''));

test('the image before is told by its build, also when the roads are the same', () => {
  assert.match(notBuilt(health({ build: 'ffff0000ffff0000' }), built), /runs build ffff0000ffff, not a1b2c3d4e5f6/);
  assert.match(notBuilt('{"ok":true,"players":3}', built), /does not say which build/);
  assert.match(notBuilt(health({ build: '' }), built), /does not say which build/);
});

test('other roads than the client\'s are told, with the town', () => {
  assert.match(notBuilt(health({ roads: 12 }), built), /other roads than the client in almhult/);
  assert.match(notBuilt(health({ areas: [] }), built), /in dio/);
});

test('no answer is not the right server', () => {
  for (const s of ['error: socket', 'game server is starting, try again shortly', 'null', '']) assert.match(notBuilt(s, built), /no answer/);
});

test('a checkout has a graph for Älmhult and each town, every one its own', () => {
  const h = roadHashes(join(import.meta.dirname, '../..'));
  assert.ok('' in h && 'dio' in h && Object.keys(h).length >= 10);
  assert.equal(new Set(Object.values(h)).size, Object.keys(h).length);
});

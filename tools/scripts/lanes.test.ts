import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  claimBody, claimOwner, parseLane, parseWorktreeInfo, parseWorktreeList, pickSlot, portsFor, type Lane,
} from './lanes.ts';

const lane = (arg: string): Lane => {
  const l = parseLane(arg);
  assert.equal(typeof l, 'object', `expected a lane for ${arg}, got ${l}`);
  return l as Lane;
};

test('parseLane: tile ids, with or without the lane prefix', () => {
  for (const arg of ['+0_+0', 'tile:+0_+0', 'tile/+0_+0']) {
    assert.deepEqual(lane(arg), {
      kind: 'tile', name: '+0_+0', branch: 'tile/+0_+0', claim: 'claims/+0_+0.md', dir: 'tile-+0_+0',
      scope: 'town/tiles/+0_+0/ (non-.gen files)',
    });
  }
  assert.equal(lane('-2_+12').branch, 'tile/-2_+12');
});

test('parseLane: core and vehicle', () => {
  const c = lane('core:client');
  assert.equal(c.branch, 'core/client');
  assert.equal(c.claim, 'claims/core-client.md');
  assert.equal(c.dir, 'core-client');
  assert.equal(lane('core/town-kit').branch, 'core/town-kit');
  const v = lane('vehicle:tram');
  assert.equal(v.branch, 'vehicle/tram');
  assert.equal(v.claim, null);
  assert.equal(v.dir, 'vehicle-tram');
});

test('parseLane: bad input is an error string', () => {
  for (const arg of ['0_0', '+0_+0x', 'tile:abc', 'core:Client', 'core:', 'vehicle:../x', 'core:a/b', '']) {
    assert.equal(typeof parseLane(arg), 'string', arg);
  }
});

test('claimBody round-trips the owner', () => {
  const body = claimBody(lane('core:rail'), 'ann', new Date('2026-01-02T03:04:05Z'));
  assert.match(body, /^# Claim: core rail\n/);
  assert.match(body, /- branch: core\/rail\n/);
  assert.match(body, /- claimed: 2026-01-02T03:04:05.000Z\n/);
  assert.match(body, /\nNotes:\n/);
  assert.equal(claimOwner(body), 'ann');
  assert.equal(claimOwner('no owner here'), 'unknown');
});

test('pickSlot: lowest free slot from 1, null when full', () => {
  assert.equal(pickSlot([]), 1);
  assert.equal(pickSlot([1, 2, 4]), 3);
  assert.equal(pickSlot([2, 3]), 1);
  assert.equal(pickSlot([0]), 1);
  assert.equal(pickSlot(Array.from({ length: 99 }, (_, i) => i + 1)), null);
});

test('portsFor: main checkout is slot 0', () => {
  assert.deepEqual(portsFor(0), { slot: 0, clientPort: 5180, serverPort: 8080 });
  assert.deepEqual(portsFor(3), { slot: 3, clientPort: 5183, serverPort: 8083 });
});

test('parseWorktreeInfo: needs the port fields', () => {
  const info = { slot: 2, clientPort: 5182, serverPort: 8082, branch: 'tile/+0_+0', agent: 'ann', created: 'x' };
  assert.deepEqual(parseWorktreeInfo(JSON.stringify(info)), info);
  assert.equal(parseWorktreeInfo('{"slot":2}'), null);
  assert.equal(parseWorktreeInfo('not json'), null);
});

test('parseWorktreeList: porcelain output', () => {
  const out = [
    'worktree /x/elmhood/main', 'HEAD aaaa', 'branch refs/heads/main', '',
    'worktree /x/elmhood/tile-+0_+0', 'HEAD bbbb', 'branch refs/heads/tile/+0_+0', '',
    'worktree /x/elmhood/probe', 'HEAD cccc', 'detached', '',
  ].join('\n');
  assert.deepEqual(parseWorktreeList(out), [
    { path: '/x/elmhood/main', head: 'aaaa', branch: 'main', bare: false },
    { path: '/x/elmhood/tile-+0_+0', head: 'bbbb', branch: 'tile/+0_+0', bare: false },
    { path: '/x/elmhood/probe', head: 'cccc', branch: null, bare: false },
  ]);
});

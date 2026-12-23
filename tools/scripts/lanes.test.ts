import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  claimBody, claimOwner, cwdsOf, doneLines, holdsBack, lostRace, parseClaimFor, parseLane, parseWorktreeInfo, parseWorktreeList, pickSlot, portsFor, pushHint, withClaimFor, type DoneWorktree, type Lane,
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

test('parseLane: a vehicle branch with a word after the name keeps the word in its branch and worktree, the scope the vehicle\'s', () => {
  for (const arg of ['vehicle:blaljus-steps', 'vehicle/blaljus-steps']) {
    assert.deepEqual(parseLane(arg, ['blaljus', 'volvo-240']), {
      kind: 'vehicle', name: 'blaljus', branch: 'vehicle/blaljus-steps', claim: null, dir: 'vehicle-blaljus-steps', scope: 'assets/vehicles/blaljus/',
    }, arg);
  }
  assert.equal((parseLane('vehicle:volvo-240', ['blaljus', 'volvo-240']) as { scope: string }).scope, 'assets/vehicles/volvo-240/');
  assert.equal((parseLane('vehicle:tram', ['blaljus']) as { scope: string }).scope, 'assets/vehicles/tram/');
});

test('parseLane: a tile branch with a word after the id keeps the word in its branch and worktree, not its claim', () => {
  for (const arg of ['-1_-2-darts', 'tile:-1_-2-darts', 'tile/-1_-2-darts']) {
    assert.deepEqual(parseLane(arg), {
      kind: 'tile', name: '-1_-2', branch: 'tile/-1_-2-darts', claim: 'claims/-1_-2.md', dir: 'tile--1_-2-darts',
      scope: 'town/tiles/-1_-2/ (non-.gen files)',
    }, arg);
  }
});

test('parseLane: bad input is an error string', () => {
  for (const arg of ['0_0', '+0_+0x', '+0_+0-', '+0_+0--a', '+0_+0-A', '+0_+0_a', 'tile/+0_+0-a/b', 'tile:abc', 'core:Client', 'core:', 'vehicle:../x', 'core:a/b', '']) {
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

// Outputs as git prints them (the GH007 one is from a real refusal of a claims push).
const GH007 = [
  'remote: error: GH007: Your push would publish a private email address.',
  'remote: You can make your email public or disable this protection by visiting:',
  'remote: https://github.com/settings/emails',
  'To https://github.com/andtii/elmhood.git',
  ' ! [remote rejected] c188702 -> claims (push declined due to email privacy restrictions)',
  "error: failed to push some refs to 'https://github.com/andtii/elmhood.git'",
].join('\n');

test('lostRace: someone pushed first, retry', () => {
  assert.equal(lostRace(" ! [rejected]        abc -> claims (fetch first)\nerror: failed to push some refs"), true);
  assert.equal(lostRace(" ! [rejected]        abc -> claims (non-fast-forward)"), true);
  assert.equal(lostRace(" ! [rejected]        abc -> claims (stale info)"), true);
});

test('lostRace: server refusals and auth errors are not races', () => {
  assert.equal(lostRace(GH007), false);
  assert.equal(lostRace(' ! [remote rejected] abc -> claims (protected branch hook declined)'), false);
  assert.equal(lostRace("remote: Permission to andtii/elmhood.git denied to someone.\nfatal: unable to access"), false);
  assert.equal(lostRace("fatal: Authentication failed for 'https://github.com/andtii/elmhood.git/'"), false);
  assert.equal(lostRace(''), false);
});

test('pushHint: explains GH007 only', () => {
  assert.match(pushHint(GH007), /noreply/);
  assert.equal(pushHint(' ! [rejected] abc -> claims (fetch first)'), '');
});

test('a claim says which wish it is for', () => {
  const l = lane('core:hall'), at = new Date('2026-12-12T10:00:00Z');
  assert.doesNotMatch(claimBody(l, 'kim', at), /wish|what/);
  const t = claimBody(l, 'kim', at, { wish: 217, what: 'Ny  lobby' });
  assert.match(t, /^- scope: .*\n- wish: 217\n- what: Ny lobby\n\nNotes:/m);
  assert.equal(claimOwner(t), 'kim');
  // the next thing in the same lane takes its place; the notes stay
  const next = withClaimFor(`${t}- keep me\n`, { what: 'Minigolf' });
  assert.doesNotMatch(next, /217|Ny lobby/);
  assert.match(next, /\n- what: Minigolf\n\nNotes:\n- keep me\n/);
});

test('parseClaimFor', () => {
  assert.deepEqual(parseClaimFor('#217', undefined), { wish: 217 });
  assert.deepEqual(parseClaimFor(undefined, ' Minigolf '), { what: 'Minigolf' });
  assert.deepEqual(parseClaimFor(undefined, undefined), {});
  for (const w of ['x', '0', '-3', '1.5']) assert.equal(typeof parseClaimFor(w, undefined), 'string', w);
  assert.equal(typeof parseClaimFor(undefined, '  '), 'string');
});

test('parseLane: a site between the towns', () => {
  for (const arg of ['site:stenbrohult', 'site/stenbrohult']) {
    assert.deepEqual(lane(arg), {
      kind: 'site', name: 'stenbrohult', branch: 'site/stenbrohult', claim: 'claims/site-stenbrohult.md', dir: 'site-stenbrohult',
      scope: 'town/sites/stenbrohult/',
    });
  }
  assert.equal(typeof parseLane('site:Bad Name'), 'string');
});

const done = (o: Partial<DoneWorktree>): DoneWorktree =>
  ({ path: '/dev/core-a', branch: 'core/a', pr: 7, agent: 'ann', kb: 1048576, files: [], commits: [], busy: false, raw: false, ...o });

test('doneLines: merged worktrees, the largest first, each with its command', () => {
  assert.deepEqual(doneLines([]), []);
  const lines = doneLines([done({}), done({ path: '/dev/tile-+0_+0', branch: 'tile/+0_+0', pr: 8, agent: null, kb: 2 * 1048576 })]);
  assert.equal(lines.length, 3);
  assert.equal(lines[1], '  2.0 GB  /dev/tile-+0_+0  #8  pnpm wt remove tile/+0_+0');
  assert.equal(lines[2], '  1.0 GB  /dev/core-a  #7  ann  pnpm wt remove core/a');
});

test('doneLines: one that holds something gets the reason, never a command', () => {
  for (const [o, why] of [
    [{ files: ['a.ts', 'b.ts'] }, '2 uncommitted (a.ts, b.ts)'], [{ commits: ['1 a', '2 b', '3 c', '4 d'] }, '4 commit(s) not in #7 (1 a, 2 b, 3 c, 1 more)'],
    [{ busy: true }, 'a program runs in it'], [{ raw: true }, 'data/raw lies in it'],
  ] as [Partial<DoneWorktree>, string][]) {
    assert.equal(holdsBack(done(o)), why);
    const lines = doneLines([done(o)]);
    assert.equal(lines.length, 2);
    assert.ok(lines[1].endsWith(why) && !lines.join().includes('pnpm wt remove'), lines[1]);
  }
});

test('doneLines: where programs and sizes can\'t be seen it says so, and still lists', () => {
  const lines = doneLines([done({ busy: null, kb: null })]);
  assert.match(lines[0], /can't be seen here/);
  assert.equal(lines[1], '  /dev/core-a  #7  ann  pnpm wt remove core/a');
});

test('cwdsOf: the folders in lsof\'s output', () => {
  assert.deepEqual(cwdsOf('p12\nfcwd\nn/dev/core-a/server\np13\nfcwd\nn/\n'), ['/dev/core-a/server', '/']);
});

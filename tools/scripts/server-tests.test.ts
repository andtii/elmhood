import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SERVER_SHARDS } from './ci-jobs.ts';
import { shareOf, testFiles } from './server-tests.ts';

const root = resolve(import.meta.dirname, '..', '..');

test('the shares are all the files, each once', () => {
    const all = testFiles(join(root, 'server'));
    assert.ok(all.length > 50 && all.every((f) => f.startsWith('tests/')), all.join());
    const shares = SERVER_SHARDS.map((s) => shareOf(all, s));
    assert.deepEqual(shares.flat().sort(), all.toSorted());
    for (const s of ['', '0/3', '4/3', '1', 'a/b']) assert.throws(() => shareOf(all, s));
});

test('CI runs every share of the client\'s tests', () => {
    const ci = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');
    const lists = [...ci.matchAll(/^ +shard: \[(.*)\]/gm)].map((m) => m[1]!.split(', '));
    assert.equal(lists.length, 1);
    for (const l of lists) assert.deepEqual(l, l.map((_, i) => `${i + 1}/${l.length}`));
});

test('no server test waits for a message without a time limit', () => {
    // a wait that never ends holds a job for ten minutes and says nothing: server/tests/wait.velt has the waits
    for (const f of testFiles(join(root, 'server'))) assert.ok(!readFileSync(join(root, 'server', f), 'utf8').includes('.receive()'), `${f}: use received, next or nextOf of tests/wait.velt`);
});

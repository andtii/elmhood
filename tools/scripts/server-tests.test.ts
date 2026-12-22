import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SERVER_SHARDS } from './ci-jobs.ts';
import { ALONE, allPassed, groupsOf, groupSource, LONG, shareOf, testFiles, testsIn } from './server-tests.ts';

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

test('the programs have every test of every file, once', () => {
    const server = join(root, 'server'), all = testFiles(server), read = (f: string) => readFileSync(join(server, f), 'utf8');
    const groups = groupsOf(all, 4);
    assert.equal(groups.length, 4 + ALONE.length);
    assert.deepEqual(groups.flat().sort(), all.toSorted());
    for (const s of SERVER_SHARDS) for (const g of groupsOf(shareOf(all, s), 4)) assert.ok(g.filter((f) => LONG.includes(f)).length < 2, g.join());
    assert.deepEqual([...ALONE, ...LONG].filter((f) => !all.includes(f)), []);
    for (const f of ALONE) assert.ok(groups.some((g) => g.length === 1 && g[0] === f), f);
    let n = 0;
    for (const g of groups) {
        const { text, tests } = groupSource(g, read, '../..'), names = testsIn(text).map((t) => t.name);
        assert.equal(names.length, tests);
        assert.equal(new Set(names).size, tests);
        n += tests;
    }
    // whatever is called a test is one: a declaration written some other way would be left out
    const declared = all.map((f) => [...read(f).matchAll(/function\s+test_\w+/g)].length);
    assert.equal(n, declared.reduce((a, b) => a + b, 0));
    assert.ok(declared.every((d) => d > 0));
});

test('a test waited for is waited for in its group', () => {
    const { text } = groupSource(['tests/a-b.test.velt'], () => 'export function test_x() {}\nexport async function test_y() {}\nfunction helper() {}\n', '../..');
    assert.equal(text, `import { test_x as a_b_test_x } from "../../tests/a-b.test";
import { test_y as a_b_test_y } from "../../tests/a-b.test";

export function test_a_b__x() {
  a_b_test_x();
}

export async function test_a_b__y() {
  await a_b_test_y();
}
`);
});

test('passed is only what says that all of them were', () => {
    assert.ok(allPassed('ok test_a\n\ntest result: ok. 12 passed; 0 failed\n', 12));
    for (const out of ['test result: ok. 11 passed; 0 failed', 'test result: ok. 2 passed; 0 failed', 'test result: FAILED. 12 passed; 1 failed', '']) assert.ok(!allPassed(out, 12), out);
    assert.ok(!allPassed('test result: ok. 0 passed; 0 failed', 0));
});

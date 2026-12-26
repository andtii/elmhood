import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { devFile, devList, oneAtATime } from './devFile.ts';

const later = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const inFolder = async (fn: (path: string) => Promise<void> | void) => {
    const dir = mkdtempSync(join(tmpdir(), 'elmhood-devfile-'));
    try { await fn(join(dir, 'rows.json')); } finally { rmSync(dir, { recursive: true }); }
};
/** A request as the dev server's: reads all, waits for something, writes all back with its row. */
const request = (path: string, row: string, ms: number) => async () => {
    const file = devFile(path), rows: string[] = file.load() ?? [];
    await later(ms);
    file.save([...rows, row]);
};

test('requests at once keep each other\'s rows, the slow one first too', () => inFolder(async (path) => {
    const turn = oneAtATime();
    await Promise.all([turn(request(path, 'a', 30)), turn(request(path, 'b', 1)), turn(request(path, 'c', 10))]);
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), ['a', 'b', 'c']);
}));

test('without the turns a row is lost: what this is for', () => inFolder(async (path) => {
    await Promise.all([request(path, 'a', 30)(), request(path, 'b', 1)()]);
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), ['a']);
}));

test('one that throws tells its own caller, and the next goes on', async () => {
    const turn = oneAtATime();
    const bad = turn(async () => { throw new Error('no'); }), good = turn(async () => 7);
    await assert.rejects(bad, /no/);
    assert.equal(await good, 7);
});

test('a request that changed nothing leaves alone what came into the file meanwhile', () => inFolder((path) => {
    writeFileSync(path, '["a"]');
    const file = devFile(path), rows = file.load();
    writeFileSync(path, '["a","by hand"]');
    file.save(rows);
    assert.equal(readFileSync(path, 'utf8'), '["a","by hand"]');
    file.save([...rows, 'b']);
    assert.equal(readFileSync(path, 'utf8'), '["a","b"]');
}));

test('no file, or half of one, is nothing', () => inFolder((path) => {
    assert.equal(devFile(path).load(), undefined);
    writeFileSync(path, '{"players":[');
    const file = devFile(path);
    assert.equal(file.load(), undefined);
    file.save({});
    assert.equal(readFileSync(path, 'utf8'), '{}');
}));

test('a list: a row in the place of the one with its key, one taken away, and another reader sees it', () => inFolder((path) => {
    const open = () => devList<{ id: string; n: number }>(path, (x) => x.id), a = open(), b = open();
    assert.deepEqual(a.all(), []);
    a.put({ id: 'x', n: 1 }); b.put({ id: 'y', n: 1 }); a.put({ id: 'x', n: 2 });
    assert.deepEqual(b.all(), [{ id: 'y', n: 1 }, { id: 'x', n: 2 }]);
    b.remove('y');
    assert.deepEqual(a.all(), [{ id: 'x', n: 2 }]);
}));

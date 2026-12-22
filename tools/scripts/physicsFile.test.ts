import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { withoutWasm } from './physicsFile.ts';

const dist = dirname(createRequire(resolve(import.meta.dirname, '../../apps/client/package.json')).resolve('@dimforge/rapier3d-compat'));

test('the script of the package we have: its binary once, the same as the file beside it', () => {
    const r = withoutWasm(readFileSync(join(dist, 'rapier.mjs'), 'utf8'), 'GET()');
    assert.ok(r.wasm.equals(readFileSync(join(dist, 'rapier_wasm3d_bg.wasm'))));
    assert.ok(r.code.length < 400_000, `${r.code.length}`);
    assert.match(r.code, /module_or_path:GET\(\)\}/);
});

test('written some other way: the build says so', () => {
    assert.throws(() => withoutWasm('init({module_or_path:x})', 'GET()'), /0 times/);
    const two = 'a.toByteArray("AGFzbQEA").buffer;';
    assert.throws(() => withoutWasm(two + two, 'GET()'), /2 times/);
});

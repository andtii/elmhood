import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { liveEnv } from './loadbox.ts';

test('the container a load test runs in has the settings of the live one', () => {
    assert.deepEqual(liveEnv('FROM x\n# ENV NOT=1\nENV ONE=1\nENV TWO=a/b\nEXPOSE 8080\n'), [['ONE', '1'], ['TWO', 'a/b']]);
    const live = readFileSync(join(import.meta.dirname, '../../deploy/cloudflare/Dockerfile'), 'utf8');
    // every one is understood, or the test would measure another server than the live one
    assert.equal(liveEnv(live).length, live.split('\n').filter((l) => /^\s*ENV\b/i.test(l)).length);
});

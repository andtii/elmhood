import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashString } from './hash.ts';

test('FNV-1a, 32 bits: the numbers the algorithm is published with', () => {
    assert.equal(hashString(''), 0x811c9dc5);
    assert.equal(hashString('a'), 0xe40c292c);
    assert.equal(hashString('foobar'), 0xbf9cf968);
});

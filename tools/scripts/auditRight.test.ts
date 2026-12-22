import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RIGHT, isRight } from './auditRight.ts';

test('a place looked at is right for its kind of find alone, and only there', () => {
    const { kind, at: [x, z] } = RIGHT[0]!;
    assert.ok(isRight({ kind, x: x + 1, z }));
    assert.ok(!isRight({ kind, x: x + 9, z }));
    assert.ok(!isRight({ kind: 'floating', x, z }));
    assert.ok(RIGHT.every((r) => r.why.length > 7));
});

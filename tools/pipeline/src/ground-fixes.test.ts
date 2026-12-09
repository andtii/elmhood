// Ground fixes (ground-fixes.ts): the level inside the ring, a smooth fade outside, untouched beyond.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withGroundFixes, GROUND_FIXES, type GroundFix } from './ground-fixes.ts';

const flat = { source: 'test', height: () => 150 };
const square: GroundFix = { name: 'sq', seen: 'test', ring: [[0, 0], [10, 0], [10, 10], [0, 10]], blend: 10, level: () => 140 };

test('inside the ring the ground is the fixed level', () => {
    const d = withGroundFixes(flat, [square]);
    assert.equal(d.height(5, 5), 140);
});

test('outside it fades back into the terrain model, and is untouched beyond the blend', () => {
    const d = withGroundFixes(flat, [square]);
    const mid = d.height(15, 5);
    assert.ok(mid > 140 && mid < 150, `half way out: ${mid}`);
    assert.equal(d.height(25, 5), 150);
});

test('Älmhult: the bus terminal is level with platform 1 (no step), Knutsgatan dips under the bridge', () => {
    const d = withGroundFixes(flat);
    const platformTop = 142.8;
    assert.ok(Math.abs(d.height(20, 30) - platformTop) < 0.1, 'terminal by the platform');
    assert.ok(d.height(53, 116) < 144.5, 'Knutsgatan under Hallandsvägen');
    assert.ok(GROUND_FIXES.every((f) => f.seen.includes('Street View')));
});

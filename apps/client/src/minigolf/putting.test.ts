import { test, assert } from 'vitest';
import { HOLES } from './holes.ts';
import { carry } from './sim.ts';
import { rows, setup, strength } from './putting.ts';

test('opening lies face the lane with room to add weight', () => {
    for (const h of HOLES) {
        const { aim, power, distance } = setup(h, ...h.tee);
        assert.ok(Math.cos(aim) > 0 && carry(power) < distance);
    }
    // past the cup: straight back at it
    const first = HOLES[0]!;
    assert.equal(setup(first, first.cup[0], first.cup[1] + 0.3).aim, Math.PI);
    assert.deepEqual([-1, 0.4, 2].map(strength), [0, 0.4, 1]);
});
test('only full rows count, never skipped or in progress holes', () => {
    const p = HOLES.map((h) => h.par);
    assert.deepEqual(rows(p, p), [0, 0, 0]);
    const s = p.slice(0, 17);
    s[0] = -1;
    s[7] = 2;
    assert.deepEqual(rows(s, p), [null, -1, null]);
});

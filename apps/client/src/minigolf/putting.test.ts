import { test, assert } from 'vitest';
import { HOLES } from './holes.ts';
import { carry, speedOf } from './sim.ts';
import { rows, setup, strength } from './putting.ts';

test('opening lies face the lane with room to add weight', () => {
    for (const h of HOLES) {
        const { aim, power, distance } = setup(h, ...h.tee);
        assert.ok(Math.cos(aim) > 0 && (h.teeV !== undefined || carry(power) < distance));
    }
    // a lane that leans against one: the strength it says on the tee, and only there
    const h = HOLES[0]!, leans = { ...h, teeV: 3.7 }, [x, y] = h.tee;
    assert.ok(Math.abs(speedOf(setup(leans, x, y).power) - 3.7) < 0.1);
    assert.deepEqual(setup(leans, x, y + 0.5), setup(h, x, y + 0.5));
    const [ax, ay] = h.line[1]!;
    assert.equal(setup({ ...leans, winds: true }, x, y).aim, Math.atan2(ax - x, ay - y));
    // a leg that says its own strength, for a ball that lies by it; the others as reckoned
    const line: [number, number][] = [h.tee, [x, y + 2], [x + 2, y + 2]], legs = { ...h, line, legV: [0, 3.9] };
    assert.ok(Math.abs(speedOf(setup(legs, x + 1, y + 2.1).power) - 3.9) < 0.1);
    assert.deepEqual(setup(legs, x + 0.1, y + 0.7), setup({ ...h, line }, x + 0.1, y + 0.7));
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

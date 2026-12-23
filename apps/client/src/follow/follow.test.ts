import { expect, test } from 'vitest';
import { besideOf, followStep, GO, JUMP_AT, KEEP, NEAR, nearest, RUN_AT, yawTo } from './follow.ts';

const at = (x: number, z: number, y = 0) => ({ x, y, z });

test('one may follow the nearest player close by, not one far off or a floor up', () => {
    const me = at(0, 0);
    const a = { id: 1, name: 'Anna', ...at(3, 0) }, b = { id: 2, name: 'Erik', ...at(1, 1) }, c = { id: 3, name: 'Långt', ...at(NEAR + 1, 0) };
    expect(nearest(me, [a, b, c])?.name).toBe('Erik');
    expect(nearest(me, [a, c])?.name).toBe('Anna');
    expect(nearest(me, [c])).toBeNull();
    expect(nearest(me, [{ id: 4, name: 'Upp', ...at(1, 0, 4) }])).toBeNull();
});

test('facing them: one walks along (-sin, -cos) of the yaw', () => {
    const y = yawTo(at(0, 0), at(0, -10));      // north is -z
    expect(y).toBeCloseTo(0, 9);
    const e = yawTo(at(0, 0), at(10, 0));
    expect(-Math.sin(e)).toBeCloseTo(1, 9);
});

test('walks after them, stops behind them, and does not start and stop at the same distance', () => {
    const me = at(0, 0), dt = 0.1;
    let s = followStep(me, 0, at(0, -10), dt, false);
    expect(s).toMatchObject({ ahead: 1, run: true, jump: false, walking: true });
    s = followStep(me, 0, at(0, -5), dt, false);
    expect(s.run).toBe(false);
    expect(RUN_AT).toBeGreaterThan(5);
    // between KEEP and GO: walking on goes on, standing stays
    const mid = at(0, -(KEEP + GO) / 2);
    expect(followStep(me, 0, mid, dt, true).walking).toBe(true);
    expect(followStep(me, 0, mid, dt, false).walking).toBe(false);
    expect(followStep(me, 0, at(0, -1), dt, true)).toMatchObject({ ahead: 0, walking: false });
});

test('turns towards them a little at a time, mostly on the spot when they are behind', () => {
    const s = followStep(at(0, 0), 0, at(0, 10), 0.1, true);   // straight behind
    expect(Math.abs(s.yaw)).toBeCloseTo(0.5, 6);
    expect(s.ahead).toBeLessThan(0.5);
});

test('far ahead or a floor away: jump to their side, behind where they face', () => {
    expect(followStep(at(0, 0), 0, at(0, -(JUMP_AT + 1)), 0.1, true).jump).toBe(true);
    expect(followStep(at(0, 0), 0, at(0, -5, 6), 0.1, true).jump).toBe(true);
    const b = besideOf({ ...at(10, -10), yaw: 0 });              // facing north
    expect(b.x).toBeCloseTo(10, 9);
    expect(b.z).toBeCloseTo(-10 + KEEP, 9);                       // just south of them
});

import { afterEach, expect, it } from 'vitest';
import { talkingTo, turnToTalk } from './near.ts';

afterEach(() => talkingTo.clear());

it('two who talk turn to each other, not right round, and only while they do', () => {
    // side by side, both facing north (−z): the one to the east turns left (up), the other right
    const west = { x: 0, z: 0 }, east = { x: 1, z: 0 };
    expect(turnToTalk('w', west.x, west.z, 0)).toBe(0);
    talkingTo.set('w', east); talkingTo.set('e', west);
    const w = turnToTalk('w', west.x, west.z, 0), e = turnToTalk('e', east.x, east.z, 0);
    expect(w).toBeLessThan(-1); expect(e).toBeGreaterThan(1);
    // (each now looks mostly towards the other: forward is −sin, −cos)
    expect(-Math.sin(w)).toBeGreaterThan(0.9); expect(-Math.sin(e)).toBeLessThan(-0.9);
    // face to face already: hardly at all; behind one's back: as far as anybody turns
    expect(turnToTalk('w', west.x, west.z, -Math.PI / 2)).toBeCloseTo(0, 9);
    expect(Math.abs(turnToTalk('w', west.x, west.z, Math.PI / 2 - 0.1))).toBeCloseTo(2.4, 9);
    talkingTo.delete('w');
    expect(turnToTalk('w', west.x, west.z, 0)).toBe(0);
});

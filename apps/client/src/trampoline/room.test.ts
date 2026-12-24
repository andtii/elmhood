import { expect, it } from 'vitest';
import { APART, ASIDE, giveWay, roomOn } from './room.ts';

const apart = (l: { x: number; z: number }[]) => Math.min(...l.flatMap((p, i) => l.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.z - q.z))));

it('alone one bounces on the side one came from, near the middle', () => {
    expect(roomOn(2, 0, [])).toEqual({ x: ASIDE, z: 0 });
    expect(roomOn(0.1, 0.2, [])).toEqual({ x: 0.1, z: 0.2 });
});
it('four have room beside each other wherever they come from, and a fifth is in nobody', () => {
    for (let a = 0; a < 6.3; a += 0.35) {
        const on: { x: number; z: number }[] = [];
        const hop = () => on.push(roomOn(Math.cos(a) * 2, Math.sin(a) * 2, on));
        for (let i = 0; i < 4; i++) hop();
        expect(apart(on), `${a}`).toBeGreaterThanOrEqual(APART - 1e-9);
        hop();
        expect(apart(on), `${a}`).toBeGreaterThan(0.6);
        // (and the fifth stays there)
        expect(giveWay(on[4], on.slice(0, 4).map((o) => ({ ...o, first: true }))), `${a}`).toBeNull();
        for (const p of on) expect(Math.hypot(p.x, p.z)).toBeLessThan(1);
    }
});
it('of two who came at once only the later one moves', () => {
    const p = { x: ASIDE, z: 0 }, near = { x: 0.1, z: 0.45 };
    for (const o of [p, near]) {
        const to = giveWay(p, [{ ...o, first: true }]);
        expect(to && apart([to, o])).toBeGreaterThanOrEqual(APART - 1e-9);
        expect(giveWay(p, [{ ...o, first: false }])).toBeNull();
    }
});

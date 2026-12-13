import { describe, expect, it } from 'vitest';
import { INNEBANDY, newMatch, step } from './team.ts';
import { blend, decodeFrame, decodePad, encodeFrame, encodePad } from './frame.ts';

describe('frames and pads', () => {
    it('a frame comes back as it went, small', () => {
        const m = newMatch({ ...INNEBANDY, len: 18, wid: 9 }, [true, true], 3);
        for (let i = 0; i < 200; i++) step(m, [null, null], 1 / 60);
        const s = encodeFrame(m, [{ k: 'goal', team: 1, who: 4 }, { k: 'whistle' }]);
        expect(s.length).toBeLessThan(500);
        const f = decodeFrame(s)!;
        expect(f.phase).toBe(m.phase);
        expect(f.p.length).toBe(6);
        expect(f.p[2]!.x).toBeCloseTo(m.p[2]!.x, 1);
        expect(f.ball.owner).toBe(m.ball.owner);
        expect(f.events).toEqual([{ k: 'goal', team: 1, who: 4 }, { k: 'whistle' }]);
        expect(f.ctl).toEqual(m.ctl);
    });

    it('refuses what it cannot read', () => {
        expect(decodeFrame('')).toBeNull();
        expect(decodeFrame('2,0,0')).toBeNull();
        expect(decodeFrame('1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,40')).toBeNull();
        expect(decodePad('1,2')).toBeNull();
    });

    it('a pad comes back to a tenth', () => {
        expect(decodePad(encodePad({ mx: 0.54, my: -1, a: true, b: false, sprint: true }))).toEqual({ mx: 0.5, my: -1, a: true, b: false, sprint: true });
    });

    it('blends positions but not a jump', () => {
        const m = newMatch({ ...INNEBANDY, len: 18, wid: 9 }, [false, false], 1);
        const a = decodeFrame(encodeFrame(m, []))!;
        const b = { ...a, p: a.p.map((p, i) => ({ ...p, x: p.x + (i === 0 ? 1 : 6) })) };
        const h = blend(a, b, 0.5);
        expect(h.p[0]!.x).toBeCloseTo(a.p[0]!.x + 0.5, 5);
        expect(h.p[1]!.x).toBeCloseTo(b.p[1]!.x, 5);
    });
});

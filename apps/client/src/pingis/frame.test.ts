import { describe, expect, it } from 'vitest';
import { PingisPlay, RUND, SINGEL, DUBBEL, pingisSeats } from '@elmhood/sports';
import type { Pad } from '@elmhood/gamekit';
import { BALL, pingisView, readPingis } from './frame.ts';

describe('a pingis match as the page reads it', () => {
    it('reads what the server packs, for every game', () => {
        for (const mode of [SINGEL, DUBBEL, RUND]) {
            const p = new PingisPlay(mode, 7);
            const pads: (Pad | null)[] = Array.from({ length: pingisSeats(mode) }, () => null);
            for (let i = 0; i < 600; i++) p.step(pads, 1 / 60);
            const f = readPingis(p.pack())!;
            expect(f.mode).toBe(mode);
            expect(f.p.length).toBe(pingisSeats(mode));
            expect(f.ball.x).toBeCloseTo(p.m.ball.x, 2);
            expect(f.p[0]!.end).toBe(p.m.p[0]!.end);
        }
        expect(readPingis([1, 2, 3])).toBeNull();
    });

    it('draws between two pictures, and leads our own hand only at the table', () => {
        const p = new PingisPlay(SINGEL, 3);
        const v = pingisView(2);
        const a = v.read(p.pack());
        p.lead(0, { mx: 1, my: 0, b: 0 }, 0.2);
        const b = v.read(p.pack());
        const m = v.mix(a, b, 0.5);
        expect(m.p[0]!.y).toBeGreaterThan(a.p[0]!.y);
        expect(m.p[0]!.y).toBeLessThan(b.p[0]!.y);
        expect(v.led(b, 0)).toEqual([0]);
        expect(v.at(b, BALL)).toEqual({ x: b.ball.x, y: b.ball.y });
    });
});

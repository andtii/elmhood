import { describe, expect, it } from 'vitest';
import { FOTBOLL, type TeamRules } from '@elmhood/sports';
import { standing } from './footCrowd.ts';
import { marks } from './footGrass.ts';
import { diving, Moves, stirring } from './footPose.ts';
import type { FramePlayer } from './frame.ts';

const r: TeamRules = { ...FOTBOLL, len: 40, wid: 24 };
const at = (vx: number, vy = 0): FramePlayer => ({ x: 0, y: 0, vx, vy, face: 0, charge: -1, stun: false });

describe('what is drawn round a football match', () => {
    it('stands the crowd outside the boards, out of the way of who looks from the near side', () => {
        for (const n of [28, 44, 64]) {
            const all = standing(r, n);
            expect(all.length).toBe(n);
            for (const p of all) expect(Math.abs(p.x) > r.len / 2 + 1 || p.y < -r.wid / 2 - 1).toBe(true);
            expect(Math.max(...all.map((p) => p.y))).toBeLessThan(4);
            expect(all.filter((p) => p.side === 0).length).toBe(n / 2);
        }
    });

    it('keeps the marks on the pitch', () => {
        const m = marks(r);
        expect(m.half).toBeLessThan(r.wid / 2);
        expect(m.small).toBeLessThan(m.spot);
        expect(m.spot).toBeLessThan(m.depth);
    });

    it('sees a slide in a sudden rush, and none in running, turning or stopping', () => {
        const m = new Moves(), dt = 1 / 60;
        expect(m.slides(0, at(5), true, dt)).toBe(false);
        expect(m.slides(0, at(6.3), true, dt)).toBe(false);
        expect(m.slides(0, at(10.2), true, dt)).toBe(true);
        expect(m.slide(0)).toBeCloseTo(0, 5);
        for (let i = 0; i < 12; i++) expect(m.slides(0, at(8), true, dt)).toBe(false);
        expect(m.slide(0)).toBeGreaterThan(0.9);
        expect(m.slides(1, at(6), true, dt)).toBe(false);
        expect(m.slides(1, at(0, 6), true, dt)).toBe(false);
        expect(m.slides(1, at(0), true, dt)).toBe(false);
        // put in its place for a kick-off is no slide
        expect(m.slides(1, at(9), false, dt)).toBe(false);
    });

    it('throws the keeper at a shot, and leaves it on its feet otherwise', () => {
        const shot = { x: 12, y: 1, vx: 20, vy: 2, owner: -1 };
        expect(diving(shot, 4, 18.5)).toBe(true);
        expect(diving(shot, 2, 18.5)).toBe(false);
        expect(diving({ ...shot, owner: 2 }, 4, 18.5)).toBe(false);
        expect(diving({ ...shot, x: -12 }, 4, 18.5)).toBe(false);
        const m = new Moves();
        for (let i = 0; i < 15; i++) m.dive(1, true, -1, 1 / 60);
        expect(m.dive(1, true, -1, 1 / 60)).toBeLessThan(-0.9);
        for (let i = 0; i < 90; i++) m.dive(1, false, 1, 1 / 60);
        expect(Math.abs(m.dive(1, false, 1, 1 / 60))).toBeLessThan(0.02);
    });

    it('stirs the crowd by how near a goal it is', () => {
        const ball = (x: number, y = 0, vx = 0) => ({ x, y, vx, vy: 0, owner: -1 });
        expect(stirring(ball(0), r)).toBe(0);
        expect(stirring(ball(17), r)).toBeGreaterThan(stirring(ball(10), r));
        expect(stirring(ball(-17), r)).toBeCloseTo(stirring(ball(17), r), 9);
        expect(stirring(ball(17, 0, 20), r)).toBe(1);
        expect(stirring(ball(17, 11), r)).toBeLessThan(stirring(ball(17), r));
    });
});

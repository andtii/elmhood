import { describe, expect, it } from 'vitest';
import { basketball as K } from '@elmhood/sports';
import { BALL, LIFT, view } from './frame.ts';

const match = () => new K.Basketball(28, 15, 5);

describe('the basketball match as the follower draws it', () => {
    it('a frame half way between two', () => {
        const a = match(), b = match();
        a.p[1]!.x = 1; b.p[1]!.x = 2; a.p[1]!.y = b.p[1]!.y = 3;
        a.p[1]!.face = 3; b.p[1]!.face = -3;
        const m = view.mix(a, b, .5);
        expect(m.p[1]!.x).toBeCloseTo(1.5, 2);
        // the short way round, not back through 0
        expect(Math.abs(m.p[1]!.face)).toBeGreaterThan(3);
    });
    it('a dribble goes all the way down to the floor between two frames, and never under it', () => {
        const a = match(), b = match();
        for (const m of [a, b]) { m.phase = K.PLAYING; m.ball.owner = 0; }
        a.ball.beat = .4; b.ball.beat = .6;
        a.ball.h = K.bounced(.4); b.ball.h = K.bounced(.6);
        const low = view.mix(a, b, .5).ball.h;
        expect(low).toBeCloseTo(K.bounced(.5), 2);
        expect(low).toBeLessThan(a.ball.h - .1);
        expect(low).toBeGreaterThan(.1);
    });
    it('our ball goes ahead with us, also on its way from our hands; nobody else\'s does', () => {
        const m = match();
        m.on[0] = true;
        const mine = m.ctl[0]!;
        m.ball.owner = mine;
        expect(view.led(m, 0)).toEqual([mine, BALL, LIFT]);
        m.ball.owner = -1; m.ball.by = 0;
        expect(view.led(m, 0)).toContain(LIFT);
        m.ball.by = 1;
        expect(view.led(m, 0)).toEqual([mine]);
        expect(view.led(m, -1)).toEqual([]);
    });
    it('the ball and its height are taken and moved apart from each other', () => {
        const a = match(), b = match();
        b.ball.x = 4; b.ball.h = 2; a.ball.x = 0; a.ball.h = 1;
        view.take(a, b, BALL);
        expect([a.ball.x, a.ball.h]).toEqual([4, 1]);
        view.take(a, b, LIFT);
        expect(a.ball.h).toBe(2);
        view.move(a, LIFT, .5, 0);
        expect([a.ball.x, a.ball.h]).toEqual([4, 2.5]);
    });
});

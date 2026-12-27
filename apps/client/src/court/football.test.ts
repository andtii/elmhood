import { describe, expect, it } from 'vitest';
import { A, B, FOTBOLL, SPRINT, newMatch, passTarget, step } from '@elmhood/sports';
import { NO_PAD } from '@elmhood/gamekit';

function attacking() {
    const m = newMatch({ ...FOTBOLL, len: 40, wid: 24 }, 6, 41);
    m.phase = 'play';
    Object.assign(m.p[0]!, { x: 6, y: 3, face: 0 });
    Object.assign(m.p[1]!, { x: 10, y: 6 });
    Object.assign(m.ball, { x: 6.42, y: 3, h: 0, owner: 0 });
    return m;
}

describe('football, three a side', () => {
    it('chases with just the main button, then gives steering priority', () => {
        const m = attacking();
        Object.assign(m.ball, { x: 8, owner: -1 });
        step(m, [{ ...NO_PAD, b: A }], 1 / 60);
        expect(m.ctl[0]).toBe(0);
        expect(m.p[0]!.vx).toBeGreaterThan(0);
        for (let i = 0; i < 3; i++) step(m, [{ mx: -1, my: 0, b: A }], 1 / 60);
        expect(m.p[0]!.vx).toBeLessThan(0);
    });

    it('sends the marked receiver into space with sprint and pass', () => {
        const feet = attacking(), run = attacking();
        const receiver = passTarget(feet.p, 0, 0);
        step(feet, [{ ...NO_PAD, b: B }], 1 / 60);
        step(run, [{ ...NO_PAD, b: B | SPRINT }], 1 / 60);
        expect(receiver).toBe(1);
        expect(run.ctl[0]).toBe(receiver);
        expect(feet.ctl[0]).toBe(receiver);
        expect(run.ball.vx).toBeGreaterThan(feet.ball.vx);
        expect(run.ball.vy).toBeLessThan(feet.ball.vy);
    });

    it('prepares on the first touch, then bends the shot back across goal', () => {
        const m = attacking();
        m.ball.owner = -1;
        const held = { ...NO_PAD, b: A };
        for (let i = 0; i < 30; i++) step(m, [held], 1 / 60);
        expect(m.ctl[0]).toBe(0);
        expect(m.p[0]!.charge).toBeGreaterThan(.5);
        step(m, [NO_PAD], 1 / 60);
        expect(m.events.some(e => e.k === 'shot')).toBe(true);
        const vy = m.ball.vy;
        for (let i = 0; i < 6; i++) step(m, [NO_PAD], 1 / 60);
        expect(m.ball.vy).toBeLessThan(vy - .3);
    });

    it('rewards getting a foot to an exposed ball but leaves a shielded one alone', () => {
        for (const exposed of [true, false]) {
            const m = attacking();
            Object.assign(m.p[3]!, { x: 7, y: 3, face: exposed ? Math.PI : 0 });
            Object.assign(m.ball, { owner: 3, x: exposed ? 6.58 : 7.42 });
            step(m, [{ ...NO_PAD, b: B }, NO_PAD], 1 / 60);
            expect(m.events.some(e => e.k === 'tackle')).toBe(exposed);
        }
    });
});

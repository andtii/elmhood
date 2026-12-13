import { describe, expect, it } from 'vitest';
import { FOTBOLL, INNEBANDY, NO_PAD, goalX, newMatch, step, type Match, type Pad, type TeamRules } from './team.ts';

const rules: TeamRules = { ...INNEBANDY, len: 18, wid: 9 };
const DT = 1 / 60;

function run(m: Match, s: number, pads: (Pad | null)[] = [null, null]) {
    const ev: string[] = [];
    for (let t = 0; t < s * 60 && m.phase !== 'over'; t++) {
        step(m, pads, DT);
        for (const e of m.events) ev.push(e.k);
    }
    return ev;
}

describe('a team match', () => {
    it('starts with a face-off, then plays', () => {
        const m = newMatch(rules, [false, false], 3);
        expect(m.phase).toBe('face');
        expect(m.p.length).toBe(6);
        run(m, 2);
        expect(m.phase === 'play' || m.phase === 'goal').toBe(true);
    });

    it('the computer against itself scores goals and finishes in time', () => {
        const m = newMatch({ ...rules, seconds: 120, overtime: 30 }, [false, false], 7);
        const ev = run(m, 400);
        expect(m.phase).toBe('over');
        expect(ev.filter((e) => e === 'goal').length).toBeGreaterThan(0);
        expect(ev).toContain('pass');
        expect(ev).toContain('shot');
    });

    it('is the same from the same seed', () => {
        const a = newMatch(rules, [false, false], 11), b = newMatch(rules, [false, false], 11);
        run(a, 40); run(b, 40);
        expect(a.score).toEqual(b.score);
        expect(a.ball.x).toBeCloseTo(b.ball.x, 9);
    });

    it('keeps everyone and the ball inside the boards', () => {
        const m = newMatch(rules, [false, false], 5);
        for (let t = 0; t < 60 * 90; t++) {
            step(m, [null, null], DT);
            for (const p of m.p) {
                expect(Math.abs(p.x)).toBeLessThanOrEqual(rules.len / 2);
                expect(Math.abs(p.y)).toBeLessThanOrEqual(rules.wid / 2);
            }
            expect(Math.abs(m.ball.x)).toBeLessThanOrEqual(rules.len / 2);
            expect(Math.abs(m.ball.y)).toBeLessThanOrEqual(rules.wid / 2);
        }
    });

    it('a person with the ball who holds and lets go of shoot puts it on goal', () => {
        const m = newMatch(rules, [true, false], 2);
        run(m, 1.5);
        // give the ball to the steered player in front of the goal, everybody else far off
        const me = m.p[m.ctl[0]]!;
        me.x = goalX(rules, 0) - 3; me.y = 0; me.face = 0;
        for (const p of m.p) if (p !== me) { p.x = -6; p.y = p.team ? 3 : -3; }
        m.phase = 'play'; m.ball.owner = m.ctl[0];
        const hold: Pad = { ...NO_PAD, a: true };
        step(m, [hold, null], DT);
        for (let i = 0; i < 20; i++) step(m, [hold, null], DT);
        const ev = run(m, 2, [NO_PAD, null]);
        expect(ev[0]).toBe('shot');
        expect(m.score[0] === 1 || ev.includes('save')).toBe(true);
    });

    it('a pass goes to a team mate and the steering follows it', () => {
        const m = newMatch(rules, [true, false], 4);
        run(m, 1.5);
        const me = m.ctl[0];
        m.p[me]!.x = 0; m.p[me]!.y = 0; m.p[me]!.face = Math.PI / 2;
        m.ball.owner = me; m.phase = 'play';
        step(m, [{ ...NO_PAD, b: true }, null], DT);
        expect(m.events.map((e) => e.k)).toContain('pass');
        expect(m.ctl[0]).not.toBe(me);
        expect(m.p[m.ctl[0]]!.team).toBe(0);
    });

    it('the keepers save some and let some in, and the sides are even', () => {
        let a = 0, b = 0, saves = 0;
        for (let s = 1; s <= 12; s++) {
            const m = newMatch(rules, [false, false], s);
            for (const e of run(m, 700)) if (e === 'save') saves++;
            a += m.score[0]; b += m.score[1];
        }
        expect(saves).toBeGreaterThan(a + b);
        expect((a + b) / 12).toBeGreaterThan(4);
        expect((a + b) / 12).toBeLessThan(30);
        expect(Math.abs(a - b) / (a + b)).toBeLessThan(0.2);
    });

    it('football on a small pitch: goals both ways, keepers that save some', () => {
        const fr: TeamRules = { ...FOTBOLL, len: 40, wid: 24 };
        let a = 0, b = 0, saves = 0;
        for (let s = 1; s <= 8; s++) {
            const m = newMatch(fr, [false, false], s);
            expect(m.p.length).toBe(8);
            for (const e of run(m, 700)) if (e === 'save') saves++;
            a += m.score[0]; b += m.score[1];
        }
        expect(saves).toBeGreaterThan(8);
        expect((a + b) / 8).toBeGreaterThan(3);
        expect((a + b) / 8).toBeLessThan(25);
        expect(Math.abs(a - b) / (a + b)).toBeLessThan(0.3);
    });

    it('level after time goes to sudden death', () => {
        const m = newMatch({ ...rules, seconds: 1, overtime: 1 }, [false, false], 9);
        m.score = [0, 0];
        const ev = run(m, 20);
        expect(ev).toContain('ot');
        expect(m.phase).toBe('over');
    });
});

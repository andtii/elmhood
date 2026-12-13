import { describe, expect, it } from 'vitest';
import { CAP, HALF_L, HALF_WD, NO_PAD, POINTS, newGame, step, type Game, type Pad } from './sim.ts';

const DT = 1 / 60;
function play(g: Game, pads: (Pad | null)[] = [null, null], seconds = 1800) {
    const ev: string[] = [];
    for (let i = 0; i < seconds * 60 && g.phase !== 'over'; i++) {
        step(g, pads, DT);
        for (const e of g.events) ev.push(e.k === 'hit' ? `hit:${e.shot}` : e.k === 'point' ? `point:${e.why}` : e.k);
    }
    return ev;
}

describe('badminton', () => {
    it('the computer against itself plays a whole game to 11 with rallies', () => {
        const g = newGame([false, false], 3);
        const ev = play(g);
        expect(g.phase).toBe('over');
        const [a, b] = g.score, top = Math.max(a, b);
        expect(top).toBeGreaterThanOrEqual(POINTS);
        expect(top <= CAP).toBe(true);
        expect(Math.abs(a - b) >= 2 || top === CAP).toBe(true);
        const hits = ev.filter((e) => e.startsWith('hit')).length, points = a + b;
        expect(hits / points).toBeGreaterThan(3);   // rallies, not aces
        expect(ev).toContain('hit:smash');
        expect(ev).toContain('hit:drop');
        expect(ev).toContain('hit:clear');
    });

    it('is the same from the same seed', () => {
        const a = newGame([false, false], 9), b = newGame([false, false], 9);
        play(a); play(b);
        expect(a.score).toEqual(b.score);
    });

    it('both sides win about as often', () => {
        let w0 = 0, pts = [0, 0];
        for (let s = 1; s <= 24; s++) {
            const g = newGame([false, false], s);
            play(g);
            if (g.score[0] > g.score[1]) w0++;
            pts[0] += g.score[0]; pts[1] += g.score[1];
        }
        expect(w0).toBeGreaterThan(5); expect(w0).toBeLessThan(19);
        expect(Math.abs(pts[0]! - pts[1]!) / (pts[0]! + pts[1]!)).toBeLessThan(0.15);
    });

    it('a person serves with the button, and the shuttle goes over to the other side', () => {
        const g = newGame([true, false], 5);
        g.server = 0; g.score = [0, 0];
        // wait for the serve phase, press A
        step(g, [NO_PAD, null], DT);
        g.server = 0; g.phase = 'serve';
        step(g, [{ mx: 0, my: 0, a: true, b: false }, null], DT);
        expect(g.phase).toBe('rally');
        let crossed = false;
        for (let i = 0; i < 300 && (g.phase as string) === 'rally'; i++) { step(g, [NO_PAD, null], DT); if (g.s.x > 0) crossed = true; }
        expect(crossed).toBe(true);
    });

    it('a person who never swings loses every point, the game ends 0-11', () => {
        const g = newGame([true, false], 7);
        play(g, [NO_PAD, null]);
        expect(g.phase).toBe('over');
        expect(g.score[1]).toBe(POINTS);
    });

    it('players stay on their own side, near the court', () => {
        const g = newGame([false, false], 11);
        for (let i = 0; i < 60 * 300 && g.phase !== 'over'; i++) {
            step(g, [null, null], DT);
            expect(g.p[0].x).toBeLessThan(0);
            expect(g.p[1].x).toBeGreaterThan(0);
            for (const p of g.p) { expect(Math.abs(p.x)).toBeLessThan(HALF_L + 1.3); expect(Math.abs(p.y)).toBeLessThan(HALF_WD + 1.1); }
        }
    });
});

import { describe, expect, it } from 'vitest';
import { HALF_L, HALF_WD, NO_PAD, POINTS, dir, newGame, step, type Game, type Pad } from './sim.ts';

const DT = 1 / 60;
function play(g: Game, pad: (g: Game) => (Pad | null)[] = () => [null, null], seconds = 1200) {
    const ev: string[] = [];
    for (let i = 0; i < seconds * 60 && g.phase !== 'over'; i++) {
        step(g, pad(g), DT);
        for (const e of g.events) ev.push(e.k === 'hit' ? `hit:${e.shot}` : e.k === 'point' ? `point:${e.why}` : e.k);
    }
    return ev;
}

/** A child: runs to the ring on the floor when the shuttle comes its way, back to the middle after.
 *  `late` seconds before it starts running; `smash` presses the button just before a hit. */
function child(late: number, smash = false) {
    let since = 0;
    return (g: Game): (Pad | null)[] => {
        const p = g.p[0], s = g.s;
        let pad: Pad = { ...NO_PAD };
        const coming = g.phase === 'rally' && s.live && s.last === 1 && g.land;
        since = coming ? since + DT : 0;
        const to = coming && since > late ? g.land! : { x: -3.4, y: 0 };
        const dx = to.x - p.x, dy = to.y - p.y, l = Math.hypot(dx, dy);
        if (l > 0.15) pad = { ...pad, mx: dx / l, my: dy / l };
        if (smash && coming && s.x < 0 && Math.hypot(s.x - p.x, s.y - p.y) < 2.6) pad.a = true;
        return [pad, null];
    };
}

describe('badminton for children', () => {
    it('the computer against itself plays a whole game to 7, with rallies', () => {
        const g = newGame([false, false], 3);
        const ev = play(g);
        expect(g.phase).toBe('over');
        expect(Math.max(...g.score)).toBe(POINTS);
        const hits = ev.filter((e) => e.startsWith('hit')).length;
        expect(hits / (g.score[0] + g.score[1])).toBeGreaterThan(3);
        expect(ev).not.toContain('point:net');   // nothing goes in the net
    });

    it('is the same from the same seed', () => {
        const a = newGame([false, false], 9), b = newGame([false, false], 9);
        play(a); play(b);
        expect(a.score).toEqual(b.score);
    });

    it('the serve goes by itself and comes down on the other half', () => {
        const g = newGame([true, false], 5);
        expect(g.server).toBe(0);
        for (let i = 0; i < 200 && g.phase === 'serve'; i++) step(g, [NO_PAD, null], DT);
        expect(g.phase).toBe('rally');
        expect(g.land!.x).toBeGreaterThan(2);
        expect(Math.abs(g.land!.y)).toBeLessThan(HALF_WD);
    });

    it('a child who runs to the ring hits back without a button and mostly wins', () => {
        let won = 0, rally = 0, points = 0;
        for (let seed = 1; seed <= 20; seed++) {
            const g = newGame([true, false], seed);
            const ev = play(g, child(0.25));
            expect(g.phase).toBe('over');
            if (g.score[0] === POINTS) won++;
            rally += ev.filter((e) => e.startsWith('hit')).length; points += g.score[0] + g.score[1];
        }
        expect(won).toBeGreaterThanOrEqual(12);
        expect(rally / points).toBeGreaterThan(2.5);   // there are rallies, not just aces
    });

    it('a slow child still wins a game now and then, and games stay short', () => {
        let won = 0, longest = 0;
        for (let seed = 1; seed <= 20; seed++) {
            const g = newGame([true, false], seed);
            let t = 0;
            const pad = child(0.7);
            for (; t < 1200 * 60 && g.phase !== 'over'; t++) step(g, pad(g), DT);
            if (g.score[0] === POINTS) won++;
            longest = Math.max(longest, t / 60);
        }
        expect(won).toBeGreaterThanOrEqual(2);
        expect(longest).toBeLessThan(300);
    });

    it('the button smashes', () => {
        const g = newGame([true, false], 4);
        const ev = play(g, child(0.2, true));
        expect(ev).toContain('hit:smash');
    });

    it('a child who never moves loses 0-7', () => {
        const g = newGame([true, false], 7);
        play(g, () => [NO_PAD, null]);
        expect(g.phase).toBe('over');
        expect(g.score[1]).toBe(POINTS);
    });

    it('players stay on their own side, near the court', () => {
        const g = newGame([false, false], 11);
        for (let i = 0; i < 60 * 300 && g.phase !== 'over'; i++) {
            step(g, [null, null], DT);
            for (const [i2, p] of g.p.entries()) {
                expect(p.x * dir(i2)).toBeLessThan(0);
                expect(Math.abs(p.x)).toBeLessThan(HALF_L + 1.3);
                expect(Math.abs(p.y)).toBeLessThan(HALF_WD + 1.1);
            }
        }
    });
});

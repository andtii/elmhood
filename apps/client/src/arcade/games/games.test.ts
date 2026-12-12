import { ARCADE_GAMES } from '../../../../../packages/protocol/src/scores.ts';
import { describe, expect, it } from 'vitest';
import { GAMES } from './index.ts';
import { NO_PAD, type Pad } from './types.ts';

/** Plays a game with its own demo player for `steps` steps, as the attract loop does. */
function play(id: string, seed: number, steps: number) {
    const game = GAMES[id]!.make(seed);
    let prev: Pad = NO_PAD;
    for (let i = 0; i < steps && !game.over; i++) {
        const pad = game.bot();
        const hit: Pad = { left: pad.left && !prev.left, right: pad.right && !prev.right, up: pad.up && !prev.up, down: pad.down && !prev.down, a: pad.a && !prev.a, b: pad.b && !prev.b };
        game.step(pad, hit);
        prev = pad;
    }
    return game;
}

describe('arcade games', () => {
    it('has every game the room uses', () => {
        for (const id of ['ralsrusch', 'tegelkross', 'vandskivan', 'algen', 'sparvaxel', 'luftpuck', 'rullboll', 'anga', 'mockeln', 'platta']) expect(GAMES[id], id).toBeTruthy();
    });
    for (const id of Object.keys(GAMES)) {
        it(`${id}: the demo player scores, and the game is the same for the same seed`, () => {
            const a = play(id, 7, 60 * 90), b = play(id, 7, 60 * 90);
            expect(a.score).toBeGreaterThan(0);
            expect(Number.isFinite(a.score)).toBe(true);
            expect(b.score).toBe(a.score);
            expect(b.over).toBe(a.over);
        });
        it(`${id}: a player who does nothing loses in the end, or at least never crashes`, () => {
            const g = GAMES[id]!.make(3);
            for (let i = 0; i < 60 * 240 && !g.over; i++) g.step(NO_PAD, NO_PAD);
            expect(Number.isFinite(g.score)).toBe(true);
        });
    }
    it('pinball: the plunger launches the ball out of its lane and the flippers send it back up', async () => {
        const { Flipper, TABLES } = await import('./flipper.ts');
        const f = new Flipper(TABLES.anga!, 1);
        for (let i = 0; i < 50; i++) f.step({ ...NO_PAD, down: true }, NO_PAD);
        f.step(NO_PAD, NO_PAD);
        for (let i = 0; i < 90; i++) f.step(NO_PAD, NO_PAD);
        expect(f.balls[0]!.lane).toBe(false);
        // a ball dropped onto a raised left flipper goes up
        const g = new Flipper(TABLES.anga!, 1);
        g.balls = [{ x: 90, y: 270, vx: 0, vy: 60, lane: false }];
        for (let i = 0; i < 6; i++) g.step(NO_PAD, NO_PAD);
        for (let i = 0; i < 4; i++) g.step({ ...NO_PAD, left: true }, NO_PAD);
        expect(g.balls[0]!.vy).toBeLessThan(-150);
    });
});

it('every game can be on the shared top list (packages/protocol/src/scores.ts)', () => {
    for (const id of Object.keys(GAMES)) expect(ARCADE_GAMES).toContain(id);
});

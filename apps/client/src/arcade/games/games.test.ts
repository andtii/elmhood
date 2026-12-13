import { ARCADE_GAMES, paceLimit } from '../../../../../packages/protocol/src/scores.ts';
import { ARCADE_DATA_MAX } from '../../../../../packages/protocol/src/arcade.ts';
import { Luftpuck } from './luftpuck.ts';
import { Sparvaxel } from './sparvaxel.ts';
import { describe, expect, it } from 'vitest';
import { GAMES } from './index.ts';
import { NO_PAD, isSeatGame, type Pad } from './types.ts';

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

describe('games for more than one', () => {
    const seatGame = (id: string, seed = 3) => {
        const g = GAMES[id]!.make(seed);
        if (!isSeatGame(g)) throw new Error(`${id} is not for more than one`);
        return g;
    };

    it('every game a machine seats more than one at can be played that way', () => {
        for (const d of Object.values(GAMES)) if ((d.seats ?? 1) > 1) expect(isSeatGame(d.make(1))).toBe(true);
    });

    it('Luftpuck: the second player moves the top mallet; a guest draws what the host packs', () => {
        const host = seatGame('luftpuck') as Luftpuck;
        const down = { ...NO_PAD, down: true };
        for (let i = 0; i < 30; i++) host.stepSeats([NO_PAD, down], [NO_PAD, NO_PAD]);
        expect(host.humans[1]).toBe(true);
        expect(host.cpu.y).toBeGreaterThan(26 + 40);    // pushed down from where it starts
        const guest = seatGame('luftpuck', 99) as Luftpuck;
        guest.unpack(host.pack());
        expect(Math.round(guest.cpu.y)).toBe(Math.round(host.cpu.y));
        expect(guest.humans[1]).toBe(true);
    });

    it('Spårväxel: four players, each driving their own engine; the tracks reach a guest whole', () => {
        const host = seatGame('sparvaxel') as Sparvaxel;
        const guest = seatGame('sparvaxel', 99) as Sparvaxel;
        guest.view = 2;
        const empty = [NO_PAD, NO_PAD, NO_PAD, NO_PAD];
        for (let i = 0; i < 200; i++) {
            const hits = i === 80 ? [NO_PAD, NO_PAD, { ...NO_PAD, left: true }, NO_PAD] : empty;
            host.stepSeats(empty, hits);
            if (i % 3 === 0) guest.unpack(host.pack());
        }
        guest.unpack(host.pack());
        expect(host.humans).toEqual([true, true, true, true]);
        expect(Array.from(guest.grid)).toEqual(Array.from(host.grid));
        expect(guest.scoreOf(2)).toBe(host.scoreOf(2));
        // somebody new gets all of it in one pack
        const late = seatGame('sparvaxel', 7) as Sparvaxel;
        host.packAll();
        late.unpack(host.pack());
        expect(Array.from(late.grid)).toEqual(Array.from(host.grid));
    });

    it('a pack fits in a message', () => {
        const g = seatGame('sparvaxel') as Sparvaxel;
        g.packAll();
        // with the frame's phase and step count before it (session.ts)
        expect(g.pack().length + 12).toBeLessThan(ARCADE_DATA_MAX);
    });
});

describe('scores the top list takes', () => {
    // The server refuses a score above paceLimit for the time played (packages/protocol/src/scores.ts).
    // Real play must stay far from it: the demo player and random presses, at every step, under half.
    let r = 12345;
    const rnd = () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const masher = (): Pad => ({ left: rnd() < 0.3, right: rnd() < 0.3, up: rnd() < 0.2, down: rnd() < 0.2, a: rnd() < 0.4, b: rnd() < 0.2 });
    for (const id of Object.keys(GAMES)) {
        it(`${id}: the demo player and random presses stay under half the pace limit`, () => {
            for (const who of ['demo', 'random'] as const) for (let seed = 1; seed <= 3; seed++) {
                const g = GAMES[id]!.make(seed);
                let prev: Pad = NO_PAD, worst = 0;
                for (let i = 1; i <= 60 * 60 * 8 && !g.over; i++) {
                    const pad = who === 'demo' ? g.bot() : masher();
                    g.step(pad, { left: pad.left && !prev.left, right: pad.right && !prev.right, up: pad.up && !prev.up, down: pad.down && !prev.down, a: pad.a && !prev.a, b: pad.b && !prev.b });
                    prev = pad;
                    worst = Math.max(worst, g.score / paceLimit(id, (i * 1000) / 60));
                }
                expect(worst, `${id} ${who} ${seed}`).toBeLessThan(0.5);
            }
        });
    }
});

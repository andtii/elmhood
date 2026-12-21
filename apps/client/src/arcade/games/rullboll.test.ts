import { expect, it } from 'vitest';
import { Rullboll, floor, lip } from './rullboll.ts';
import { NO_PAD } from './types.ts';

it('can hit every gold cup through the controls and ends on the ninth ball', () => {
    const game = new Rullboll();
    const won = new Set<number>();
    for (let i = 0; i < 3600 && !game.over; i++) {
        game.step(game.bot(), NO_PAD);
        if (game.roll?.done) won.add(game.roll.cup);
    }
    expect(game.over).toBe(true);
    expect(won.size).toBe(7);
    expect(game.history).toEqual([60, 105, 90, 175, 140, 300, 180, 200, 300]);
    expect(game.score).toBe(game.history.reduce((a, b) => a + b));
});

it('requires releasing start, launches above the ramp and resets the streak on a miss', () => {
    const game = new Rullboll();
    game.waitForRelease = true;
    const held = { ...NO_PAD, a: true };
    game.step(held, held);
    game.step(NO_PAD, NO_PAD);
    expect(game.roll).toBeNull();
    game.streak = 3;
    for (let i = 0; i < 48; i++) game.step({ ...NO_PAD, left: true }, NO_PAD);
    game.step(held, held);
    game.step(NO_PAD, NO_PAD);
    let jumped = false;
    for (let i = 0; i < 420 && game.roll; i++) {
        const { s, h } = game.roll;
        if (s > lip && h > floor(s) + 1) jumped = true;
        game.step(NO_PAD, NO_PAD);
    }
    expect(jumped).toBe(true);
    expect(game.streak).toBe(0);
    expect(game.history).toHaveLength(1);
    expect(game.roll).toBeNull();
});

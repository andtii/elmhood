import { expect, it } from 'vitest';
import { Algen, GOAL } from './algen.ts';
import { NO_PAD, type Pad } from './types.ts';

function run(g: Algen, hit: Partial<Pad> = {}) {
    g.grace = 0;
    g.acc = g.period - 0.001;
    g.step(NO_PAD, { ...NO_PAD, ...hit });
}

it('queues quick corners, ignores a reversal and allows entering the departing tail', () => {
    const g = new Algen(4);
    g.trees = [];
    for (const key of ['down', 'right', 'down']) g.step(NO_PAD, { ...NO_PAD, [key]: true });
    run(g);
    expect(g.body[0]).toEqual([7, 11]);
    run(g);
    expect(g.body[0]).toEqual([7, 12]);
    g.body.push([6, 12]);
    run(g, { left: true });
    expect(g.over).toBe(false);
    expect(g.body[0]).toEqual([6, 12]);
});

it('a jump clears a tree and costs one charge, but cannot land on another tree', () => {
    const g = new Algen(7);
    g.trees = [
        [6, 10],
        [6, 7],
    ];
    run(g, { a: true });
    expect(g.body[0]).toEqual([6, 9]);
    expect(g.jumps).toBe(1);
    run(g, { a: true });
    expect(g.over).toBe(true);
    expect(g.cause).toContain('gran');
});

it('focus buys time, and fruit restores focus and jumps without being skipped', () => {
    const g = new Algen(3);
    g.grace = 0;
    g.jumps = 1;
    for (let i = 0; i < 18; i++) g.step({ ...NO_PAD, b: true }, NO_PAD);
    expect(g.body[0]).toEqual([6, 11]);
    expect(g.focus).toBeLessThan(1);
    g.berry = [6, 10];
    run(g, { a: true });
    expect(g.score).toBe(40);
    expect(g.focus).toBe(1);
    expect(g.jumps).toBe(2);
});

it('gold fruit changes the season, leaves clear space and never puts fruit inside the herd', () => {
    for (let seed = 1; seed <= 80; seed++) {
        const g = new Algen(seed);
        for (let n = 0; n < GOAL; n++) {
            g.berry = [6, 10 - n];
            expect(g.gold).toBe(n === GOAL - 1);
            run(g);
        }
        expect(g.season).toBe(1);
        expect(g.score).toBe(900);
        expect(g.body).not.toContainEqual(g.berry);
        expect(g.trees).not.toContainEqual(g.berry);
        expect(g.trees).not.toContainEqual([6, 5]);
        for (const cell of g.body) expect(g.trees).not.toContainEqual(cell);
    }
});

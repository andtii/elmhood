import { expect, test } from 'vitest';
import { paceLimit } from '../../../../packages/protocol/src/scores.ts';
import { FISH, fishFor, floatDip, line, newRound, ROUND_S, step, type Round } from './game.ts';

const DT = 1 / 30;
/** Plays a whole round: `pull` says when to pull. */
function play(seed: number, pull: (g: Round) => boolean, each?: (g: Round) => void): Round {
    let g = newRound(seed);
    while (g.phase !== 'over') { g = step(g, DT, pull(g)); each?.(g); }
    return g;
}

test('pulling while the float is under lands the fish, and adds its points', () => {
    let g = newRound(7);
    while (g.phase !== 'bite') g = step(g, DT, false);
    const f = FISH.find((x) => x.id === g.fish)!;
    g = step(g, DT, true);
    expect(g).toMatchObject({ phase: 'caught', score: f.pts, caught: 1, best: f.id });
    expect(line(g)).toBe(`${f.name}! +${f.pts}`);
});

test('pulling too early scares the fish; waiting too long lets it go; then one waits again', () => {
    let g = newRound(3);
    g = step(g, DT, true);
    expect(g.phase).toBe('scared');
    while (g.phase === 'scared') g = step(g, DT, false);
    expect(g.phase).toBe('wait');
    while (g.phase !== 'bite') g = step(g, DT, false);
    while (g.phase === 'bite') g = step(g, DT, false);
    expect(g).toMatchObject({ phase: 'gone', score: 0 });
});

test('a round is a minute, the same seed plays the same, and a good player lands many', () => {
    const good = (g: Round) => g.phase === 'bite';
    const a = play(42, good), b = play(42, good);
    expect(a).toEqual(b);
    expect(a.t).toBe(ROUND_S);
    expect(a.caught).toBeGreaterThan(8);
    expect(play(42, () => false).score).toBe(0);
    expect(line(play(42, () => false))).toContain('inget napp');
});

test('pike are rare and perch less common than roach', () => {
    const n: Record<string, number> = {};
    for (let i = 0; i < 1000; i++) { const id = fishFor((i + 0.5) / 1000); n[id] = (n[id] ?? 0) + 1; }
    expect(n.gadda).toBeLessThan(n.abborre!);
    expect(n.abborre).toBeLessThan(n.mort!);
});

test('the float: still, small bobs while nibbling, under while biting', () => {
    expect(Math.abs(floatDip({ phase: 'wait' }, 1))).toBeLessThan(0.02);
    expect(floatDip({ phase: 'bite' }, 1)).toBeGreaterThan(0.15);
    expect(Math.max(...[0.01, 0.05, 0.09].map((t) => floatDip({ phase: 'nibble' }, t)))).toBeGreaterThan(0.03);
});

test('the top list\'s pace holds a perfect player and one who pulls at random, all through the round', () => {
    for (let seed = 1; seed <= 40; seed++) {
        for (const pull of [(g: Round) => g.phase === 'bite', (g: Round) => ((g.t * 1000) | 0) % 7 === 0]) {
            play(seed, pull, (g) => expect(g.score).toBeLessThanOrEqual(paceLimit('fiske', g.t * 1000) / 2));
        }
    }
});

import { expect, test } from 'vitest';
import { paceLimit } from '../../../../packages/protocol/src/scores.ts';
import { BEATS, GO, GREEN, GRIPS, LEVEL, MOST, newRun, NEAR, PASS_S, starsIn, starsOf, STATIONS, step, STEP, verdict, type Pad, type Run } from './game.ts';
import { animOf, leanOf } from './anims.ts';

const pad = (p: Partial<Pad> = {}): Pad => ({ left: false, right: false, act: false, ...p });
type Player = (g: Run) => Pad;
function play(seed: number, by: Player, each?: (g: Run) => void): Run {
    const g = newRun(seed);
    for (let i = 0; g.phase !== 'over' && i < 20_000; i++) { step(g, by(g)); each?.(g); }
    return g;
}
/** Does everything right, `slow` seconds late, `rough` in the balance. */
const player = (slow = 0, rough = 0): Player => {
    let wait = 0;
    return (g) => {
        if (g.phase !== 'go') return pad();
        switch (STATIONS[g.station]!.id) {
            case 'racket': return pad({ act: g.clock + STEP / 2 >= (BEATS[g.beat] ?? 99) + slow });
            case 'hang': wait = g.slip ? wait + STEP : 0; return pad(g.slip && wait > slow ? { left: g.slip < 0, right: g.slip > 0 } : {});
            case 'planka': { const lean = g.tilt + g.spin * (0.45 - rough); return pad({ left: lean > 0.06 + rough / 2, right: lean < -0.06 - rough / 2 }); }
            case 'burpee': return pad({ act: g.leap <= 0 && g.held < 0.72 + slow });
        }
    };
};
const idle: Player = () => pad();
const mash = (): Player => { let i = 0; return () => { i++; return pad({ act: i % 8 < 4, left: i % 14 < 5, right: i % 14 > 8 }); }; };
/** The run at the start of a station, played by nobody until then. */
function from(station: number): Run {
    const g = newRun(5);
    while (g.station !== station || g.phase !== 'go') step(g, pad());
    return g;
}

test('a pass is four stations, some two minutes, and the same seed plays the same', () => {
    const a = play(42, player()), b = play(42, player());
    expect(a).toEqual(b);
    expect(a.phase).toBe('over');
    expect(a.t).toBeCloseTo(PASS_S, 0);
    expect(PASS_S).toBeGreaterThan(90);
    expect(PASS_S).toBeLessThan(130);
    expect(a.parts.reduce((s, p) => s + p, 0)).toBe(a.score);
});

test('a perfect player has every star, a child who is a little late most of them, nobody and a masher few', () => {
    const at = (by: () => Player) => [1, 2, 3, 4, 5].map((s) => play(s, by()));
    const stars = (l: Run[]) => l.map(starsIn), score = (l: Run[]) => l.map((g) => g.parts.join('+') + '=' + g.score).join(' ');
    const best = at(() => player()), late = at(() => player(0.18, 0.15)), none = at(() => idle), all = at(mash);
    console.info(`perfect ${score(best)}\nlate ${score(late)}\nidle ${score(none)}\nmash ${score(all)}`);
    expect(Math.min(...stars(best))).toBe(12);
    expect(Math.min(...stars(late))).toBeGreaterThanOrEqual(5);
    expect(Math.max(...stars(late))).toBeLessThan(12);
    expect(Math.max(...stars(none))).toBeLessThanOrEqual(1);
    expect(Math.max(...stars(all))).toBeLessThanOrEqual(5);
});

test('the bar: on the beat, near it, too early, and none at all', () => {
    const tap = (off: number) => { const g = from(0), said: string[] = []; while (g.clock < BEATS[0]! + 0.6) { step(g, pad({ act: Math.abs(g.clock - BEATS[0]! - off) < STEP / 2 })); said.push(...g.says.map((s) => s.k)); } return { g, said }; };
    expect(tap(0).said).toContain('perfect');
    expect(tap(0.2).said).toContain('good');
    expect(tap(-0.4)).toMatchObject({ g: { score: 0, beat: 1 } });
    expect(tap(-0.4).said).toContain('miss');
    expect(tap(-0.8).said).toEqual(expect.arrayContaining(['beat', 'miss']));   // so early it is no try at it
    for (let i = 1; i < BEATS.length; i++) expect(BEATS[i]! - BEATS[i - 1]!).toBeGreaterThan(NEAR * 3);
    expect(BEATS.at(-1)! + NEAR).toBeLessThan(GO);
});

test('hanging: the right hand saves it, the wrong one costs a grip, and after three one is down and up again', () => {
    const g = from(1);
    const wrong = () => step(g, pad(g.slip ? { left: g.slip > 0, right: g.slip < 0 } : {}));
    while (!g.slip) step(g, pad());
    step(g, pad({ left: g.slip < 0, right: g.slip > 0 }));
    expect(g).toMatchObject({ slip: 0, grips: GRIPS, streak: 1 });
    while (g.down <= 0) wrong();
    expect(g.streak).toBe(0);
    expect(animOf(g, true)).toBe('gym-drop');
    while (g.down > 0) step(g, pad());
    expect(g.grips).toBe(GRIPS);
});

test('the plank: left alone it tips over, and one gets up again; held against it stays level', () => {
    const g = from(2);
    while (g.down <= 0) step(g, pad());
    expect(animOf(g, true)).toBe('gym-flop');
    expect(g.clock).toBeGreaterThan(0.8);
    while (g.down > 0) step(g, pad());
    expect(g.tilt).toBe(0);
    const by = player();
    let off = 0;
    for (const h = from(2); h.phase === 'go'; step(h, by(h))) { off = Math.max(off, Math.abs(h.tilt)); expect(Math.abs(leanOf(animOf(h, true)))).toBeLessThanOrEqual(1); }
    expect(off).toBeLessThan(1);
    expect(LEVEL).toBeLessThan(1);
});

test('burpees: let go in the green, too soon, and held too long; what was held as it began must be let go first', () => {
    const go = (until: number) => { const g = from(3); step(g, pad()); const said = []; while (g.leap <= 0) { step(g, pad({ act: g.held < until })); said.push(...g.says); } return { size: g.size, last: said.at(-1)! }; };
    expect(go((GREEN[0] + GREEN[1]) / 2)).toMatchObject({ size: 0, last: { k: 'perfect' } });
    expect(go(0.45)).toMatchObject({ size: 1 });
    expect(go(0.1)).toMatchObject({ size: 2, last: { text: 'Håll lite längre' } });
    expect(go(MOST + 1)).toMatchObject({ size: 2, last: { text: 'Släpp lite tidigare' } });
    const g = newRun(5);
    while (g.station !== 3 || g.phase !== 'go' || g.clock < 1) step(g, pad({ act: true }));
    expect(g.held).toBe(0);
});

test('stars and the word afterwards', () => {
    expect([0, 70, 140, 999].map((p) => starsOf(0, p))).toEqual([0, 1, 2, 3]);
    expect(new Set([0, 4, 8, 12].map(verdict)).size).toBe(4);
});

test("the top list's pace holds every one of them, all through the pass", () => {
    let over = 0;
    for (let seed = 1; seed <= 12; seed++) for (const by of [player(), mash()]) play(seed, by, (g) => { if (g.score > paceLimit('utegym', g.t * 1000) / 2) over++; });
    expect(over).toBe(0);
});

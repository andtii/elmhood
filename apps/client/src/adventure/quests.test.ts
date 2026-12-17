import { describe, expect, it } from 'vitest';
import { NPCS } from './places.ts';
import { fresh, levelOf, readSave, xpToNext, type Save } from './progress.ts';
import { QUESTS, activeQuests, advance, drop, handIn, mark as markOne, markOf, questById, questsAt, statusOf, stepOf, take, tally, type Quest } from './quests.ts';
import { CELLS } from './mow.ts';

const q = (id: string) => questById(id)!;
const withXp = (xp: number): Save => ({ ...fresh(), xp });
/** Marks a spot, putting any snag in the way right first (twists.test.ts tests the snags). */
const mark = (s: Save, x: Quest, i: number, cells = 1) => {
    while (stepOf(x, s.quests[x.id])) s = advance(s, x);
    return markOne(s, x, i, cells);
};

describe('Liatorp Adventures: levels', () => {
    it('takes 100 XP to level 2 and 50 more for each level after', () => {
        expect(xpToNext(1)).toBe(100);
        expect(xpToNext(4)).toBe(250);
        expect(levelOf(0)).toEqual({ level: 1, into: 0, need: 100 });
        expect(levelOf(99).level).toBe(1);
        expect(levelOf(100)).toEqual({ level: 2, into: 0, need: 150 });
        expect(levelOf(1e9)).toEqual({ level: 20, into: 0, need: 0 });
    });
    it('reads a save back, and anything else as a fresh one', () => {
        expect(readSave(null)).toEqual(fresh());
        expect(readSave({ v: 2, xp: 9 })).toEqual(fresh());
        const s = readSave({ v: 1, xp: 120.7, coins: -3, quests: { gurkor: { s: 'active', got: [1, 'x', 2], at: 5 }, bad: { s: 'nej' } }, owned: ['lia-lingon', 4], wear: 'lia-lingon', snack: true });
        expect(s).toEqual({ v: 1, xp: 120, coins: 0, quests: { gurkor: { s: 'active', got: [1, 2], at: 5, doneAt: undefined, times: undefined } }, owned: ['lia-lingon'], wear: 'lia-lingon', snack: true });
        expect(readSave({ v: 1, quests: { gurkor: { s: 'active', got: [0], at: 0, tw: 1, tg: [0, -1] } } }).quests.gurkor).toMatchObject({ tw: 1, tg: [0] });
    });
});

describe('Liatorp Adventures: quests', () => {
    it('has unique ids, real givers and goals that can be reached', () => {
        expect(new Set(QUESTS.map((x) => x.id)).size).toBe(QUESTS.length);
        for (const x of QUESTS) {
            expect(NPCS.some((n) => n.id === x.giver), x.id).toBe(true);
            for (const a of x.after) expect(questById(a), `${x.id} after ${a}`).toBeTruthy();
            const g = x.goal;
            if (g.kind === 'collect') expect(g.at.length, x.id).toBeGreaterThanOrEqual(g.need);
            expect(x.offer.length + x.thanks.length, x.id).toBeLessThan(400);
        }
    });
    it('starts with Greta, then opens the village up', () => {
        const s = fresh();
        expect(markOf('greta', s, 0)).toBe('!');
        expect(markOf('hasse', s, 0)).toBe('');
        expect(statusOf(q('gurkor'), s, 0)).toBe('locked');
        let t = take(s, q('valkommen'), 0);
        expect(markOf('hasse', t, 0)).toBe('?');           // someone to greet
        t = mark(t, q('valkommen'), 0);
        expect(statusOf(q('valkommen'), t, 0)).toBe('ready');
        expect(markOf('greta', t, 0)).toBe('?');
        const h = handIn(t, q('valkommen'), 1000);
        expect([h.xp, h.coins, h.save.xp, h.save.coins]).toEqual([50, 10, 50, 10]);
        expect(statusOf(q('gurkor'), h.save, 0)).toBe('available');
        expect(markOf('hasse', h.save, 0)).toBe('!');
        expect(statusOf(q('tomater'), h.save, 0)).toBe('locked');        // needs gurkor, and level 2
        expect(statusOf(q('pizza'), h.save, 0)).toBe('locked');          // level 4
    });
    it('counts each spot once, and is ready at the goal', () => {
        let s = take(withXp(500), q('gurkor'), 0);
        for (let i = 0; i < 7; i++) s = mark(s, q('gurkor'), i);
        s = mark(s, q('gurkor'), 3);
        expect(tally(q('gurkor'), s.quests.gurkor)).toEqual({ got: 7, need: 8 });
        expect(statusOf(q('gurkor'), s, 0)).toBe('active');
        s = mark(s, q('gurkor'), 7);
        expect(statusOf(q('gurkor'), s, 0)).toBe('ready');
        expect(activeQuests(s).map((x) => x.id)).toEqual(['gurkor']);
    });
    it('mows to the share it asks for', () => {
        let s = take(withXp(500), q('klippa'), 0);
        const need = tally(q('klippa'), s.quests.klippa, CELLS).need;
        expect(need).toBe(Math.ceil(0.85 * CELLS));
        for (let i = 0; i < need; i++) s = mark(s, q('klippa'), i, CELLS);
        expect(statusOf(q('klippa'), s, 0, CELLS)).toBe('ready');
    });
    it('pays the pizza tip only when quick', () => {
        let s = take(withXp(2000), q('pizza'), 0);
        for (let i = 0; i < 4; i++) s = mark(s, q('pizza'), i);
        expect(handIn(s, q('pizza'), 200_000).coins).toBe(70);
        expect(handIn(s, q('pizza'), 400_000).coins).toBe(45);
    });
    it('doubles the XP after a cucumber sandwich, once', () => {
        let s = { ...take(withXp(0), q('valkommen'), 0), snack: true };
        s = mark(s, q('valkommen'), 0);
        const h = handIn(s, q('valkommen'), 0);
        expect([h.xp, h.save.snack]).toEqual([100, false]);
    });
    it('lets a repeatable quest rest, then offers it again', () => {
        const base = { ...withXp(2000), quests: { valkommen: { s: 'done' as const, got: [], at: 0, doneAt: 0 }, gurkor: { s: 'done' as const, got: [], at: 0, doneAt: 0 }, tomater: { s: 'done' as const, got: [], at: 0, doneAt: 0 } } };
        let s = take(base, q('skord'), 0);
        for (let i = 0; i < 6; i++) s = mark(s, q('skord'), i);
        s = handIn(s, q('skord'), 60_000).save;
        expect(statusOf(q('skord'), s, 60_000 + 5 * 60_000)).toBe('resting');
        expect(statusOf(q('skord'), s, 60_000 + 10 * 60_000)).toBe('available');
        expect(questsAt('hasse', s, 60_000 + 10 * 60_000).map((e) => e.q.id)).toEqual(['skord']);
    });
    it('asks for every main quest before the last one', () => {
        expect(q('hjalte').after).toHaveLength(9);
        let s = withXp(5000);
        for (const x of QUESTS) if (x.id !== 'hjalte') s = { ...s, quests: { ...s.quests, [x.id]: { s: 'done', got: [], at: 0, doneAt: 0 } } };
        expect(statusOf(q('hjalte'), s, 0)).toBe('available');
    });
    it('gives a quest up as if never taken', () => {
        const s = take(withXp(0), q('valkommen'), 0);
        expect(drop(s, q('valkommen')).quests).toEqual({});
    });
    it('can be played all the way through to level 8 or more', () => {
        const total = QUESTS.filter((x) => !x.again).reduce((n, x) => n + x.xp, 0);
        expect(levelOf(total).level).toBeGreaterThanOrEqual(8);
        // the last quest's level comes before it
        const before = QUESTS.filter((x) => !x.again && x.id !== 'hjalte').reduce((n, x) => n + x.xp, 0);
        expect(levelOf(before).level).toBeGreaterThanOrEqual(q('hjalte').level);
    });
});

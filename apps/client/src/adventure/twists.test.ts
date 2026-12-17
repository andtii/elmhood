import { describe, expect, it } from 'vitest';
import { NPCS } from './places.ts';
import { fresh, type Save } from './progress.ts';
import { QUESTS, advance, mark, markOf, questById, statusOf, stepOf, take, taskLine, useSpot } from './quests.ts';
import { TWISTS } from './twists.ts';
import { CELLS } from './mow.ts';

const q = (id: string) => questById(id)!;
const rich = (): Save => ({ ...fresh(), xp: 5000 });

describe('Liatorp Adventures: the snags', () => {
    it('gives every main quest but the first and the last a snag, made of steps that can be done', () => {
        for (const x of QUESTS) {
            const t = TWISTS[x.id];
            if (x.goal.kind === 'talk' || x.id === 'skord') { expect(t, x.id).toBeUndefined(); continue; }
            expect(t, x.id).toBeTruthy();
            expect(t!.after, x.id).toBeGreaterThan(0);
            expect(t!.after, x.id).toBeLessThan(1);
            expect(t!.text.length, x.id).toBeLessThan(200);
            for (const st of t!.steps) {
                if (st.k === 'talk') expect(NPCS.some((n) => n.id === st.npc), x.id).toBe(true);
                if (st.k === 'timing') expect(st.hits, x.id).toBeGreaterThan(0);
            }
        }
    });
    it('comes half way through, holds the quest up, and lets it go on once put right', () => {
        const g = q('gurkor');
        let s = take(rich(), g, 0);
        for (let i = 0; i < 3; i++) s = mark(s, g, i);
        expect(stepOf(g, s.quests.gurkor)).toBeUndefined();
        s = mark(s, g, 3);                                    // the fourth of eight: half way
        expect(stepOf(g, s.quests.gurkor)?.k).toBe('fetch');
        expect(taskLine(g, s.quests.gurkor)).toBe('Hämta vattenkannan vid kranen');
        expect(mark(s, g, 4)).toBe(s);                        // held up
        s = advance(s, g);
        expect(stepOf(g, s.quests.gurkor)?.k).toBe('use');
        s = useSpot(s, g, 0);
        s = useSpot(s, g, 0);                                 // once each
        expect(taskLine(g, s.quests.gurkor)).toBe('Vattna gurkbäddarna 1/2');
        s = useSpot(s, g, 1);
        expect(stepOf(g, s.quests.gurkor)).toBeUndefined();   // put right
        for (let i = 4; i < 8; i++) s = mark(s, g, i);
        expect(statusOf(g, s, 0)).toBe('ready');
        expect(s.quests.gurkor!.tw).toBe(2);                  // and it doesn't come again
    });
    it('puts a "?" over the one to ask for help', () => {
        const k = q('klippa');
        let s = take(rich(), k, 0);
        const need = Math.ceil(0.85 * CELLS);
        for (let i = 0; i < need && !stepOf(k, s.quests.klippa); i++) s = mark(s, k, i, CELLS);
        expect(stepOf(k, s.quests.klippa)).toMatchObject({ k: 'talk', npc: 'micke' });
        expect(markOf('micke', s, 0, CELLS)).toBe('?');
        s = advance(s, k);
        expect(stepOf(k, s.quests.klippa)?.k).toBe('timing');
        expect(markOf('micke', s, 0, CELLS)).toBe('');
    });
    it('starts afresh when a quest is taken again', () => {
        const p = q('pizza');
        let s = take(rich(), p, 0);
        s = mark(mark(s, p, 0), p, 1);
        expect(stepOf(p, s.quests.pizza)?.k).toBe('escort');
        s = take(s, p, 0);
        expect(stepOf(p, s.quests.pizza)).toBeUndefined();
    });
});

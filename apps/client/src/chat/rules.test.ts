import { describe, expect, it } from 'vitest';
import { changes, chatOf, nameList, offerFor, speechTime, wrap } from './rules.ts';

const me = { id: 1, x: 0, y: 140, z: 0 };
const at = (id: number, x: number, y = 140) => ({ id, x, y, z: 0 });

describe('what is offered', () => {
    it('nothing with nobody near', () => {
        expect(offerFor(me, [], [])).toBe(null);
        expect(offerFor(me, [at(2, 30)], [])).toBe(null);
        expect(offerFor(me, [at(2, 7)], [])).toBe(null);
    });

    it('a chat with whoever stands here, the nearest first', () => {
        expect(offerFor(me, [at(2, 5), at(3, -2), at(4, 20)], [])).toEqual({ kind: 'start', who: [3, 2] });
    });

    it('not with somebody on the bridge above', () => {
        expect(offerFor(me, [at(2, 1, 152)], [])).toBe(null);
    });

    it('to join the chat somebody near is in, rather than to start one', () => {
        const chats = [{ id: 7, members: [5, 2] }];
        expect(offerFor(me, [at(3, 1), at(2, 7), at(5, 60)], chats)).toEqual({ kind: 'join', chat: 7, who: [2, 5] });
        expect(offerFor(me, [at(5, 60)], chats)).toBe(null);
    });

    it('not a full one, and nothing while in one', () => {
        const full = [{ id: 7, members: Array.from({ length: 20 }, (_, i) => i + 2) }];
        expect(offerFor(me, [at(2, 1)], full)).toBe(null);
        expect(offerFor(me, [at(2, 1)], [{ id: 7, members: [1, 2] }])).toBe(null);
    });
});

describe('words', () => {
    it('names people', () => {
        expect(nameList(['Anna'])).toBe('Anna');
        expect(nameList(['Anna', 'Bo'])).toBe('Anna och Bo');
        expect(nameList(['Anna', 'Bo', 'Cy'])).toBe('Anna, Bo och Cy');
        expect(nameList(['Anna', 'Bo', 'Cy', 'Di'])).toBe('Anna, Bo och 2 till');
    });

    it('tells who came and went', () => {
        expect(changes([1, 2, 3], [2, 3, 4])).toEqual({ came: [4], left: [1] });
        expect(chatOf(3, [{ id: 1, members: [2] }, { id: 2, members: [3] }])?.id).toBe(2);
    });

    it('leaves time to read', () => {
        expect(speechTime('hej')).toBeLessThan(speechTime('hej på dig, ska vi gå till stationen?'));
        expect(speechTime('x'.repeat(200))).toBe(12000);
    });

    it('wraps a line to the bubble', () => {
        const w = (s: string) => s.length;
        expect(wrap('hej på dig du där', 10, 4, w)).toEqual(['hej på dig', 'du där']);
        expect(wrap('abcdefghijklmno', 10, 4, w)).toEqual(['abcdefghij', 'klmno']);
        expect(wrap('ett två tre fyra fem sex', 8, 2, w)).toEqual(['ett två', 'tre fyr…']);
        expect(wrap('ett två tre fyra fem sex', 8, 2, w).every((l) => w(l) <= 8)).toBe(true);
        expect(wrap('', 8, 2, w)).toEqual([]);
    });
});

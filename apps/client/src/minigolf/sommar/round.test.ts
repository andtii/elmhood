import { describe, expect, it } from 'vitest';
import { MINI_MOST, MINI_SIZE, MINI_SUMMER, MINI_SUMMER_PARS, miniToPar, type MiniCard, type MiniPlayer } from '@elmhood/protocol';
import { shoot } from '../sim.ts';
import { solve } from '../solve.ts';
import { SOMMAR } from './holes.ts';
import { NAMES } from './names.ts';
import { active, lieOf, lineUp, mayPutt } from './round.ts';

const player = (id: number, strokes: number[], x = 0, y = 0, s = 0): MiniPlayer => ({ id, name: `p${id}`, strokes, x, y, s, done: false });
const card = (o: Partial<MiniCard> = {}): MiniCard => ({ game: 3, board: 'b', hole: 0, turn: 1, players: [player(1, [0]), player(2, [0])], shot: null, over: false, winners: [], v: 1, course: MINI_SUMMER, ...o });

describe('the summer course in a round', () => {
    it('has the pars the server counts with, and the names the lobby shows', () => {
        expect(SOMMAR.map((h) => h.par)).toEqual(MINI_SUMMER_PARS);
        expect(SOMMAR.map((h) => h.name)).toEqual([...NAMES]);
        expect(miniToPar([2, 4], 2, MINI_SUMMER)).toBe(1);
    });
    it('keeps every lane within what the server takes for a lie', () => {
        for (const h of SOMMAR) for (const d of h.decks!) for (const [x, y] of d.ring) {
            expect(Math.abs(x), h.name).toBeLessThan(MINI_SIZE); expect(y, h.name).toBeGreaterThan(-2); expect(y, h.name).toBeLessThan(MINI_SIZE);
        }
    });
    it('putts from the tee first, then from the lie, and from the tee where the lane has no floor', () => {
        const h = SOMMAR[0]!, [x, y] = h.cup;
        expect(lieOf(h, player(1, [0]), 0)).toEqual({ x: h.tee[0], y: h.tee[1], s: 0, lost: false });
        expect(lieOf(h, player(1, [1], x, y - 0.5), 0)).toMatchObject({ x, y: y - 0.5, lost: false });
        expect(lieOf(h, player(1, [1], 15, 15), 0)).toMatchObject({ x: h.tee[0], lost: true });
    });
    it('lets only the one whose turn it is putt, and not while a ball rolls', () => {
        const c = card();
        expect(active(c)?.id).toBe(1);
        expect(mayPutt(c, 1)).toBe(true); expect(mayPutt(c, 2)).toBe(false);
        expect(mayPutt(card({ shot: { id: 1, x: 0, y: 0, aim: 0, v: 1, t: 0, at: 0 } }), 1)).toBe(false);
        expect(mayPutt(card({ over: true }), 1)).toBe(false);
    });
    it('lines up anew for the next stroke, player and hole, and not when somebody only joins', () => {
        const a = lineUp(card());
        expect(lineUp(card({ v: 2, players: [player(1, [0]), player(2, [0]), player(3, [0])] }))).toBe(a);
        expect(lineUp(card({ players: [player(1, [1]), player(2, [0])] }))).not.toBe(a);
        expect(lineUp(card({ turn: 2 }))).not.toBe(a);
        expect(lineUp(card({ hole: 1 }))).not.toBe(a);
    });
    it('rolls the same on everybody\'s page: the putts as sent, from the lie the card has', () => {
        for (const [k, h] of SOMMAR.entries()) {
            const s = solve(h, 100, h.par + 2)!; let me = player(1, [...Array<number>(k).fill(1), 0]);
            for (const q of s.strokes) {
                const at = lieOf(h, me, k); expect(at.lost, h.name).toBe(false); expect(Math.hypot(at.x - q.x, at.y - q.y), h.name).toBeLessThan(0.05);
                const sent = JSON.parse(JSON.stringify({ x: q.x, y: q.y, aim: q.aim, v: q.v, t: q.t, s: q.s ?? 0 })) as { x: number; y: number; aim: number; v: number; t: number; s: number };
                const mine = shoot(h, q.x, q.y, q.aim, q.v, q.t, q.s ?? 0), theirs = shoot(h, sent.x, sent.y, sent.aim, sent.v, sent.t, sent.s);
                expect([theirs.x, theirs.y, theirs.s, theirs.holed]).toEqual([mine.x, mine.y, mine.s, mine.holed]);
                me = { ...me, x: mine.x, y: mine.y, s: mine.s, strokes: [...me.strokes.slice(0, k), me.strokes[k]! + 1], done: mine.holed };
            }
            expect(me.done, h.name).toBe(true); expect(me.strokes[k]!).toBeLessThanOrEqual(MINI_MOST);
        }
    });
});

import { describe, expect, it } from 'vitest';
import type { BouleCard, BouleSpot } from '@elmhood/protocol';
import { difference, ballsLeft, distWord, endWords, genitive, leadWords, mayChooseLevel, roundWords, sideName, slid, SLOW, standings, turnWords } from './rules.ts';

const card = (o: Partial<BouleCard> = {}): BouleCard => ({
    game: 1, board: 'b', len: 13, hw: 1.8, sides: 2, team: false, level: 0, balls: [], jackNext: false, jackSide: 0, round: 1, turn: 1,
    score: [0, 0], last: [0, 0], shot: null, clock: 0, over: false, winner: -1, why: '', note: '', v: 1,
    seats: [{ id: 1, name: 'Ann', side: 0, away: false, balls: 3, thrown: 1 }, { id: 2, name: 'Lars', side: 1, away: false, balls: 3, thrown: 0 }],
    ...o,
});
const jack: BouleSpot = { kind: 1, side: -1, x: 0, y: 3 };

describe('boule HUD words', () => {
    it('names, balls left, distances', () => {
        expect(sideName(card(), 0, 1)).toBe('Du');
        expect(sideName(card(), 1, 1)).toBe('Lars');
        expect(ballsLeft(card(), 0)).toBe(2);
        expect(distWord(0.083)).toBe('8 cm');
        expect(distWord(1.36)).toBe('1,4 m');
        expect(genitive('Lars')).toBe('Lars');
        expect(genitive('Ann')).toBe('Anns');
    });
    it('who lies nearest, and what it would give now', () => {
        const spots = [jack, { kind: 0, side: 1, x: 0, y: 3.1 }, { kind: 0, side: 0, x: 0, y: 3.5 }, { kind: 0, side: 1, x: 0.2, y: 3 }];
        const st = standings(spots, 2);
        expect(st.map((s) => s.side)).toEqual([1, 0]);
        expect(st[0]!.points).toBe(2);
        expect(leadWords(card(), spots, 1)).toBe('Lars ligger bäst · 2 poäng nu');
        expect(leadWords(card(), [jack], 1)).toBe('Ingen ligger nära än');
    });
    it('whose turn, a round, the end', () => {
        expect(turnWords(card(), 1)).toBe('Din tur: kasta ett klot');
        expect(turnWords(card({ turn: 2, jackNext: true }), 1)).toBe('Lars tur');
        expect(turnWords(card({ turn: -1 }), 1)).toBe('Datorn siktar…');
        expect(roundWords(card({ last: [0, 3] }), 1)).toBe('Lars fick 3 poäng');
        expect(roundWords(card(), 1)).toBe('Inga poäng den omgången');
        expect(endWords(card({ over: true, winner: 0, why: '13–7' }), 1)).toBe('Du vann! 13–7');
    });
    it('the computer\'s strength only alone, before the first throw', () => {
        const alone = card({ jackNext: true, seats: [{ id: 1, name: 'Ann', side: 0, away: false, balls: 3, thrown: 0 }, { id: -1, name: 'Datorn (lätt)', side: 1, away: false, balls: 3, thrown: 0 }] });
        expect(mayChooseLevel(alone, 1)).toBe(true);
        expect(mayChooseLevel(card({ jackNext: true }), 1)).toBe(false);
        expect(mayChooseLevel({ ...alone, jackNext: false }, 1)).toBe(false);
    });
});

it('resolves a close call even with the same displayed centimetres', () => {
    const near = [.141, .144].map((best, side) => ({ best, side, points: 1 - side }));
    expect(difference(near)).toBe('Försprång 3 mm');
    expect(difference(near.slice(1))).toBe('');
});

describe('aiming with a finger', () => {
    const target = { x: 400, y: 300 };
    it('the target goes along from where it was, slower than the finger, wherever that is put down', () => {
        const from = { x: 200, y: 700 };
        expect(slid(target, from, from)).toEqual(target);
        const s = slid(target, from, { x: 260, y: 640 });
        expect(s.x).toBeCloseTo(400 + 60 * SLOW); expect(s.y).toBeCloseTo(300 - 60 * SLOW);
    });
    it('up is always farther and down nearer, also for one that takes hold of the target, and the two part', () => {
        expect(slid(target, target, { x: 400, y: 440 }).y).toBeGreaterThan(target.y);
        expect(slid(target, target, { x: 400, y: 200 }).y).toBeLessThan(target.y);
        const at = { x: 480, y: 440 }, s = slid(target, target, at);
        expect(Math.hypot(s.x - at.x, s.y - at.y)).toBeGreaterThan(60);
    });
});

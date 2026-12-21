import { describe, expect, it } from 'vitest';
import { MISSED, type GolfCard, type GolfPlayer, type GolfThrow } from '@elmhood/protocol';
import { bearing, genitive, golfEvents, holeRows, LEAST, metres, names, PULL, pullOf, pullRoom, resultWord, SIDE, signSpot, statusOf, throwPosition, throwReach } from './rules.ts';

const player = (id: number, name: string, strokes: number[], more: Partial<GolfPlayer> = {}): GolfPlayer => ({ id, name, strokes, x: 0, y: 0, z: 0, done: false, ...more });
const card = (more: Partial<GolfCard> = {}): GolfCard => ({ game: 1, board: 'b', hole: 0, turn: 1, players: [player(1, 'Du', [0]), player(2, 'Anna', [0])], flight: null, wind: { v: 1, from: 0 }, over: false, winners: [], v: 1, ...more });
const flight = (id: number): GolfThrow => ({ id, disc: 'mid', style: 'bh', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, tilt: 0, at: 0 });
const none = { to: '' as const, dist: 0 };

it('requires a step to reach a landed disc but allows the full tee approach', () => {
    expect(throwReach(false)).toBeCloseTo(0.9);
    expect(throwReach(true)).toBe(3);
});

it('centres a side approach before aiming, once per tee entry and never at a landed disc', () => {
    expect(throwPosition(true, 4, false)).toBe('walk');
    expect(throwPosition(true, 2, false)).toBe('centre');
    expect(throwPosition(true, 0, false)).toBe('aim');
    expect(throwPosition(true, 0.3, true)).toBe('aim');
    expect(throwPosition(false, 0.7, false)).toBe('aim');
});

describe('a pull of the disc', () => {
    it('is harder the farther back, up to over full power', () => {
        expect(pullOf(0, PULL, PULL, 1.1, 1).power).toBe(1);
        expect(pullOf(0, PULL * 2, PULL, 1.1, 1).power).toBe(1.1);
        expect(pullOf(0, -40, PULL, 1.1, 1).power).toBe(0);
        expect(pullOf(0, 8, PULL, 1.1, 1).power).toBeLessThan(LEAST);
    });
    it('sends the disc the other way: pulled right it curves left (+)', () => {
        expect(pullOf(SIDE, 50, PULL, 1.1, 0.8).tilt).toBeCloseTo(0.8);
        expect(pullOf(-SIDE / 2, 50, PULL, 1.1, 0.8).tilt).toBeCloseTo(-0.4);
        expect(pullOf(900, 50, PULL, 1.1, 0.8).tilt).toBeCloseTo(0.8);
    });
    it('reaches over full power within the screen, also on a phone held sideways', () => {
        for (const [y, h] of [[640, 844], [300, 390]] as const) expect(y + pullRoom(y, h) * 1.1).toBeLessThanOrEqual(h);
        expect(pullRoom(640, 844)).toBe(PULL);
    });
});

describe('words', () => {
    it('names a result against par', () => {
        expect([2, 3, 4, 5, 8].map((n) => resultWord(n, 3))).toEqual(['Birdie', 'Par', 'Bogey', 'Dubbelbogey', '+5']);
        expect(resultWord(1, 3)).toBe('Hole in one');
        expect(resultWord(2, 4)).toBe('Eagle');
    });
    it('writes metres, names and whose turn in Swedish', () => {
        expect(metres(12.34, true)).toBe('12,3 m');
        expect(metres(43.4, true)).toBe('43 m');
        expect(metres(8.2)).toBe('8 m');
        expect([genitive('Anna'), genitive('Klas'), genitive('Max')]).toEqual(['Annas', 'Klas', 'Max']);
        expect(names(['Anna', 'Erik', 'Maja'])).toBe('Anna, Erik och Maja');
        expect(names(['Anna'])).toBe('Anna');
    });
});

describe('what happened between two cards', () => {
    it('tells where a throw ended, and whose turn it is', () => {
        const old = card({ turn: 2, flight: flight(2), players: [player(1, 'Du', [0]), player(2, 'Anna', [1])] });
        const now = card({ v: 2, players: [player(1, 'Du', [0]), player(2, 'Anna', [1], { x: 5, z: 6 })] });
        expect(golfEvents(old, now)).toEqual([
            { kind: 'landed', id: 2, name: 'Anna', in: false, strokes: 1, penalty: false, x: 5, z: 6 },
            { kind: 'turn', id: 1 },
        ]);
    });
    it('sees a penalty stroke', () => {
        const old = card({ flight: flight(1), players: [player(1, 'Du', [1])] });
        expect(golfEvents(old, card({ v: 2, players: [player(1, 'Du', [2])] }))[0]).toMatchObject({ kind: 'landed', penalty: true, strokes: 2 });
    });
    it('the last one in ends the hole, though the card is on the next', () => {
        const old = card({ flight: flight(1), players: [player(1, 'Du', [3]), player(2, 'Anna', [2], { done: true })] });
        const now = card({ v: 2, hole: 1, turn: 2, players: [player(2, 'Anna', [2, 0]), player(1, 'Du', [3, 0])] });
        const ev = golfEvents(old, now);
        expect(ev[0]).toMatchObject({ kind: 'landed', id: 1, in: true, strokes: 3 });
        expect(ev[1]).toEqual({ kind: 'hole', hole: 0 });
        expect(ev[2]).toEqual({ kind: 'turn', id: 2 });
    });
    it('the last hole ends the round and gives nobody the turn', () => {
        const ev = golfEvents(card({ flight: flight(1) }), card({ v: 2, over: true, turn: -1 }));
        expect(ev.map((e) => e.kind)).toEqual(['landed', 'hole']);
    });
    it('tells who dropped out and who came back, and nothing of another round', () => {
        const here = card(), gone = card({ v: 2, players: [player(1, 'Du', [0]), player(2, 'Anna', [0], { away: true })] });
        expect(golfEvents(here, gone)).toEqual([{ kind: 'away', id: 2, name: 'Anna' }]);
        expect(golfEvents(gone, here)).toEqual([{ kind: 'back', id: 2, name: 'Anna' }]);
        expect(golfEvents(here, card({ game: 2 }))).toEqual([]);
        expect(golfEvents(null, here)).toEqual([]);
    });
});

describe('the results of a hole', () => {
    it('puts the best first and counts against par, without the holes before they joined', () => {
        const c = card({ hole: 2, players: [player(1, 'Du', [3, 3, 0]), player(2, 'Anna', [2, 2, 0]), player(3, 'Erik', [MISSED, 4, 0])] });
        expect(holeRows(c, 1, [3, 3, 3])).toEqual([
            { id: 2, name: 'Anna', strokes: 2, word: 'Birdie', total: -2 },
            { id: 1, name: 'Du', strokes: 3, word: 'Par', total: 0 },
            { id: 3, name: 'Erik', strokes: 4, word: 'Bogey', total: 1 },
        ]);
    });
});

describe('the line at the top', () => {
    it('says whose turn it is', () => {
        expect(statusOf(card(), 1, none, 'aim')).toEqual({ kind: 'own', text: 'Din tur', dist: 0 });
        expect(statusOf(card({ turn: 2 }), 1, none, 'walk')).toEqual({ kind: 'other', text: 'Annas tur', id: 2 });
        expect(statusOf(card({ turn: 1 }), 1, { to: 'disc', dist: 24 }, 'walk')).toEqual({ kind: 'own', text: 'Din tur', dist: 24 });
    });
    it('shows the way to the next tee, also while somebody else throws first', () => {
        expect(statusOf(card({ turn: 2, hole: 1 }), 1, { to: 'tee', dist: 29 }, 'walk')).toEqual({ kind: 'way', text: 'Nästa hål', dist: 29, to: 'tee' });
    });
    it('alone: the way, or nothing', () => {
        const c = card({ players: [player(1, 'Du', [1])] });
        expect(statusOf(c, 1, none, 'aim')).toBeNull();
        expect(statusOf(c, 1, { to: 'disc', dist: 24 }, 'walk')).toEqual({ kind: 'way', text: 'Din disc', dist: 24, to: 'disc' });
    });
    it('is gone while a disc is pulled or flies, and after the round', () => {
        expect(statusOf(card(), 1, none, 'pull')).toBeNull();
        expect(statusOf(card(), 1, none, 'fly')).toBeNull();
        expect(statusOf(card({ over: true }), 1, none, 'walk')).toBeNull();
    });
});

describe('signs', () => {
    const room = { top: 80, right: 10, bottom: 200, left: 10 };
    it('turns from where I look: ahead 0, to the right +', () => {
        expect(bearing(0, 0, 0, 0, -10)).toBeCloseTo(0);
        expect(bearing(0, 0, 0, 10, 0)).toBeCloseTo(90);
        expect(bearing(0, 0, Math.PI / 2, -10, 0)).toBeCloseTo(0);
        expect(bearing(0, 0, 0, -10, 0.01)).toBeLessThan(-89);
    });
    it('stands where the thing is, or at the side to turn to', () => {
        expect(signSpot(0, 0, false, 0, 400, 800, 50, room)).toEqual({ x: 200, y: 400, edge: '' });
        expect(signSpot(1.4, 0, false, 40, 400, 800, 50, room)).toMatchObject({ x: 340, edge: 'right' });
        expect(signSpot(0.2, 0, true, -150, 400, 800, 50, room)).toMatchObject({ x: 60, edge: 'left' });
    });
    it('stays on the screen', () => {
        const s = signSpot(0.98, 0.99, false, 20, 400, 800, 50, room);
        expect(s).toEqual({ x: 340, y: 80, edge: '' });
    });
});

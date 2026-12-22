import { expect, it } from 'vitest';
import { Arrivals, AWAY_MS, names } from './arrivals.ts';

const BO = { id: 4, pid: 'p_bo' }, CIA = { id: 5, pid: 'p_cia' }, PIDS = ['p_bo', 'p_cia'];

it('tells of a friend who comes, once, and never of those already here', () => {
    const a = new Arrivals();
    expect(a.take([BO], PIDS, 0, true)).toEqual([]);
    expect(a.take([BO, CIA], PIDS, 1000, false)).toEqual(['p_cia']);
    expect(a.take([BO, CIA], PIDS, 2000, false)).toEqual([]);
    expect(a.isHere('p_cia')).toBe(true);
    expect(a.take([BO, CIA, { id: 6, pid: 'p_stranger' }], PIDS, 3000, false)).toEqual([]);
});

it('a reload is no arrival; coming back after a while is', () => {
    const a = new Arrivals();
    a.take([BO], PIDS, 0, true);
    a.take([], PIDS, 3_600_000, false);
    expect(a.isHere('p_bo')).toBe(false);
    expect(a.take([{ ...BO, id: 9 }], PIDS, 3_600_000 + 20_000, false)).toEqual([]);
    a.take([], PIDS, 4_000_000, false);
    expect(a.take([{ ...BO, id: 12 }], PIDS, 4_000_000 + AWAY_MS + 1, false)).toEqual(['p_bo']);
});

it('out of a long round of kurragömma, which hides them, is no arrival', () => {
    const a = new Arrivals();
    a.take([BO], PIDS, 0, true);
    a.take([], PIDS, 1000, false);
    expect(a.take([BO], PIDS, 1000 + 2 * AWAY_MS, false)).toEqual([]);
});

it('the game server starting anew brings nobody in, though they come back after us', () => {
    const a = new Arrivals();
    a.take([BO, CIA], PIDS, 0, true);
    a.lost(1000);
    expect(a.take([{ id: 1, pid: 'p_bo' }], PIDS, 3000, true)).toEqual([]);
    expect(a.take([{ id: 1, pid: 'p_bo' }, { id: 2, pid: 'p_cia' }], PIDS, 9000, false)).toEqual([]);
});

it('says them in words', () => {
    expect(names(['Bo'])).toBe('Bo');
    expect(names(['Bo', 'Cia'])).toBe('Bo och Cia');
    expect(names(['Bo', 'Cia', 'Dan'])).toBe('Bo, Cia och Dan');
    expect(names(['Bo', 'Cia', 'Dan', 'Eva'])).toBe('Bo, Cia och 2 till');
});

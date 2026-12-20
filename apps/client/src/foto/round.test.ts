import { describe, expect, it } from 'vitest';
import { goOn, middleOf, newRound, otherStop, ROUNDS, stopName, stopsOf } from './round.ts';

const at = (stop?: string, x?: number, z?: number) => ({ meta: { stop, x, z } });

describe('a round', () => {
    it('goes hole by hole, each from its tee', () => {
        const r = newRound('golf');
        expect([stopName(r), r.mark]).toEqual(['Hål 1', 'Utkast']);
        r.mark = 'Korg';
        goOn(r, 1);
        expect([stopName(r), r.mark]).toEqual(['Hål 2', 'Utkast']);
        goOn(r, -1);
        goOn(r, -1);
        expect(stopName(r)).toBe('Hål 1');
    });
    it('of something else has stops and nothing to choose', () => {
        const r = newRound('walk');
        expect([stopName(r), r.mark, r.marks]).toEqual(['Stopp 1', '', []]);
    });
    it('of a course ends at its last hole', () => {
        for (const [kind, last, name] of [['golf', 'Hål 9', 'Discgolf, 9 hål'], ['golf18', 'Hål 18', 'Discgolf, 18 hål']] as const) {
            const r = newRound(kind);
            for (let i = 0; i < 30; i++) goOn(r, 1);
            expect([stopName(r), ROUNDS[kind].name]).toEqual([last, name]);
        }
    });
    it('counts photos by stop, ten after nine', () => {
        expect(stopsOf([at('Hål 10'), at('Hål 9'), at('Hål 10'), at()])).toEqual([['Hål 9', 1], ['Hål 10', 2]]);
    });
    it('moves a photo from stop to stop', () => {
        const r = newRound('golf'), shots = [at('Hål 1'), at('Hål 3')];
        expect(otherStop(r, shots, 'Hål 1')).toBe('Hål 2');
        expect(otherStop(r, shots, 'Hål 3')).toBe('Hål 1');
        expect(otherStop(r, shots, undefined)).toBe('Hål 1');
    });
    it('is where its photos were taken', () => {
        expect(middleOf([at('a', 0, 10), at('b', 4, 20), at('c')])).toEqual({ x: 2, z: 15 });
        expect(middleOf([at('a')])).toBe(null);
    });
});

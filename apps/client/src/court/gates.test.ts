import { describe, expect, it } from 'vitest';
import type { Court } from '@elmhood/protocol';
import { boardPieces } from './gates.ts';

const court = (gates?: Court['gates']): Court => ({ x: 0, z: 0, yaw: 0, len: 56, wid: 26, gates });

describe('gates in the boards', () => {
    it('without gates the run stands whole, whichever way it goes', () => {
        expect(boardPieces(court(), -1, -21, 21)).toEqual([[-21, 21]]);
        expect(boardPieces(court(), 1, 21, -21)).toEqual([[-21, 21]]);
    });

    it('cuts each gate on its side out of the run', () => {
        const c = court([{ x: -5.5, w: 1.2, side: -1 }, { x: 5.5, w: 1.2, side: -1 }]);
        expect(boardPieces(c, -1, -21, 21)).toEqual([[-21, -6.1], [-4.9, 4.9], [6.1, 21]]);
        // the other side is whole
        expect(boardPieces(c, 1, -21, 21)).toEqual([[-21, 21]]);
    });

    it('a gate at the end of the run, or past it, cuts only what is there', () => {
        const c = court([{ x: 20.8, w: 1.2, side: 1 }, { x: 30, w: 2, side: 1 }]);
        expect(boardPieces(c, 1, -21, 21)).toEqual([[-21, 20.2]]);
    });
});

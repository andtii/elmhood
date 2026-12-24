// A kerb looked at as a whole: short gaps are filled, stubs left out, and its ends sink. On every tile: everyTile.test.ts.
import { describe, expect, it } from 'vitest';
import { lowAt } from './driveKerbs.ts';
import { SINK, kerbRuns, runs, shortRuns, type EdgePiece } from './kerbRuns.ts';

/** An edge along x, the street at -z, of pieces so long, each with a kerb or not. */
const edge = (...of: [number, boolean | null][]): EdgePiece[] => { let x = 0; return of.map(([L, kerb]) => ({ a: [x, 0], b: [x += L, 0], na: [0, 1], nb: [0, 1], kerb })); };
const kerbs = (p: EdgePiece[]) => p.map((q) => q.kerb);

describe('a kerb', () => {
    it('goes on over a short gap, also one of several pieces, and not over a way in', () => {
        const p = edge([10, true], [0.8, false], [0.9, false], [10, true]), way = edge([10, true], [3.5, false], [10, true]);
        expect(kerbRuns(p)).toEqual([]); expect(kerbs(p)).toEqual([true, true, true, true]);
        expect(kerbRuns(way)).toHaveLength(2); expect(kerbs(way)).toEqual([true, false, true]);
    });
    it('is low in a gap that is a path\'s', () => {
        const p = edge([10, true], [1.6, false], [10, true]), low = kerbRuns(p, ([x]) => x > 9 && x < 13);
        expect(kerbs(p)).toEqual([true, true, true]);
        expect([10.8, 8, 14].map((x) => +lowAt(low, x, 0.1).toFixed(2))).toEqual([1, 0, 0]);
    });
    it('is left out where it is a stub, what is behind it lying low', () => {
        const p = edge([10, false], [1.5, true], [10, false]), low = kerbRuns(p);
        expect(kerbs(p)).toEqual([false, false, false]);
        for (const x of [10, 10.75, 11.5]) expect(lowAt(low, x, 0.1)).toBeCloseTo(1);
        expect(shortRuns(p)).toEqual({ stubs: 0, gaps: 0, ends: 0 });
    });
    it('sinks over its last metre', () => {
        const low = kerbRuns(edge([10, true], [10, false]));
        expect([10, 10 - SINK / 2, 10 - SINK, 5].map((x) => +lowAt(low, x, 0.1).toFixed(2))).toEqual([1, 0.5, 0, 0]);
    });
    it('comes to an end where two edges begin at one corner', () => {
        const n: [number, number] = [0, 1], of = (a: [number, number], b: [number, number]): EdgePiece => ({ a, b, na: n, nb: n, kerb: true });
        // a ring, and a piece that goes off from one of its corners: the way back from that goes round the ring for ever; and a figure of eight
        const off = [of([0, 0], [5, 5]), of([0, 0], [9, 0]), of([9, 0], [9, 9]), of([9, 9], [0, 0])];
        const eight = [of([0, 0], [4, 0]), of([4, 0], [4, 4]), of([4, 4], [0, 0]), of([0, 0], [-4, 0]), of([-4, 0], [-4, -4]), of([-4, -4], [0, 0])];
        for (const p of [off, eight, [...off].reverse(), [...eight].reverse()]) {
            expect(runs(p).flatMap((r) => r.at).sort()).toEqual(p.map((_, i) => i));   // (each piece once)
            kerbRuns(p); expect(kerbs(p)).toEqual(p.map(() => true));
        }
    }, 2000);
    it('has no end at the edge of a tile, under a bridge or where it goes round', () => {
        expect(kerbRuns(edge([10, true]))).toEqual([]);
        expect(kerbRuns(edge([1, true], [10, null], [1, true]))).toEqual([]);
        const [a, b, c] = [[0, 0], [1, 0], [0, 1]] as [number, number][], n: [number, number] = [0, 1], round = [[a, b], [b, c], [c, a]].map(([p, q]): EdgePiece => ({ a: p!, b: q!, na: n, nb: n, kerb: true }));
        expect(kerbRuns(round)).toEqual([]); expect(kerbs(round)).toEqual([true, true, true]);
    });
});

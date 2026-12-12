import { describe, expect, test } from 'vitest';
import { selectPeers, acceptCall, retryDelay, callPeers, answerInCall, type Candidate } from './select.ts';
import { voiceGain } from './gain.ts';

const O = { connectRadius: 60, dropRadius: 80, maxPeers: 3, swapMargin: 5 };
const sel = (c: Candidate[], cur: number[] = []) => [...selectPeers(c, new Set(cur), O)].sort((a, b) => a - b);

describe('selectPeers', () => {
    test('connects within the connect radius only', () => {
        expect(sel([{ id: 1, d: 10 }, { id: 2, d: 59.9 }, { id: 3, d: 60.1 }, { id: 4, d: 200 }])).toEqual([1, 2]);
    });
    test('hysteresis: a peer stays until the drop radius', () => {
        expect(sel([{ id: 1, d: 70 }], [1])).toEqual([1]);
        expect(sel([{ id: 1, d: 80 }], [1])).toEqual([1]);
        expect(sel([{ id: 1, d: 80.5 }], [1])).toEqual([]);
        expect(sel([{ id: 1, d: 70 }])).toEqual([]); // not a peer yet: needs 60
    });
    test('caps at the nearest maxPeers', () => {
        const c = [50, 5, 40, 20, 30].map((d, i) => ({ id: i + 1, d }));
        expect(sel(c)).toEqual([2, 4, 5]);
    });
    test('a newcomer must be clearly nearer to take a slot at the cap', () => {
        const c = [{ id: 1, d: 10 }, { id: 2, d: 12 }, { id: 3, d: 30 }, { id: 9, d: 27 }];
        expect(sel(c, [1, 2, 3])).toEqual([1, 2, 3]); // 27 vs 30: within the margin, keep 3
        c[3].d = 24;
        expect(sel(c, [1, 2, 3])).toEqual([1, 2, 9]); // 24 < 30 - 5: swap
        expect(sel(c, [1, 2, 9])).toEqual([1, 2, 9]); // and it does not swap back
    });
    test('drops lost players and NaN distances; ties break by id', () => {
        expect(sel([{ id: 1, d: NaN }], [1])).toEqual([]);
        expect(sel([4, 3, 2, 1].map((id) => ({ id, d: 10 })))).toEqual([1, 2, 3]);
    });
    test('reuses the output set', () => {
        const out = new Set([42]);
        expect(selectPeers([{ id: 1, d: 1 }], new Set(), O, out)).toBe(out);
        expect([...out]).toEqual([1]);
    });
});

describe('acceptCall', () => {
    test('answers within the drop radius while a slot is free or the caller is wanted', () => {
        expect(acceptCall(70, false, 0, O)).toBe(true);
        expect(acceptCall(81, true, 0, O)).toBe(false);
        expect(acceptCall(20, false, 3, O)).toBe(false);
        expect(acceptCall(20, true, 3, O)).toBe(true);
    });
});

describe('voiceGain', () => {
    const C = { full: 2, rolloff: 0.5, fadeFrom: 30, silent: 45 };
    const dB = (g: number) => 20 * Math.log10(g);
    test('full volume up close', () => {
        expect(voiceGain(0, C)).toBe(1);
        expect(voiceGain(2, C)).toBe(1);
    });
    test('clearly quieter at 15 m, silent from 45 m', () => {
        expect(dB(voiceGain(15, C))).toBeCloseTo(-12.6, 1);
        expect(voiceGain(44.9, C)).toBeGreaterThan(0);
        expect(voiceGain(44.9, C)).toBeLessThan(0.001);
        expect(voiceGain(45, C)).toBe(0);
        expect(voiceGain(1000, C)).toBe(0);
    });
    test('falls monotonically and continuously', () => {
        let prev = 1;
        for (let d = 0; d <= 50; d += 0.25) {
            const g = voiceGain(d, C);
            expect(g).toBeLessThanOrEqual(prev);
            expect(prev - g).toBeLessThan(0.07);
            prev = g;
        }
    });
    test('bad input is silent', () => {
        expect(voiceGain(NaN, C)).toBe(0);
        expect(voiceGain(-1, C)).toBe(0);
    });
});

describe('retryDelay', () => {
    test('starts at min and doubles up to max', () => {
        const seq: number[] = [];
        let d: number | undefined;
        for (let i = 0; i < 7; i++) seq.push((d = retryDelay(d, 3000, 60000)));
        expect(seq).toEqual([3000, 6000, 12000, 24000, 48000, 60000, 60000]);
    });
});

describe('in a group call', () => {
    test('holds calls with its members wherever they are, and answers only them', () => {
        const members = new Set([4, 9]);
        expect([...callPeers(members, new Set([1, 2]))].sort()).toEqual([4, 9]);
        expect(answerInCall(members, 9)).toBe(true);
        expect(answerInCall(members, 3)).toBe(false);
    });
});

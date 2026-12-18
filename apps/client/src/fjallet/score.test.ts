import { describe, expect, it } from 'vitest';
import { BPM, STEP, chordOf, hz, notesAt } from './score.ts';

const bar = (b: number, l: number) => Array.from({ length: 16 }, (_, s) => notesAt(b, s, l));

describe('the music of Paradisfjället', () => {
    it('keeps a hard time: 140 beats a minute, a breakbeat while riding, a soft heartbeat in the menu', () => {
        expect(BPM).toBe(140);
        expect(STEP * 16).toBeCloseTo(240 / 140);
        const riding = bar(3, 1);
        expect(riding[0]!.some((n) => n.v === 'kick')).toBe(true);
        expect(riding[4]!.some((n) => n.v === 'snare' && n.vel === 1)).toBe(true);
        expect(riding[12]!.some((n) => n.v === 'snare' && n.vel === 1)).toBe(true);
        expect(riding.every((ns) => ns.some((n) => n.v === 'hat' || n.v === 'open'))).toBe(true);
        expect(bar(3, 0).flat().filter((n) => n.v === 'kick').every((n) => n.vel < 0.6)).toBe(true);
        expect(bar(3, 0).flat().some((n) => n.v === 'snare' || n.v === 'stab')).toBe(false);
    });
    it('goes round Fm, D♭, A♭, E♭, its bass on the root and its stabs and pad on the chord', () => {
        expect([0, 1, 2, 3].map((b) => chordOf(b).root % 12)).toEqual([5, 1, 8, 3]);
        for (let b = 0; b < 8; b++) for (const n of bar(b, 2).flat()) {
            if (n.v === 'stab' || n.v === 'pad') expect(chordOf(b).tones.map((t) => t % 12)).toContain(n.m % 12);
        }
        expect(bar(0, 1).flat().filter((n) => n.v === 'bass').length).toBeGreaterThan(8);
    });
    it('marks the phrases: a riser in the eighth bar, a crash on the first', () => {
        expect(notesAt(7, 0, 1).some((n) => n.v === 'rise')).toBe(true);
        expect(notesAt(8, 0, 1).some((n) => n.v === 'crash')).toBe(true);
        expect(notesAt(3, 0, 1).some((n) => n.v === 'crash' || n.v === 'rise')).toBe(false);
    });
    it('brings the lead in only in the turbo, and is the same every time', () => {
        const lead = (l: number) => [0, 1].flatMap((b) => bar(b, l)).flat().filter((n) => n.v === 'lead');
        expect(lead(1)).toHaveLength(0);
        expect(lead(2).length).toBeGreaterThan(10);
        expect(JSON.stringify(notesAt(5, 7, 2))).toBe(JSON.stringify(notesAt(5, 7, 2)));
        expect(hz(69)).toBe(440);
    });
});

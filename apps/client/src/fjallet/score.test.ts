import { describe, expect, it } from 'vitest';
import { BPM, STEP, chordOf, hz, notesAt } from './score.ts';

describe('the music of Paradisfjället', () => {
    it('keeps time: 128 beats a minute, four on the floor while riding, none in the menu', () => {
        expect(BPM).toBe(128);
        expect(STEP * 16).toBeCloseTo(240 / 128);
        for (let s = 0; s < 16; s++) {
            expect(notesAt(3, s, 1).some((n) => n.v === 'kick')).toBe(s % 4 === 0);
            expect(notesAt(3, s, 0).some((n) => n.v === 'kick')).toBe(false);
        }
    });
    it('goes round Am, F, C, G, its bass and arpeggio on the chord', () => {
        expect([0, 1, 2, 3].map((b) => chordOf(b).root % 12)).toEqual([9, 5, 0, 7]);
        for (let bar = 0; bar < 8; bar++) for (let s = 0; s < 16; s++) for (const n of notesAt(bar, s, 2)) {
            if (n.v === 'arp' || n.v === 'pad') expect(chordOf(bar).tones.map((t) => t % 12)).toContain(n.m % 12);
        }
    });
    it('brings the lead in only in the turbo, and is the same every time', () => {
        const lead = (l: number) => [0, 1].flatMap((b) => Array.from({ length: 16 }, (_, s) => notesAt(b, s, l))).flat().filter((n) => n.v === 'lead');
        expect(lead(1)).toHaveLength(0);
        expect(lead(2).length).toBeGreaterThan(6);
        expect(JSON.stringify(notesAt(5, 7, 2))).toBe(JSON.stringify(notesAt(5, 7, 2)));
        expect(hz(69)).toBe(440);
    });
});

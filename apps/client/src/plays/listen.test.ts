import { describe, expect, it } from 'vitest';
import { PLAY } from '@elmhood/protocol';
import { Listen } from './listen.ts';

describe('a play', () => {
    it('counts once, after the song has been heard long enough', () => {
        const l = new Listen();
        l.start('a-01');
        let told: string[] = [];
        for (let t = 0; t < PLAY.listenS + 20; t += 0.25) { const s = l.hear('a-01', 0.25, 200); if (s) told.push(s); }
        expect(told).toEqual(['a-01']);
        // started again: another play
        l.start('a-01');
        told = [];
        for (let t = 0; t < PLAY.listenS + 1; t += 1) { const s = l.hear('a-01', 1, 200); if (s) told.push(s); }
        expect(told).toEqual(['a-01']);
    });
    it('a song left early is no play; another song starts afresh', () => {
        const l = new Listen();
        const hear = (song: string, s: number, dur: number) => { let told: string | null = null; for (let t = 0; t < s; t++) told ??= l.hear(song, 1, dur); return told; };
        expect(hear('a-01', 20, 200)).toBeNull();
        expect(hear('b-02', 20, 200)).toBeNull();
        expect(hear('b-02', 10, 200)).toBe('b-02');
    });
    it('a jump in time is not hearing, nor a step backwards', () => {
        const l = new Listen();
        expect(l.hear('a-01', 120, 200)).toBeNull();     // counted as at most 5 s
        expect(l.hear('a-01', -3, 200)).toBeNull();
        expect(l.hear('a-01', NaN, 200)).toBeNull();
    });
    it('a short song counts when nearly all of it has been heard', () => {
        const l = new Listen();
        for (let t = 0; t < 17; t++) expect(l.hear('jingle', 1, 20)).toBeNull();
        expect(l.hear('jingle', 1.1, 20)).toBe('jingle');
    });
});

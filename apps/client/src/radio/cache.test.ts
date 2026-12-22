import { describe, expect, it } from 'vitest';
import { clipSrc, plays, hourPlan, type RadioManifest, type RadioPlay } from '@elmhood/protocol';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ahead, catchUp, evict, KEEP, manifestFiles, radioSongs } from './cache.ts';

const clip = (at: number, dur: number, src = `/radio/clips/x/c${at}.0123456789.mp3`): RadioPlay => ({ src, at, dur, kind: 'link' });
const song = (at: number, dur: number): RadioPlay => ({ src: `/radio/songs/s${at}-abcdef0123.mp3`, at, dur, kind: 'song', song: { id: `s${at}`, title: '', artist: '', dur, file: `s${at}-abcdef0123.mp3` } });

describe('clip addresses', () => {
    it('carry the content hash when the manifest has one, the plain name otherwise', () => {
        expect(clipSrc('mockeln', 'ident.01', '0a1b2c3d4e')).toBe('/radio/clips/mockeln/ident.01.0a1b2c3d4e.mp3');
        expect(clipSrc('mockeln', 'ident.01')).toBe('/radio/voice/mockeln/ident.01.mp3');
    });
    it('the committed manifest gives every clip a hashed address, so it is cached for good', () => {
        const m = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/radio/manifest.json'), 'utf8')) as RadioManifest;
        const st = m.stations[0];
        const ps = plays(st, hourPlan(m, st, 493_000), () => null).filter((p) => p.kind !== 'song');
        expect(ps.length).toBeGreaterThan(5);
        for (const p of ps) expect(p.src).toMatch(/^\/radio\/clips\/[a-z]+\/[^/]+\.[0-9a-f]{10}\.mp3$/);
        const files = manifestFiles(m);
        for (const p of ps) expect(files.has(p.src)).toBe(true);
    });
});

describe('ahead', () => {
    it('the item on air and the next two, even beyond the window', () => {
        const list = [clip(0, 10), clip(10_600, 5), clip(60_000, 5), clip(120_000, 5), clip(180_000, 5)];
        expect(ahead(list, 5_000).map((p) => p.at)).toEqual([0, 10_600, 60_000]);
    });
    it('everything within the window, more than two if it is a report of short sentences', () => {
        const list = [0, 2_000, 4_000, 6_000, 8_000, 40_000].map((t) => clip(t, 1.5));
        expect(ahead(list, 500).map((p) => p.at)).toEqual([0, 2_000, 4_000, 6_000, 8_000]);
    });
    it('leaves out what is over, and works on an unsorted list', () => {
        expect(ahead([clip(20_000, 5), clip(0, 5), clip(6_000, 5)], 7_000).map((p) => p.at)).toEqual([6_000, 20_000]);
    });
    it('a song counts as an item: what comes after a long song waits', () => {
        const list = [clip(0, 10), song(10_600, 200), clip(211_000, 5), clip(216_000, 5)];
        expect(ahead(list, 0).map((p) => p.kind)).toEqual(['link', 'song', 'link']);
    });
});

describe('radioSongs', () => {
    it('the song on air and the next one once it is near, nothing beyond', () => {
        const list = [song(0, 200), clip(200_600, 10), song(211_000, 180), song(392_000, 180)];
        expect(radioSongs(list, 10_000)).toEqual(['s0-abcdef0123.mp3', 's211000-abcdef0123.mp3']);
        expect(radioSongs(list, 10_000, 60_000)).toEqual(['s0-abcdef0123.mp3']);
        expect(radioSongs([clip(0, 10), song(400_000, 180)], 0)).toEqual([]);
    });
});

describe('evict', () => {
    it('drops what the manifest no longer plays, but not what is playing', () => {
        const valid = new Set(['/radio/clips/a/x.1111111111.mp3']);
        const paths = ['/radio/clips/a/x.0000000000.mp3', '/radio/clips/a/x.1111111111.mp3', '/radio/clips/a/y.2222222222.mp3'];
        expect(evict(paths, valid, new Set(['/radio/clips/a/y.2222222222.mp3']))).toEqual(['/radio/clips/a/x.0000000000.mp3']);
    });
    it('keeps within the limit, the oldest going first, never one in use', () => {
        const clips = Array.from({ length: KEEP + 2 }, (_, i) => `/radio/clips/a/c${i}.mp3`);
        expect(evict(clips, null, new Set(['/radio/clips/a/c0.mp3']))).toEqual(['/radio/clips/a/c1.mp3', '/radio/clips/a/c2.mp3']);
    });
});

describe('catchUp', () => {
    it('leaves a song alone while the clock wobbles, nudges it when it is off, jumps when far off', () => {
        for (const d of [0.02, -0.1, 0.2, -0.24]) expect(catchUp(d)).toBe(1);
        expect(catchUp(0.3)).toBe(0.97);                // ahead: slower
        expect(catchUp(-0.3)).toBe(1.03);               // behind: faster
        expect(catchUp(2)).toBeNull();
    });
    it('once nudged goes on at one speed until it is in step', () => {
        for (const d of [-1.2, -0.6, -0.2, -0.06]) expect(catchUp(d, true)).toBe(1.03);
        expect(catchUp(-0.04, true)).toBe(1);
    });
    it('changes speed twice at most for one drift, however the clock wobbles', () => {
        let rate = 1, changes = 0, drift = -0.4;
        for (let i = 0; i < 100; i++) {
            const r = catchUp(drift + (i % 2 ? 0.09 : -0.09), rate !== 1)!;
            if (r !== rate) changes++;
            rate = r;
            drift += (rate - 1) * 2;
        }
        expect(changes).toBeLessThanOrEqual(2);
    });
});

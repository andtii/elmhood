import { describe, expect, it } from 'vitest';
import { capFor, DEFAULT_CAP, evict, lean, readKept, stale, wanted, type Kept } from './cachePlan.ts';
import { emptyQueue, playList, playNext } from './queue.ts';

const MB = 1024 * 1024;
const fileOf = (id: string) => `${id}-abc.mp3`;
const none = () => false;

describe('fetching ahead', () => {
    const q = playList(emptyQueue(), 'all', ['a', 'b', 'c', 'd'], 'a');

    it('fetches the next two songs, then the one playing once it has played a while', () => {
        expect(wanted(q, fileOf, none, { lean: false, current: false })).toEqual(['b-abc.mp3', 'c-abc.mp3']);
        expect(wanted(q, fileOf, none, { lean: false, current: true })).toEqual(['b-abc.mp3', 'c-abc.mp3', 'a-abc.mp3']);
    });

    it('takes a queued song first, and leaves out what is kept', () => {
        const qq = playNext(q, 'd');
        expect(wanted(qq, fileOf, (f) => f === 'b-abc.mp3', { lean: false, current: false })).toEqual(['d-abc.mp3']);
    });

    it('only the next song on a lean connection', () => {
        expect(wanted(q, fileOf, none, { lean: true, current: true })).toEqual(['b-abc.mp3']);
        expect(lean({ saveData: true })).toBe(true);
        expect(lean({ effectiveType: '2g' })).toBe(true);
        expect(lean({ effectiveType: '4g' })).toBe(false);
        expect(lean(undefined)).toBe(false);
    });

    it('nothing after the last song unless the list repeats', () => {
        const last = playList(emptyQueue(), 'all', ['a', 'b'], 'b');
        expect(wanted(last, fileOf, none, { lean: false, current: false })).toEqual([]);
        expect(wanted({ ...last, repeat: 'all' }, fileOf, none, { lean: false, current: false })).toEqual(['a-abc.mp3', 'b-abc.mp3']);
    });

    it('skips songs the library has no file for', () => {
        expect(wanted(q, (id) => (id === 'b' ? null : fileOf(id)), none, { lean: false, current: false })).toEqual(['c-abc.mp3']);
    });
});

describe('what is kept', () => {
    const kept: Kept[] = [
        { file: 'old.mp3', bytes: 5 * MB, used: 100 },
        { file: 'mid.mp3', bytes: 5 * MB, used: 200 },
        { file: 'new.mp3', bytes: 5 * MB, used: 300 },
    ];

    it('drops the longest unplayed first, until it fits', () => {
        expect(evict(kept, 15 * MB, new Set())).toEqual([]);
        expect(evict(kept, 15 * MB, new Set(), 4 * MB)).toEqual(['old.mp3']);
        expect(evict(kept, 6 * MB, new Set())).toEqual(['old.mp3', 'mid.mp3']);
    });

    it('never drops the songs playing or coming up', () => {
        expect(evict(kept, 6 * MB, new Set(['old.mp3']))).toEqual(['mid.mp3', 'new.mp3']);
    });

    it('drops files the manifest no longer names', () => {
        expect(stale(kept, new Set(['mid.mp3']))).toEqual(['old.mp3', 'new.mp3']);
    });

    it('takes a fifth of the quota, within bounds', () => {
        expect(capFor(undefined)).toBe(DEFAULT_CAP);
        expect(capFor(1000 * MB)).toBe(200 * MB);
        expect(capFor(10 * MB)).toBe(60 * MB);
        expect(capFor(100_000 * MB)).toBe(500 * MB);
    });

    it('reads back only what looks like an entry', () => {
        expect(readKept([{ file: 'a.mp3', bytes: 10, used: 1 }, { file: 'a.mp3', bytes: 10, used: 2 }, { file: '', bytes: 1, used: 1 }, 'x', null])).toEqual([{ file: 'a.mp3', bytes: 10, used: 1 }]);
        expect(readKept({})).toEqual([]);
    });
});

import { describe, expect, it, vi } from 'vitest';
import { TileLists, type TileList } from './tileLists.ts';

const files = (ids: string[]): TileList<string, string> =>
    Object.fromEntries(ids.map((id) => [id, [async () => id, null]]));

/** A town list that comes when `go()` is called, or fails when `fail()` is. */
function later(ids: string[]) {
    let go = () => {}, fail = (_: Error) => {};
    let asked = 0;
    const load = () => { asked++; return new Promise<{ default: TileList<string, string> }>((res, rej) => { go = () => res({ default: files(ids) }); fail = rej; }); };
    return { load, go: () => go(), fail: (e: Error) => fail(e), asked: () => asked };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('lists of tiles', () => {
    const townOf = (id: string) => (id.startsWith('+40') ? 'lonsboda' : id.startsWith('-37') ? 'osby' : '');

    it("has Älmhult's tiles at once, fetches no town's list for them", () => {
        const osby = later(['-37_-76']);
        const l = new TileLists(files(['+0_+0']), { osby: osby.load }, townOf);
        expect(l.has('+0_+0')).toBe(true);
        expect(l.has('+1_+0')).toBe(false); // in no town: missing, nothing to wait for
        expect(osby.asked()).toBe(0);
    });

    it("a town's tile waits for its town's list, which is fetched once", async () => {
        const osby = later(['-37_-76', '-37_-77']), lb = later(['+40_-62']);
        const l = new TileLists(files(['+0_+0']), { osby: osby.load, lonsboda: lb.load }, townOf);
        const come: string[] = [];
        l.onList = (k) => come.push(k);
        expect(l.has('-37_-76')).toBeUndefined();
        expect(l.has('-37_-99')).toBeUndefined();
        expect(osby.asked()).toBe(1);
        expect(lb.asked()).toBe(0);
        osby.go(); await tick();
        expect(come).toEqual(['osby']);
        expect(l.has('-37_-76')).toBe(true);
        expect(l.has('-37_-99')).toBe(false); // in Osby's box, but no tile there
        expect(osby.asked()).toBe(1);
        expect(await l.files.get('-37_-77')![0]()).toBe('-37_-77');
    });

    it('a list that fails is asked for again later, and meanwhile still waits', async () => {
        const osby = later(['-37_-76']);
        const l = new TileLists(files([]), { osby: osby.load }, townOf);
        const warn = console.warn;
        console.warn = () => {};
        try {
            expect(l.has('-37_-76')).toBeUndefined();
            // (five seconds that nobody has to wait)
            vi.useFakeTimers();
            osby.fail(new Error('offline')); await vi.advanceTimersByTimeAsync(0);
            expect(l.has('-37_-76')).toBeUndefined();
            expect(osby.asked()).toBe(1);
            await vi.advanceTimersByTimeAsync(4900);
            expect(l.has('-37_-76')).toBeUndefined();
            expect(osby.asked()).toBe(1);
            await vi.advanceTimersByTimeAsync(200);
            expect(l.has('-37_-76')).toBeUndefined();
            expect(osby.asked()).toBe(2);
            osby.go(); await vi.advanceTimersByTimeAsync(0);
            expect(l.has('-37_-76')).toBe(true);
        } finally { vi.useRealTimers(); console.warn = warn; }
    });

    it('a town without a list of its own has nothing to wait for', () => {
        const l = new TileLists(files([]), {}, townOf);
        expect(l.has('-37_-76')).toBe(false);
    });
});

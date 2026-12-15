import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installVersionWatch, newVersion, watched } from './watch.ts';

const page = (h: string) => `<html><head><script type="module" crossorigin src="/assets/index-${h}.js"></script></head></html>`;
const failed = () => new TypeError('Failed to fetch dynamically imported module: https://x/assets/building-a.js');
/** A loader that fails `n` times, then gives 'here'. */
const slips = (n: number, e: () => Error = failed) => vi.fn(async () => { if (n-- > 0) throw e(); return 'here'; });
const site = vi.fn();
let day = 0;

beforeEach(() => {
    vi.useFakeTimers({ now: Date.UTC(2026, 0, ++day) });   // a day on: the site may be asked again (once a minute)
    vi.stubGlobal('fetch', site);
    site.mockReset().mockImplementation(async () => new Response(page('ours')));
    vi.spyOn(document.documentElement, 'outerHTML', 'get').mockReturnValue(page('ours'));
    installVersionWatch();
    newVersion.on = false;
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('watched', () => {
    it('a file that fails once is asked for again a second later, and comes', async () => {
        const load = slips(1), got = watched(load)();
        await vi.advanceTimersByTimeAsync(900);
        expect(load).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(200);
        expect(load).toHaveBeenCalledTimes(2);
        expect(await got).toBe('here');
    });

    it('twice: again 4 s after that; three times: the error goes on to the caller', async () => {
        const two = watched(slips(2))();
        await vi.advanceTimersByTimeAsync(5100);
        expect(await two).toBe('here');
        const load = slips(9), out = watched(load)().catch((e: Error) => e.message);
        await vi.advanceTimersByTimeAsync(60_000);
        expect(await out).toMatch(/dynamically imported/);
        expect(load).toHaveBeenCalledTimes(3);
    });

    it('the site is asked for a newer build at the first failure, and when there is one no more is tried', async () => {
        site.mockResolvedValueOnce(new Response(page('newer')));
        const load = slips(9), out = watched(load)().catch(() => 'gave up');
        await vi.advanceTimersByTimeAsync(0);
        expect(newVersion.on).toBe(true);
        await vi.advanceTimersByTimeAsync(1100);
        expect(await out).toBe('gave up');
        expect(load).toHaveBeenCalledTimes(1);
    });

    it('a module that came and broke as it ran is not tried again, nor one whose caller has tries of its own', async () => {
        const broken = slips(9, () => new Error('x is undefined'));
        await expect(watched(broken)()).rejects.toThrow('x is undefined');
        expect(broken).toHaveBeenCalledTimes(1);
        expect(site).not.toHaveBeenCalled();
        const own = slips(9);
        await expect(watched(own, [])()).rejects.toThrow(/dynamically/);
        expect(own).toHaveBeenCalledTimes(1);
    });
});

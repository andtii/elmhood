// A page that died before anybody stood in town, as the next one sees it (trace.ts).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { diedBefore, TRIES, type Start } from './trace.ts';
import { ALIVE, BACK_FOR } from '../net/back.ts';

const NOW = 1_800_000_000_000;
const start = (o: Partial<Start> = {}): Start => ({ from: NOW - 20_000, at: NOW - 2000, tab: 'a', step: 'rutan hämtad', hidden: false, tries: 0, ...o });

describe('the line a page left', () => {
    it('says that it died when it is still there, and how many had in a row', () => {
        expect(diedBefore(start(), NOW, 'a')).toEqual({ died: start(), tries: 1 });
        expect(diedBefore(start({ tries: 1 }), NOW, 'a').tries).toBe(TRIES);
        expect(diedBefore(null, NOW, 'a')).toEqual({ died: null, tries: 0 });
    });
    it('means nothing when it is old, from later than now, or was behind something else', () => {
        for (const o of [{ at: NOW - BACK_FOR - 1 }, { at: NOW + 1000 }, { hidden: true }]) expect(diedBefore(start(o), NOW, 'a').died).toBeNull();
    });
    it('of another tab counts only when that one no longer writes', () => {
        expect(diedBefore(start({ at: NOW - ALIVE + 1000 }), NOW, 'b').died).toBeNull();
        expect(diedBefore(start({ at: NOW - ALIVE - 1000 }), NOW, 'b').died).not.toBeNull();
    });
});

describe('a page', () => {
    /** Opens a page in this tab: the modules anew, as index.html's own script leaves them. */
    const open = async (own = false) => {
        vi.resetModules();
        (window as { __elmhoodStart?: string }).__elmhoodStart = own ? 'own' : undefined;
        return { trace: await import('./trace.ts'), device: await import('../device.ts'), times: await import('./times.ts') };
    };
    const line = () => JSON.parse(localStorage.getItem('elmhood:start') ?? 'null') as Start | null;
    beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

    it('writes how far it has come, and takes the line away once one stands in town', async () => {
        const { trace, times, device } = await open();
        expect([trace.before.died, trace.lightest, device.LITEST]).toEqual([null, false, false]);
        expect(line()!.step).toBe('sidans skript');
        times.reached('title'); times.pressed(); times.reached('data');
        expect(line()!.step).toBe('rutan hämtad');
        times.reached('stands');
        expect(line()).toBeNull();
        times.reached('shaders');
        expect(line()).toBeNull();
    });
    it('that is left as pages are leaves no line', async () => {
        await open();
        window.dispatchEvent(new Event('pagehide'));
        expect(line()).toBeNull();
    });
    it('after one that died gets the lightest picture, also when it is loaded again in the same tab', async () => {
        (await open()).times.reached('title');
        const next = await open();
        expect(next.trace.before).toMatchObject({ tries: 1, died: { step: 'titeln' } });
        expect([next.trace.lightest, next.device.LITEST, next.device.TOUCH]).toEqual([true, true, false]);
        expect(line()!.tries).toBe(1);
        window.dispatchEvent(new Event('pagehide'));
        expect((await open()).device.LITEST).toBe(true);
        next.trace.usualPicture(); window.dispatchEvent(new Event('pagehide'));
        expect((await open()).device.LITEST).toBe(false);
    });
    it('knows its own first line, which index.html wrote', async () => {
        localStorage.setItem('elmhood:start', JSON.stringify(start({ from: Date.now(), at: Date.now(), tab: '', step: 'sidan' })));
        expect((await open(true)).trace.before.died).toBeNull();
    });
    it('whose title has stood a minute is not starting any more, until Spela', async () => {
        vi.useFakeTimers();
        const { times } = await open();
        times.reached('title');
        vi.advanceTimersByTime(61_000);
        expect(line()).toBeNull();
        times.pressed();
        expect(line()!.step).toBe('Spela');
        vi.useRealTimers();
    });
    it('writes no more when one stands in town, nor when the page is gone from under it', async () => {
        vi.useFakeTimers();
        const { times, trace } = await open();
        vi.advanceTimersByTime(6000);
        expect(line()!.at).toBeGreaterThan(0);
        trace.started();
        expect(vi.getTimerCount()).toBe(0);
        times.reached('title');
        const kept = globalThis.document;
        vi.stubGlobal('document', undefined);
        expect(() => vi.advanceTimersByTime(6000)).not.toThrow();
        vi.stubGlobal('document', kept);
        vi.unstubAllGlobals(); vi.useRealTimers();
    });
});

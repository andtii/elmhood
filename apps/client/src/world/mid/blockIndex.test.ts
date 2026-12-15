import { afterEach, describe, expect, it, vi } from 'vitest';
import { blockIndex } from './blockIndex.ts';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const answers = (list: (Response | Error)[]) => {
    const f = vi.fn(async () => { const a = list.shift()!; if (a instanceof Error) throw a; return a; });
    vi.stubGlobal('fetch', f); vi.spyOn(console, 'warn').mockImplementation(() => {});
    return f;
};

describe('the blocks\' index', () => {
    it('is asked for until it comes: no network, a server error and half an answer are not "no blocks"', async () => {
        const f = answers([new TypeError('Load failed'), new Response('', { status: 503 }), new Response('{"blo'), new Response('{"blocks":["f0_0"],"hash":"h"}')]), waits: number[] = [];
        expect(await blockIndex('/far/index.json', () => false, async (ms) => { waits.push(ms); })).toEqual({ blocks: ['f0_0'], hash: 'h' });
        expect(f).toHaveBeenCalledTimes(4);
        expect(waits).toEqual([2000, 4000, 8000]);
    });
    it('a build without any (404) has none', async () => {
        answers([new Response('', { status: 404 })]);
        expect(await blockIndex('/far/index.json', () => false)).toEqual({ blocks: [] });
    });
    it('stops once nobody wants it', async () => {
        const f = answers([new TypeError('Load failed'), new TypeError('Load failed')]);
        let gone = false;
        expect(await blockIndex('/far/index.json', () => gone, async () => { gone = true; })).toBeNull();
        expect(f).toHaveBeenCalledTimes(1);
    });
});

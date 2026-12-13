// The light worker's far blocks: a block beyond the region has no lakes; a failed fetch isn't kept.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { lakeWindow } from './lightJob.ts';

const file = (k: string) => readFileSync(resolve(process.cwd(), '../../town/far', `f${k}.bin`));
const NONE = (w: Float32Array) => w.every((v) => Number.isNaN(v));

describe('the far blocks\' lakes in the light worker', () => {
    afterEach(() => { vi.unstubAllGlobals(); });

    it('asks again for a block whose fetch failed; a block that isn\'t there (the site\'s page) has none', async () => {
        let down = true;
        const fetched: string[] = [];
        vi.stubGlobal('fetch', async (url: string) => {
            const k = url.match(/f(-?\d+_-?\d+)\.bin/)![1]!;
            fetched.push(k);
            if (k !== '0_0') return new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } });
            if (down) throw new TypeError('network');
            return new Response(file(k), { headers: { 'content-type': 'application/octet-stream' } });
        });
        // (tile +0_+7: in block 0_0, near Möckeln)
        const url = 'http://localhost/far/f0_0.bin?v=t';
        await expect(lakeWindow(url, 0, 7)).rejects.toThrow('network');
        down = false;
        const w = await lakeWindow(url, 0, 7);
        expect(NONE(w)).toBe(false);
        expect(fetched.filter((k) => k === '0_0').length).toBe(2);
        // at the region's edge the window reaches a block that isn't there: kept as none, not asked again
        const edge = await lakeWindow(url, 0, 0), again = await lakeWindow(url, 0, 0);
        expect(edge.length).toBe(again.length);
        const missing = fetched.filter((k) => k !== '0_0');
        await lakeWindow(url, 0, 0);
        expect(fetched.filter((k) => k !== '0_0')).toEqual(missing);
    });
});

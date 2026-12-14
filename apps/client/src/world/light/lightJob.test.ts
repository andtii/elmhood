// The light worker's far blocks: a block beyond the region has no lakes; a failed fetch isn't kept.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { lakeWindow, workLakes } from './lightJob.ts';
import lakes from '../../../../../town/lakes.gen.json';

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

    it('works out a town tile\'s ground with its lakes: lower than it was, and only there', async () => {
        vi.stubGlobal('fetch', async (url: string) => new Response(file(url.match(/f(-?\d+_-?\d+)\.bin/)![1]!), { headers: { 'content-type': 'application/octet-stream' } }));
        const t = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/tiles/+0_+7/tile.gen.json'), 'utf8'));
        const got = await workLakes({ url: 'http://localhost/far/f0_0.bin', tx: 0, ty: 7, tile: { ...t, areas: t.areas.filter((a: { kind: string }) => a.kind === 'water') }, levels: (lakes as { tiles: Record<string, (number | null)[]> }).tiles['+0_+7']!, hand: [] });
        const before: number[] = t.terrain[0].heights, h = got!.heights;
        // the shore band: near a lake, with its level
        expect(got!.shore.length).toBe(before.length * 2);
        expect(got!.shore.some((v, k) => k % 2 === 1 && v === 1)).toBe(true);
        expect(h.length).toBe(before.length);
        expect(h.some((v, k) => v < before[k]! - 0.5)).toBe(true);
        expect(h.every((v, k) => v <= before[k]! + 1e-4)).toBe(true);
    });
});

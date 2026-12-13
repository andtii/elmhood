// A town tile whose lake field is late: made as it is, then told, and made with its lakes the next time.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { windowOf } from './farFiles.ts';

const asked: { tx: number; ty: number; done: (w: Float32Array) => void; failed: (e: Error) => void }[] = [];
vi.mock('../light/lightWorker.ts', () => ({
    lakeField: (_url: string, tx: number, ty: number) => new Promise<Float32Array>((done, failed) => asked.push({ tx, ty, done, failed })),
}));
const { lateLakes, LATE_MS, WAIT_MS, withLakes, lakesOfTile } = await import('./townWater.ts');
const { light } = await import('../light/state.ts');

const ID = '+0_+7', TX = 0, TY = 7;
const tile = () => JSON.parse(readFileSync(resolve(process.cwd(), '../../town/tiles', ID, 'tile.gen.json'), 'utf8')) as GenTile;
const lowered = (a: GenTile, b: GenTile) => a.terrain[0]!.heights.some((h, k) => h !== b.terrain[0]!.heights[k]);

describe('a town tile and its lake field', () => {
    afterEach(() => { vi.useRealTimers(); asked.length = 0; lateLakes.fn = null; light.farVersion = ''; });

    it('made as it is when the field is late, told when it comes, and lowered when made again', async () => {
        const win = await windowOf(TX, TY);
        vi.useFakeTimers();
        light.farVersion = 'test';
        const told: string[] = [];
        lateLakes.fn = (id) => told.push(id);
        const t = tile();
        const first = withLakes(t, TX, TY, undefined);
        await vi.advanceTimersByTimeAsync(WAIT_MS + 10);
        expect(await first).toBe(t);                 // as it is
        expect(lakesOfTile(ID)).toBeUndefined();     // and no water answers over its unlowered ground
        expect(told).toEqual([]);
        asked[0]!.done(win);                         // the field comes late
        await vi.advanceTimersByTimeAsync(0);
        expect(told).toEqual([ID]);
        const again = withLakes(t, TX, TY, undefined);
        await vi.advanceTimersByTimeAsync(0);
        asked[1]!.done(win);
        const wet = await again;
        expect(lowered(wet, t)).toBe(true);
        expect(lakesOfTile(ID)?.length).toBeGreaterThan(0);
    });

    it('asks again after a failure; a tile made without its lakes forgets those it had', async () => {
        const win = await windowOf(TX, TY);
        vi.useFakeTimers();
        light.farVersion = 'test';
        const t = tile();
        // with its lakes
        const wet = withLakes(t, TX, TY, undefined);
        await vi.advanceTimersByTimeAsync(0);
        asked[0]!.done(win);
        expect(lowered(await wet, t)).toBe(true);
        expect(lakesOfTile(ID)?.length).toBeGreaterThan(0);
        // made again, its field failing: as it is, nothing of its lakes left
        const told: string[] = [];
        lateLakes.fn = (id) => told.push(id);
        const dry = withLakes(t, TX, TY, undefined);
        await vi.advanceTimersByTimeAsync(0);
        asked[1]!.failed(new Error('network'));
        await vi.advanceTimersByTimeAsync(WAIT_MS + 10);
        expect(await dry).toBe(t);
        expect(lakesOfTile(ID)).toBeUndefined();
        // and asked again, then told
        await vi.advanceTimersByTimeAsync(2000);
        expect(asked.length).toBe(3);
        asked[2]!.done(win);
        await vi.advanceTimersByTimeAsync(0);
        expect(told).toEqual([ID]);
        expect(LATE_MS).toBeGreaterThan(WAIT_MS);
    });
});

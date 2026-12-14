// A town tile whose lake field is late: made as it is, then told, and made with its lakes the next time.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { windowOf } from './farFiles.ts';
import { cellCorner, lakesOf } from '../light/lightWork.ts';
import { lakeGround, type LakeTile } from './townLakes.ts';

type Job = { tx: number; ty: number; tile: LakeTile; levels: (number | null)[]; hand: [number, number][][] };
const asked: { job: Job; done: (h: { heights: Float32Array; shore: Float32Array } | null) => void; failed: (e: Error) => void }[] = [];
vi.mock('../light/lightWorker.ts', () => ({
    lakeHeights: (job: Job) => new Promise<{ heights: Float32Array; shore: Float32Array } | null>((done, failed) => asked.push({ job, done, failed })),
}));
/** What the light worker answers (lightJob.ts workLakes), from the committed far blocks. */
async function answer(k: number) {
    const { job, done } = asked[k]!, c = cellCorner(job.tx, job.ty);
    done(lakeGround(job.tile, job.levels, lakesOf(null, null, c.x, c.z, await windowOf(job.tx, job.ty)).at, job.hand) ?? null);
}
const { lateLakes, LATE_MS, WAIT_MS, withLakes, lakesOfTile } = await import('./townWater.ts');
const { light } = await import('../light/state.ts');

const ID = '+0_+7', TX = 0, TY = 7;
const tile = () => JSON.parse(readFileSync(resolve(process.cwd(), '../../town/tiles', ID, 'tile.gen.json'), 'utf8')) as GenTile;
const lowered = (a: GenTile, b: GenTile) => a.terrain[0]!.heights.some((h, k) => h !== b.terrain[0]!.heights[k]);

describe('a town tile and its lake field', () => {
    afterEach(() => { vi.useRealTimers(); asked.length = 0; lateLakes.fn = null; light.farVersion = ''; });

    it('made as it is when its lakes are late, told when it comes, and lowered when made again', async () => {
        await windowOf(TX, TY);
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
        await answer(0);                             // the field comes late
        await vi.advanceTimersByTimeAsync(0);
        expect(told).toEqual([ID]);
        const again = withLakes(t, TX, TY, undefined);
        await vi.advanceTimersByTimeAsync(0);
        await answer(1);
        const wet = await again;
        expect(lowered(wet, t)).toBe(true);
        expect(lakesOfTile(ID)?.length).toBeGreaterThan(0);
    });

    it('asks again after a failure; a tile made without its lakes forgets those it had', async () => {
        await windowOf(TX, TY);
        vi.useFakeTimers();
        light.farVersion = 'test';
        const t = tile();
        // with its lakes
        const wet = withLakes(t, TX, TY, undefined);
        await vi.advanceTimersByTimeAsync(0);
        await answer(0);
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
        await answer(2);
        await vi.advanceTimersByTimeAsync(0);
        expect(told).toEqual([ID]);
        expect(LATE_MS).toBeGreaterThan(WAIT_MS);
    });
});

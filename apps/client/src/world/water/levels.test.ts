import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decodeMid } from '../mid/format.ts';
import { blockHeight, isLake, pngIndices } from '../light/lightWork.ts';
import { LakeLevels, pixelOf } from './levels.ts';

const root = resolve(process.cwd(), '../..');
const levels = new LakeLevels(async (bx, by) => {
    const f = resolve(root, `town/far/f${bx}_${by}.bin`);
    if (!existsSync(f)) return null;
    const b = decodeMid(new Uint8Array(readFileSync(f)));
    return { b, classes: (await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)))).px };
}, (blk, x, z) => isLake(blk.b, blk.classes, x, z), (blk, x, z) => blockHeight(blk.b, x, z));

describe('one level for each lake', () => {
    it('Möckeln has one level from end to end, land has none', async () => {
        const a = await levels.level(...pixelOf(1000, -3400)), b = await levels.level(...pixelOf(1100, -3800)), c = await levels.level(...pixelOf(-200, -3600));
        expect(Number.isNaN(a)).toBe(false);
        expect(b).toBe(a);
        expect(c).toBe(a);
        expect(Number.isNaN(await levels.level(...pixelOf(2495, -5485)))).toBe(true);
        console.log('Möckeln', a, 'm');
    }, 60_000);
});

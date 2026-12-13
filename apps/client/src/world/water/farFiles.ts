// For the tests: the committed far blocks' lakes, read from town/far (node only).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decodeMid } from '../mid/format.ts';
import { pngIndices } from '../light/lightWork.ts';
import { blockWater } from './levels.ts';

const root = resolve(process.cwd(), '../..');
export const cache = new Map<string, Float32Array | null>();
export async function waterOf(bx: number, by: number): Promise<Float32Array | null> {
    const k = `${bx}_${by}`;
    if (!cache.has(k)) {
        const f = resolve(root, `town/far/f${k}.bin`);
        if (!existsSync(f)) cache.set(k, null);
        else {
            const b = decodeMid(new Uint8Array(readFileSync(f)));
            cache.set(k, blockWater(b, (await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)))).px, bx, by));
        }
    }
    return cache.get(k)!;
}


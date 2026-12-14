// For the tests and the pipeline: the committed far blocks' lakes, read from town/far (node only, run from a
// workspace package's folder: the repository is two up).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decodeMid } from '../mid/format.ts';
import { cellCorner, LAKE_MARGIN, LAKE_N, pngIndices } from '../light/lightWork.ts';
import { blockWaterOf, levelAt, PIX, type Levels } from './lakeLevels.ts';

const root = resolve(process.cwd(), '../..');
let levels: Levels | null = null;
const LEVELS = () => (levels ??= (JSON.parse(readFileSync(resolve(root, 'town/lakes.gen.json'), 'utf8')) as { blocks: Levels }).blocks);
export const cache = new Map<string, Float32Array | null>();
export async function waterOf(bx: number, by: number): Promise<Float32Array | null> {
    const k = `${bx}_${by}`;
    if (!cache.has(k)) {
        const f = resolve(root, `town/far/f${k}.bin`);
        if (!existsSync(f)) cache.set(k, null);
        else {
            const b = decodeMid(new Uint8Array(readFileSync(f)));
            cache.set(k, blockWaterOf(LEVELS(), b, (await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)))).px, bx, by));
        }
    }
    return cache.get(k)!;
}


/** The lake field's window over tile (tx, ty), as the light worker gives it (lightJob.ts lakeWindow). */
export async function windowOf(tx: number, ty: number): Promise<Float32Array> {
    const c = cellCorner(tx, ty), M = LAKE_MARGIN, W = LAKE_N + 2 * M, win = new Float32Array(W * W);
    for (const [x, z] of [[c.x - M * PIX, c.z - M * PIX], [c.x + 250 + M * PIX, c.z - M * PIX], [c.x - M * PIX, c.z + 250 + M * PIX], [c.x + 250 + M * PIX, c.z + 250 + M * PIX]] as const) await waterOf(Math.floor(x / 5000), Math.floor(-z / 5000));
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) win[j * W + i] = levelAt(c.x + (i - M + 0.5) * PIX, c.z + (j - M + 0.5) * PIX, (bx, by) => cache.get(`${bx}_${by}`) ?? null);
    return win;
}

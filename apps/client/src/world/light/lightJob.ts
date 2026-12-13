// A light cell made from its far block: fetched once a block (the same file the far layer draws, from
// the browser's cache when it has it), decoded, its land picture read back to classes; then cells.
// Runs in the light worker (light.worker.ts), or on the spot where there is none (lightWorker.ts).
import { decodeMid, type MidBlock } from '../mid/format.ts';
import { blockHeight, cellCorner, isLake, LAKE_MARGIN, LAKE_N, lightCell, pngIndices, type EdgeColours, type Edges, type LightCell } from './lightWork.ts';
import { LakeLevels, PIX, pixelOf } from '../water/levels.ts';

export type LightJob = { url: string; tx: number; ty: number; rails: Float32Array; edges?: Edges; colours?: EdgeColours };

/** Far blocks decoded, by url: a few, the ones a ride or a walk is in. */
const blocks = new Map<string, Promise<{ b: MidBlock; classes: Uint8Array }>>();
const KEEP = 4;

async function inflate(z: Uint8Array): Promise<Uint8Array> {
    const s = new Blob([z as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Uint8Array(await new Response(s).arrayBuffer());
}

function blockOf(url: string) {
    let p = blocks.get(url);
    if (p) { blocks.delete(url); blocks.set(url, p); return p; }
    p = fetch(url).then(async (r) => {
        if (!r.ok) throw new Error(`${url}: ${r.status}`);
        const b = decodeMid(new Uint8Array(await r.arrayBuffer()));
        return { b, classes: (await pngIndices(b.png, inflate)).px };
    });
    p.catch(() => blocks.delete(url));
    blocks.set(url, p);
    while (blocks.size > KEEP) blocks.delete(blocks.keys().next().value!);
    return p;
}

/** Each lake's one level (water/levels.ts), the far blocks it reaches fetched as for the cells. */
let lakes: LakeLevels | null = null;
function lakeLevels(url: string): LakeLevels {
    if (lakes) return lakes;
    // the other blocks' files are named as the cell's, by their place
    const named = (bx: number, by: number) => url.replace(/f-?\d+_-?\d+\.bin/, `f${bx}_${by}.bin`);
    lakes = new LakeLevels((bx, by) => blockOf(named(bx, by)).catch(() => null), (blk, x, z) => isLake(blk.b, blk.classes, x, z), (blk, x, z) => blockHeight(blk.b, x, z));
    return lakes;
}

export async function workLight({ url, tx, ty, rails, edges, colours }: LightJob): Promise<LightCell> {
    const { b, classes } = await blockOf(url);
    // the levels of the lakes in and round the cell, one per lake
    const c = cellCorner(tx, ty), M = LAKE_MARGIN, W = LAKE_N + 2 * M, win = new Float32Array(W * W), levels = lakeLevels(url);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
        const [gx, gz] = pixelOf(c.x + (i - M + 0.5) * PIX, c.z + (j - M + 0.5) * PIX);
        win[j * W + i] = await levels.level(gx, gz);
    }
    return lightCell(b, classes, tx, ty, rails, edges, colours, win);
}

export const buffersOfLight = (c: LightCell): Transferable[] => [c.heights.buffer, c.colour.buffer, c.trees.buffer, c.normals.buffer, c.lake.buffer, c.water.buffer];

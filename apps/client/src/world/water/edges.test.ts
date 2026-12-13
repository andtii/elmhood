// On the real data: light cells on Möckeln, side by side, meet in the same ground and the same water.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decodeMid } from '../mid/format.ts';
import { cellCorner, LAKE_MARGIN, LAKE_N, LIGHT_N, lightCell, pngIndices, railsNear } from '../light/lightWork.ts';
import { levelAt, PIX } from './levels.ts';
import { waterOf } from './farFiles.ts';

const root = resolve(process.cwd(), '../..');
const line = JSON.parse(readFileSync(resolve(root, 'town/line.gen.json'), 'utf8')) as { edges: { pts: [number, number, number][] }[] };
const blocks = new Map<string, Promise<{ b: ReturnType<typeof decodeMid>; classes: Uint8Array } | null>>();
const block = (bx: number, by: number) => {
    const k = `${bx}_${by}`;
    if (!blocks.has(k)) blocks.set(k, (async () => {
        const f = resolve(root, `town/far/f${k}.bin`);
        if (!existsSync(f)) return null;
        const b = decodeMid(new Uint8Array(readFileSync(f)));
        return { b, classes: (await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)))).px };
    })());
    return blocks.get(k)!;
};

async function cell(tx: number, ty: number) {
    const c = cellCorner(tx, ty), M = LAKE_MARGIN, W = LAKE_N + 2 * M, win = new Float32Array(W * W);
    const got = new Map<string, Float32Array | null>();
    for (const bx of [-1, 0, 1]) for (const by of [-1, 0, 1]) got.set(`${bx}_${by}`, await waterOf(bx, by));
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) win[j * W + i] = levelAt(c.x + (i - M + 0.5) * PIX, c.z + (j - M + 0.5) * PIX, (bx, by) => got.get(`${bx}_${by}`) ?? null);
    const blk = (await block(Math.floor((c.x + 1) / 5000), Math.floor(-(c.z + 1) / 5000)))!;
    return lightCell(blk.b, blk.classes, tx, ty, railsNear(line.edges, tx, ty), {}, {}, win);
}

describe('lakes at the edges between cells', () => {
    it('cells on Möckeln north of Älmhult: the same ground and the same water where they meet', async () => {
        let pairs = 0, wet = 0;
        for (const ty of [13, 14, 15]) for (const tx of [0, 1, 2, 3, 4]) {
            const a = await cell(tx, ty), e = await cell(tx + 1, ty), n = await cell(tx, ty + 1);
            for (let t = 0; t < LIGHT_N; t++) {
                expect(a.heights[t * LIGHT_N + LIGHT_N - 1]).toBeCloseTo(e.heights[t * LIGHT_N]!, 3);
                expect(a.heights[t]).toBeCloseTo(n.heights[(LIGHT_N - 1) * LIGHT_N + t]!, 3);
            }
            // the water at the last pixel of a and the first of e, along their edge: one level wherever both have water
            for (let t = 0; t < LAKE_N; t++) {
                const wa = a.water[t * LAKE_N + LAKE_N - 1]!, we = e.water[t * LAKE_N]!;
                if (!Number.isNaN(wa) && !Number.isNaN(we)) { wet++; expect(wa).toBe(we); }
            }
            pairs += 2;
        }
        expect(wet).toBeGreaterThan(10);
        console.log(`${pairs} shared edges, ${wet} pixels of water along them`);
    }, 120_000);
});

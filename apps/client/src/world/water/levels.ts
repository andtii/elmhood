// Each lake's one level, as the pipeline worked it out (tools/pipeline/src/build-lakes.ts → town/lakes.gen.json):
// a far block's lakes are labelled here as there (blockLakes.ts) and their level looked up by name, so a lake's
// water has one level wherever it is drawn. Lakes with no clear level aren't in the file: no water there.
import lakesFile from '../../../../../town/lakes.gen.json';
import type { MidBlock } from '../mid/format.ts';
import { isLake } from '../light/lightWork.ts';
import { blockLakes } from './blockLakes.ts';

/** Metres a pixel of the far blocks' land picture; their size; pixels per side. */
export const PIX = 10, BLOCK = 5000, PER = BLOCK / PIX;

const LEVELS = (lakesFile as { blocks: Record<string, Record<string, number>> }).blocks;

/** For each pixel of far block (bx, by), its lake's level, NaN where none. */
export function blockWater(b: MidBlock, classes: Uint8Array, bx: number, by: number): Float32Array {
    const x0 = bx * BLOCK, z0 = -(by + 1) * BLOCK, mask = new Uint8Array(PER * PER), out = new Float32Array(PER * PER).fill(NaN);
    const known = LEVELS[`${bx}_${by}`];
    if (!known) return out;
    for (let j = 0; j < PER; j++) for (let i = 0; i < PER; i++) mask[j * PER + i] = isLake(b, classes, x0 + (i + 0.5) * PIX, z0 + (j + 0.5) * PIX) ? 1 : 0;
    const { lake } = blockLakes(mask, PER, PIX);
    for (let k = 0; k < PER * PER; k++) { const l = lake[k]! >= 0 ? known[lake[k]!] : undefined; if (l !== undefined) out[k] = l; }
    return out;
}

/** The level at the 10 m pixel round (x, z) from `water(bx, by)` (a block's blockWater, or null: none). */
export function levelAt(x: number, z: number, water: (bx: number, by: number) => Float32Array | null): number {
    const bx = Math.floor(x / BLOCK), by = Math.floor(-z / BLOCK), w = water(bx, by);
    if (!w) return NaN;
    const i = Math.floor((x - bx * BLOCK) / PIX), j = Math.floor((z + (by + 1) * BLOCK) / PIX);
    return i < 0 || j < 0 || i >= PER || j >= PER ? NaN : w[j * PER + i]!;
}

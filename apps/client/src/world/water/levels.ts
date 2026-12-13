// One level for each lake: a lake is a connected stretch of lake pixels of the far blocks (10 m, `isLake`),
// followed across the blocks' edges, and its level is the median of the terrain model over all of it,
// to the centimetre. Every cell of light ground and every town tile asks the same, so a lake's water has one
// level wherever it is drawn: no step at any edge. Worked out once per lake (in the light worker), the blocks
// it reaches loaded as the search reaches them.
import type { MidBlock } from '../mid/format.ts';

/** Metres a pixel of the far blocks' land picture; their size. */
export const PIX = 10, BLOCK = 5000, PER = BLOCK / PIX;

export type LakeBlock = { b: MidBlock; classes: Uint8Array };

/** The pixel (gx, gz) of the whole region's 10 m grid that (x, z) lies in; its middle. */
export const pixelOf = (x: number, z: number): [number, number] => [Math.floor(x / PIX), Math.floor(z / PIX)];
export const middleOf = (gx: number, gz: number): [number, number] => [(gx + 0.5) * PIX, (gz + 0.5) * PIX];
/** The far block (bx, by) a pixel lies in (tile ids' convention: by grows north). */
export const blockOfPixel = (gx: number, gz: number): [number, number] => { const [x, z] = middleOf(gx, gz); return [Math.floor(x / BLOCK), Math.floor(-z / BLOCK)]; };

export class LakeLevels {
    /** per block: for each of its pixels 0 not looked at, -1 not a lake, k > 0 lake k */
    private ids = new Map<string, Int32Array>();
    private blocks = new Map<string, Promise<LakeBlock | null>>();
    private levels: number[] = [NaN];

    /** `load`: a far block, or null where there is none; `isLake`: the lake rule at a world point in a block;
     *  `height`: the terrain model there. */
    constructor(
        private load: (bx: number, by: number) => Promise<LakeBlock | null>,
        private isLake: (blk: LakeBlock, x: number, z: number) => boolean,
        private height: (blk: LakeBlock, x: number, z: number) => number,
    ) {}

    private async idsOf(bx: number, by: number): Promise<{ ids: Int32Array; blk: LakeBlock | null }> {
        const k = `${bx}_${by}`;
        let p = this.blocks.get(k);
        if (!p) this.blocks.set(k, p = this.load(bx, by).catch(() => null));
        const blk = await p;
        let ids = this.ids.get(k);
        if (!ids) { ids = new Int32Array(PER * PER); if (!blk) ids.fill(-1); this.ids.set(k, ids); }
        return { ids, blk };
    }

    /** The index of pixel (gx, gz) in its block's arrays. */
    private static index(gx: number, gz: number, bx: number, by: number): number {
        return (gz - Math.floor(-(by + 1) * BLOCK / PIX)) * PER + (gx - bx * PER);
    }

    /** The level of the lake pixel (gx, gz) lies in, or NaN when it isn't a lake. */
    async level(gx: number, gz: number): Promise<number> {
        const [bx, by] = blockOfPixel(gx, gz);
        const { ids, blk } = await this.idsOf(bx, by), i = LakeLevels.index(gx, gz, bx, by);
        if (ids[i] === 0) {
            const [x, z] = middleOf(gx, gz);
            if (!blk || !this.isLake(blk, x, z)) { ids[i] = -1; return NaN; }
            await this.fill(gx, gz);
        }
        return ids[i]! > 0 ? this.levels[ids[i]!]! : NaN;
    }

    /** Marks the lake that (gx, gz) is in, and sets its level. */
    private async fill(gx: number, gz: number) {
        const id = this.levels.length;
        this.levels.push(NaN);
        const heights: number[] = [];
        const stack: [number, number][] = [[gx, gz]];
        while (stack.length) {
            const [px, pz] = stack.pop()!;
            const [bx, by] = blockOfPixel(px, pz);
            const { ids, blk } = await this.idsOf(bx, by), i = LakeLevels.index(px, pz, bx, by);
            if (ids[i] !== 0) continue;
            const [x, z] = middleOf(px, pz);
            if (!blk || !this.isLake(blk, x, z)) { ids[i] = -1; continue; }
            ids[i] = id;
            heights.push(this.height(blk, x, z));
            stack.push([px + 1, pz], [px - 1, pz], [px, pz + 1], [px, pz - 1]);
        }
        heights.sort((a, b) => a - b);
        this.levels[id] = Math.round(heights[heights.length >> 1]! * 100) / 100;
    }
}

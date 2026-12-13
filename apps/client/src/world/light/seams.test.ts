// Every edge where a light cell meets a full tile, from the tiles in town/tiles and the region's far blocks
// (no list of towns: a new town's tiles are in it as soon as they are): the cell takes the tile's own edge,
// so the two grounds meet with no step anywhere along it.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { parseTileId, tileId } from '@elmhood/protocol';
import { decodeMid, type MidBlock } from '../mid/format.ts';
import { cellCorner, LIGHT, LIGHT_N, LIGHT_STEP, lightCell, pngIndices, railsNear, tileEdges } from './lightWork.ts';

const root = resolve(process.cwd(), '../..');
const region = JSON.parse(readFileSync(resolve(root, 'town/region.json'), 'utf8')) as { minX: number; maxX: number; minZ: number; maxZ: number };
const line = JSON.parse(readFileSync(resolve(root, 'town/line.gen.json'), 'utf8')) as { edges: { pts: [number, number, number][] }[] };
const tiles = new Set(readdirSync(resolve(root, 'town/tiles')).filter((d) => existsSync(resolve(root, 'town/tiles', d, 'tile.gen.json'))));
const blocks = new Map<string, { b: MidBlock; px: Uint8Array } | null>();
async function blockAt(tx: number, ty: number) {
    const c = cellCorner(tx, ty), bx = Math.floor((c.x + 1) / 5000), by = Math.floor(-(c.z + 1) / 5000), k = `${bx}_${by}`;
    if (!blocks.has(k)) {
        const f = resolve(root, `town/far/f${k}.bin`);
        if (!existsSync(f)) blocks.set(k, null);
        else { const b = decodeMid(new Uint8Array(readFileSync(f))); blocks.set(k, { b, px: (await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)))).px }); }
    }
    return blocks.get(k)!;
}
const grids = new Map<string, { n: number; step: number; heights: number[] }>();
const grid = (tx: number, ty: number) => {
    const id = tileId(tx, ty);
    if (!tiles.has(id)) return undefined;
    if (!grids.has(id)) grids.set(id, (JSON.parse(readFileSync(resolve(root, 'town/tiles', id, 'tile.gen.json'), 'utf8')) as { terrain: { n: number; step: number; heights: number[] }[] }).terrain[0]!);
    return grids.get(id);
};

describe('seams between the light ground and the towns\' tiles', () => {
    it('every light cell beside a tile takes its edge: no step along any of them', async () => {
        // the cells a light cell would be made in: beside a tile, no tile of their own, in the region, with a far block
        const cells = new Set<string>();
        for (const id of tiles) {
            const { tx, ty } = parseTileId(id);
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nid = tileId(tx + dx, ty + dy), c = cellCorner(tx + dx, ty + dy);
                if (tiles.has(nid) || c.x < region.minX || c.x + LIGHT > region.maxX || c.z < region.minZ || c.z + LIGHT > region.maxZ) continue;
                cells.add(nid);
            }
        }
        let edges = 0, worst = 0;
        for (const id of cells) {
            const { tx, ty } = parseTileId(id), blk = await blockAt(tx, ty);
            if (!blk) continue;
            const e = tileEdges(tx, ty, grid);
            const cell = lightCell(blk.b, blk.px, tx, ty, railsNear(line.edges, tx, ty), e);
            const n = LIGHT_N, h = cell.heights;
            const pairs: [Float32Array | undefined, (t: number) => number][] = [[e.n, (t) => t], [e.s, (t) => (n - 1) * n + t], [e.w, (t) => t * n], [e.e, (t) => t * n + n - 1]];
            for (const [edge, at] of pairs) {
                if (!edge) continue;
                edges++;
                // the same vertices on both sides, and both grounds straight between them (the same step, LIGHT_STEP)
                for (let t = 0; t < n; t++) worst = Math.max(worst, Math.abs(h[at(t)]! - edge[t]!));
            }
        }
        expect(grid(0, 0)!.step).toBe(LIGHT_STEP);
        expect(edges).toBeGreaterThan(50);
        expect(worst).toBeLessThan(0.03);
        console.log(`${edges} edges between light cells and tiles, the largest step ${(worst * 100).toFixed(2)} cm`);
    }, 120_000);
});

// The flocks on the real lakes between the towns: in the lake itself, off its shore and its reeds, and in no brook.
import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { parseTileId, tileId } from '@elmhood/protocol';
import { sampleGrid } from '../../../../packages/protocol/src/gridHeight.ts';
import { decodeMid } from '../world/mid/format.ts';
import { CLASS, cellCorner, classAt, isLake, LAKE_N, lakesOf, LIGHT, LIGHT_N, LIGHT_STEP, lightCell, pngIndices, railsNear } from '../world/light/lightWork.ts';
import { windowOf } from '../world/water/farFiles.ts';
import { depthOf, flockIn, fowlPose, newFowlPose } from './waterfowl.ts';

const root = resolve(process.cwd(), '../..'), line = JSON.parse(readFileSync(resolve(root, 'town/line.gen.json'), 'utf8')) as { edges: { pts: [number, number, number][] }[] };
// Möckeln's cells, and four that were wrong: birds over a brook's mouth, in the shallows, and twice on low land beside a lake
const cells = ['+40_+28', '+23_+45', '-43_+0', '-105_-5'];
for (let tx = 0; tx < 20; tx++) for (let ty = 40; ty < 60; ty++) cells.push(tileId(tx, ty));

it('no bird is on land, in the reeds or in a brook', async () => {
    const blocks = new Map<string, { b: ReturnType<typeof decodeMid>; px: Uint8Array }>(), p = newFowlPose(), wrong: string[] = [];
    let flocks = 0;
    for (const id of cells) {
        const { tx, ty } = parseTileId(id), c = cellCorner(tx, ty), k = `${Math.floor(tx / 20)}_${Math.floor(ty / 20)}`;
        if (!blocks.has(k)) { const b = decodeMid(new Uint8Array(readFileSync(resolve(root, `town/far/f${k}.bin`)))); blocks.set(k, { b, px: (await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)))).px }); }
        const { b, px } = blocks.get(k)!, win = await windowOf(tx, ty);
        if (win.every((v) => Number.isNaN(v)) || !flockIn(id, c.x, c.z, '2026-06-08', { depth: (x) => (x - c.x < 125 ? 3 : -1), level: () => 0, busy: () => false })) continue;
        const cell = lightCell(b, px, tx, ty, railsNear(line.edges, tx, ty), {}, {}, win), shore = lakesOf(null, null, c.x, c.z, win).at;
        const inside = (x: number, z: number) => x >= c.x && x < c.x + LIGHT && z >= c.z && z < c.z + LIGHT, at = (x: number, z: number) => Math.floor((z - c.z) / 10) * LAKE_N + Math.floor((x - c.x) / 10);
        const level = (x: number, z: number) => { const l = inside(x, z) ? cell.water[at(x, z)]! : NaN; return Number.isNaN(l) ? null : l; };
        const depth = (x: number, z: number) => (inside(x, z) ? depthOf(level(x, z), sampleGrid({ origin: [c.x, c.z], n: LIGHT_N, step: LIGHT_STEP, heights: cell.heights }, x, z), !!cell.lake[at(x, z)]) : null);
        const f = flockIn(id, c.x, c.z, '2026-06-08', { depth, level, busy: () => false });
        if (!f) continue;
        flocks++;
        const brook = (x: number, z: number) => classAt(b, px, x, z) === CLASS.water && !isLake(b, px, x, z);
        if (f.birds.some((_, i) => Array.from({ length: 60 }, (_, t) => fowlPose(f, i, t * 10, p)).some(({ x, z }) => (shore(x, z)?.d ?? 99) > -10 || (depth(x, z) ?? 0) < 1.35 || brook(x, z)))) wrong.push(id);
    }
    expect(flocks).toBeGreaterThan(20);
    expect(wrong).toEqual([]);
}, 60_000);

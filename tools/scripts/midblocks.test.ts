// The mid layer's blocks (midblocks.ts): heights from the tiles, the forest's share, buildings as
// boxes, and the same bytes from the same tiles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { ROOF_TINTS, roofTint } from '../../apps/client/src/world/mid/format.ts';
import { coloursOf, isHouse, type GenBuilding } from '../../packages/town-kit/src/index.ts';
import { buildMid, midBuilding, midIds, readMidTiles, wallRgb, type MidTile } from './midblocks.ts';
import { MID_N, decodeMid } from '../../apps/client/src/world/mid/format.ts';

type XZ = [number, number];
const sq = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** A tile whose ground rises 1 m per 10 m eastwards, from 100 m at its west edge. */
function tile(tx: number, ty: number, over: Partial<MidTile> = {}): MidTile {
    const n = 51, x0 = tx * 250, z0 = -(ty + 1) * 250, heights: number[] = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) heights.push(100 + (x0 + i * 5) / 10);
    return {
        id: `${tx}_${ty}`, tx, ty, terrain: [{ step: 5, n, origin: [x0, z0], heights }],
        areas: [], roads: [], rails: [], buildings: [], ...over,
    };
}
const house = { id: 'w1', kind: 'house', footprint: sq(100, -150, 112, -142), base: 120, height: 7, roof: { shape: 'gabled', height: 3 }, obb: { cx: 106, cz: -146, angle: 0, len: 12, wid: 8 } };

test('a block takes its heights from its tiles, seamless at its edges', () => {
    const b = decodeMid(buildMid(0, 0, [tile(0, 0), tile(1, 0), tile(0, 1)])!);
    assert.equal(b.n, MID_N);
    // tiles 0_0 (south-west), 1_0 and 0_1: sub-tiles 12, 13 and 8
    assert.equal(b.cells, (1 << 12) | (1 << 13) | (1 << 8));
    const n = b.n, step = 1000 / (n - 1);
    // row n-1 is the block's south edge (z = 0): 100 m + x / 10
    for (const i of [0, 5, 10, 15]) assert.ok(Math.abs(b.heights[(n - 1) * n + i]! - (100 + (i * step) / 10)) < 0.01);
});

test('the forest share follows the forest areas', () => {
    const t = tile(0, 0, { areas: [{ kind: 'forest', ring: sq(0, -250, 125, 0) }] });
    const b = decodeMid(buildMid(0, 0, [t])!);
    const cn = b.n - 1, row = cn - 1;    // the cells of the southernmost row
    assert.equal(b.forest[row * cn + 0], 255);
    assert.equal(b.forest[row * cn + 7], 0);
});

test('buildings become boxes on their oriented rectangle, roofs and colours kept', () => {
    const m = midBuilding(house)!;
    assert.equal(m.roof, 1);
    assert.equal(m.roofH, 3);
    assert.equal(m.height, 4);
    assert.deepEqual(m.rgb, wallRgb('house', 'w1'));
    assert.equal(midBuilding({ ...house, obb: { cx: 0, cz: 0, angle: 0, len: 3, wid: 3 } }), null, 'a shed too small to see');
    const b = decodeMid(buildMid(0, 0, [tile(0, 0, { buildings: [house] })])!);
    assert.equal(b.buildings.length, 1);
});

test('the same tiles give the same bytes, and no tiles no block', () => {
    const ts = [tile(0, 0, { buildings: [house], areas: [{ kind: 'water', ring: sq(10, -100, 90, -20) }] })];
    assert.deepEqual(buildMid(0, 0, ts), buildMid(0, 0, ts));
    assert.equal(buildMid(1, 0, ts), null);
});

test('blocks are named from the tiles there are, four by four', () => {
    assert.deepEqual(midIds(['0_0', '3_3', '4_0', '-1_-1']), ['m-1_-1', 'm0_0', 'm1_0']);
});

test('the town\'s houses are from afar as they are drawn near: walls, roof, and as high to the eaves', () => {
    const tiles = readMidTiles(resolve(import.meta.dirname, '../..'), -2, 0), block = decodeMid(buildMid(-2, 0, tiles)!);
    const houses = tiles.flatMap((t) => t.buildings as unknown as GenBuilding[]).filter((b) => isHouse(b) && b.obb.len * b.obb.wid >= 12);
    assert.ok(houses.length > 50);
    for (const b of houses) {
        const m = block.buildings.find((o) => Math.abs(o.cx - b.obb.cx) < 0.01 && Math.abs(o.cz - b.obb.cz) < 0.01)!, { wall, roof } = coloursOf(b);
        assert.equal((m.rgb[0] << 16) | (m.rgb[1] << 8) | m.rgb[2], wall.getHex(), b.id);
        const t = ROOF_TINTS[m.tint! - 1]!, r = roof.getHex();
        assert.ok(Math.hypot(t[0] - (r >> 16), t[1] - ((r >> 8) & 255), t[2] - (r & 255)) < 45, b.id);
        assert.ok(Math.abs(m.height - b.height) < 0.01 && m.roof < 3, b.id);
    }
});

test('a roof\'s colour is the nearest there is, and a block without any says so', () => {
    ROOF_TINTS.forEach((t, k) => assert.equal(roofTint(...t), k + 1));
    assert.equal(decodeMid(buildMid(0, 0, [tile(0, 0, { buildings: [house] })])!).buildings[0]!.tint, undefined);
});

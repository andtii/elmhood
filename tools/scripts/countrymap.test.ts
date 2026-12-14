import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunksToMake, drawChunk, landAt } from './countrymap.ts';

// Two far blocks side by side (size 100 m, 10 m pixels), classes in stripes and spots, some drawn here (13, 17).
function blocks() {
    const m = new Map<string, { x0: number; z0: number; w: number; h: number; px: Uint8Array }>();
    for (const bx of [0, 1]) {
        const px = new Uint8Array(100);
        for (let i = 0; i < 100; i++) px[i] = [2, 3, 5, 13, 7, 17, 2, 2][(i * 7 + bx * 3 + (i >> 3)) % 8]!;
        m.set(`${bx}_0`, { x0: bx * 100, z0: -100, w: 10, h: 10, px });
    }
    return m;
}

test('a chunk\'s land is landAt at each pixel, at block edges and where no block is', () => {
    const b = blocks();
    const box = { minX: 40, minZ: -130, maxX: 240, maxZ: 30 };
    const r = drawChunk(box, b, [], [], [], 100);
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++)
        assert.equal(r.px[y * r.w + x], landAt(b, box.minX + (x + 0.5) * 2, box.minZ + (y + 0.5) * 2, 100), `pixel ${x},${y}`);
});

test('chunks: near the line or a town, never wholly under a town\'s own map', () => {
    const region = { minX: 0, minZ: 0, maxX: 20000, maxZ: 3000 };
    const town = { minX: 0, minZ: 0, maxX: 2000, maxZ: 1000 };
    const got = new Set(chunksToMake(region, [town], [[19500, 2500]], [town]).map(([c, r]) => `${c}_${r}`));
    assert.ok(!got.has('0_0') && !got.has('1_0'), 'under the town\'s map');
    assert.ok(got.has('0_1') && got.has('2_0'), 'beside the town');
    assert.ok(got.has('19_2'), 'on the line');
    assert.ok(!got.has('10_1'), 'far from both');
});

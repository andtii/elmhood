import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { countryChunk, CHUNK, drawChunk, landAt, MID, midChunks, renderCountrySync, trailPaths } from './countrymap.ts';

// the pixels are what counts here: packed quickly (mapimage.ts)
process.env.ELMHOOD_MAP_QUICK = '1';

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

test('Skånerundan goes on as a path west of the town\'s own map', () => {
    const trails = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../town/trails.gen.json'), 'utf8')).trails;
    const lines = trailPaths(trails);
    assert.equal(lines.length, 1);
    const box = { minX: -2200, minZ: 1900, maxX: -2000, maxZ: 2300 };       // the loop's west side, beyond the town's edge
    const r = drawChunk(box, new Map(), lines.map((pts) => ({ k: 'path', w: 2, pts })), [], []);
    assert.ok(r.px.filter((c) => c === 14).length > 200);
});

test('the whole region has middle chunks, and country chunks but under a town\'s own map', () => {
    const region = { minX: -28000, minZ: -15000, maxX: 24000, maxZ: 30000 };
    assert.equal(midChunks(region).length, Math.ceil(52000 / MID) * Math.ceil(45000 / MID));
    const town = { minX: -2000, minZ: -3250, maxX: 2000, maxZ: 2500 };
    const at = (c: number, r: number) => ({ minX: region.minX + c * CHUNK, minZ: region.minZ + r * CHUNK, maxX: region.minX + (c + 1) * CHUNK, maxZ: region.minZ + (r + 1) * CHUNK });
    assert.equal(countryChunk(at(14, 7), [town]), false);   // x 0..2000, z -1000..1000: wholly under it
    assert.equal(countryChunk(at(14, 5), [town]), true);    // z -5000..-3000: partly beyond its edge
    assert.equal(countryChunk(at(0, 0), [town]), true);     // far away, 30 km from the line too
});

test('a middle chunk shows a town\'s own overview where the town lies, and the country chunks round it', async () => {
    const root = resolve(import.meta.dirname, '..', '..');
    const { renderTown } = await import('./mapimage.ts');
    const { decodePalettePng } = await import('./regionmap.ts');
    const files = renderTown(root), m = JSON.parse(files.get('manifest.json')!.toString());
    const ov = decodePalettePng(files.get(m.overview.file)!);
    const own = [{ minX: m.minX, minZ: m.minZ, maxX: m.maxX, maxZ: m.maxZ, overview: { mpp: m.overview.mpp, w: ov.w, h: ov.h, px: ov.px } }];
    // the middle chunk just north-east of Älmhult's station (4 km; the chunks are counted from the region's corner)
    const region = JSON.parse(readFileSync(resolve(root, 'town/region.json'), 'utf8')) as { minX: number; minZ: number };
    const ci = Math.floor((100 - region.minX) / 4000), cj = Math.floor((-100 - region.minZ) / 4000), x0 = region.minX + ci * 4000, z0 = region.minZ + cj * 4000;
    const made = renderCountrySync(root, own, [[ci, cj]]);
    const mid = decodePalettePng(made.files.get(`middle/${made.manifest.mid.files[`${ci}_${cj}`]}`)!);
    assert.equal(mid.w, MID / 4);
    let same = 0, n = 0;
    for (let y = 0; y < mid.h; y += 7) for (let x = 0; x < mid.w; x += 7) {
        const wx = x0 + (x + 0.5) * 4, wz = z0 + (y + 0.5) * 4;
        if (wx < m.minX || wx >= m.maxX || wz < m.minZ || wz >= m.maxZ) continue;
        n++;
        if (mid.px[y * mid.w + x] === ov.px[Math.floor((wz - m.minZ) / 4) * ov.w + Math.floor((wx - m.minX) / 4)]) same++;
    }
    assert.ok(n > 1000 && same === n, `${same} of ${n}`);
    // its country chunks (2 km, four in it): those not wholly under Älmhult's map
    const want = [0, 1].flatMap((u) => [0, 1].map((v) => [ci * 2 + u, cj * 2 + v] as const)).filter(([i, j]) => {
        const x = region.minX + i * 2000, z = region.minZ + j * 2000;
        return x < m.minX || z < m.minZ || x + 2000 > m.maxX || z + 2000 > m.maxZ;
    }).map(([i, j]) => `${i}_${j}`);
    assert.ok(want.length > 0 && want.length < 4);
    assert.deepEqual(Object.keys(made.manifest.files).sort(), want.sort());
});

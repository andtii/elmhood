// The region's map (regionmap.ts): read back what mapimage.ts writes, follow the main line, and stay small.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { Raster, palettePng } from './mapimage.ts';
import { decodePalettePng, mainLine, renderRegion, type RegionManifest } from './regionmap.ts';

const ROOT = join(import.meta.dirname, '..', '..');

test('a palette picture reads back as the classes it was made of', () => {
    const r = new Raster({ minX: 0, minZ: 0, maxX: 7, maxZ: 5 }, 1);
    for (let i = 0; i < r.px.length; i++) r.px[i] = (i * 7) % 20;
    const back = decodePalettePng(new Uint8Array(palettePng(r, 0, 0, r.w, r.h)));
    assert.equal(back.w, 7); assert.equal(back.h, 5);
    assert.deepEqual([...back.px], [...r.px]);
});

test('the main line runs on the main track the way it was asked, past a siding', () => {
    const edges = [
        { from: 'a', to: 'b', kind: 'main', pts: [[0, 0, -200], [0, 0, -400]] as [number, number, number][] },
        { from: 'b', to: 'c', kind: 'main', pts: [[0, 0, -400], [50, 0, -900]] as [number, number, number][] },
        { from: 'b', to: 'd', kind: 'siding', pts: [[0, 0, -400], [-30, 0, -500]] as [number, number, number][] },
        { from: 'e', to: 'a', kind: 'main', pts: [[0, 0, 300], [0, 0, -200]] as [number, number, number][] },
    ];
    const n = mainLine(edges, 0, 0, 0, -1);
    assert.deepEqual(n.slice(0, 2), [0, 0]);
    assert.deepEqual(n.slice(-2), [50, -900]);
    const s = mainLine(edges, 0, 0, 0, 1);
    assert.deepEqual(s.slice(-2), [0, 300]);
});

test('the region\'s map is one small picture, and its line reaches Liatorp and Osby', () => {
    const files = renderRegion(ROOT);
    const m = JSON.parse(files.get('manifest.json')!.toString()) as RegionManifest;
    const pic = files.get(m.picture.file)!;
    assert.ok(pic.length < 200_000, `the picture is ${pic.length} bytes`);
    assert.ok(m.picture.w * m.picture.mpp >= m.maxX - m.minX - m.picture.mpp);
    const end = (l: number[]) => [l[l.length - 2]!, l[l.length - 1]!];
    const [nx, nz] = end(m.line.n), [sx, sz] = end(m.line.s);
    assert.ok(Math.hypot(nx - 7920, nz + 12490) < 2500, `north end ${nx}, ${nz}`);   // past Liatorp
    assert.ok(Math.hypot(sx + 8730, sz - 19060) < 4000, `south end ${sx}, ${sz}`);   // past Osby
    // the same data, the same bytes
    assert.deepEqual(renderRegion(ROOT).get(m.picture.file), pic);
});

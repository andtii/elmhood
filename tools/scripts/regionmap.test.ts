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

test('the region\'s map is one small picture, and its line reaches past the border both ways', () => {
    const files = renderRegion(ROOT);
    const m = JSON.parse(files.get('manifest.json')!.toString()) as RegionManifest;
    const pic = files.get(m.picture.file)!;
    assert.ok(pic.length < 200_000, `the picture is ${pic.length} bytes`);
    const rails = decodePalettePng(new Uint8Array(files.get(m.rails)!));
    assert.equal(rails.w, m.picture.w);
    const at = (x: number, z: number) => rails.px[Math.floor((z - m.minZ) / m.picture.mpp) * rails.w + Math.floor((x - m.minX) / m.picture.mpp)];
    // the railway through Älmhult (where its own map lies over the region's), along the main line within 3 km
    const near = (x: number, z: number) => [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => at(x + dx * m.picture.mpp, z + dy * m.picture.mpp)));
    let points = 0, on = 0;
    for (const l of [m.line.n, m.line.s]) for (let i = 0; i < l.length; i += 2) {
        if (Math.hypot(l[i]!, l[i + 1]!) > 3000) continue;
        points++; if (near(l[i]!, l[i + 1]!)) on++;
    }
    assert.ok(points > 40 && on === points, `rails at ${on} of ${points} points through Älmhult`);
    assert.ok(files.get(m.rails)!.length < 20_000);
    assert.ok(m.picture.w * m.picture.mpp >= m.maxX - m.minX - m.picture.mpp);
    const end = (l: number[]) => [l[l.length - 2]!, l[l.length - 1]!];
    const [nx, nz] = end(m.line.n), [sx, sz] = end(m.line.s);
    assert.ok(Math.hypot(nx - 16829, nz + 22156) < 200, `north end ${nx}, ${nz}`);   // 3 km past the border, north of Eneryda
    assert.ok(Math.hypot(sx + 2036, sz - 7754) < 200, `south end ${sx}, ${sz}`);   // 3 km past the border
    // the same data, the same bytes
    assert.deepEqual(renderRegion(ROOT).get(m.picture.file), pic);
});

// The town map's picture (mapimage.ts): rasterising, PNG files a browser can read, and the same
// bytes from the same tiles.
import { resolve } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { CHUNK, OVERVIEW_MPP, PALETTE, Raster, draw, renderMap, shrink, townBounds, type MapTile, townModel, type TownModel } from './mapimage.ts';

type XZ = [number, number];
const sq = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const at = (r: Raster, x: number, z: number) => { const [px, py] = r.toPx(x, z); return r.px[Math.floor(py) * r.w + Math.floor(px)]; };

const tile: MapTile = {
    areas: [
        { kind: 'forest', ring: sq(0, -100, 100, 0) },
        { kind: 'water', ring: sq(10, -40, 40, -10), holes: [sq(20, -30, 30, -20)] },
        { kind: 'unknown-kind', ring: sq(60, -100, 100, -60) },
    ],
    roads: [
        { kind: 'residential', width: 6, pts: [[0, -50], [100, -50]] },
        { kind: 'footway', width: 2, pts: [[50, 0], [50, -100]] },
        { kind: 'primary', width: 8, pts: [[0, -80], [100, -80]], tunnel: true },
    ],
    rails: [{ kind: 'rail', pts: [[90, 0], [90, -100]] }],
    buildings: [{ footprint: sq(60, -40, 80, -20) }],
};

test('draws land use, water with islands, roads, rails and buildings where they are (north up)', () => {
    const r = new Raster({ minX: 0, minZ: -100, maxX: 100, maxZ: 0 }, 1);
    draw(r, [tile]);
    assert.equal(r.w, 100); assert.equal(r.h, 100);
    assert.equal(at(r, 5, -95), 3, 'forest');
    assert.equal(at(r, 15, -15), 12, 'water');
    assert.equal(at(r, 25, -25), 3, 'an island in the lake is land');
    assert.equal(at(r, 30, -50), 15, 'a street, white');
    assert.equal(at(r, 30, -53.4), 13, 'its casing, 1 m either side');
    assert.equal(at(r, 50, -90), 14, 'a footway');
    assert.equal(at(r, 30, -80), 3, 'a road in a tunnel is not drawn');
    assert.equal(at(r, 90, -70), 17, 'the rail');
    assert.equal(at(r, 70, -30), 18, 'a building');
    assert.equal(at(r, 60.5, -30), 19, 'its edge');
    // north is the top row: z = -99.5 is row 0
    assert.equal(r.toPx(0, -100)[1], 0);
});

test('shrinks a ring inwards whichever way round it goes', () => {
    for (const ring of [sq(0, 0, 10, 10), sq(0, 0, 10, 10).reverse()]) {
        const s = shrink(ring, 1)!;
        for (const [x, z] of s) { assert.ok(Math.abs(x - 5) === 4 && Math.abs(z - 5) === 4, `${x},${z}`); }
    }
});

/** The chunks of a PNG file, checked for their CRC-less structure; IHDR and the inflated image. */
function readPng(buf: Buffer) {
    assert.deepEqual([...buf.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    let o = 8, w = 0, h = 0, type = 0, plte = 0;
    const idat: Buffer[] = [];
    while (o < buf.length) {
        const len = buf.readUInt32BE(o), kind = buf.toString('latin1', o + 4, o + 8), data = buf.subarray(o + 8, o + 8 + len);
        if (kind === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); type = data[9]; }
        if (kind === 'PLTE') plte = len / 3;
        if (kind === 'IDAT') idat.push(data);
        o += 12 + len;
    }
    return { w, h, type, plte, raw: inflateSync(Buffer.concat(idat)) };
}

const renderMapBytes = (files: Map<string, Buffer>) => [...files.values()].reduce((s, f) => s + f.length, 0);

test('writes PNGs: an overview, 1 m chunks, and a manifest; the same bytes every time', () => {
    const b = { minX: 0, minZ: -750, maxX: 1000, maxZ: 0 };
    const tiles = [tile];
    const files = renderMap(tiles, b);
    const again = renderMap(tiles, b);
    process.env.ELMHOOD_MAP_QUICK = '1';
    const quick = renderMap(tiles, b);
    delete process.env.ELMHOOD_MAP_QUICK;
    assert.deepEqual([...files.keys()], [...again.keys()]);
    for (const [k, v] of files) assert.ok(v.equals(again.get(k)!), `${k} differs between two runs`);
    const m = JSON.parse(files.get('manifest.json')!.toString());
    assert.equal(m.chunk.cols, 2); assert.equal(m.chunk.rows, 2);
    assert.equal(m.chunk.files.length, 4);
    // the last row is only 250 m high
    const last = readPng(files.get(m.chunk.files[3])!);
    assert.equal(last.w, CHUNK); assert.equal(last.h, 250);
    assert.equal(last.type, 3); assert.equal(last.plte, PALETTE.length);
    assert.equal(last.raw.length, 250 * (CHUNK + 1));
    const first = readPng(files.get(m.chunk.files[0])!);
    assert.equal(first.raw[0], 0, 'filter byte');
    assert.ok(renderMapBytes(files) < renderMapBytes(quick), 'the game\'s are packed as small as they go');
    const ov = readPng(files.get(m.overview.file)!);
    assert.equal(ov.w, 1000 / OVERVIEW_MPP); assert.equal(ov.h, Math.floor(750 / OVERVIEW_MPP));
    assert.equal(ov.type, 3);
    assert.ok(ov.plte <= 256);
    assert.equal(m.overview.w, ov.w);
});

test('the town bounds are the tiles of town/grid.json', () => {
    assert.deepEqual(townBounds({ txMin: -8, txMax: 7, tyMin: -10, tyMax: 12 }), { minX: -2000, maxX: 2000, minZ: -3250, maxZ: 2500 });
});

test('the town on the table: its houses without the sheds, in decimetres from its corner, the ground without them', () => {
  const sq = (x: number, z: number, s: number): [number, number][] => [[x, z], [x + s, z], [x + s, z + s], [x, z + s]];
  const tile = { areas: [], roads: [], rails: [], water: [], buildings: [{ footprint: sq(10, 20, 10), height: 8 }, { footprint: sq(40, 40, 3), height: 2 }, { footprint: sq(95, 20, 10), height: 8 }] } as unknown as MapTile;
  const files = townModel([tile], { minX: 0, maxX: 100, minZ: 0, maxZ: 60 });
  const m = JSON.parse(files.get('model.json')!.toString()) as TownModel;
  assert.deepEqual(m.houses, [[80, 100, 200, 200, 200, 200, 300, 100, 300]], 'a shed and a house over the edge are left out');
  assert.equal(m.w, 100);
  assert.ok(files.get(m.picture)!.length > 50);
});

test('a town of the region has a map of its own over its box, and Älmhult\'s files are as they were', async (t) => {
    const { renderAll, renderTown } = await import('./mapimage.ts');
    // the pixels are what counts here: packed quickly
    process.env.ELMHOOD_MAP_QUICK = '1';
    t.after(() => { delete process.env.ELMHOOD_MAP_QUICK; });
    const root = resolve(import.meta.dirname, '..', '..');
    const all = await renderAll(root), alm = renderTown(root);
    for (const [k, v] of alm) assert.ok(all.get(k)?.equals(v), k);
    const own = [...all.keys()].filter((k) => !k.startsWith('areas/') && !k.startsWith('region/'));
    assert.deepEqual(own.sort(), [...alm.keys()].sort());
    const m = JSON.parse(all.get('areas/dio/manifest.json')!.toString());
    assert.deepEqual([m.minX, m.maxX, m.minZ, m.maxZ], [4000, 6250, -11250, -8750]);
    for (const f of [m.overview.file, ...m.chunk.files]) assert.ok(all.has(`areas/dio/${f}`), f);
    // and the region's (regionmap.ts)
    const r = JSON.parse(all.get('region/manifest.json')!.toString());
    assert.ok(all.has(`region/${r.picture.file}`));
    // the whole region's middle level, and the country's chunks but where a town's map lies (countrymap.ts)
    const mids = Object.values(r.country.mid.files) as string[], country = Object.values(r.country.files) as string[];
    assert.equal(mids.length, Math.ceil((r.maxX - r.minX) / r.country.mid.size) * Math.ceil((r.maxZ - r.minZ) / r.country.mid.size));
    for (const f of mids) assert.ok(all.has(`region/middle/${f}`), f);
    for (const f of country) assert.ok(all.has(`region/country/${f}`), f);
    assert.ok(!r.country.files[`${Math.floor((100 - r.minX) / 2000)}_${Math.floor((-100 - r.minZ) / 2000)}`], 'under Älmhult\'s map: no country chunk');
});

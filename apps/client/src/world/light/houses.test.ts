import { outsideDist } from '../../../../../packages/protocol/src/segment.ts';
import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { LAWN_EACH } from '../nature/lawnPlan.ts';
import { decodeMid } from '../mid/format.ts';
import { keepOf, lightCell, pngIndices, railsNear, type LightCell } from './lightWork.ts';
import { housesNear, houseCell, ringOf, TREE_ROOM, type FarHouse, type Keep } from './houses.ts';
import { houseMesh, standing, STEEPEST } from './houseBuild.ts';
import { sitesNear } from './sites.ts';
import { SITES } from './siteData.ts';
import type { FarRoad } from './roads.ts';

const root = resolve(process.cwd(), '../..');
const line = JSON.parse(readFileSync(resolve(root, 'town/line.gen.json'), 'utf8')) as { edges: { kind: string; pts: [number, number, number][] }[] };

/** A house of 10 × 8 m round (cx, cz), as in a far block's file. */
const house = (i: string, cx: number, cz: number, extra: Partial<FarHouse> = {}): FarHouse => ({
    i, k: 'house', p: [[-5, -4], [5, -4], [5, 4], [-5, 4]].flatMap(([u, v]) => [Math.round((cx + u!) * 10), Math.round((cz + v!) * 10)]),
    h: 36, rh: 25, l: 1, r: 'gabled', o: [Math.round(cx * 10), Math.round(cz * 10), 0, 100, 80], a: 80, f: 1, ...extra,
});
/** Something 1 m either side of x = x0. */
const at = (x0: number) => (x: number) => Math.abs(x - x0) < 1;
/** Flat ground everywhere, nothing in the way, unless said. */
const open = (extra: Partial<Keep> = {}): Keep => ({ ground: () => 100, road: () => false, rail: () => false, bank: () => false, lake: () => false, sites: [], ...extra });

describe('a house on the light ground (houses.ts, houseBuild.ts)', () => {
    it('stands with its floor at the highest point of its footprint and its walls down to the lowest', () => {
        const b = standing(house('w1', 0, 0), open({ ground: (x) => 100 + x * 0.1 }))!;
        expect(b.base).toBeCloseTo(100.55, 2);
        expect(b.ground).toBeCloseTo(99.5, 2);
        expect(b.height).toBe(3.6);
        expect(b.roof.ridge).toBe(0);
    });

    it('is left out on a road, the rails, a bank, in a lake, on a site\'s pad, or on a plot steeper than STEEPEST', () => {
        expect(standing(house('w2', 0, 0), open({ road: at(5) }))).toBeNull();
        expect(standing(house('w3', 0, 0), open({ rail: at(-5) }))).toBeNull();
        expect(standing(house('w4', 0, 0), open({ bank: at(0) }))).toBeNull();
        expect(standing(house('w5', 0, 0), open({ lake: at(0) }))).toBeNull();
        expect(standing(house('w6', 0, 0), open({ sites: [{ where: [20, 0], pads: [{ ring: [[8, -5], [30, -5], [30, 5], [8, 5]] }] }] }))).toBeNull();
        // in a site's clear ring (its building stands there on the land, without a pad); not when the ring is elsewhere
        expect(standing(house('w6', 0, 0), open({ sites: [{ where: [0, 0], pads: [], clear: [[[-8, -8], [8, -8], [8, 8], [-8, 8]]] }] }))).toBeNull();
        expect(standing(house('w6', 0, 0), open({ sites: [{ where: [40, 0], pads: [], clear: [[[32, -8], [48, -8], [48, 8], [32, 8]]] }] }))).not.toBeNull();
        expect(standing(house('w7', 0, 0), open({ ground: (x) => 100 + x * (STEEPEST + 0.5) / 10 }))).toBeNull();
        expect(standing(house('w8', 0, 0), open())).not.toBeNull();
    });

    it('a garage or a shed stands low, unless OSM gives its height', () => {
        const g = standing(house('w9', 0, 0, { k: 'garage', a: 30 }), open())!;
        expect(g.height).toBe(2.6);
        expect(standing(house('w10', 0, 0, { k: 'garage', a: 30, h: 50, s: 1 }), open())!.height).toBe(5);
        expect(standing(house('w11', 0, 0, { k: 'yes', a: 25 }), open())!.kind).toBe('garage');
    });

    it('a cell draws the houses whose middle lies in it; a house near its edge reaches the next for its trees', () => {
        const h = house('w12', 251, -10); // cell (1, 0), 1 m from the edge with cell (0, 0)
        expect(houseCell(h)).toEqual({ tx: 1, ty: 0 });
        expect(housesNear([h], 0, 0)).toEqual([h]);
        expect(housesNear([h], -1, 0)).toEqual([]);
    });

    it('a cell\'s houses in one mesh with the building material\'s attributes, and solid', () => {
        const made = houseMesh([standing(house('w13', 0, 0), open())!, standing(house('w14', 30, 0, { k: 'barn', a: 200 }), open())!])!;
        expect(made.mesh.index!.length).toBeGreaterThan(30);
        expect(Object.keys(made.mesh.attributes)).toContain('position');
        expect(made.solid.indices.length).toBeGreaterThan(30);
        expect(houseMesh([])).toBeNull();
    });
});

async function cellAt(tx: number, ty: number, houses: FarHouse[] = []): Promise<{ cell: LightCell; keep: Keep }> {
    const x = tx * 250 + 125, z = -ty * 250 - 125, bx = Math.floor(x / 5000), by = Math.floor(-z / 5000);
    const b = decodeMid(new Uint8Array(readFileSync(resolve(root, `town/far/f${bx}_${by}.bin`))));
    const { px } = await pngIndices(b.png, (d) => new Uint8Array(inflateSync(d)));
    const rf = resolve(root, `town/far/r${bx}_${by}.json`);
    const roads = existsSync(rf) ? (JSON.parse(readFileSync(rf, 'utf8')) as { roads: FarRoad[] }).roads : [];
    const rails = railsNear(line.edges, tx, ty);
    return { cell: lightCell(b, px, tx, ty, rails, {}, {}, undefined, roads, [], houses), keep: keepOf(b, px, tx, ty, rails, undefined, roads, []) };
}
it('flowers grow in the lawn by a house out there, off its walls, and nowhere without one', async () => {
    const h = house('w1', -795, -5335), { cell } = await cellAt(-4, 21, [h]), n = cell.lawn.length / LAWN_EACH, at = Array.from({ length: n }, (_, i) => [cell.lawn[i * LAWN_EACH]!, cell.lawn[i * LAWN_EACH + 1]!] as const);
    expect(n).toBeGreaterThan(40);
    expect(at.every(([x, z]) => outsideDist(ringOf(h), x, z) > 1 && Math.hypot(x + 795, z + 5335) < 80)).toBe(true);
    expect((await cellAt(-4, 21)).cell.lawn.length).toBe(0);
});
const fingerprint = (c: LightCell) => {
    const h = createHash('sha256');
    for (const a of [c.heights, c.colour, c.trees, c.normals, c.lake, c.water, c.shore]) h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
    return h.digest('hex').slice(0, 16);
};

describe('houses in a real cell (between Älmhult and Diö)', () => {
    it('a cell no house reaches is bit for bit as without houses (sites.test.ts pins a cell without them to main\'s bytes)', async () => {
        const far = house('w20', 9000, -9000);
        expect(fingerprint((await cellAt(8, 17, [far])).cell)).toBe(fingerprint((await cellAt(8, 17)).cell));
    });

    it('no tree stands on a house, or within TREE_ROOM of it', async () => {
        // a made-up house in the middle of cell (8, 17), forest round the line there
        const h = house('w21', 8 * 250 + 125, -17 * 250 - 125);
        const { cell } = await cellAt(8, 17, [h]), before = (await cellAt(8, 17)).cell, ring = ringOf(h);
        for (let t = 0; t < cell.trees.length; t += 3) expect(outsideDist(ring, cell.trees[t]!, cell.trees[t + 1]!)).toBeGreaterThanOrEqual(TREE_ROOM);
        expect(cell.trees.length).toBeLessThanOrEqual(before.trees.length);
        // everything but the trees is as it was
        expect([...cell.heights]).toEqual([...before.heights]);
    });

    it('the same house in the same cell stands the same, and the ground it stands on is the cell\'s', async () => {
        const h = house('w22', 8 * 250 + 60, -17 * 250 - 60);
        const a = (await cellAt(8, 17, [h])).keep, b = (await cellAt(8, 17, [h])).keep;
        expect(JSON.stringify(standing(h, a))).toBe(JSON.stringify(standing(h, b)));
    });

    it('Stenbrohults kyrka\'s own OSM building is no house: its site stands there', async () => {
        const all = (JSON.parse(readFileSync(resolve(root, 'town/far/h0_1.json'), 'utf8')) as { houses: FarHouse[] }).houses;
        const church = all.find((h) => h.i === 'w377042912')!;
        expect(church).toBeTruthy();
        const { tx, ty } = houseCell(church), x = tx * 250 + 125, z = -ty * 250 - 125;
        const b = decodeMid(new Uint8Array(readFileSync(resolve(root, `town/far/f${Math.floor(x / 5000)}_${Math.floor(-z / 5000)}.bin`))));
        const { px } = await pngIndices(b.png, (d) => new Uint8Array(inflateSync(d)));
        const keep = keepOf(b, px, tx, ty, railsNear(line.edges, tx, ty), undefined, [], sitesNear(SITES.values(), tx, ty));
        expect(standing(church, keep)).toBeNull();
        expect(standing(church, { ...keep, sites: [] })).not.toBeNull();
    });
});

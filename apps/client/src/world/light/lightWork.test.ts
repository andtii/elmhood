import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decodeMid } from '../mid/format.ts';
import { MEADOW_CELL, MEADOW_N } from '../nature/meadowPlan.ts';
import { onPlace } from './farms.ts';
import { blockHeight, cellCorner, cellHeight, CLASS, classAt, COLOUR_N, COLOUR_STEP, graded, LIGHT, LIGHT_N, lightCell, nearestRail, pngIndices, railsNear } from './lightWork.ts';

const root = resolve(process.cwd(), '../..');
const line = JSON.parse(readFileSync(resolve(root, 'town/line.gen.json'), 'utf8')) as { edges: { kind: string; pts: [number, number, number][] }[] };
/** The far block a point lies in. */
function blockAt(x: number, z: number) {
    const bx = Math.floor(x / 5000), by = Math.floor(-z / 5000);
    return decodeMid(new Uint8Array(readFileSync(resolve(root, `town/far/f${bx}_${by}.bin`))));
}
const tileOf = (x: number, z: number) => ({ tx: Math.floor(x / LIGHT), ty: Math.floor(-z / LIGHT) });

describe('light ground', () => {
    // a point on the main line between Älmhult and Diö (town/line.gen.json)
    const P = [2228.77, 149.03, -4475.59] as const;
    const b = blockAt(P[0], P[2]);

    it('reads a far block\'s land picture back as its classes', async () => {
        const { w, h, px } = await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)));
        expect([w, h]).toEqual([500, 500]);
        expect(px.reduce((m, v) => Math.max(m, v), 0)).toBeLessThan(20);
        // the line runs through rail and railway land
        const near = [-2, -1, 0, 1, 2].some((dz) => [-2, -1, 0, 1, 2].some((dx) => [CLASS.rail, CLASS.railway].includes(classAt(b, px, P[0] + dx * 10, P[2] + dz * 10) as 17)));
        expect(near).toBe(true);
    });

    it('its heights are the far block\'s, smooth between the samples', () => {
        const n = b.n, step = b.size / (n - 1), x0 = b.bx * b.size, z0 = -(b.by + 1) * b.size;
        // exactly a sample at the sample points
        for (const [i, j] of [[10, 10], [57, 33], [90, 70]] as const) expect(blockHeight(b, x0 + i * step, z0 + j * step)).toBeCloseTo(b.heights[j * n + i]!, 3);
    });

    it('is graded to the rail as the pipeline grades the tiles: no train runs in the ground', async () => {
        const { px } = await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)));
        const main = line.edges.filter((e) => e.kind === 'main');
        let checked = 0;
        for (const e of main) for (const p of e.pts) {
            if (p[2] > -3600 || p[2] < -8600) continue;   // between Älmhult's and Diö's tiles
            const { tx, ty } = tileOf(p[0], p[2]);
            const cell = lightCell(blockAt(p[0], p[2]), px, tx, ty, railsNear(main, tx, ty));
            // the ground under the rail is never above the bed (top of rail − 0.25 m)
            expect(cellHeight(cell, p[0], p[2])).toBeLessThanOrEqual(p[1] - 0.25 + 1e-3);
            checked++;
            if (checked > 60) break;
        }
        expect(checked).toBeGreaterThan(30);
    });

    it('along the line the land is railway, between two tracks too', async () => {
        const { px } = await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)));
        const { tx, ty } = tileOf(P[0], P[2]);
        const cell = lightCell(b, px, tx, ty, railsNear(line.edges, tx, ty)), c = cellCorner(tx, ty);
        const i = Math.round((P[0] - c.x) / COLOUR_STEP), j = Math.round((P[2] - c.z) / COLOUR_STEP), o = (j * COLOUR_N + i) * 4;
        const rgb = [cell.colour[o]!, cell.colour[o + 1]!, cell.colour[o + 2]!];
        // railway brown (#7d756a), softened at most a little by the land beside it
        expect(Math.abs(rgb[0]! - 0x7d) + Math.abs(rgb[1]! - 0x75) + Math.abs(rgb[2]! - 0x6a)).toBeLessThan(30);
        expect(rgb[2]!).toBeLessThan(rgb[1]!);
    });

    it('streams beside the line are no blue bands; neighbouring cells meet in the same colours', async () => {
        // the stream along the line west of Diö (far block's water pixels one or two wide)
        const S = [4384, -8456] as const, sb = blockAt(S[0], S[1]);
        const { px } = await pngIndices(sb.png, (z) => new Uint8Array(inflateSync(z)));
        const { tx, ty } = tileOf(S[0], S[1]);
        let streamPx = 0;
        for (let z = -8756; z < -8356; z += 10) for (let x = 4234; x < 4534; x += 10) if (classAt(sb, px, x, z) === CLASS.water) streamPx++;
        expect(streamPx).toBeGreaterThan(10);
        const a = lightCell(sb, px, tx, ty, railsNear(line.edges, tx, ty)), e = lightCell(sb, px, tx + 1, ty, railsNear(line.edges, tx + 1, ty));
        const phone = lightCell(sb, px, tx, ty, railsNear(line.edges, tx, ty), {}, {}, undefined, [], [], [], [], [], [], null);
        expect(a.cut).toBeDefined();
        expect(phone.cut).toBeUndefined();
        expect(phone.streams).toBeUndefined();
        expect(phone.under.some((g) => g.kind === 'sedge' || g.kind === 'pebble')).toBe(false);
        expect(phone.heights).toEqual(a.heights);
        expect(phone.water).toEqual(a.water);
        expect(phone.colour).not.toEqual(a.colour);
        for (const cell of [a, e]) for (let o = 0; o < cell.colour.length; o += 4) {
            const r = cell.colour[o]!, g = cell.colour[o + 1]!, bl = cell.colour[o + 2]!;
            expect(bl > g && bl > r, `blue at texel ${o / 4}`).toBe(false);
        }
        for (let j = 0; j < COLOUR_N; j++) {
            const oa = (j * COLOUR_N + COLOUR_N - 1) * 4, oe = j * COLOUR_N * 4;
            expect([...a.colour.subarray(oa, oa + 4)]).toEqual([...e.colour.subarray(oe, oe + 4)]);
        }
        for (let j = 0; j < LIGHT_N; j++) {
            // the same ground on the shared edge: no step between two cells
            expect(a.heights[j * LIGHT_N + LIGHT_N - 1]).toBe(e.heights[j * LIGHT_N]);
            // and are lit alike there: the same normal on the shared edge, of unit length, pointing up
            const na = (j * LIGHT_N + LIGHT_N - 1) * 3, ne = j * LIGHT_N * 3;
            for (let k = 0; k < 3; k++) expect(a.normals[na + k]).toBeCloseTo(e.normals[ne + k]!, 5);
            expect(Math.hypot(a.normals[na]!, a.normals[na + 1]!, a.normals[na + 2]!)).toBeCloseTo(1, 5);
            expect(a.normals[na + 1]!).toBeGreaterThan(0.5);
        }
    });

    it('the bed: 0.25 m under the rail within 2.2 m, easing back to the land by 40 m', () => {
        const rails = new Float32Array([0, 100, 0, 0, 100, -100]);
        expect(graded(rails, 1, -50, 90)).toBeCloseTo(99.75, 5);
        expect(graded(rails, 2.7, -50, 90)).toBeCloseTo(99.75 - 0.275, 5);
        expect(graded(rails, 39, -50, 90)).toBeCloseTo(90, 5);       // beyond its ease (L = 25)
        expect(graded(rails, 60, -50, 90)).toBe(90);                 // beyond 40 m: untouched
        expect(nearestRail(rails, 3, -150)).toBeNull();
    });

    it('has undergrowth in its wood, none in a farm\'s yard or on its way in, and none for the yard\'s tree', async () => {
        const { px } = await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)));
        const { tx, ty } = tileOf(P[0] + 600, P[2]), rails = railsNear(line.edges, tx, ty), wood = lightCell(b, px, tx, ty, rails), g = wood.under[wood.under.length >> 1]!;
        expect(wood.under.length).toBeGreaterThan(50);
        const yard = [[-20, -20], [20, -20], [20, 20], [-20, 20]].map(([x, z]) => [g.x + x!, g.z + z!] as [number, number]), way = { pts: [[g.x + 20, g.z], [g.x + 60, g.z]] as [number, number][], w: 3 };
        const farm = (tree?: [number, number, number]) => lightCell(b, px, tx, ty, rails, {}, {}, undefined, [], [], [], [], [{ yard, way, tree, bales: [] }]);
        const bare = farm(), planted = farm([g.x, g.z, 1.2]);
        expect(bare.under.length).toBeLessThan(wood.under.length);
        expect(bare.under.filter((u) => onPlace([{ yard, way, bales: [] }], u.x, u.z, 2))).toEqual([]);
        expect(planted.trees.length).toBe(bare.trees.length + 3);
        expect(planted.under).toEqual(bare.under);
    });

    it('has tall grass on its fields, none in a farm\'s yard or on its way in', async () => {
        const { px } = await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)));
        // a cell near the line that is mostly field
        const cells = [-3, -2, -1, 1, 2, 3].flatMap((dx) => [-2, -1, 0, 1, 2].map((dz) => tileOf(P[0] + dx * LIGHT, P[2] + dz * LIGHT))).map(({ tx, ty }) => ({ tx, ty, rails: railsNear(line.edges, tx, ty) }));
        const grown = (m: Uint8Array | null) => (m ? m.reduce((n, v) => n + (v ? 1 : 0), 0) : 0);
        const best = cells.map((c) => ({ c, m: lightCell(b, px, c.tx, c.ty, c.rails).meadow })).sort((p, q) => grown(q.m) - grown(p.m))[0]!;
        expect(grown(best.m)).toBeGreaterThan(500);
        const o = cellCorner(best.c.tx, best.c.ty), spot = (k: number) => [o.x + ((k % MEADOW_N) + 0.5) * MEADOW_CELL, o.z + (Math.floor(k / MEADOW_N) + 0.5) * MEADOW_CELL] as const;
        const [gx, gz] = spot(best.m!.findIndex((v, k) => v > 0 && k % MEADOW_N > 20 && k > MEADOW_N * 20));
        const place = { yard: [[-20, -20], [20, -20], [20, 20], [-20, 20]].map(([x, z]) => [gx + x!, gz + z!] as [number, number]), way: { pts: [[gx + 20, gz], [gx + 60, gz]] as [number, number][], w: 3 }, bales: [] };
        const farm = lightCell(b, px, best.c.tx, best.c.ty, best.c.rails, {}, {}, undefined, [], [], [], [], [place]).meadow!;
        expect(grown(farm)).toBeLessThan(grown(best.m));
        expect([...farm].flatMap((v, k) => (v && onPlace([place], ...spot(k), 1.5) ? [k] : []))).toEqual([]);
    });

    it('a road through a wood has a verge of grass, with the trees standing back from it, farther by a larger one', async () => {
        const { px } = await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)));
        // a cell that is nearly all wood, and a road laid straight through it
        const wood = (tx: number, ty: number) => { const c = cellCorner(tx, ty); let n = 0; for (let i = 0; i < 25; i++) for (let j = 0; j < 25; j++) n += classAt(b, px, c.x + 5 + i * 10, c.z + 5 + j * 10) === CLASS.forest ? 1 : 0; return n; };
        const o = tileOf(P[0], P[2]), best = [-3, -2, -1, 0, 1, 2, 3].flatMap((x) => [-2, -1, 0, 1, 2].map((y) => ({ tx: o.tx + x, ty: o.ty + y }))).sort((p, q) => wood(q.tx, q.ty) - wood(p.tx, p.ty))[0]!, c = cellCorner(best.tx, best.ty);
        const nearest = (k: string) => {
            const z = c.z + 125, road = { k, w: 6.5, l: 2, p: [c.x - 50, z, c.x + 300, z].map((v) => Math.round(v * 10)) }, cell = lightCell(b, px, best.tx, best.ty, new Float32Array(0), {}, {}, undefined, [road]);
            // green beside it, all along
            for (let i = 4; i < COLOUR_N - 4; i++) for (const j of [24, 25, 26]) { const at = (j * COLOUR_N + i) * 4; expect(cell.colour[at + 1]!, `${k} ${i},${j}`).toBeGreaterThan(cell.colour[at]!); }
            let d = Infinity;
            for (let t = 0; t < cell.trees.length; t += 3) d = Math.min(d, Math.abs(cell.trees[t + 1]! - z) - 3.25);
            return d;
        };
        const small = nearest('unclassified'), mid = nearest('tertiary'), large = nearest('primary');
        expect(small).toBeGreaterThanOrEqual(3.4); expect(mid).toBeGreaterThanOrEqual(5.2); expect(large).toBeGreaterThanOrEqual(9);
        expect(large).toBeLessThan(14);
    });

    it('is the same on every client, and every tree stands on land the far block calls forest, clear of the rail', async () => {
        const { px } = await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)));
        const { tx, ty } = tileOf(P[0] + 600, P[2]);
        const rails = railsNear(line.edges, tx, ty);
        const one = lightCell(b, px, tx, ty, rails), two = lightCell(b, px, tx, ty, rails);
        expect(one.heights).toEqual(two.heights);
        expect(one.trees).toEqual(two.trees);
        expect(one.heights.length).toBe(LIGHT_N * LIGHT_N);
        const c = cellCorner(tx, ty);
        for (let k = 0; k < one.trees.length; k += 3) {
            const x = one.trees[k]!, z = one.trees[k + 1]!;
            expect(x >= c.x && x < c.x + LIGHT && z >= c.z && z < c.z + LIGHT).toBe(true);
            // (a young one at the wood's edge, its scale below nothing, stands out in the open: woodEdge.ts)
            if (one.trees[k + 2]! < 0) expect([CLASS.open, CLASS.grass, CLASS.farmland]).toContain(classAt(b, px, x, z)); else expect(classAt(b, px, x, z)).toBe(CLASS.forest);
            expect(nearestRail(rails, x, z, 9)).toBeNull();
        }
    });
    it('a lake (Möckeln north of Älmhult): water over it, its bottom under the water, cells agree at their edge', async () => {
        const blk = blockAt(1000, -3400);
        const { px } = await pngIndices(blk.png, (z) => new Uint8Array(inflateSync(z)));
        const a = lightCell(blk, px, 4, 13, railsNear(line.edges, 4, 13)), e = lightCell(blk, px, 5, 13, railsNear(line.edges, 5, 13));
        const water = [...a.water].filter((v) => !Number.isNaN(v));
        expect(water.length).toBeGreaterThan(50);
        // the bottom under the water at a lake pixel well in: below the level
        let under = 0;
        for (let j = 0; j < 25; j++) for (let i = 0; i < 25; i++) {
            if (!a.lake[j * 25 + i]) continue;
            const h = a.heights[(j * 2 + 1) * LIGHT_N + i * 2 + 1]!, l = a.water[j * 25 + i]!;
            if (h < l - 0.05) under++;
        }
        expect(under).toBeGreaterThan(20);
        for (let j = 0; j < LIGHT_N; j++) expect(a.heights[j * LIGHT_N + LIGHT_N - 1]).toBeCloseTo(e.heights[j * LIGHT_N]!, 2);
    });
});


import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decodeMid } from '../mid/format.ts';
import { cellCorner, LIGHT, LIGHT_N, LIGHT_STEP, lightCell, nearestRail, pngIndices, railsNear, RAIL_ROOM, type LightCell } from './lightWork.ts';
import { bankAt, banksNear } from './banks.ts';
import { CLEAR_PAD, EASE, insideRing, outside, padded, padProblems, sitesNear, siteCell, type Site } from './sites.ts';
import { SITES } from './siteData.ts';
import type { FarRoad } from './roads.ts';

const root = resolve(process.cwd(), '../..');
const line = JSON.parse(readFileSync(resolve(root, 'town/line.gen.json'), 'utf8')) as { edges: { kind: string; pts: [number, number, number][] }[] };

async function cellAt(tx: number, ty: number, more: (c: Parameters<typeof lightCell>) => Parameters<typeof lightCell> = (c) => c): Promise<LightCell> {
    const x = tx * 250 + 125, z = -ty * 250 - 125, bx = Math.floor(x / 5000), by = Math.floor(-z / 5000);
    const b = decodeMid(new Uint8Array(readFileSync(resolve(root, `town/far/f${bx}_${by}.bin`))));
    const { px } = await pngIndices(b.png, (d) => new Uint8Array(inflateSync(d)));
    const rf = resolve(root, `town/far/r${bx}_${by}.json`);
    const roads = existsSync(rf) ? (JSON.parse(readFileSync(rf, 'utf8')) as { roads: FarRoad[] }).roads : [];
    return lightCell(...more([b, px, tx, ty, railsNear(line.edges, tx, ty), {}, {}, undefined, roads]));
}

/** Every array a cell hands on, hashed: the same bytes, the same hash. */
function fingerprint(c: LightCell): string {
    const h = createHash('sha256');
    for (const a of [c.heights, c.colour, c.trees, c.normals, c.lake, c.water, c.shore]) h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
    if (c.roads) for (const a of [c.roads.pos, c.roads.nrm, c.roads.col, c.roads.tuv, c.roads.srf, c.roads.idx]) h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
    return h.digest('hex').slice(0, 16);
}
function fingerprintRoads(c: LightCell): string {
    const h = createHash('sha256');
    if (c.roads) for (const a of [c.roads.pos, c.roads.idx]) h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength));
    return h.digest('hex');
}

const withSites = (sites: Site[]) => (a: Parameters<typeof lightCell>) => { a[9] = sites; return a; };

describe('light sites', () => {
    // cells by Stenbrohult's church, Loshult's, Råshult and the line between Älmhult and Diö, as main made them before sites
    // (since then: trees off the roads' verges, TREE_ROOM in roads.ts, and no notch where two roads meet, roadEnds.ts)
    const CELLS: [number, number, string][] = [[11, 29, 'fb6b3c603849509b'], [11, 30, 'ecc92ea89c44b40c'], [-6, -22, '18de7a15f4ea838a'], [15, 29, '187fc6e4f2855be9'], [8, 17, '17b51e121599ad69']];
    it.each(CELLS)('a cell without sites is bit for bit as before (%i, %i)', async (tx, ty, want) => {
        expect(fingerprint(await cellAt(tx, ty))).toBe(want);
    });

    // a pad by Stenbrohult's church, made up for the test (cell 11, 29)
    const RING: [number, number][] = [[2830, -7340], [2866, -7340], [2866, -7322], [2830, -7322]];
    const PAD: Site = { where: [2848, -7331], pads: [{ ring: RING }], clear: [[[2800, -7300], [2810, -7300], [2810, -7290], [2800, -7290]]] };

    it('a site in another cell leaves a cell bit for bit as it was', async () => {
        expect(fingerprint(await cellAt(8, 17, withSites([PAD])))).toBe('17b51e121599ad69');
    });

    it('levels the ground to the pad inside it and eases back to the land within EASE m outside', async () => {
        const before = await cellAt(11, 29), after = await cellAt(11, 29, withSites([PAD]));
        const c = cellCorner(11, 29);
        let level: number | null = null, inside = 0, far = 0;
        for (let j = 0; j < LIGHT_N; j++) for (let i = 0; i < LIGHT_N; i++) {
            const x = c.x + i * LIGHT_STEP, z = c.z + j * LIGHT_STEP, k = j * LIGHT_N + i, d = outside(RING, x, z);
            if (d === 0) { level ??= after.heights[k]!; expect(after.heights[k]).toBe(level); inside++; }
            else if (d >= EASE) { expect(after.heights[k]).toBe(before.heights[k]); far++; }
            else { const lo = Math.min(level ?? after.heights[k]!, before.heights[k]!), hi = Math.max(level ?? after.heights[k]!, before.heights[k]!); expect(after.heights[k]).toBeGreaterThanOrEqual(lo - 1e-4); expect(after.heights[k]).toBeLessThanOrEqual(hi + 1e-4); }
        }
        expect(inside).toBeGreaterThan(10);
        expect(far).toBeGreaterThan(2000);
        // no tree on the pad, within CLEAR_PAD of it, or in the clearing
        for (let t = 0; t < after.trees.length; t += 3) {
            const x = after.trees[t]!, z = after.trees[t + 1]!;
            expect(outside(RING, x, z)).toBeGreaterThanOrEqual(CLEAR_PAD);
            expect(insideRing(PAD.clear![0]!, x, z)).toBe(false);
        }
        expect(after.trees.length).toBeLessThanOrEqual(before.trees.length);
    });

    it('a pad across a cell edge has the same level in both cells, so they meet', async () => {
        // the edge between cells (11, 29) and (11, 30) is z = -7500 (made up, as above)
        const ring: [number, number][] = [[2900, -7510], [2930, -7510], [2930, -7490], [2900, -7490]];
        const s: Site = { where: [2915, -7495], pads: [{ ring }] };
        const south = await cellAt(11, 29, withSites([s])), north = await cellAt(11, 30, withSites([s]));
        // the south cell's first row (z = -7500) and the north cell's last row are the same line
        for (let i = 0; i < LIGHT_N; i++) {
            const x = 2750 + i * LIGHT_STEP;
            if (outside(ring, x, -7500) < EASE) expect(south.heights[i]).toBeCloseTo(north.heights[(LIGHT_N - 1) * LIGHT_N + i]!, 4);
        }
    });

    it('a pad without a y near a far block\'s edge is a problem; with one, or inside one block, it is not', () => {
        // x = 5000 is the edge between far blocks 0 and 1
        const edge: Site = { where: [4990, -7331], pads: [{ ring: [[4980, -7340], [4998, -7340], [4998, -7322], [4980, -7322]] }] };
        expect(padProblems(edge)).toHaveLength(1);
        expect(padProblems({ ...edge, pads: [{ ...edge.pads[0]!, y: 140 }] })).toEqual([]);
        expect(padProblems(PAD)).toEqual([]);
    });

    it('padded is the land itself where no pad reaches', () => {
        expect(padded([PAD], [100], 0, 0, 42)).toBe(42);
        expect(padded([PAD], [100], 2848, -7331, 42)).toBe(100);
        expect(sitesNear([PAD], 11, 29)).toEqual([PAD]);
        expect(sitesNear([PAD], 8, 17)).toEqual([]);
    });

    // the sites in town/sites/: where they may stand
    const tiles = new Set(readdirSync(resolve(root, 'town/tiles')).filter((d) => existsSync(resolve(root, 'town/tiles', d, 'tile.gen.json'))));
    const landmarks = new Set(readdirSync(resolve(root, 'town/tiles')).filter((d) => existsSync(resolve(root, 'town/tiles', d, 'landmark.ts'))));
    it.each([...SITES].map(([n, s]) => [n, s] as const))('%s: stands on light ground, its pads clear of the track bed, roads, banks and lakes', async (_name, s) => {
        const own = siteCell(s);
        expect(padProblems(s)).toEqual([]);
        expect(tiles.has(`${own.tx >= 0 ? '+' : '-'}${Math.abs(own.tx)}_${own.ty >= 0 ? '+' : '-'}${Math.abs(own.ty)}`)).toBe(false);
        expect(landmarks.has(`${own.tx >= 0 ? '+' : '-'}${Math.abs(own.tx)}_${own.ty >= 0 ? '+' : '-'}${Math.abs(own.ty)}`)).toBe(false);
        for (let ty = own.ty - 1; ty <= own.ty + 1; ty++) for (let tx = own.tx - 1; tx <= own.tx + 1; tx++) {
            if (!sitesNear([s], tx, ty).length) continue;
            const before = await cellAt(tx, ty), after = await cellAt(tx, ty, withSites([s]));
            // its roads are laid on the ground: the same roads, the same bytes
            expect(fingerprintRoads(after)).toBe(fingerprintRoads(before));
            expect([...after.lake]).toEqual([...before.lake]);
            const c = cellCorner(tx, ty), rails = railsNear(line.edges, tx, ty);
            const bx = Math.floor((c.x + 1) / 5000), by = Math.floor(-(c.z + 1) / 5000), rf = resolve(root, `town/far/r${bx}_${by}.json`);
            const { banks } = banksNear(existsSync(rf) ? (JSON.parse(readFileSync(rf, 'utf8')) as { roads: FarRoad[] }).roads : [], c.x, c.z, LIGHT, LIGHT_STEP * 2);
            for (let j = 0; j < LIGHT_N; j++) for (let i = 0; i < LIGHT_N; i++) {
                const k = j * LIGHT_N + i;
                if (after.heights[k] === before.heights[k]) continue;
                const x = c.x + i * LIGHT_STEP, z = c.z + j * LIGHT_STEP;
                expect(nearestRail(rails, x, z, RAIL_ROOM + 2 * LIGHT_STEP), `a pad of ${_name} by the track at ${x}, ${z}`).toBeNull();
                expect(bankAt(banks, x, z), `a pad of ${_name} on a bank at ${x}, ${z}`).toBe(-Infinity);
                expect(Number.isNaN(after.water[Math.min(24, Math.floor((z - c.z) / 10)) * 25 + Math.min(24, Math.floor((x - c.x) / 10))]), `a pad of ${_name} in a lake at ${x}, ${z}`).toBe(true);
            }
        }
    });
});

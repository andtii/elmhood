// The ways in to the car parks the map has shut in (lotWays.ts): on made-up tiles, and on every one of Älmhult's.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { lineDist } from '../../../../packages/protocol/src/segment.ts';
import { DRIVE, carriageway } from './ground/carriageway.ts';
import { gapsInBays, lotWays, shutLots, type LotStreets } from './lotWays.ts';

const box = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** A street along z = 0, 6 m wide, and a car park 7 m from its asphalt, 20 m wide and `deep`. */
const tile = (o: Partial<GenTile> = {}, deep = 16): GenTile => ({
    id: '+0_+0', tx: 0, ty: 0, bounds: { minX: -125, maxX: 125, minZ: -125, maxZ: 125 }, terrain: [{ step: 5, n: 51, origin: [-125, -125], heights: Array(51 * 51).fill(10) }], rails: [], trees: [], props: [], buildings: [],
    roads: [{ edge: 'r:0', kind: 'residential', width: 6, pts: [[-120, 0], [120, 0]], surface: 'asphalt' }], areas: [{ id: 'lot', kind: 'parking', ring: box(0, 10, 20, 10 + deep) }], ...o,
}) as GenTile;
const way = (t: GenTile, s?: LotStreets) => lotWays(t, DRIVE, s).areas.find((a) => a.id === 'way:lot')?.ring;
const span = (r: XZ[]) => [Math.min(...r.map((p) => p[0])), Math.max(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[1]))].map((v) => Math.round(v * 10) / 10);
const row = (z: number, a = 0) => ({ w: 2.5, l: 5, at: Array.from({ length: 8 }, (_, i): [number, number, number] => [1.25 + 2.5 * i, z, a]) });

describe('a way in to a car park', () => {
    it('leads the shortest way from it to the street, 5 m wide, into the asphalt at both ends', () => {
        const [x0, x1, z0, z1] = span(way(tile())!);
        expect([x1! - x0!, z0, z1]).toEqual([5, 2.7, 11.2]);
    });
    it('is made to none that asphalt leads to, that the tile\'s edge cuts, or that lies far off', () => {
        expect(way(tile({ areas: [{ id: 'lot', kind: 'parking', ring: box(0, 3.1, 20, 20) }] }))).toBeUndefined();
        expect(way(tile(), { aprons: [{ ring: box(8, 2.9, 12, 10.1) }] })).toBeUndefined();
        expect(way(tile({ areas: [{ id: 'lot', kind: 'parking', ring: box(105, 10, 125, 26) }] }))).toBeUndefined();
        expect(way(tile({ areas: [{ id: 'lot', kind: 'parking', ring: box(0, 16, 20, 30) }] }))).toBeUndefined();
    });
    it('keeps clear of trees, fences, houses and water, and is not made where nothing is clear', () => {
        const [x0] = span(way(tile({ trees: [[4, 6, 1], [9, 6, 1]] }))!);
        expect(x0).toBeGreaterThan(9.3);
        expect(way(tile({ barriers: [{ id: 'f', kind: 'fence', h: 1, pts: [[-5, 6], [25, 6]] }] as GenTile['barriers'] }))).toBeUndefined();
        expect(way(tile({ areas: [...tile().areas, { id: 'w', kind: 'water', ring: box(-5, 5, 25, 7) }] }))).toBeUndefined();
    });
    it('is as wide as a single row of cars that face the street, and a gap in the row of a deeper one, where nobody parks', () => {
        expect(span(way(tile({}, 5), { bays: [row(12.5)] })!)).toEqual([0.2, 19.8, 2.7, 11.2]);
        const streets = { bays: [{ ...row(12.5), no: [0, 7] }, row(23.5)] }, t = lotWays(tile(), DRIVE, streets), after = gapsInBays(streets, t), [x0, x1, , z1] = span(t.areas.at(-1)!.ring);
        expect([x1! - x0!, z1]).toEqual([5, 15.5]);
        expect(after.bays.map((b) => b.at.length)).toEqual([6, 8]);
        // (the bays no car can stand in are still the same ones)
        const no = (after.bays[0] as { no?: number[] }).no!.map((i) => after.bays[0]!.at[i]![0]);
        for (const x of no) expect([1.25, 18.75]).toContain(x);
        expect(gapsInBays(streets, tile())).toBe(streets);
    });
});

describe('the ways in in Älmhult', () => {
    const dir = resolve(import.meta.dirname, '../../../../town/tiles'), read = <T>(id: string, f: string) => JSON.parse(readFileSync(resolve(dir, id, f), 'utf8')) as T;
    it('join each car park to the street and go through no house, tree or other street', () => {
        const bad: string[] = [];
        let made = 0;
        for (const id of readdirSync(dir)) {
            const t = read<GenTile>(id, 'tile.gen.json');
            if (!t.areas.some((a) => a.kind === 'parking')) continue;
            const streets = existsSync(resolve(dir, id, 'streets.gen.json')) ? read<LotStreets & { aprons: { id: string; ring: XZ[] }[] }>(id, 'streets.gen.json') : undefined, before = shutLots(t, DRIVE, streets), done = lotWays(t, DRIVE, streets), ways = done.areas.filter((a) => a.id.startsWith('way:'));
            if (!ways.length) continue;
            made += ways.length;
            if (shutLots(done, DRIVE, streets).length !== before.length - ways.length) bad.push(`${id}: still shut in`);
            const { fc } = carriageway(done, streets?.aprons);
            for (const { id: w, ring } of ways) {
                if (t.buildings.some((b) => b.footprint.some((p) => inRing(ring, ...p)))) bad.push(`${id} ${w}: a house`);
                if (t.trees.some(([x, z]) => inRing(ring, x, z))) bad.push(`${id} ${w}: a tree`);
                // asphalt all the way, from the car park to the street's middle or its edge
                const a: XZ = [(ring[0]![0] + ring[3]![0]) / 2, (ring[0]![1] + ring[3]![1]) / 2], b: XZ = [(ring[1]![0] + ring[2]![0]) / 2, (ring[1]![1] + ring[2]![1]) / 2];
                for (let k = 0; k <= 1; k += 0.1) if (fc.at(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k) > 0) bad.push(`${id} ${w}: no asphalt at ${k.toFixed(1)}`);
                if (!t.roads.some((r) => DRIVE.has(r.kind) && lineDist(r.pts, ...b) < r.width / 2)) bad.push(`${id} ${w}: no street`);
            }
        }
        expect(bad).toEqual([]);
        expect(made).toBeGreaterThan(30);
    });
});

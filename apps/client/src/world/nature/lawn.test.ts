// What grows in the lawns: only where a lawn is, not under what is laid or built; what shows when; few triangles.
import { resolve } from 'node:path';
import { lineDist } from '../../../../../packages/protocol/src/segment.ts';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { workTile } from '../tileWork.ts';
import { expect, it } from 'vitest';
import { lawnPatch } from './lawn.ts';
import { LAWN_EACH, LAWN_KINDS, LAWN_PATCH, lawnLook, lawnMask, lawnOf } from './lawnPlan.ts';

type XZ = [number, number];
const box = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const homes = Array.from({ length: 36 }, (_, k) => [(k % 6) * 50, Math.floor(k / 6) * 50, 8]).flat();
const tile = { bounds: { minX: 0, maxX: 250, minZ: 0, maxZ: 250 }, areas: [{ kind: 'residential', ring: box(0, 0, 250, 250) }, { kind: 'forest', ring: box(0, 0, 60, 250) }, { kind: 'pitch', ring: box(200, 200, 240, 240) }], buildings: [{ footprint: box(100, 100, 115, 110) }], rails: [] };
// (a street as two triangles)
const laid = { position: [60, 0, 150, 250, 0, 150, 250, 0, 156, 60, 0, 156], index: [0, 1, 2, 0, 2, 3] }, path = { a: [150, 20] as const, b: [150, 60] as const, w: 1.4 };

it('stands in the lawn alone: clear of woods, pitches, streets, houses and garden paths by all of a patch', () => {
    const list = lawnOf(lawnMask(tile, homes, [null, laid], [path])), n = list.length / LAWN_EACH;
    expect(n).toBeGreaterThan(500);
    let wrong = 0;
    for (let i = 0; i < n; i++) {
        const [x, z, , s] = list.subarray(i * LAWN_EACH) as unknown as [number, number, number, number], r = LAWN_PATCH * s * 0.9, meets = (x0: number, z0: number, x1: number, z1: number) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) < r;
        if (x < 60 || meets(200, 200, 240, 240) || meets(60, 150, 250, 156) || meets(100, 100, 115, 110) || meets(149.3, 20, 150.7, 60)) wrong++;
    }
    expect(wrong).toBe(0);
    expect(new Set(Array.from({ length: n }, (_, i) => list[i * LAWN_EACH + 4])).size).toBe(LAWN_KINDS.length);
    expect([...lawnOf(lawnMask(tile, homes, [null, laid], [path]))]).toEqual([...list]);
});
it('grows nothing out on the fields, but in a park there', () => {
    expect(lawnOf(lawnMask({ ...tile, areas: [] }, [], [], [])).length).toBe(0);
    expect(lawnOf(lawnMask({ ...tile, areas: [{ kind: 'grass', ring: box(0, 0, 250, 250), mown: true }] }, [], [], [])).length).toBeGreaterThan(0);
});
it('the dandelions are yellow in May, grey in June; in winter there is straw', () => {
    const on = (day: number) => LAWN_KINDS.map((k) => lawnLook(k, day));
    expect(on(135)).toEqual(['tufts', 'daisies', 'dandelions', 'leaves']);
    expect(on(155)[2]).toBe('clocks');
    expect(on(190)).toEqual(['tufts', 'daisies', 'leaves', 'clover']);
    expect(on(20)).toEqual(['tufts', 'straw', null, null]);
});
it('a patch is few triangles', () => {
    for (const k of ['tufts', 'daisies', 'dandelions', 'clocks', 'leaves', 'clover', 'straw'] as const) expect(lawnPatch(k).index!.count / 3, k).toBeLessThan(260);
});
it('nothing grows in the asphalt of a street cut down to a tunnel (Köpmantunneln)', () => {
    const { t, streets, hand } = loadedTile(resolve(process.cwd(), '../..'), '+0_+1')!, { lawn } = workTile({ tile: t, streets, hand: [...hand], shops: [], gardens: true });
    const roads = t.roads.filter((r) => r.kind !== 'footway' && r.kind !== 'cycleway'), bad: string[] = [];
    for (let i = 0; i < lawn.length; i += LAWN_EACH) if (roads.some((r) => lineDist(r.pts, lawn[i]!, lawn[i + 1]!) < r.width / 2)) bad.push(`${lawn[i]}, ${lawn[i + 1]}`);
    expect(lawn.length).toBeGreaterThan(20 * LAWN_EACH);
    expect(bad).toEqual([]);
});

import { describe, expect, it } from 'vitest';
import type { XZ } from '@elmhood/town-kit';
import type { Info } from './carriageway.ts';
import { Field } from './field.ts';
import { kindFields, type KindInput } from './kinds.ts';
import { mergedTriangles } from './merge.ts';

const STONE = 2, GRAVEL = 1, ASPHALT = 0;
/** A street 5 m wide along z in two parts that meet at (25, 25), and an asphalt lane out of it there, towards +x. */
const road = (i: number, way: string, cls: number, pts: XZ[], kind = 'living_street') => ({ r: { edge: `${way}:${i}`, kind, width: 5, pts }, i, way, cls }) as unknown as Info;
const drive = [
    road(0, 'street', STONE, [[25, -5], [25, 25]]), road(1, 'street', STONE, [[25, 25], [25, 55]]),
    road(2, 'lane', ASPHALT, [[25, 25], [55, 25]]),
];


function laid(list = drive, more?: (f: Field) => void, lots: KindInput['lots'] = [], strips: KindInput['strips'] = []) {
    const compat = (a: number, b: number) => (list[a]?.way ?? '') === (list[b]?.way ?? '');
    const f = new Field(0, 0, 50, compat, 3);
    for (const d of list) f.stampBand(d.r.pts, -2.5, 2.5, d.i, 'round', 'round');
    more?.(f);
    const finer = kindFields(f, { drive: list, compat, lots, strips, fillet: 3 });
    const ts: { p: XZ[]; kind: number }[] = [];
    mergedTriangles(f, { cells: 5, whole: -1, rim: 1, finer, kind: (o) => (o < 0 ? 0 : list[o]!.cls) }, (a, b, c, kind) => ts.push({ p: [a, b, c], kind }));
    const at = (x: number, z: number) => ts.filter(({ p }) => {
        const s = p.map(([ax, az], k) => { const [bx, bz] = p[(k + 1) % 3]!; return Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax)); });
        return s.every((v) => v > 0) || s.every((v) => v < 0);
    }).map((t) => t.kind);
    return { f, finer, at };
}

describe('kindFields', () => {
    it('lays the street that goes on whole through the junction, the lane from its edge', () => {
        const { at } = laid();
        for (let z = 12.13; z < 40; z += 0.71) for (const x of [22.91, 24.13, 25.87, 27.09]) expect(at(x, z), `${x}, ${z}`).toEqual([STONE]);
        for (let x = 31.13; x < 48; x += 0.71) for (const z of [23.11, 24.93, 26.87]) expect(at(x, z), `${x}, ${z}`).toEqual([ASPHALT]);
    });
    it('lets the kind most of them have go on where no street does: a paved street ends at the edge of the crossing', () => {
        // three asphalt streets with names of their own, and a bigger one of stone from the north that ends in the middle of them
        const { at } = laid([road(0, 'stone', STONE, [[25, -5], [25, 25]], 'tertiary'), road(1, 'west', ASPHALT, [[-5, 25], [25, 25]]), road(2, 'east', ASPHALT, [[25, 25], [55, 25]]), road(3, 'south', ASPHALT, [[25, 25], [25, 55]])]);
        for (const x of [23.41, 25.13, 26.87]) {
            for (let z = 3.13; z < 21.5; z += 0.71) expect(at(x, z), `${x}, ${z}`).toEqual([STONE]);
            for (let z = 23.63; z < 47; z += 0.71) expect(at(x, z), `${x}, ${z}`).toEqual([ASPHALT]);
        }
    });
    it('changes the kind of a street straight across, without a round end', () => {
        const { at } = laid([road(0, 'street', STONE, [[25, -5], [25, 25]]), road(1, 'street', ASPHALT, [[25, 25], [25, 55]])]);
        for (const x of [23.41, 24.13, 25.87, 26.59]) { expect(at(x, 23.83), `${x}`).toEqual([STONE]); expect(at(x, 26.17), `${x}`).toEqual([ASPHALT]); }
    });
    it('lays the ground no street claims as the street it lies by: no asphalt patch in the stone', () => {
        // two paved streets side by side: what is between them is filled (closeGaps); the lane is far off
        const { f, at } = laid([road(0, 'one', STONE, [[20, -5], [20, 55]]), road(1, 'two', STONE, [[27, -5], [27, 55]]), road(2, 'lane', ASPHALT, [[27, 10], [55, 10]])], (f) => f.closeGaps(0));
        for (let z = 17.13; z < 48; z += 0.71) { expect(f.at(23.5, z)).toBeLessThan(0); expect(at(23.61, z), `${z}`).toEqual([STONE]); }
    });
    it('covers all of the carriageway once: no hole and nothing twice where the kinds meet', () => {
        const { f, at } = laid();
        let seen = 0;
        for (let k = 0; k < 4000; k++) {
            const x = 0.03 + (k * 7.1307) % 49.9, z = 0.07 + (k * 3.3711) % 49.9, v = f.at(x, z);
            if (Math.abs(v) < 0.2 || Math.abs(x % 5 - z % 5) < 0.02) continue;
            const n = at(x, z).length;
            if (v < 0) seen++;
            expect(n, `${x}, ${z}: ${v}`).toBe(v < 0 ? 1 : 0);
        }
        expect(seen).toBeGreaterThan(400);
    });
    it('lays a yard of gravel beside an asphalt street, each to its own edge', () => {
        // a street along z, 5 m wide, and a yard from its edge
        const yard: XZ[] = [[27.5, 10], [40, 10], [40, 40], [27.5, 40]];
        const { at } = laid([road(0, 'street', ASPHALT, [[25, -5], [25, 55]])], (f) => f.stampPolygon(yard, undefined, 1), [{ ring: yard, cls: GRAVEL }]);
        for (let z = 13.13; z < 37; z += 0.71) {
            for (const x of [23.41, 25.13, 26.87]) expect(at(x, z), `${x}, ${z}`).toEqual([ASPHALT]);
            for (const x of [28.13, 33.41, 39.37]) expect(at(x, z), `${x}, ${z}`).toEqual([GRAVEL]);
        }
    });
    it('lays gravel that was seen over the paving worked out for the street', () => {
        const yard: XZ[] = [[27.5, 10], [40, 10], [40, 40], [27.5, 40]];
        const { at } = laid([road(0, 'street', ASPHALT, [[25, -5], [25, 55]])], (f) => f.stampPolygon(yard, undefined, 1), [{ ring: yard, cls: GRAVEL }], [{ ring: [[27.5, 5], [34, 5], [34, 45], [27.5, 45]], cls: ASPHALT, owner: 0 }]);
        for (let z = 13.13; z < 37; z += 0.71) for (const x of [29.13, 33.41, 38.37]) expect(at(x, z), `${x}, ${z}`).toEqual([GRAVEL]);
    });
    it('is not worked out where all is one kind', () => {
        expect(laid(drive.slice(0, 2)).finer).toBeUndefined();
    });
});

import { describe, expect, it } from 'vitest';
import type { XZ } from '@elmhood/town-kit';
import type { Info } from './carriageway.ts';
import { Field } from './field.ts';
import { kindFields } from './kinds.ts';
import { mergedTriangles } from './merge.ts';

const STONE = 2, ASPHALT = 0;
/** A street 5 m wide along z in two parts that meet at (25, 25), and an asphalt lane out of it there, towards +x. */
const road = (i: number, way: string, cls: number, pts: XZ[]) => ({ r: { edge: `${way}:${i}`, kind: 'living_street', width: 5, pts }, i, way, cls }) as unknown as Info;
const drive = [
    road(0, 'street', STONE, [[25, -5], [25, 25]]), road(1, 'street', STONE, [[25, 25], [25, 55]]),
    road(2, 'lane', ASPHALT, [[25, 25], [55, 25]]),
];
const compat = (a: number, b: number) => (drive[a]?.way ?? '') === (drive[b]?.way ?? '');

function laid(list = drive) {
    const f = new Field(0, 0, 50, compat, 3);
    for (const d of list) f.stampBand(d.r.pts, -2.5, 2.5, d.i, 'round', 'round');
    const finer = kindFields(f, { drive: list, compat, cap: () => 'round', lots: [], strips: [], fillet: 3 });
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
    it('is not worked out where all is one kind', () => {
        expect(laid(drive.slice(0, 2)).finer).toBeUndefined();
    });
});

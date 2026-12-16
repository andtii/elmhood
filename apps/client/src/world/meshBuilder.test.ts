// MeshBuilder's geometry (town-kit): packed, quads of four vertices, the wide triangles first; and
// the same in parts, so that a big building's isn't one long step (steps.ts).
import { describe, expect, it } from 'vitest';
import { Color, DataUtils, type BufferGeometry } from 'three';
import { MeshBuilder, type FacadeVertex, type V3 } from '@elmhood/town-kit';

const RED = new Color(0.5, 0.1, 0.05), GREY = new Color(0.25, 0.25, 0.25);
/** A wall with windows (or plain), a thin rail along it and a triangle by itself. */
function built(style: number) {
    const m = new MeshBuilder(), f = (u: number, v: number): FacadeVertex => [u, v, 8, 0, style, 2.8, 5.6, 0.123456789];
    const rail: V3[] = [[0, 1, 0.1], [8, 1, 0.1], [8, 1.02, 0.1], [0, 1.02, 0.1]];
    m.quad(rail[0]!, rail[1]!, rail[2]!, rail[3]!, GREY, [0, 0, 1]);
    m.quad([0, 0, 0], [8, 0, 0], [8, 5, 0], [0, 5, 0], RED, [0, 0, 1], f(0, 0), f(8, 0), f(8, 5), f(0, 5));
    m.tri([0, 0, 0], [0, 0, -3], [0, 4, 0], RED, [-1, 0, 0]);
    return m;
}
const numbers = (g: BufferGeometry) => ({ ...Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, [...a.array]])), index: [...g.index!.array], wide: g.userData.wide as number[], r: g.boundingSphere!.radius });

describe('a builder\'s geometry', () => {
    it('writes a quad as four vertices, and the wide triangles first', () => {
        const g = built(1).geometry(), at = g.attributes.position!, i = g.index!;
        expect([at.count, i.count]).toEqual([4 + 4 + 3, 15]);
        // the wall and the triangle are wider than 0.4 m, the rail narrower than 0.03
        expect(g.userData.wide).toEqual([9, 9, 9, 9, 9, 9]);
        expect([...Array(15).keys()].map((k) => at.getY(i.getX(k)) >= 1 && at.getZ(i.getX(k)) > 0.05)).toEqual([...Array(9).fill(false), ...Array(6).fill(true)]);
    });
    it('keeps each vertex\'s colour, normal and facade data, the seed exact where windows are scattered by it', () => {
        const g = built(1).geometry(), c = g.attributes.color!, n = g.attributes.normal!, b = g.attributes.facadeB!;
        expect([c.array[0], c.array[16]].map((v) => DataUtils.fromHalfFloat(v!))).toEqual([0.25, 0.5]);
        expect([0, 4, 8].map((v) => [n.getX(v), n.getY(v), n.getZ(v)])).toEqual([[0, 0, 1], [0, 0, 1], [-1, 0, 0]]);
        expect(b.array).toBeInstanceOf(Float32Array);
        expect([...b.array].slice(16, 20)).toEqual([1, Math.fround(2.8), Math.fround(5.6), Math.fround(0.123456789)]);
        expect([...b.array].slice(0, 4)).toEqual([0, 0, 0, 0]);
        const plain = built(0).geometry().attributes.facadeB!;
        expect(plain.array).toBeInstanceOf(Uint16Array);
        expect(DataUtils.fromHalfFloat(plain.array[17]!)).toBeCloseTo(2.8, 2);
    });
    it('is the same made in parts, with a breath between them, and empties the builder', () => {
        const m = built(1), parts = m.geometryParts();
        let breaths = 0, r = parts.next();
        for (; !r.done; r = parts.next()) breaths++;
        expect(breaths).toBe(3);
        expect(numbers(r.value)).toEqual(numbers(built(1).geometry()));
        expect(m.triangles).toBe(0);
    });
});

import { describe, expect, it } from 'vitest';
import { BufferGeometry, Float16BufferAttribute, Float32BufferAttribute } from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import { Color } from 'three';
import { buffersOf, inOrder, inPieces, pack, unpack, type Trimesh } from './packed.ts';

describe('pack and unpack', () => {
    it('gives back a building\'s geometry as it was', () => {
        const m = new MeshBuilder(), red = new Color('#a33');
        m.quad([0, 0, 0], [4, 0, 0], [4, 3, 0], [0, 3, 0], red);
        const g = m.geometry(), back = unpack(structuredClone(pack(g)));
        expect(Object.keys(back.attributes)).toEqual(Object.keys(g.attributes));
        for (const [k, a] of Object.entries(g.attributes)) {
            const b = back.attributes[k]!;
            expect([b.itemSize, b.normalized, b.constructor, [...b.array]], k).toEqual([a.itemSize, a.normalized, a.constructor === Float32BufferAttribute ? b.constructor : a.constructor, [...a.array]]);
        }
        expect([...back.index!.array]).toEqual([...g.index!.array]);
        expect(back.userData).toEqual(g.userData);
        expect(back.boundingSphere!.radius).toBeCloseTo(2.5, 5);
    });
    it('knows half floats, which three tells by their class', () => {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute([0, 0, 0], 3));
        g.setAttribute('color', new Float16BufferAttribute([0x3c00, 0, 0, 0x3c00], 4));
        const back = unpack(pack(g));
        expect((back.attributes.color as unknown as { isFloat16BufferAttribute?: boolean }).isFloat16BufferAttribute).toBe(true);
        expect(buffersOf([pack(g), null], [])).toHaveLength(2);
    });
});

describe('inPieces', () => {
    const n = 20, vertices: number[] = [], indices: number[] = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) vertices.push(i, 0, j * 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; indices.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    const whole = { vertices: Float32Array.from(vertices), indices: Uint32Array.from(indices) };
    const corners = (m: Trimesh) => Array.from({ length: m.indices.length / 3 }, (_, t) => [0, 1, 2].map((k) => { const v = m.indices[t * 3 + k]! * 3; return [...m.vertices.subarray(v, v + 3)].join(); }).join(' '));
    it('has every triangle once, wound as it was, in pieces small enough', () => {
        const parts = inPieces(whole, 150);
        expect(parts.length).toBeGreaterThan(4);
        for (const p of parts) expect(p.indices.length / 3).toBeLessThanOrEqual(150);
        expect(parts.flatMap(corners).sort()).toEqual(corners(whole).sort());
    });
    it('leaves a small one whole', () => expect(inPieces(whole, 1000)).toEqual([whole]));
});

describe('inOrder', () => {
    it('puts numbers as a sort that compares them does, those alike in the order they stood', () => {
        const some = [0, -0, 1e-40, -1e-40, 3.5, -3.5, 1e30, -1e30, 3.5, 0, -7, -7.000001];
        const v = Float32Array.from({ length: 3000 }, (_, k) => (k < some.length ? some[k]! : Math.round(Math.sin(k * 12.9898) * 400) / 8));
        const plainly = Uint32Array.from({ length: v.length }, (_, k) => k).sort((a, b) => v[a]! - v[b]!);
        expect([...inOrder(v)]).toEqual([...plainly]);
    });
});

// The terrain in two parts: what a trench or a passage may reach, drawn by the shader that leaves
// pixels out, and the rest, which is most of it.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Texture } from 'three';
import { describe, expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { workTile } from '../tileWork.ts';
import { terrainMaterial } from './materials.ts';
import { cutLast } from './shape.ts';
import type { Cut } from './surf.ts';

const tile = (id: string): GenTile => JSON.parse(readFileSync(resolve(process.cwd(), `../../town/tiles/${id}/tile.gen.json`), 'utf8'));
const inside = (cuts: readonly Cut[], x: number, z: number) => cuts.some((c) => {
    const dx = c.b[0] - c.a[0], dz = c.b[1] - c.a[1], s = Math.max(0, Math.min(1, ((x - c.a[0]) * dx + (z - c.a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - c.a[0] - s * dx, z - c.a[1] - s * dz) < c.hw;
});
const keys = (index: ArrayLike<number>) => Array.from({ length: index.length / 3 }, (_, t) => `${index[t * 3]} ${index[t * 3 + 1]} ${index[t * 3 + 2]}`).sort();

describe('the terrain\'s triangles, those a cut reaches last', () => {
    it('leaves a tile without cuts as it is', () => {
        expect(cutLast(new Float32Array(9), [0, 1, 2], [])).toEqual({ index: [0, 1, 2], clear: 3 });
    });
    it('finds a cut that only crosses a corner of a triangle, and one inside it', () => {
        const pos = new Float32Array([0, 0, 0, 5, 0, 0, 0, 0, 5, 100, 0, 0, 105, 0, 0, 100, 0, 5]), idx = [0, 1, 2, 3, 4, 5];
        expect(cutLast(pos, idx, [{ a: [4.9, -3], b: [4.9, 3], hw: 0.2 }])).toEqual({ index: [3, 4, 5, 0, 1, 2], clear: 3 });
        expect(cutLast(pos, idx, [{ a: [101.5, 1.5], b: [101.6, 1.6], hw: 0.1 }])).toEqual({ index: [0, 1, 2, 3, 4, 5], clear: 3 });
    });
    it('has every triangle of the station\'s tile once, and nothing of a cut in the first part', () => {
        const t = tile('+0_+0'), w = workTile({ tile: t, hand: t.buildings.map((b) => b.id), shops: [], gardens: false });
        const index = w.terrain.index!, pos = w.terrain.attributes.position!.array, n = t.terrain[0].n;
        expect(w.cuts.length).toBeGreaterThan(0);
        expect(new Set(keys(index)).size).toBe((n - 1) * (n - 1) * 2);
        expect(w.clear / index.length).toBeGreaterThan(0.8);
        expect(w.clear).toBeLessThan(index.length);
        for (let k = 0; k < w.clear; k += 3) {
            const at = (a: number, b: number) => [0, 2].map((o) => pos[index[k]! * 3 + o]! * (1 - a - b) + pos[index[k + 1]! * 3 + o]! * a + pos[index[k + 2]! * 3 + o]! * b);
            for (let a = 0; a <= 1; a += 0.25) for (let b = 0; a + b <= 1; b += 0.25) { const [x, z] = at(a, b); if (inside(w.cuts, x, z)) throw new Error(`triangle ${k / 3} reaches a cut at ${x}, ${z}`); }
        }
    });
});

describe('a stairwell in a hall', () => {
    it('is left out of the ground, drawn and solid, and nothing beside it is', () => {
        const t = tile('+1_+1'), job = { tile: t, hand: t.buildings.map((b) => b.id), shops: [], gardens: false };
        const cut: Cut = { a: [291, -294], b: [295, -294], hw: 0.8 }, plain = workTile(job), w = workTile({ ...job, cuts: [cut] });
        expect(w.cuts).toEqual([...plain.cuts, cut]);
        expect(w.clear).toBeLessThan(w.terrain.index!.length);
        // is there ground at (x, z) in the terrain's collider pieces?
        const over = (work: typeof w, x: number, z: number) => work.colliders.some(({ vertices: p, indices: q }) => {
            for (let k = 0; k < q.length; k += 3) {
                const s = [0, 1, 2].map((i) => { const a = q[k + i]! * 3, b = q[k + (i + 1) % 3]! * 3; return (p[b]! - p[a]!) * (z - p[a + 2]!) - (p[b + 2]! - p[a + 2]!) * (x - p[a]!); });
                if (s.every((v) => v > 0) || s.every((v) => v < 0)) return true;
            }
            return false;
        });
        for (const [x, z] of [[291.3, -294.1], [293.1, -293.7], [294.9, -294.2]] as const) { expect(over(plain, x, z)).toBe(true); expect(over(w, x, z)).toBe(false); }
        for (const [x, z] of [[293.1, -292.7], [293.1, -295.3], [297.1, -294.1]] as const) expect(over(w, x, z)).toBe(true);
    });
});

describe('the terrain\'s material', () => {
    const text = (cuts?: Cut[]) => {
        const s = { uniforms: {} as Record<string, unknown>, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <clipping_planes_fragment>\n#include <map_fragment>' };
        const m = terrainMaterial(new Texture(), cuts);
        m.onBeforeCompile(s as never, null!);
        return { ...s, key: m.customProgramCacheKey() };
    };
    it('leaves pixels out only where there is something to cut', () => {
        const plain = text(), cut = text([{ a: [0, 0], b: [1, 0], hw: 1 }]);
        expect(plain.fragmentShader).not.toMatch(/discard|uCut/);
        expect(plain.uniforms).not.toHaveProperty('uCut');
        expect(cut.fragmentShader).toContain('discard');
        expect(cut.uniforms).toHaveProperty('uCut');
        expect(plain.key).not.toBe(cut.key);
    });
});

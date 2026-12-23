// A bare tree is as large as it is in leaf, the few twigs of the coarse one too; each kind the same every time, and no dearer than was settled.
import { describe, expect, it } from 'vitest';
import type { BufferGeometry } from 'three';
import { bareModel } from './bare.ts';
import { speciesModels } from './species.ts';

const box = (...all: BufferGeometry[]) => { const b = all.map((g) => { g.computeBoundingBox(); return g.boundingBox!; }); return { wide: Math.max(...b.map((q) => Math.max(q.max.x, -q.min.x, q.max.z, -q.min.z))), top: Math.max(...b.map((q) => q.max.y)), low: Math.min(...b.map((q) => q.min.y)) }; };
const count = (g: BufferGeometry) => g.index!.count / 3;

describe.each(['linden', 'maple', 'birch'] as const)('a bare %s', (kind) => {
    const bare = bareModel(kind)!, leafy = speciesModels()[kind];
    it('is as high and as wide as in leaf, near and a little way off', () => {
        const a = box(leafy.crown);
        for (const twigs of [bare.twigs, bare.midTwigs]) {
            const b = box(twigs);
            expect(Math.abs(b.top - a.top), 'top').toBeLessThan(0.9); expect(Math.abs(b.wide - a.wide), 'width').toBeLessThan(0.9);
            expect(b.low).toBeGreaterThan(1.8);   // (one walks under it)
        }
    });
    it('costs what it may', () => {
        expect(count(bare.wood) + count(bare.twigs)).toBeLessThan(1700);
        expect(count(bare.midWood) + count(bare.midTwigs)).toBeLessThan(300);
    });
    it('has all its corners in place', () => {
        for (const g of Object.values(bare)) { const p = g.getAttribute('position').array, i = g.index!.array; expect(p.every(Number.isFinite)).toBe(true); expect(Math.max(...i)).toBeLessThan(p.length / 3); }
    });
});
it('a spruce has none', () => { expect(bareModel('spruce')).toBeNull(); });

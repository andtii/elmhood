import { expect, it } from 'vitest';
import { Texture } from 'three';
import { markingMaterial, surfaceMaterial, terrainMaterial } from './materials.ts';

it('the ground is pushed back by its slope, whatever its kind, and what lies on it is pulled the other way', () => {
    const cut = [{ a: [0, 0] as [number, number], b: [1, 0] as [number, number], hw: 1 }];
    for (const m of [terrainMaterial(new Texture()), terrainMaterial(new Texture(), cut), terrainMaterial(new Texture(), [], true)]) {
        expect(m.polygonOffset).toBe(true);
        expect(m.polygonOffsetFactor).toBeGreaterThan(0);
    }
    for (const m of [surfaceMaterial, markingMaterial]) expect(m.polygonOffsetFactor).toBeLessThan(0);
});

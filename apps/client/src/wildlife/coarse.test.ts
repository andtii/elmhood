import { describe, expect, it } from 'vitest';
import type { BufferGeometry } from 'three';
import { boarBody, boarHead, boarLeg } from './boarModel.ts';
import { deerBody, deerHead, deerLeg } from './model.ts';
import { rabbitBody, rabbitHead, rabbitLeg } from './rabbitModel.ts';
import { coarse } from './coarse.ts';

describe('the animals seen from far off', () => {
    const parts: [string, () => BufferGeometry, number][] = [
        ['boar body', boarBody, 0.15], ['boar head', boarHead, 0.105], ['boar leg', boarLeg, 0.045],
        ['deer body', deerBody, 0.13], ['deer head', deerHead, 0.091], ['deer leg', deerLeg, 0.039],
        ['rabbit body', rabbitBody, 0.055], ['rabbit head', rabbitHead, 0.0385], ['rabbit leg', rabbitLeg, 0.0165],
    ];
    for (const [name, make, cell] of parts) it(`${name}: a fraction of the triangles, much the same shape`, () => {
        const g = make(), far = coarse(g, cell);
        const tris = (x: BufferGeometry) => x.attributes.position.count / 3;
        expect(tris(far)).toBeGreaterThan(5);
        expect(tris(far)).toBeLessThan(tris(g) * 0.8);
        g.computeBoundingBox(); far.computeBoundingBox();
        for (const k of ['x', 'y', 'z'] as const) {
            expect(Math.abs(far.boundingBox!.min[k] - g.boundingBox!.min[k])).toBeLessThan(cell);
            expect(Math.abs(far.boundingBox!.max[k] - g.boundingBox!.max[k])).toBeLessThan(cell);
        }
        expect([...far.attributes.normal.array].every(Number.isFinite)).toBe(true);
    });
});

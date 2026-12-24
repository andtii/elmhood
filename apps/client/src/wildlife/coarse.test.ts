import { describe, expect, it } from 'vitest';
import type { BufferGeometry } from 'three';
import { boarBody, boarHead, boarLeg } from './boarModel.ts';
import { deerBody, deerHead, deerLeg } from './model.ts';
import { rabbitBody, rabbitHead, rabbitLeg } from './rabbitModel.ts';
import { cowBody, cowHead, cowLeg } from './cowModel.ts';
import { horseBody, horseHead, horseLeg } from './horseModel.ts';
import { sheepBody, sheepHead, sheepLeg } from './sheepModel.ts';
import { coarse } from './coarse.ts';
import { melted } from './shapes.ts';
import { Color } from 'three';

describe('the animals seen from far off', () => {
    const parts: [string, () => BufferGeometry, number][] = [
        ['boar body', boarBody, 0.15], ['boar head', boarHead, 0.105], ['boar leg', boarLeg, 0.045],
        ['deer body', deerBody, 0.13], ['deer head', deerHead, 0.091], ['deer leg', deerLeg, 0.039],
        ['cow body', cowBody, 0.32], ['cow head', cowHead, 0.224], ['cow leg', cowLeg, 0.096],
        ['horse body', horseBody, 0.3], ['horse head', horseHead, 0.21], ['horse leg', horseLeg, 0.09],
        ['sheep body', sheepBody, 0.17], ['sheep head', sheepHead, 0.119], ['sheep leg', sheepLeg, 0.051],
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

describe('balls under one skin', () => {
    const red = new Color(1, 0, 0), blue = new Color(0, 0, 1), [a, b] = melted([[1, 1, 1, 0, 0, 0, red, 24, 16], [1, 1, 1, 0, 0, 1.2, blue, 24, 16]], 0.2);
    /** What the first ball has at its corner nearest (x, y, z). */
    const at = (x: number, y: number, z: number) => {
        const { position: p, normal: n, color: c } = a!.attributes;
        let best = 0, d = Infinity;
        for (let i = 0; i < p!.count; i++) { const e = Math.hypot(p!.getX(i) - x, p!.getY(i) - y, p!.getZ(i) - z); if (e < d) { d = e; best = i; } }
        return { nz: n!.getZ(best), red: c!.getX(best), blue: c!.getZ(best) };
    };
    it('are as they were far from each other, and alike where they meet', () => {
        expect(at(0, 0, -1)).toMatchObject({ red: 1, blue: 0 });
        expect(at(0, 0, -1).nz).toBeCloseTo(-1, 2);
        // (in the seam, 0.6 along and 0.8 out: halfway between the two, straight out from both)
        const seam = at(0.8, 0, 0.6);
        expect(seam.red).toBeGreaterThan(0.3); expect(seam.blue).toBeGreaterThan(0.3);
        expect(Math.abs(seam.nz)).toBeLessThan(0.25);
        for (const g of [a!, b!]) { const n = g.attributes.normal!; for (let i = 0; i < n.count; i++) expect(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1)).toBeLessThan(1e-3); }
    });
});

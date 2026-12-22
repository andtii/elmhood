// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
vi.hoisted(() => {
    const noop = (): unknown => ctx;
    const ctx: unknown = new Proxy({}, {
        get: (_, k) => k === 'getImageData' || k === 'createImageData'
            ? (_x: number, _y: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h })
            : k === 'measureText' ? () => ({ width: 1 }) : noop,
        set: () => true,
    });
    HTMLCanvasElement.prototype.getContext = (() => ctx) as unknown as HTMLCanvasElement['getContext'];
});
import { Vector3, type InstancedMesh } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { fitSeen, sortSeen } from '../asSeen.ts';
import { buildTrees } from './trees.ts';
import { SPECIES, speciesModels } from './species.ts';
import type { TreeInst } from './placement.ts';

describe('sortSeen', () => {
    it('has every tree once: the near ones first, then those that throw a shadow, the other coarse ones, the rest', () => {
        const at = new Float32Array(400);
        for (let k = 0; k < 200; k++) at.set([(k * 37) % 250, 0], k * 2);
        const order = new Uint16Array(200), c = sortSeen(at, 10, 0, order, 45, 130, 110);
        expect([...order].sort((a, b) => a - b)).toEqual([...Array(200).keys()]);
        [...order].forEach((k, i) => {
            const d = Math.abs(at[k * 2]! - 10);
            if (i < c.near) expect(d).toBeLessThan(45);
            else if (i < c.near + c.shadow) expect(d >= 45 && d < 110).toBe(true);
            else if (i < c.near + c.mid) expect(d >= 110 && d < 130).toBe(true);
            else expect(d).toBeGreaterThanOrEqual(130);
        });
    });
});

describe('buildTrees', () => {
    const trees: TreeInst[] = Array.from({ length: 300 }, (_, k) => ({ sp: SPECIES[k % 5]!, x: (k * 37) % 250, y: 140, z: -(k * 91) % 250, yaw: k, s: 1, sy: 1, hsl: [0.2, 0.4, 0.5] }));
    const tile = { bounds: { minX: 0, maxX: 250, minZ: -250, maxZ: 0 } } as GenTile;
    it('draws each tree just once from wherever one looks, all of them', () => {
        const w = buildTrees(tile, trees)!, crowns = new Set(Object.values(speciesModels()).flatMap((m) => [m.crown, m.midCrown, m.low]));
        for (const eye of [{ x: 20, z: -30 }, { x: 125, z: -125 }, { x: 125, z: -124 }, { x: 900, z: 0 }, { x: 249, z: -249 }]) {
            fitSeen(eye, true);
            const seen: string[] = [];
            w.object.traverse((o) => {
                const im = o as InstancedMesh;
                if (!im.isInstancedMesh || !crowns.has(im.geometry)) return;
                expect(im.visible).toBe(im.count > 0);
                for (let i = 0; i < im.count; i++) {
                    const x = im.instanceMatrix.array[i * 16 + 12]!, y = im.instanceMatrix.array[i * 16 + 13]!, z = im.instanceMatrix.array[i * 16 + 14]!;
                    seen.push(`${x}, ${z}`);
                    expect(im.boundingSphere!.containsPoint(new Vector3(x, y + 17, z))).toBe(true);
                }
            });
            expect(seen.sort()).toEqual(trees.map((t) => `${t.x}, ${t.z}`).sort());
        }
        w.dispose();
    });
    it('the coarse models are less than half the triangles, and about as large', () => {
        for (const m of Object.values(speciesModels())) {
            const n = (g: typeof m.low) => g.index!.count;
            expect(n(m.midCrown) + n(m.midTrunk)).toBeLessThan((n(m.crown) + n(m.trunk)) / 2);
            m.crown.computeBoundingBox(); m.midCrown.computeBoundingBox();
            const a = m.crown.boundingBox!, b = m.midCrown.boundingBox!;
            for (const k of ['x', 'y', 'z'] as const) expect(Math.abs((a.max[k] - a.min[k]) / (b.max[k] - b.min[k]) - 1), k).toBeLessThan(0.2);
        }
    });
});

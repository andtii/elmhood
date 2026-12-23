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
import { Frustum, Matrix4, OrthographicCamera, PerspectiveCamera, Quaternion, Vector3, type InstancedMesh } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { fitSeen, inView, lookFrom, sortSeen } from '../asSeen.ts';
import { buildTrees } from './trees.ts';
import seasonalSource from './materials.ts?raw';
import { SPECIES, speciesModels } from './species.ts';
import { SIZE, measuredTree, type TreeInst } from './placement.ts';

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
    it('has every far tree that is in view drawn, however the camera turns or jumps, few of the others, and all the near ones', () => {
        let r = 3;
        const next = () => (r = (r * 16807) % 2147483647) / 2147483647;
        const wood: TreeInst[] = Array.from({ length: 1500 }, (_, k) => ({ sp: SPECIES[k % 5]!, x: next() * 250, y: 130 + next() * 20, z: -next() * 250, yaw: k, s: 0.5 + next(), sy: 0.5 + next(), hsl: [0.2, 0.4, 0.5] }));
        const w = buildTrees(tile, wood)!, m = speciesModels(), far = new Set(Object.values(m).map((q) => q.low)), crowns = new Set(Object.values(m).flatMap((q) => [q.crown, q.midCrown]));
        const eye = new PerspectiveCamera(65, 0.46, 0.1, 2000), v = new Vector3(), mat = new Matrix4(), shares: number[] = [];
        let fills = 0, looks = 0;
        const away = inView(() => { fills++; });
        const check = () => {
            looks++;
            eye.updateMatrixWorld(true);
            lookFrom(eye);
            const drawn = new Set<string>(), f = new Frustum().setFromProjectionMatrix(mat.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
            let n = 0;
            w.object.traverse((o) => {
                const im = o as InstancedMesh;
                if (!im.isInstancedMesh || !(far.has(im.geometry) || crowns.has(im.geometry))) return;
                for (let i = 0; i < im.count; i++) drawn.add(`${im.instanceMatrix.array[i * 16 + 12]}, ${im.instanceMatrix.array[i * 16 + 14]}`);
                if (far.has(im.geometry)) n += im.count;
            });
            let missing = 0, others = 0;
            for (const t of wood) {
                const has = drawn.has(`${Math.fround(t.x)}, ${Math.fround(t.z)}`), away = Math.hypot(t.x - eye.position.x, t.z - eye.position.z) > 150;
                if (!away) { if (!has && Math.hypot(t.x - eye.position.x, t.z - eye.position.z) < 120) missing++; continue; }
                others++;
                if (has) continue;
                // not drawn: no corner of its model is in view
                const p = m[t.sp].low.getAttribute('position');
                mat.compose(v.set(t.x, t.y, t.z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), t.yaw), new Vector3(t.s, t.sy, t.s));
                for (let i = 0; i < p.count; i++) if (f.containsPoint(v.fromBufferAttribute(p, i).applyMatrix4(mat))) { missing++; break; }
            }
            expect(missing).toBe(0);
            shares.push(others ? n / others : 0);
        };
        for (const [aspect, fov] of [[0.46, 65], [1.44, 65], [2.2, 40]] as const) {
            eye.aspect = aspect; eye.fov = fov; eye.updateProjectionMatrix();
            for (const [x, y, z] of [[-40, 142, -120], [125, 145, -10], [240, 150, -240], [100, 260, 80]] as const) {
                eye.position.set(x, y, z);
                fitSeen(eye.position, true);
                for (let k = 0; k < 14; k++) { eye.rotation.set(y > 200 ? -0.7 : (k % 5) * 0.1 - 0.2, k < 8 ? k * 0.785 : k * 0.05, 0, 'YXZ'); check(); }
                // a few steps on, with nothing sorted again
                eye.position.x += 4; eye.position.z -= 3.5; check();
            }
        }
        expect(shares.reduce((a, b) => a + b) / shares.length).toBeLessThan(0.45);
        // (small turns don't work it all out again)
        expect(fills).toBeLessThan(looks * 0.95);
        away();
        // a camera without a perspective: all of them
        lookFrom(new OrthographicCamera());
        w.dispose();
    }, 60_000);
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

describe('measuredTree', () => {
    it('is as high as it was measured, and its crown as wide', () => {
        const tile = { terrain: [{ step: 5, n: 3, origin: [0, 0], heights: Array(9).fill(100) }] } as unknown as GenTile, models = speciesModels();
        for (const sp of SPECIES) {
            const t = measuredTree(tile, 5, 5, 18, 6, sp), at = models[sp].low.getAttribute('position').array;
            let high = 0, out = 0;
            for (let i = 0; i < at.length; i += 3) { high = Math.max(high, at[i + 1]! * t.sy); out = Math.max(out, Math.hypot(at[i]!, at[i + 2]!) * t.s); }
            expect(t.y).toBeCloseTo(99.9);
            expect(Math.abs(high - 18), `${sp} ${SIZE[sp].high}: ${high}`).toBeLessThan(2);
            expect(Math.abs(out - 6), `${sp} ${SIZE[sp].crown}: ${out}`).toBeLessThan(1.2);
        }
    });
    it('no corner of a conifer counts as leaves, and every corner of a leafy crown does', () => {
        // where the shader draws the line (materials.ts `seasonal`), as the graphics card reads it
        const line = Math.fround(Number(/step\(uv\.x, ([\d.]+)\)/.exec(seasonalSource)![1]));
        for (const [name, m] of Object.entries(speciesModels())) for (const g of [m.crown, m.midCrown]) {
            const uv = g.getAttribute('uv'), leaves = Array.from({ length: uv.count }, (_, i) => uv.getX(i) <= line);
            expect(leaves.every((l) => l === (name !== 'pine' && name !== 'spruce')), name).toBe(true);
        }
    });
});

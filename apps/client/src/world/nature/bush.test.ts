// @vitest-environment happy-dom
// The gardens' bushes: as large near as far, broad on the ground, few triangles, flowers on their leaves; and every one in a garden is drawn, once.
import '../paintsNothing.ts';
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { PerspectiveCamera, Triangle, Vector3, type BufferGeometry, type InstancedMesh } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { fitSeen, lookFrom } from '../asSeen.ts';
import { workTile } from '../tileWork.ts';
import { BUSH, bushLook, bushModels, type BushAt } from './bush.ts';
import { FAR_LEAVES } from './species.ts';
import { buildBushes } from './trees.ts';

const corners = (g: BufferGeometry, only: (i: number) => boolean = () => true) => { const p = g.getAttribute('position'); return Array.from({ length: p.count }, (_, i) => i).filter(only).map((i) => new Vector3().fromBufferAttribute(p, i)); };
const wide = (at: Vector3[]) => Math.max(...at.map((p) => Math.hypot(p.x, p.z))), high = (at: Vector3[]) => Math.max(...at.map((p) => p.y));

describe('a bush', () => {
    const { near, low, bloom, twigs } = bushModels(), uv = low.getAttribute('uv'), lumps = corners(low, (i) => uv.getX(i) === FAR_LEAVES);
    it('is as large in full as from far off, and as it says; its bare boughs are no larger', () => {
        // (a card's corners stand out past its leaves)
        for (const [at, room] of [[corners(near), 0.35], [lumps, 0.2]] as const) { expect(Math.abs(high(at) / BUSH.high - 1)).toBeLessThan(room); expect(Math.abs(wide(at) / BUSH.wide - 1)).toBeLessThan(room); }
        expect(high(corners(low))).toBeLessThan(BUSH.high * 1.15); expect(wide(corners(low))).toBeLessThan(BUSH.wide * 1.15);
    });
    it('stands broad on the ground, in few triangles', () => {
        for (const at of [corners(near), lumps]) { const foot = at.filter((p) => p.y < 0.25); expect(Math.min(...foot.map((p) => p.y))).toBeLessThan(0.05); expect(wide(foot)).toBeGreaterThan(0.55 * wide(at)); }
        expect(near.index!.count / 3).toBeLessThan(100); expect(low.index!.count / 3).toBeLessThan(80);
    });
    it('bare, has thin boughs that begin in the ground, as high and wide as its leaves', () => {
        const at = corners(twigs);
        expect(Math.min(...at.map((p) => p.y))).toBeLessThan(0);
        expect(Math.abs(high(at) / BUSH.high - 1)).toBeLessThan(0.3); expect(Math.abs(wide(at) / BUSH.wide - 1)).toBeLessThan(0.3);
        expect(twigs.index!.count / 3).toBeLessThan(90);
        // each branch begins where another ends, and the first ones at the foot
        const p = twigs.getAttribute('position'), v = (k: number) => new Vector3().fromBufferAttribute(p, k), middle = (k: number) => v(k).add(v(k + 1)).multiplyScalar(0.5);
        for (let k = 0; k < p.count - 8; k += 12) { expect(Math.hypot(middle(k).x, middle(k).z)).toBeLessThan(0.12); for (const b of [k + 4, k + 8]) expect(middle(b).distanceTo(middle(k + 2))).toBeLessThan(0.001); }
    });
    it('has its flowers on its leaves', () => {
        const p = near.getAttribute('position'), i = near.index!, v = (k: number) => new Vector3().fromBufferAttribute(p, i.getX(k)), leaves = Array.from({ length: i.count / 3 }, (_, k) => new Triangle(v(k * 3), v(k * 3 + 1), v(k * 3 + 2)));
        for (const c of corners(bloom)) expect(Math.min(...leaves.map((t) => t.closestPointToPoint(c, new Vector3()).distanceTo(c)))).toBeLessThan(0.12);
        const looks = Array.from({ length: 200 }, (_, k) => bushLook((k + 0.5) / 200));
        expect(looks.filter((l) => l.bloom).length).toBe(90);
        expect(new Set(looks.map((l) => `${l.bloom}`)).size).toBeGreaterThan(4);
    });
});

describe('the bushes of a tile', () => {
    const t = loadedTile(resolve(process.cwd(), '../..'), '+1_-3')!.t as GenTile, shrubs = workTile({ tile: t, hand: [], shops: [], gardens: true }).garden!.shrubs;
    it('are all drawn, each once, in full near the camera only', () => {
        expect(shrubs.length).toBeGreaterThan(20);
        const w = buildBushes(t, shrubs)!, { near, low } = bushModels();
        for (const [x, z] of [[shrubs[0]!.x, shrubs[0]!.z], [t.bounds.minX, t.bounds.minZ], [t.bounds.maxX + 300, t.bounds.maxZ]] as const) {
            fitSeen({ x, z }, true);
            const seen: string[] = [];
            w.object.traverse((o) => {
                const im = o as InstancedMesh;
                if (!im.isInstancedMesh || (im.geometry !== near && im.geometry !== low)) return;
                for (let i = 0; i < im.count; i++) {
                    const at = [im.instanceMatrix.array[i * 16 + 12]!, im.instanceMatrix.array[i * 16 + 14]!] as const;
                    seen.push(`${at}`);
                    expect(Math.hypot(at[0] - x, at[1] - z) < 60 || im.geometry === low).toBe(true);
                }
            });
            expect(seen.toSorted()).toEqual(shrubs.map((b) => `${Math.fround(b.x)},${Math.fround(b.z)}`).toSorted());
        }
        w.dispose();
    });
    it('of those that lie all over town, only the ones in view, and none farther off than said', () => {
        // a row to the north and one to the south, 60 to 200 m off
        const row = [-1, 1].flatMap((s) => Array.from({ length: 15 }, (_, i): BushAt => ({ x: 0, y: 0, z: s * (60 + 10 * i), yaw: 0, s: 1, v: 0.3 }))), eye = new PerspectiveCamera(50, 1.5, 0.1, 1000);
        eye.position.set(0, 2, 0); eye.updateMatrixWorld(true);
        const w = buildBushes({ bounds: { minX: 0, maxX: 0, minZ: -200, maxZ: 200 } }, row, 160)!, zs = () => {
            fitSeen({ x: 0, z: 0 }, true); lookFrom(eye);
            const out: number[] = [];
            w.object.traverse((o) => { const im = o as InstancedMesh; if (im.isInstancedMesh && im.geometry === bushModels().low) for (let i = 0; i < im.count; i++) out.push(im.instanceMatrix.array[i * 16 + 14]!); });
            return out.toSorted((a, b) => a - b);
        };
        const ahead = Array.from({ length: 10 }, (_, i) => -150 + 10 * i);
        expect(zs()).toEqual(ahead);
        eye.rotation.y = Math.PI; eye.updateMatrixWorld(true);
        expect(zs()).toEqual(ahead.map((z) => -z).toReversed());
        w.dispose();
    });
    it('none for a garden without', () => { expect(buildBushes(t, [])).toBeNull(); });
});

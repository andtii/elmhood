// The wood's edge and the heaps of stones in the fields.
import { MeshBuilder, boulderHeap } from '@elmhood/town-kit';
import { describe, expect, it } from 'vitest';
import { byCairn, cairns, edgeSquares, packEdge, unpackEdge, woodEdge } from './woodEdge.ts';

const wood = (x: number) => x < 100, open = (x: number) => x >= 100;

describe('the edge of a wood', () => {
    const all = woodEdge(0, 0, 500, wood, open);
    it('has young trees out of it, small ones, none far out, in thickets with gaps between', () => {
        expect(all.length).toBeGreaterThan(40);
        for (const [x, , s] of all) { expect(x).toBeGreaterThanOrEqual(100); expect(x).toBeLessThan(109.5); expect(s).toBeGreaterThan(0.1); expect(s).toBeLessThan(0.6); }
        const z = all.map((t) => t[1]).sort((a, b) => a - b), gaps = z.slice(1).map((v, i) => v - z[i]!);
        expect(Math.max(...gaps)).toBeGreaterThan(20);
        expect(gaps.filter((g) => g < 4).length).toBeGreaterThan(gaps.length / 2);
    });
    it('is the same however the land is cut in cells, and nothing where nothing may stand', () => {
        const cells = [0, 250].flatMap((x) => [0, 250].flatMap((z) => woodEdge(x, z, 250, wood, open)));
        const key = (l: [number, number, number][]) => l.map((t) => t.map((v) => v.toFixed(3)).join()).sort();
        expect(key(cells)).toEqual(key(all));
        expect(woodEdge(0, 0, 250, wood, () => false)).toEqual([]);
    });
    it('comes to a village tile as it was worked out', () => {
        for (const b of [{ minX: 0, minZ: 0 }, { minX: -250, minZ: 750 }, { minX: 13750, minZ: -16250 }]) {
            const w = (x: number) => x < b.minX + 100, args = [b.minX, b.minZ, 250, w, () => true] as const, all = woodEdge(...args);
            expect(all.length).toBeGreaterThan(10);
            expect(unpackEdge(packEdge(edgeSquares(...args), b), b)).toEqual(all);
        }
    });
});

describe('stones cleared off the fields', () => {
    it('lie in a heap here and there, whole in one cell, with room round it', () => {
        const all = cairns(0, 0, 5000, () => true);
        expect(all.length / 400).toBeGreaterThan(0.8); expect(all.length / 400).toBeLessThan(1.6);
        for (const { x, z, r } of all) for (const v of [x, z]) { const in_ = ((v % 250) + 250) % 250; expect(Math.min(in_, 250 - in_)).toBeGreaterThan(r + 2.5); }
        expect(cairns(0, 0, 5000, (x) => x % 40 < 20).length).toBeLessThan(all.length);
        for (const c of all) for (const [x, z] of byCairn(c)) expect(Math.hypot(x - c.x, z - c.z)).toBeGreaterThan(c.r);
    });
    it('is a heap: on the ground, as high and wide as said, solid, and cheap', () => {
        const m = new MeshBuilder(), solid = new MeshBuilder();
        boulderHeap({ m, solid, y: () => 10, month: 6 }, 50, 50, 2.6, 1.1);
        let top = 0, out = 0;
        for (let k = 0; k < m.pos.length; k += 3) { top = Math.max(top, m.pos[k + 1]! - 10); out = Math.max(out, Math.hypot(m.pos[k]! - 50, m.pos[k + 2]! - 50)); }
        expect(top).toBeGreaterThan(0.9); expect(top).toBeLessThan(1.7);
        expect(out).toBeGreaterThan(2.3); expect(out).toBeLessThan(3.6);
        expect(m.triangles).toBeLessThan(600);
        expect(solid.triangles).toBeGreaterThan(20);
    });
});

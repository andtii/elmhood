import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BusGlow, edgeOf, nowhere } from './glow.ts';

describe("the light from a bus's windows", () => {
    it('begins at the kerb and lies on the pavement where there is one, else on the road by the side', () => {
        const kerb = edgeOf(1.27, (out) => (out > 1.7 ? 0.14 : 0));
        expect(kerb.out).toBeGreaterThan(1.7); expect(kerb.out).toBeLessThan(1.9); expect(kerb.y).toBeCloseTo(0.16);
        for (const road of [() => 0, () => null, (out: number) => (out > 1.5 ? 0.9 : 0)]) {
            const e = edgeOf(1.27, road);
            expect(e.out).toBeLessThan(1.27); expect(e.y).toBeLessThan(0.1);
        }
    });
    it('lies along both sides of the bus, from just under them', () => {
        const g = new BusGlow(), m = new Matrix4(), at = new Matrix4(), p = new Vector3();
        const b = nowhere();
        for (let i = 0; i < 2; i++) { g.bus(m, 12, 2.55, false, b, 10, 1); g.flush(); }
        expect(g.mesh.count).toBe(4);
        const pos = g.mesh.geometry.getAttribute('position'), sides = new Set<number>();
        for (let i = 0; i < 4; i++) {
            g.mesh.getMatrixAt(i, at);
            for (let k = 0; k < pos.count; k++) {
                p.fromBufferAttribute(pos, k).applyMatrix4(at);
                expect(Math.abs(p.x)).toBeGreaterThan(1.1); expect(Math.abs(p.x)).toBeLessThan(4.5);
                expect(Math.abs(p.z)).toBeLessThan(6); expect(p.y).toBeCloseTo(0.06);
                sides.add(Math.sign(p.x));
            }
        }
        expect(sides.size).toBe(2);
        g.flush();
        expect(g.mesh.visible).toBe(false);
    });
    it('is only at the two nearest, and comes and goes softly as they change places', () => {
        const g = new BusGlow(), m = new Matrix4(), all = [nowhere(), nowhere(), nowhere(), nowhere()], was = [0, 0, 0, 0];
        const run = (dist: number[], pictures: number) => {
            for (let k = 0; k < pictures; k++) {
                all.forEach((b, i) => g.bus(m, 12, 2.55, false, b, dist[i]!, 1 / 60));
                g.flush();
                expect(g.mesh.count).toBeLessThanOrEqual(2 * 4);
                all.forEach((b, i) => { expect(Math.abs(b.light - was[i]!)).toBeLessThan(0.05); was[i] = b.light; });
            }
        };
        run([10, 20, 30, 40], 60);
        expect(all.map((b) => b.light)).toEqual([1, 1, 0, 0]);
        run([10, 30, 20, 40], 15);
        expect(all[1]!.light).toBeGreaterThan(0.3); expect(all[2]!.light).toBe(0);   // (the one goes out before the other comes)
        run([10, 30, 20, 40], 90);
        expect(all.map((b) => b.light)).toEqual([1, 0, 1, 0]);
    });
});

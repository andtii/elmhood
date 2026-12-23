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
        g.bus(m, 12, 2.55, false, nowhere()); g.flush();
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
});

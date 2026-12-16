import { expect, test, vi } from 'vitest';
import { BoxGeometry, CapsuleGeometry, Color, Vector3 } from 'three';
import { joined, painted, rod } from './painted.ts';

test('a shape is painted all over, in a colour or a name of one', () => {
    for (const c of ['#c8262b', new Color('#c8262b')]) {
        const g = painted(new BoxGeometry(), c), a = g.attributes.color!.array, want = new Color('#c8262b');
        expect(g.attributes.uv).toBeUndefined();
        expect(a.length).toBe(24 * 3);
        for (let i = 0; i < a.length; i += 3) expect([a[i], a[i + 1], a[i + 2]].map((x) => x!.toFixed(5))).toEqual([want.r, want.g, want.b].map((x) => x.toFixed(5)));
    }
});

test('parts with and without an index become one geometry, and are let go of', () => {
    const parts = [painted(new BoxGeometry(), '#fff'), painted(new CapsuleGeometry(0.1, 0.3, 2, 6), '#000'), painted(new BoxGeometry().toNonIndexed(), '#f00')];
    const n = parts.map((p) => (p.index ?? p.attributes.position!).count), gone = vi.fn();
    for (const p of parts) p.addEventListener('dispose', gone);
    const g = joined(parts);
    expect(g.index).toBeNull();
    expect(g.attributes.position!.count).toBe(n[0]! + n[1]! + n[2]!);
    expect(gone).toHaveBeenCalledTimes(3);
});

test('a rod reaches from one end to the other', () => {
    const a = new Vector3(1, 2, 3), b = new Vector3(1.5, 2.5, 2), g = rod(a, b, 0.01);
    g.computeBoundingSphere();
    const { center, radius } = g.boundingSphere!;
    expect(center.distanceTo(a.clone().add(b).divideScalar(2))).toBeLessThan(0.01);
    expect(radius * 2).toBeCloseTo(a.distanceTo(b), 1);
});

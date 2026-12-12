import { describe, expect, it } from 'vitest';
import { discSpec, type DiscSpec } from '@elmhood/protocol';
import { discLines, groundCast, previewPath } from './preview.ts';
import { launch, release, step } from './flight.ts';

const spec = (k: string) => discSpec(k) as DiscSpec;
const flatAt0 = groundCast(() => 0);

describe('the preview of a throw', () => {
    it('shows the first 60 % of the flight, along the real one', () => {
        const pts = previewPath(spec('fairway'), 'bh', 0, 1.2, 0, 0, 0.17, 0.9, 0, flatAt0);
        // the real flight to where it lands
        const v = release('bh', 0, 0.17, 0.9), d = launch(spec('fairway'), 'bh', 0, 1.2, 0, v.vx, v.vy, v.vz, 0, null);
        while (d.phase === 'air') step(d, 1 / 60, flatAt0, null);
        const lastZ = pts[pts.length - 1];
        expect(-lastZ).toBeGreaterThan(-d.z * 0.4);
        expect(-lastZ).toBeLessThan(-d.z * 0.8);
        expect(pts[0]).toBe(0);
        expect(pts.length % 3).toBe(0);
    });
    it('bends with the angle, and stops at rising ground', () => {
        const hyzer = previewPath(spec('fairway'), 'bh', 0, 1.2, 0, 0, 0.17, 1, 0.4, flatAt0);
        expect(hyzer[hyzer.length - 3]).toBeLessThan(-1);
        const hill = groundCast((x, z) => Math.max(0, -z - 20));          // a slope up from 20 m on
        const up = previewPath(spec('fairway'), 'bh', 0, 1.2, 0, 0, 0.17, 1, 0, hill);
        const flat = previewPath(spec('fairway'), 'bh', 0, 1.2, 0, 0, 0.17, 1, 0, flatAt0);
        expect(-up[up.length - 1]).toBeLessThan(-flat[flat.length - 1]);
    });
    it("draws the disc's line thrown hyzer, flat and anhyzer", () => {
        const [h, f, a] = discLines(spec('mid'), 'bh');
        const endX = (l: number[]) => l[l.length - 2]!;
        expect(endX(h!)).toBeLessThan(endX(f!));
        expect(endX(a!)).toBeGreaterThan(endX(f!));
        expect(f![f!.length - 1]).toBeGreaterThan(50);
    });
});

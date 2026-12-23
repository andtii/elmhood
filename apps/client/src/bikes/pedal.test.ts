import { describe, expect, it } from 'vitest';
import { Vector3, type Object3D } from 'three';
import { DEFAULT_LOOK } from '../kuller/look.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { FB } from '../kuller/figure.ts';
import { underPivot } from '../kuller/limbs.ts';
import { RiddenBike } from './model.ts';
import { CRANK } from './pedal.ts';

/** Rides so fast for so long; how high each sole is over the ground, right and left, in every frame of the last seconds. */
function soles(v: number) {
    const a = makeKullerAvatar(DEFAULT_LOOK, undefined, 0.3), bike = new RiddenBike(4711), out: [number, number][] = [];
    bike.seat(a);
    for (let n = 0; n < 300; n++) {
        a.update(1 / 60, 0, 'still', 0);
        bike.update(1 / 60, 0, 0, 0, 0, v);
        a.group.updateMatrixWorld(true);
        const y = (i: number) => a.bones[i]!.getWorldPosition(new Vector3()).y - underPivot(a.bones[i]!.quaternion, 1);
        if (n > 120) out.push([y(FB.legR), y(FB.legL)]);
    }
    bike.unseat(); a.dispose();
    return out;
}

describe('the feet of somebody who cycles', () => {
    it('go round with the pedals, one up as the other is down', () => {
        const s = soles(4), right = s.map((q) => q[0]);
        expect(Math.min(...right)).toBeGreaterThan(0.12);
        expect(Math.min(...right)).toBeLessThan(0.18);
        expect(Math.max(...right)).toBeGreaterThan(0.44);
        expect(Math.max(...right)).toBeLessThan(0.49);
        for (const [r, l] of s) expect(r + l).toBeCloseTo(2 * 0.312, 1);
    });
    it('are on the pedals as they are drawn', () => {
        const a = makeKullerAvatar(DEFAULT_LOOK, undefined, 0.3), bike = new RiddenBike(4711);
        bike.seat(a);
        const cranks = (bike as unknown as { pedals: Object3D }).pedals;
        for (let n = 0; n < 200; n++) {
            a.update(1 / 60, 0, 'still', 0);
            bike.update(1 / 60, 0, 0, 0, 0, 4);
            a.group.updateMatrixWorld(true);
            if (n > 60) for (const [i, e] of [[FB.legR, 1], [FB.legL, -1]] as const) {
                const leg = a.bones[i]!, pedal = cranks.localToWorld(new Vector3(e * 0.12, e * CRANK, 0)), shoe = leg.localToWorld(new Vector3(0, -0.36, 0));
                // over it, and the lowest of the shoe on it
                expect(Math.hypot(shoe.x - pedal.x, shoe.z - pedal.z)).toBeLessThan(0.02);
                expect(Math.abs(leg.getWorldPosition(new Vector3()).y - underPivot(leg.quaternion, 1) - pedal.y)).toBeLessThan(0.02);
            }
        }
        bike.unseat(); a.dispose();
    });
    it('are on the ground beside it when it stands: the left one', () => {
        for (const [r, l] of soles(0)) { expect(l).toBeLessThan(0.08); expect(l).toBeGreaterThan(-0.08); expect(r).toBeGreaterThan(0.1); }
    });
});

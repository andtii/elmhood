import { describe, expect, it } from 'vitest';
import { LIFT, liftCamera, liftDone, liftView, type LiftView } from './lift.ts';
import { LIFT_R, ROOF, TOWER } from './site.ts';

const view = (): LiftView => ({ ride: false, black: 0, p: 0, there: false });

describe('the lift', () => {
    it('shuts its doors, rides, and opens them at the top: dark between, never a jump in the view', () => {
        const v = view();
        let last = 0, moved = -1;
        for (let t = 0; t <= LIFT.time + 0.01; t += 1 / 60) {
            liftView({ up: true, t }, v);
            expect(Math.abs(v.black - last)).toBeLessThan(0.05);     // fades, never cuts
            if (v.there && moved < 0) { moved = t; expect(v.black).toBeGreaterThan(0.95); }   // moved while dark
            if (!v.ride && v.black < 0.05 && t > LIFT.fade * 2 && !v.there) throw new Error(`the old view shows at ${t}`);
            last = v.black;
        }
        expect(moved).toBeGreaterThan(0);
        expect(liftDone({ up: true, t: LIFT.time })).toBe(true);
        expect(liftView({ up: true, t: LIFT.time }, v).black).toBe(0);
    });

    it('goes up on the way up and down on the way down', () => {
        const v = view();
        expect(liftView({ up: true, t: LIFT.fade * 1.5 }, v).p).toBe(0);
        expect(liftView({ up: true, t: LIFT.time - LIFT.fade * 1.5 }, v).p).toBe(1);
        expect(liftView({ up: false, t: LIFT.fade * 1.5 }, v).p).toBe(1);
        expect(liftView({ up: false, t: LIFT.time - LIFT.fade * 1.5 }, v).p).toBe(0);
    });

    it('rides outside the shaft, from the foot to above the roof', () => {
        const c = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
        for (const p of [0, 0.5, 1]) {
            liftCamera(p, c);
            expect(Math.hypot(c.x - TOWER.x, c.z - TOWER.z)).toBeCloseTo(LIFT_R);
        }
        expect(liftCamera(0, c).y).toBeLessThan(TOWER.y + 3);
        expect(liftCamera(1, c).y).toBeGreaterThan(TOWER.y + ROOF);
    });
});

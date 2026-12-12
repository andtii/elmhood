import { describe, expect, it } from 'vitest';
import { newLift, stepLift, destination, SPEED, type Feet, type LiftState } from './machine.ts';
import { calling, inCar, inDoorway, toLocal, toWorld } from './geom.ts';
import type { Lift } from './types.ts';

// a through car facing north (-z): the bottom door opens to the south, the top one to the north
const LIFT: Lift = {
    id: 't', x: 10, z: -20, front: [0, -1], width: 1.4, depth: 1.6, height: 2.3, doorWidth: 1, doorHeight: 2.1,
    stops: [{ y: 100, side: -1, name: 'Perrong' }, { y: 106.6, side: 1, name: 'Bron' }],
};
const DT = 1 / 60;
/** Feet `d` metres out from the car's middle (along `front`), at height y. */
const at = (d: number, y: number, a = 0): Feet => { const [x, z] = toWorld(LIFT, a, d); return { x, y, z }; };
const run = (s: LiftState, secs: number, player: (s: LiftState) => Feet | null, remote: number | null = null) => {
    for (let i = 0; i < secs / DT; i++) stepLift(LIFT, s, { player: player(s), remote }, DT);
    return s;
};

describe('lift geometry', () => {
    it('turns the frame like an Object3D: local z is front, local x is right', () => {
        const p = toLocal(LIFT, ...toWorld(LIFT, 0.3, -0.5));
        expect(p.a).toBeCloseTo(0.3); expect(p.d).toBeCloseTo(-0.5);
        expect(toWorld(LIFT, 0, 1)).toEqual([10, -21]);
    });
    it('knows the car, the doorways and the landings', () => {
        const c = at(0, 100);
        expect(inCar(LIFT, 100, c.x, c.y, c.z)).toBe(true);
        expect(inCar(LIFT, 106.6, c.x, c.y, c.z)).toBe(false);
        const b = at(-1.5, 100), t = at(1.5, 106.6);
        expect(calling(LIFT, 0, b.x, b.y, b.z)).toBe(true);
        expect(calling(LIFT, 1, b.x, b.y, b.z)).toBe(false);
        expect(calling(LIFT, 1, t.x, t.y, t.z)).toBe(true);
        const sill = at(-0.95, 100);
        expect(inDoorway(LIFT, -1, 100, sill.x, sill.y, sill.z)).toBe(true);
        expect(inDoorway(LIFT, 1, 100, sill.x, sill.y, sill.z)).toBe(false);
    });
});

describe('lift', () => {
    it('rests at the bottom with the doors shut', () => {
        const s = run(newLift(LIFT), 5, () => null);
        expect(s.phase).toBe('idle'); expect(s.doors).toBe(0); expect(s.y).toBe(100);
    });

    it('comes when called, opens, takes a rider up and lets them out at the other side', () => {
        const s = newLift(LIFT);
        s.y = 106.6; s.stop = 1;                       // it stands at the top
        run(s, 0.5, () => at(-2, 100));                // we walk up to the bottom door
        expect(s.phase).toBe('moving');
        let t = 0;
        while (s.phase === 'moving' && t < 30) { stepLift(LIFT, s, { player: at(-2, 100), remote: null }, DT); t += DT; }
        expect(s.stop).toBe(0); expect(s.y).toBe(100);
        expect(t).toBeGreaterThan(6.6 / SPEED); expect(t).toBeLessThan(10);
        run(s, 1.6, () => at(-2, 100));
        expect(s.doors).toBe(1);
        // in we go: a moment later the doors shut and it goes up
        let feet = at(0, 100);
        run(s, 1.2, () => feet);
        expect(s.phase).toBe('open');
        let maxV = 0, arrived = 0;
        for (let i = 0; i < 20 / DT; i++) {
            feet = at(0, s.y);
            stepLift(LIFT, s, { player: feet, remote: null }, DT);
            maxV = Math.max(maxV, Math.abs(s.v));
            if (s.arrived) arrived++;
            if (s.phase === 'open' && s.stop === 1) break;
        }
        expect(arrived).toBe(1);
        expect(s.stop).toBe(1); expect(s.y).toBe(106.6);
        expect(maxV).toBeLessThanOrEqual(SPEED + 1e-9);
        // out through the top (front) door; the doors shut a while after
        run(s, 3, () => at(1.8, 106.6));
        expect(s.doors).toBe(1);
        run(s, 8, () => at(6, 106.6));
        expect(s.doors).toBe(0); expect(s.phase).toBe('idle'); expect(s.stop).toBe(1);
    });

    it('never shuts on someone in the doorway', () => {
        const s = newLift(LIFT);
        run(s, 2, () => at(-1.6, 100));
        expect(s.doors).toBe(1);
        run(s, 30, () => at(-0.95, 100));             // standing on the sill
        expect(s.doors).toBe(1);
        expect(s.phase).toBe('open');
    });

    it('reopens when someone steps into shutting doors', () => {
        const s = newLift(LIFT);
        run(s, 2, () => at(-1.6, 100));
        run(s, 4.5, () => at(-8, 100));               // gone: the doors start to shut
        expect(s.phase).toBe('closing');
        run(s, 0.2, () => at(-0.95, 100));
        expect(s.phase === 'opening' || s.phase === 'open').toBe(true);
    });

    it('a rider who stays in goes back down after a while', () => {
        const s = newLift(LIFT);
        run(s, 2, () => at(-1.6, 100));
        run(s, 30, (st) => at(0, st.y));
        expect(s.stop).toBe(0);                        // up and back down again in 30 s
        expect(destination(LIFT, 0)).toBe(1); expect(destination(LIFT, 1)).toBe(0);
    });

    it('a rider pressed against the door wall is not in the doorway: it still goes', () => {
        const s = newLift(LIFT);
        run(s, 2, () => at(-1.6, 100));
        run(s, 14, (st) => at(0.47, st.y));        // against the top door's wall, up and arriving
        expect(s.stop).toBe(1);
        run(s, 16, (st) => at(0.47, st.y));        // staying in: back down
        expect(s.stop).toBe(0);
    });

    it('follows another player riding it, and comes back to us from there', () => {
        const s = newLift(LIFT);
        let ry = 100;
        for (let i = 0; i < 12 / DT; i++) { ry = Math.min(106.6, ry + DT); stepLift(LIFT, s, { player: null, remote: ry }, DT); }
        expect(s.phase).toBe('remote');
        expect(s.y).toBeCloseTo(106.6, 2);
        // we call it from the bottom: it comes down
        run(s, 15, () => at(-2, 100));
        expect(s.stop).toBe(0); expect(s.y).toBe(100); expect(s.doors).toBe(1);
    });
});

// The player's motor: momentum, jumps, landings, steep slopes, walls and moving ground.
import { describe, expect, it } from 'vitest';
import { PLAYER, newMotor, stepMotor, afterMove, land, leave, knock, walkable, type Ground, type MotorState } from './motor.ts';

const DT = 1 / 60;
const FLAT: Ground = { nx: 0, ny: 1, nz: 0 };
const slope = (deg: number): Ground => { const a = (deg * Math.PI) / 180; return { nx: Math.sin(a), ny: Math.cos(a), nz: 0 }; };
const out = () => ({ x: 0, y: 0, z: 0 });

/** Runs the motor on flat ground (or in the air) and integrates height like a floor at y = 0. */
function simulate(s: MotorState, ticks: number, opts: { wantX?: number; jumpAt?: number; floor?: boolean } = {}) {
    let y = 0, peak = 0;
    const o = out();
    for (let i = 0; i < ticks; i++) {
        const onFloor = opts.floor !== false && y <= 1e-6;
        stepMotor(s, { wantX: opts.wantX ?? 0, wantZ: 0, jump: i === opts.jumpAt }, onFloor ? FLAT : null, DT, o);
        y = Math.max(0, y + (s.grounded ? 0 : o.y));
        if (y === 0 && !s.grounded && s.vy < 0 && opts.floor !== false) { /* touched down; landing next tick */ }
        peak = Math.max(peak, y);
    }
    return { y, peak };
}

describe('motor', () => {
    it('accelerates to walking speed over a few ticks, not at once', () => {
        const s = newMotor();
        s.grounded = true;
        const o = out();
        stepMotor(s, { wantX: 3, wantZ: 0, jump: false }, FLAT, DT, o);
        expect(s.vx).toBeGreaterThan(0);
        expect(s.vx).toBeLessThan(3);
        simulate(s, 30, { wantX: 3 });
        expect(s.vx).toBeCloseTo(3, 5);
    });

    it('brakes to a stop when the input stops', () => {
        const s = newMotor();
        s.grounded = true; s.vx = 7;
        simulate(s, 10);
        expect(s.vx).toBeGreaterThan(0);  // still sliding a little after 1/6 s
        simulate(s, 30);
        expect(s.vx).toBe(0);
    });

    it('jumps about 0.9 m and keeps its momentum in the air', () => {
        const s = newMotor();
        s.grounded = true; s.vx = 7;
        const { peak } = simulate(s, 20, { wantX: 7, jumpAt: 0 });
        expect(peak).toBeGreaterThan(0.8);
        expect(peak).toBeLessThan(1.0);
        // no input in the air: horizontal speed is kept
        const a = newMotor();
        a.vx = 7; a.vy = 2;
        const o = out();
        for (let i = 0; i < 10; i++) stepMotor(a, { wantX: 0, wantZ: 0, jump: false }, null, DT, o);
        expect(a.vx).toBe(7);
    });

    it('a jump just after walking off a ledge still works (coyote time), later it does not', () => {
        const s = newMotor();
        s.grounded = true;
        const o = out();
        stepMotor(s, { wantX: 0, wantZ: 0, jump: false }, FLAT, DT, o);
        for (let i = 0; i < 3; i++) stepMotor(s, { wantX: 0, wantZ: 0, jump: false }, null, DT, o);
        stepMotor(s, { wantX: 0, wantZ: 0, jump: true }, null, DT, o);
        expect(s.jumped).toBe(true);
        const late = newMotor();
        late.grounded = true;
        stepMotor(late, { wantX: 0, wantZ: 0, jump: false }, FLAT, DT, o);
        for (let i = 0; i < 12; i++) stepMotor(late, { wantX: 0, wantZ: 0, jump: false }, null, DT, o);
        stepMotor(late, { wantX: 0, wantZ: 0, jump: true }, null, DT, o);
        expect(late.jumped).toBe(false);
    });

    it('a jump pressed just before landing happens on landing (buffer)', () => {
        const s = newMotor();
        s.vy = -3;
        const o = out();
        stepMotor(s, { wantX: 0, wantZ: 0, jump: true }, null, DT, o);
        expect(s.jumped).toBe(false);
        stepMotor(s, { wantX: 0, wantZ: 0, jump: false }, null, DT, o);
        stepMotor(s, { wantX: 0, wantZ: 0, jump: false }, FLAT, DT, o);
        expect(s.jumped).toBe(true);
        expect(s.vy).toBe(PLAYER.jump);
    });

    it('does not count the ground it is jumping off as a landing', () => {
        const s = newMotor();
        s.grounded = true;
        const o = out();
        stepMotor(s, { wantX: 0, wantZ: 0, jump: true }, FLAT, DT, o);
        expect(o.y).toBeGreaterThan(0);
        stepMotor(s, { wantX: 0, wantZ: 0, jump: false }, FLAT, DT, o); // still within the probe
        expect(s.vy).toBeGreaterThan(0);
        expect(o.y).toBeGreaterThan(0);
    });

    it('falls with gravity up to terminal speed', () => {
        const s = newMotor();
        const o = out();
        stepMotor(s, { wantX: 0, wantZ: 0, jump: false }, null, DT, o);
        expect(s.vy).toBeCloseTo(-PLAYER.gravity * DT);
        for (let i = 0; i < 1000; i++) stepMotor(s, { wantX: 0, wantZ: 0, jump: false }, null, DT, o);
        expect(s.vy).toBe(-PLAYER.terminal);
    });

    it('a hard landing is measured and slows the player briefly; a soft one does not', () => {
        const s = newMotor();
        s.vy = -12;
        const o = out();
        stepMotor(s, { wantX: 3, wantZ: 0, jump: false }, FLAT, DT, o);
        expect(s.impact).toBe(12);
        expect(s.landing).toBeGreaterThan(0);
        const soft = newMotor();
        soft.vy = -4;
        stepMotor(soft, { wantX: 3, wantZ: 0, jump: false }, FLAT, DT, o);
        expect(soft.impact).toBe(4);
        expect(soft.landing).toBe(0);
        expect(s.vx).toBeLessThan(soft.vx);
    });

    it('walks up to 40°, slides down anything steeper and cannot jump from it', () => {
        expect(walkable(slope(30))).toBe(true);
        expect(walkable(slope(39))).toBe(true);
        expect(walkable(slope(45))).toBe(false);
        const s = newMotor();
        const o = out();
        for (let i = 0; i < 60; i++) stepMotor(s, { wantX: 0, wantZ: 0, jump: i === 30 }, slope(55), DT, o);
        expect(s.grounded).toBe(false);
        expect(s.jumped).toBe(false);
        expect(s.vx).toBeGreaterThan(1);   // downhill is +x for this normal
        expect(s.vy).toBeLessThan(-1);
        // the motion stays along the plane: no velocity into it
        const g = slope(55)!;
        expect(s.vx * g.nx + s.vy * g.ny + s.vz * g.nz).toBeGreaterThan(-0.3);
    });

    it('loses the velocity that goes into a wall or a ceiling', () => {
        const s = newMotor();
        s.vx = 5; s.vz = 5;
        afterMove(s, { x: 5 * DT, y: 0, z: 5 * DT }, { x: 0, y: 0, z: 5 * DT }, DT);
        expect(s.vx).toBeCloseTo(0);
        expect(s.vz).toBeCloseTo(5);
        s.vy = 5;
        afterMove(s, { x: 0, y: 5 * DT, z: 0 }, { x: 0, y: 0, z: 0 }, DT);
        expect(s.vy).toBe(0);
        // a step up (more height than asked for) keeps the velocity
        s.vx = 3; s.vy = 0;
        afterMove(s, { x: 3 * DT, y: -0.03, z: 0 }, { x: 3 * DT, y: 0.15, z: 0 }, DT);
        expect(s.vx).toBe(3);
    });

    it('getting on and off moving ground converts the velocity', () => {
        const s = newMotor();
        s.vx = 1;
        land(s, { x: 10, y: 0, z: 0 });
        expect(s.vx).toBe(-9);
        s.vx = 0;
        leave(s, { x: 10, y: -0.5, z: 2 });
        expect(s.vx).toBe(10);
        expect(s.vz).toBe(2);
        expect(s.vy).toBe(0); // ground moving down does not pull you down after a jump
    });

    it('a train knocks the player aside and off the ground', () => {
        const s = newMotor();
        s.grounded = true;
        knock(s, { x: 20, y: 0, z: 0 }, 0, 1);
        expect(s.vz).toBeGreaterThan(2);
        expect(s.vx).toBeGreaterThan(3);
        expect(Math.hypot(s.vx, s.vz)).toBeLessThan(12);   // shoved, not launched
        expect(s.vy).toBeGreaterThan(0);
        expect(s.grounded).toBe(false);
    });
});

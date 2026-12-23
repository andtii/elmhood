import { describe, expect, it } from 'vitest';
import { AHEAD, CHUTE, FALL, falling, toLand, TRIM, WINGS, bankOf, boundAim, stepFlight, takeOff, velocity, type Flight, type Stick } from './flight.ts';

const DT = 1 / 60;
const v3 = { x: 0, y: 0, z: 0 };
/** Flies `seconds`; returns how far it went over the ground and how far it came down. */
function fly(f: Flight, seconds: number, s: Partial<Stick> = {}) {
    let over = 0, down = 0;
    for (let t = 0; t < seconds; t += DT) {
        stepFlight(f, { ahead: 0, aim: f.yaw, pull: false, ...s }, DT);
        velocity(f, v3);
        over += Math.hypot(v3.x, v3.z) * DT;
        down -= v3.y * DT;
    }
    return { over, down };
}
/** Off the roof at a run, heading north. */
const off = (gear: 'chute' | 'wings') => takeOff(gear, 0, 0, -1, -6);

describe('the parachute', () => {
    it('falls free for a moment, then opens and slows the fall to a float', () => {
        const f = off('chute');
        fly(f, CHUTE.fall * 0.9);
        expect(f.open).toBe(0);
        expect(f.vy).toBeLessThan(-5);
        fly(f, 3);
        expect(f.open).toBe(1);
        expect(f.vy).toBeCloseTo(-CHUTE.sink, 1);
        expect(f.v).toBeCloseTo(CHUTE.speed, 0);
    });

    it('opens at once on a pull', () => {
        const f = off('chute');
        stepFlight(f, { ahead: 0, aim: 0, pull: true }, DT);
        expect(f.open).toBeGreaterThan(0);
    });

    it('goes some 450 m from the tower roof (50 m) when trimmed', () => {
        const f = off('chute');
        let over = 0, down = 0;
        while (down < 50) { const s = fly(f, 0.5); over += s.over; down += s.down; }
        expect(over).toBeGreaterThan(380);
        expect(over).toBeLessThan(560);
    });

    it('goes faster on the front risers and slower on the brakes, landing slowly', () => {
        const fast = off('chute'), slow = off('chute');
        fly(fast, 8, { ahead: 1 });
        fly(slow, 8, { ahead: -1 });
        expect(fast.v).toBeGreaterThan(CHUTE.speed + 2);
        expect(slow.v).toBeLessThan(CHUTE.speed - 3);
        expect(-slow.vy).toBeLessThan(2);
    });

    it('turns to where the player looks, no faster than its most, and sinks more in a turn', () => {
        const f = off('chute');
        fly(f, 3);
        const straight = f.vy;
        fly(f, 0.5, { aim: AHEAD });
        expect(Math.abs(f.rate)).toBeLessThanOrEqual(CHUTE.turn + 1e-9);
        expect(f.rate).toBeGreaterThan(0.3);
        expect(f.vy).toBeLessThan(straight);
        expect(bankOf(f)).toBeGreaterThan(0);
    });
});

describe('from the plane', () => {
    /** Out of the door at 600 m, over flat ground: how long it falls and hangs, and where it opens. */
    function down(s: Partial<Stick> = {}, pullAt = Infinity) {
        const f = takeOff('chute', 0, 0, 0, -38, true);
        let over = 600, t = 0, opened = 0, fell = 0, most = 0, along = 0;
        for (; over > 0; t += DT) {
            stepFlight(f, { ahead: 0, aim: f.yaw, pull: t > pullAt, over, ...s }, DT);
            velocity(f, v3);
            over += v3.y * DT; along -= v3.z * DT; most = Math.max(most, -v3.y);
            if (!opened && !falling(f)) { opened = over; fell = t; }
        }
        return { t, opened, fell, most, along, last: -v3.y };
    }

    it('falls some ten seconds, opens by itself high up, and hangs a minute and a half or so', () => {
        const d = down();
        expect(d.fell).toBeGreaterThan(8); expect(d.fell).toBeLessThan(13);
        expect(d.opened).toBeGreaterThan(FALL.opens - 2);
        expect(d.most).toBeGreaterThan(47); expect(d.most).toBeLessThan(FALL.drop + 0.1);
        expect(d.t).toBeGreaterThan(75); expect(d.t).toBeLessThan(140);
        expect(d.last).toBeLessThan(1.3);        // as softly as from the tower
        const w = down({ ahead: 1 }), s = down({ ahead: -1 });
        expect(w.fell).toBeLessThan(d.fell); expect(s.fell).toBeGreaterThan(d.fell);
        expect([w, s].every((q) => q.opened > FALL.opens - 2)).toBe(true);
        expect(w.last).toBeLessThan(2.5);
    });

    it('opens when one asks for it, but not in the door', () => {
        expect(down({}, 4).fell).toBeCloseTo(4, 1);
        expect(down({}, 0).fell).toBeCloseTo(FALL.pull, 1);
    });

    it('is blown back towards land over deep water, the harder the lower, and not where it still reaches it', () => {
        const v = { x: 10, z: 0 };
        toLand(v, 300, 0, 100, 2);
        expect(v.x).toBe(10);
        toLand(v, 300, 0, 40, 1.2);
        expect(v.x).toBeLessThan(-4 * 1.2);
        const near = { x: 3, z: 1 };
        toLand(near, 30, 0, 1, 1.1);
        expect(near).toEqual({ x: 3, z: 1 });
    });
});

describe('the wings', () => {
    it('dive off the roof to gain speed, then settle into their glide', () => {
        const f = off('wings');
        fly(f, 1.5);
        expect(f.path).toBeLessThan(TRIM);
        fly(f, 40);
        expect(Math.abs(f.v - WINGS.best)).toBeLessThan(1.5);
        expect(f.path).toBeCloseTo(TRIM, 2);
    });

    it('glide about their ratio once settled', () => {
        const f = off('wings');
        fly(f, 20);
        const s = fly(f, 5);
        expect(s.over / s.down).toBeGreaterThan(WINGS.ratio - 0.5);
        expect(s.over / s.down).toBeLessThan(WINGS.ratio + 0.5);
    });

    it('trade speed for height pulling up, and stall and drop the nose when too slow', () => {
        const f = off('wings');
        fly(f, 6, { ahead: 1 });
        const fast = f.v;
        expect(fast).toBeGreaterThan(35);
        const up = fly(f, 2.5, { ahead: -1 });
        expect(up.down).toBeLessThan(-10);      // it climbed
        expect(f.v).toBeLessThan(fast);
        fly(f, 6, { ahead: -1 });
        expect(f.v).toBeLessThan(WINGS.stall + 4);
        expect(f.path).toBeLessThan(0.1);       // the nose has come down whatever the stick says
    });

    it('never go faster than their top speed', () => {
        const f = off('wings');
        fly(f, 30, { ahead: 1 });
        expect(f.v).toBeLessThanOrEqual(WINGS.top);
    });
});

describe('aiming', () => {
    it('is kept within reach of the heading', () => {
        expect(boundAim(3, 0)).toBeCloseTo(AHEAD);
        expect(boundAim(-3, 0)).toBeCloseTo(-AHEAD);
        expect(boundAim(0.3, 0)).toBeCloseTo(0.3);
    });

    it('takes off the way the player ran, at that speed', () => {
        const f = takeOff('chute', Math.PI / 2, -5, -2, 0);   // facing west, running west
        expect(f.v).toBeCloseTo(5);
        expect(f.vy).toBe(-2);
        velocity(f, v3);
        expect(v3.x).toBeCloseTo(-5);
    });
});

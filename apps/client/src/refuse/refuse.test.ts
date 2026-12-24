import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { placeBus, poseOf, prepare, schedOf, tailFirst, type BusPose, type Place, type Prepared } from '@elmhood/buses';
import { REFUSE_EACH, TRUCK, TRUCK_WIDTH, refuseDay, refuseTimetable, type RefuseWay } from '@elmhood/protocol';
import { TURN, sideAt } from './lights.ts';
import { BEACONS, HOPPER, refuseModel } from './model.ts';
import { planOf, turnsOf } from './plan.ts';
import { inside, solidTo } from './rules.ts';

const plan = (name: string) => prepare(refuseTimetable(JSON.parse(readFileSync(resolve(process.cwd(), '../../town/refuse', `${name}.json`), 'utf8')) as RefuseWay, name, '20260105'));
const at: Place = { ax: 0, az: 0, bx: 0, bz: 0 }, pose: BusPose = { s: 0, v: 0, stop: -1, standing: false };
/** Where it is at `tau` (s of its day): its middle, which way it faces (yaw, as the game's), whether tail first. */
function where(p: Prepared, tau: number) {
    if (!poseOf(schedOf(p, 0), tau, pose)) return null;
    placeBus(p.lines[0]!, pose.s, TRUCK, 0, at);
    return { x: (at.ax + at.bx) / 2, z: (at.az + at.bz) / 2, yaw: Math.atan2(-(at.ax - at.bx), -(at.az - at.bz)), v: pose.v, tail: tailFirst(p.lines[0]!, pose.s, TRUCK) };
}
const turned = (a: number, b: number) => { const d = a - b; return Math.abs(d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI); };

describe('the refuse truck', () => {
    it('is out on weekdays from seven, by the clock in Älmhult', () => {
        expect(refuseDay(Date.parse('2026-12-21T07:00:00+01:00'))).toBe(0);
        expect(refuseDay(Date.parse('2026-06-12T09:30:00+02:00'))).toBe(4);
        expect(refuseDay(Date.parse('2026-06-12T05:30:00+02:00'))).toBe(-1);
        expect(refuseDay(Date.parse('2026-12-21T16:00:00+01:00'))).toBe(-1);
        expect(refuseDay(Date.parse('2026-12-26T09:00:00+01:00'))).toBe(-1);
        // nor on a Thursday, or a Monday, that is a day off
        expect(refuseDay(Date.parse('2026-12-24T09:00:00+01:00'))).toBe(-1);
        expect(refuseDay(Date.parse('2027-03-29T09:00:00+02:00'))).toBe(-1);
    });

    it('never jumps, nor turns on the spot, where it begins to back or comes out again', () => {
        for (const name of ['dio-0', 'almhult-3']) {
            const p = plan(name), sc = schedOf(p, 0), dt = 0.1;
            let was = where(p, sc.from + 1)!, tails = 0, jump = 0, spin = 0, fast = 0;
            for (let t = sc.from + 1 + dt; t < sc.to - 1; t += dt) {
                const f = where(p, t)!;
                jump = Math.max(jump, Math.hypot(f.x - was.x, f.z - was.z) - Math.max(f.v, was.v) * dt);
                spin = Math.max(spin, turned(f.yaw, was.yaw) / dt);
                if (f.tail) { tails++; fast = Math.max(fast, f.v); }
                was = f;
            }
            expect(tails).toBeGreaterThan(1000);
            expect(jump, name).toBeLessThan(0.25);
            expect(spin, name).toBeLessThan(2);
            // it backs at a walking pace
            expect(fast, name).toBeLessThan(2.4);
        }
    });

    it('presses nobody against anything in a blind street, wherever they stand', () => {
        const p = plan('dio-0'), sc = schedOf(p, 0), l = p.lines[0]!;
        expect(l.back.length).toBeGreaterThan(10);
        for (let i = 0; i < l.back.length; i += 2) {
            // from before it begins to back until it is well out again, by the ticks of the physics
            const tails: number[] = [];
            for (let t = sc.from; t < sc.to; t += 1) { const f = where(p, t); if (f?.tail && pose.s > l.back[i]! && pose.s < l.back[i + 1]! + 12) tails.push(t); }
            const end = where(p, tails.at(-1)!)!, back = [Math.sin(end.yaw), Math.cos(end.yaw)];
            // behind its tail as it stops, in the middle of where it stops, beside it, and half way
            const half = where(p, tails[tails.length >> 1]!)!;
            for (const [x, z] of [[end.x + back[0]! * 4.8, end.z + back[1]! * 4.8], [end.x, end.z], [end.x + back[1]! * 1.6, end.z - back[0]! * 1.6], [half.x, half.z]]) {
                let solid = true;
                for (let t = tails[0]! - 20; t < tails.at(-1)! + 40; t += 1 / 20) {
                    const f = where(p, t);
                    if (!f) continue;
                    const now = solidTo(f.tail, f.x, f.z, f.yaw, x!, z!, solid);
                    if (f.tail) expect(now).toBe(false);
                    // it never closes round somebody who stands in it
                    if (now && !solid) expect(inside(f.x, f.z, f.yaw, x!, z!)).toBe(false);
                    solid = now;
                }
            }
        }
    });

    it('is as solid as a car when it drives', () => {
        expect(solidTo(false, 0, 0, 0, 5, 0, false)).toBe(true);
        expect(solidTo(false, 0, 0, 0, 0, -TRUCK / 2 - 0.1, true)).toBe(true);
        expect(inside(0, 0, Math.PI / 2, 4, 0)).toBe(true);
        expect(inside(0, 0, 0, 4, 0)).toBe(false);
    });

    it('has a model as big as its way was found for, cheap enough', () => {
        const m = refuseModel(), g = m.body, [, near] = g.userData.near as number[], [, far] = g.userData.far as number[];
        g.computeBoundingBox();
        const b = g.boundingBox!;
        expect(near! / 3).toBeLessThan(4400);
        expect(far! / 3).toBeLessThan(400);
        expect(b.min.y).toBeCloseTo(0, 2);
        expect(b.max.z - b.min.z).toBeLessThanOrEqual(TRUCK + 0.05);
        expect(b.max.z - b.min.z).toBeGreaterThan(TRUCK - 0.1);
        // (its mirrors reach out over that)
        expect(b.max.x).toBeLessThan(TRUCK_WIDTH / 2 + 0.25);
    });
});

describe('its lights', () => {
    it('are lit on one side and then the other, slowly, the same for everybody', () => {
        expect([0, TURN - 1, TURN, 2 * TURN].map(sideAt)).toEqual([0, 0, 1, 0]);
        expect(1000 / TURN).toBeLessThanOrEqual(2);
    });
    it('sit on its roofs, and the lamp over the hopper lights what is inside', () => {
        for (const [x, y, z] of BEACONS) { expect(x).toBeLessThan(TRUCK_WIDTH / 2); expect(y).toBeGreaterThan(2.4); expect(Math.abs(z)).toBeLessThan(TRUCK / 2); }
        expect(HOPPER.half).toBeLessThan(TRUCK_WIDTH / 2); expect(HOPPER.back).toBeLessThan(TRUCK / 2); expect(HOPPER.hi - HOPPER.lo).toBeGreaterThan(0.8);
    });
});

it('comes out of its worker as it was made there', () => {
    const way = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/refuse/almhult-3.json'), 'utf8')) as RefuseWay;
    const p = structuredClone(planOf({ way, town: 'almhult', date: '20261223' })), sc = schedOf(p, 0);
    // (what was worked out there isn't worked out again here)
    expect(sc.line).toBe(p.lines[0]);
    expect(sc.gates).not.toBeNull();
    expect(where(p, sc.from + 3000)).toEqual(where(plan('almhult-3'), sc.from + 3000));
});

it('has a turn for every home on its way, while it stands there, one after another', () => {
    for (const name of readdirSync(resolve(process.cwd(), '../../town/refuse')).map((f) => f.replace('.json', ''))) {
        const way = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/refuse', `${name}.json`), 'utf8')) as RefuseWay, p = plan(name), sc = schedOf(p, 0), turns = turnsOf(p, way);
        expect(turns.size).toBe(way.homes.length);
        let was = -Infinity, off = 0;
        for (const id of way.homes) {
            const at = turns.get(id)!;
            expect(at).toBeGreaterThanOrEqual(was + REFUSE_EACH - 0.15);
            // it stands still from when it begins until the bin is back
            for (const t of [at + 0.05, at + REFUSE_EACH - 0.25]) if (!(poseOf(sc, t, pose) && pose.standing)) off++;
            was = at;
        }
        expect(off, name).toBe(0);
    }
});

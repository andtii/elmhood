import { describe, expect, it } from 'vitest';
import { lift as hillLift } from '@elmhood/protocol';
import { readFileSync } from 'node:fs';
import type { GenTile } from '@elmhood/town-kit';
import { clearTrees } from '../world/nature/clearings.ts';
import { BIKE_HOOPS, BMX_RACK, LIFT_CLEARINGS, LIFT, LIFTS, atBoarding, atTopBoarding, chairAt, getOffAt, getOffBelow, hutAt, lineLocal, loopLength, onLine, rideSeat, rideStep, ropeAt, towers, type LiftRide } from './lift.ts';
import { PARADIS_PLACES } from './places.ts';
import { RING } from '../world/placeMark.ts';
import { MTB_TRAILS } from '../mtb/trails.ts';

const l = LIFTS[0]!;
const ground = (x: number, z: number) => 157 + hillLift(l.hill, x, z);

describe('Paradisbackens linbana', () => {
    it('runs from the foot to near the top, up the hill', () => {
        expect(l.hill.name).toBe('Paradisbacken');
        expect(l.len).toBeGreaterThan(120);
        expect(ground(l.top.x, l.top.z) - ground(l.foot.x, l.foot.z)).toBeGreaterThan(25);
    });

    it('keeps every seat clear of the ground between the stations, and low at them', () => {
        const ts = towers(l, ground)!;
        expect(ts.length).toBeGreaterThan(4);
        for (let s = 0; s <= l.len; s += 1) {
            const p = onLine(l, s, 0), seat = ropeAt(ts, s) - LIFT.hang, g = ground(p.x, p.z);
            const near = Math.min(s, l.len - s);
            expect(seat - g).toBeGreaterThan(near < 20 ? 0.3 : 1.4);
        }
        expect(ts[0]!.top - LIFT.hang - ts[0]!.ground).toBeCloseTo(0.5);
    });

    it('waits for the ground', () => {
        expect(towers(l, () => null)).toBeNull();
    });

    it('goes round the loop: up on the right, down on the left, joined at both ends', () => {
        const ts = towers(l, ground)!, L = loopLength(l);
        let last = chairAt(l, ts, 0);
        for (let p = 0.5; p <= L; p += 0.5) {
            const c = chairAt(l, ts, p);
            expect(Math.hypot(c.x - last.x, c.z - last.z)).toBeLessThan(0.8);
            last = c;
        }
        const up = lineLocal(l, chairAt(l, ts, l.len / 2).x, chairAt(l, ts, l.len / 2).z);
        const down = lineLocal(l, chairAt(l, ts, L - l.len / 2).x, chairAt(l, ts, L - l.len / 2).z);
        expect(up.side).toBeGreaterThan(0);
        expect(down.side).toBeLessThan(0);
    });

    it('takes one on at the foot only, and up to the top in about half a minute', () => {
        const ts = towers(l, ground)!;
        const at = onLine(l, 0, LIFT.gauge / 2);
        expect(atBoarding(l, ts, at.x, ts[0]!.ground, at.z)).toBe(true);
        const mid = onLine(l, l.len / 2, LIFT.gauge / 2);
        expect(atBoarding(l, ts, mid.x, ground(mid.x, mid.z), mid.z)).toBe(false);
        const r: LiftRide = { line: l, s: 0 };
        let t = 0;
        while (!rideStep(r, 1 / 60)) t += 1 / 60;
        expect(t).toBeGreaterThan(25);
        expect(t).toBeLessThan(40);
        const seat = rideSeat(r, ts), off = getOffAt(l);
        expect(Math.hypot(seat.x - off.x, seat.z - off.z)).toBeLessThan(5);
    });

    it('takes one on all over the ring that shows where the lift is, winter and summer', () => {
        const ts = towers(l, ground)!, marks = PARADIS_PLACES.filter((p) => p.id === 'paradis-pulkor' || p.id === 'paradis-linbana');
        expect(marks.length).toBe(2);
        for (const m of marks) for (let a = 0; a < 2 * Math.PI; a += Math.PI / 8) for (const r of [0, RING.r]) {
            expect(atBoarding(l, ts, m.x + Math.cos(a) * r, ts[0]!.ground, m.z + Math.sin(a) * r)).toBe(true);
        }
    });

    it('takes one on at the top too, and down the left rope to clear ground at the foot', () => {
        const ts = towers(l, ground)!, last = ts[ts.length - 1]!;
        const at = onLine(l, l.len, -LIFT.gauge / 2), up = getOffAt(l);
        expect(atTopBoarding(l, ts, at.x, last.ground, at.z)).toBe(true);
        expect(atTopBoarding(l, ts, up.x, ground(up.x, up.z), up.z)).toBe(false);   // (not where the way up lets one off)
        const mid = onLine(l, l.len / 2, -LIFT.gauge / 2);
        expect(atTopBoarding(l, ts, mid.x, ground(mid.x, mid.z), mid.z)).toBe(false);
        const r: LiftRide = { line: l, s: 0, down: true };
        const first = rideSeat(r, ts);
        expect(Math.hypot(first.x - at.x, first.z - at.z)).toBeLessThan(0.1);
        let y = first.y;
        while (!rideStep(r, 1 / 60)) {
            const seat = rideSeat(r, ts);
            expect(lineLocal(l, seat.x, seat.z).side).toBeCloseTo(-LIFT.gauge / 2);
            y = seat.y;
        }
        expect(first.y - y).toBeGreaterThan(25);
        const off = getOffBelow(l), seat = rideSeat(r, ts), h = hutAt(l, false);
        expect(Math.hypot(seat.x - off.x, seat.z - off.z)).toBeLessThan(7);
        expect(Math.hypot(h.x - off.x, h.z - off.z)).toBeGreaterThan(1.7 + 0.6);
        expect(atBoarding(l, ts, off.x, ts[0]!.ground, off.z)).toBe(false);          // (nor straight back up)
        expect(Math.hypot(BIKE_HOOPS[0]!.x - off.x, BIKE_HOOPS[0]!.z - off.z)).toBeGreaterThan(5);
    });

    it('stays clear of the trails: no trail comes within the rope\'s gauge between the stations', () => {
        for (const t of MTB_TRAILS) for (const [x, z] of t.pts) {
            const o = lineLocal(l, x, z);
            if (o.s > 6 && o.s < l.len - 6) expect(Math.abs(o.side)).toBeGreaterThan(LIFT.gauge);
        }
    });
    it('has no hut on a trail', () => {
        for (const top of [false, true]) for (const t of MTB_TRAILS) for (const [x, z] of t.pts) {
            const h = hutAt(l, top);
            expect(Math.hypot(x - h.x, z - h.z)).toBeGreaterThan(t.half + 1.7 + 0.6);   // its corner, and a handlebar
        }
    });
    it('has the bicycles and the BMXes a little way behind its foot, on either side of a wide way in, clear of the trails and with no tree over them', () => {
        const h = BIKE_HOOPS[0]!, way = LIFT.gauge / 2;
        for (const p of [h, BMX_RACK]) {
            const q = lineLocal(l, p.x, p.z);
            expect(q.s).toBeLessThan(-12);                               // well behind where one gets on and the pulkor
            expect(q.s).toBeGreaterThan(-20);                            // and still beside the lift
            for (const t of MTB_TRAILS) for (const [x, z] of t.pts) expect(Math.hypot(x - p.x, z - p.z)).toBeGreaterThan(t.half + 3);
        }
        // one rolls straight on to the lift between them: the hoops' row (five, 0.85 m apart) to the left, the BMXes' pad to the right
        expect(way - (lineLocal(l, h.x, h.z).side + 2.2)).toBeGreaterThan(3.5);
        expect(lineLocal(l, BMX_RACK.x, BMX_RACK.z).side - 3.5 - way).toBeGreaterThan(3.5);
        const tile = JSON.parse(readFileSync(`${import.meta.dirname}/../../../../town/tiles/-7_+3/tile.gen.json`, 'utf8')) as GenTile;
        const near = (t: GenTile) => t.trees.filter(([x, z]) => [h, BMX_RACK].some((p) => Math.hypot(x - p.x, z - p.z) < 5)).length;
        expect(near(clearTrees(tile, LIFT_CLEARINGS))).toBe(0);
    });
});

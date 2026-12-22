import { describe, expect, it } from 'vitest';
import { inRing } from '@elmhood/protocol';
import { park } from '../../../../town/tiles/+1_+3/skate.ts';
import { bendPoint, carve, circuit, INNER, intoBend, OUTER, RADIUS, TURNS } from './circuit.ts';
import { ParkRun } from './run.ts';

const school = circuit(park);

describe('the school circuit', () => {
    it('joins both lanes in both directions without pushing, even at speed', () => {
        for (const b of TURNS) for (const side of [-1, 1]) for (const speed of [5, 9, 14]) {
            const yaw = b.sign > 0 ? Math.PI : 0;
            expect(intoBend(b.x, b.z, yaw, speed)).toBeNull();
            const x = b.x + side * RADIUS;
            expect(intoBend(x, b.z, yaw + Math.PI, speed)).toBeNull();
            const c = intoBend(x, b.z, yaw, speed)!;
            let p = carve(c, speed, 0, 0);
            for (let i = 0; i < 180 && !p.end; i++) p = carve(c, speed, 0, 1 / 60);
            expect(p.end).toBe(true);
            expect(p.h).toBeCloseTo(0);
            expect(p.x).toBeCloseTo(b.x - side * RADIUS);
            expect(p.z).toBeCloseTo(b.z);
            expect(Math.cos(p.yaw)).toBeCloseTo(b.sign);
        }
    });
    it('rolls down to the slab before the quarters and stays inside it', () => {
        for (const b of TURNS) for (let i = 0; i <= 32; i++) {
            const p = bendPoint(b, Math.PI * i / 32, INNER + 1.6 * (OUTER - INNER));
            expect(inRing(park.slab, p.x, p.z)).toBe(true);
            expect(p.h).toBeCloseTo(0);
        }
    });
});

describe('park runs', () => {
    it('sums only banked lines and keeps the best combo separately', () => {
        const run = new ParkRun(school, 0);
        for (const n of [200, 1250, 400]) run.bank(n);
        expect([run.points, run.bestCombo]).toEqual([1850, 1250]);
        expect(new ParkRun(school, 1000).bestCombo).toBe(0);
    });
    it('uses elapsed time, allowing one final landing with a hard cutoff', () => {
        const run = new ParkRun(school, 3500);
        expect(run.finished(123499, true)).toBe(false);
        expect(run.seconds).toBe(1);
        expect(run.finished(123500, false)).toBe(false);
        expect(run.finished(123500, true)).toBe(true);
        expect(run.finished(127500, false)).toBe(true);
    });
    it('requires a clean flight across the whole box, either way', () => {
        for (const dir of [-1, 1]) for (const x of [490, 493]) for (const start of [2, 3]) {
            const run = new ParkRun(school, 0);
            run.sample(x, -781 + dir * start, 0, 'ground');
            run.sample(x, -781, 1, 'air');
            run.sample(x, -781 - dir * 3, 0, 'ground');
            expect(run.gap).toBe(x === 490 && start === 3);
        }
    });
    it('cannot add separate grinds or fall off to claim the distance', () => {
        const run = new ParkRun(school, 0);
        for (const m of [5, 6, 9, 8]) {
            run.grind(m);
            run.sample(485.6, -784, .5, 'air');
            if (m === 9) run.sample(485.6, -785, 0, 'bail');
            run.sample(485.6, -785, 0, 'ground');
            expect(run.long).toBe(m === 8);
        }
    });
    it('puts all three marks above the slab and counts each only once', () => {
        const run = new ParkRun(school, 0);
        for (const t of run.targets) run.sample(t.x, t.z, 0, 'ground');
        expect(run.mask).toBe(0);
        for (const t of run.targets) for (let i = 0; i < 2; i++) run.sample(t.x, t.z, t.h - .9, 'air');
        expect(run.mask).toBe(7);
    });
});

import { describe, expect, it } from 'vitest';
import { LANDFORMS, lift } from '@elmhood/protocol';
import { MTB_CLEARINGS, MTB_TRAILS, PLANS, JUMPS, lipAhead } from './trails.ts';

const hill = LANDFORMS.find((f) => f.name === 'Paradisbacken')!;
const h = (x: number, z: number) => lift(hill, x, z);

describe('MTB-leder i Paradisbacken', () => {
    it('has a blue and a red trail', () => {
        expect(MTB_TRAILS.map((t) => t.id)).toEqual(['bla', 'rod']);
        expect(MTB_CLEARINGS).toHaveLength(2);
    });

    for (const t of MTB_TRAILS) {
        const plan = PLANS.find((p) => p.id === t.id)!;
        it(`${t.name} runs from the top to past the foot, never steeper than its grade`, () => {
            const [x0, z0] = t.pts[0]!, [x1, z1] = t.pts.at(-1)!;
            expect(Math.hypot(x0 - hill.x, z0 - hill.z)).toBeLessThan(10);
            expect(Math.hypot(x1 - hill.x, z1 - hill.z)).toBeGreaterThan(hill.r);
            expect(Math.hypot(x1 - hill.x, z1 - hill.z)).toBeLessThan(hill.r + 15);   // short of Norra Ringvägen
            for (let i = 1; i < t.pts.length; i++) {
                const [ax, az] = t.pts[i - 1]!, [bx, bz] = t.pts[i]!;
                const run = Math.hypot(bx - ax, bz - az);
                expect(run).toBeLessThan(4);
                expect(h(ax, az) - h(bx, bz)).toBeGreaterThanOrEqual(-1e-6);              // always down
                expect((h(ax, az) - h(bx, bz)) / run).toBeLessThan(plan.grade * 1.15);
            }
            // a ride, not a straight drop: longer than the way straight down
            expect(t.len).toBeGreaterThan(hill.r * (plan.grade < 0.1 ? 2 : 1.1));
        });
    }


    it('the two keep to their own sides of the hill below the top', () => {
        const [b, r] = MTB_TRAILS;
        let closest = Infinity;
        for (const p of b!.pts) for (const q of r!.pts)
            if (Math.hypot(p[0] - hill.x, p[1] - hill.z) > 40) closest = Math.min(closest, Math.hypot(p[0] - q[0], p[1] - q[1]));
        expect(closest).toBeGreaterThan(4);
    });
});

describe('the BMX jumps', () => {
    it('are on the red trail, on its straights, apart, and not at its ends', () => {
        const red = MTB_TRAILS.find((t) => t.id === 'rod')!;
        expect(JUMPS.length).toBeGreaterThanOrEqual(3);
        for (const j of JUMPS) {
            const near = Math.min(...red.pts.map(([x, z]) => Math.hypot(x - j.x, z - j.z)));
            expect(near).toBeLessThan(1.6);
            expect(Math.hypot(j.ux, j.uz)).toBeCloseTo(1);
        }
        for (let i = 1; i < JUMPS.length; i++) expect(Math.hypot(JUMPS[i]!.x - JUMPS[i - 1]!.x, JUMPS[i]!.z - JUMPS[i - 1]!.z)).toBeGreaterThan(15);
        const [tx, tz] = red.pts[0]!, [fx, fz] = red.pts.at(-1)!;
        for (const j of JUMPS) { expect(Math.hypot(j.x - tx, j.z - tz)).toBeGreaterThan(10); expect(Math.hypot(j.x - fx, j.z - fz)).toBeGreaterThan(10); }
    });
});

it('recognises each BMX ramp on the run-up but never from the side or behind', () => {
    for (const j of JUMPS) {
        const yaw = Math.atan2(-j.ux, -j.uz);
        expect(lipAhead(j.x - j.ux, j.z - j.uz, yaw)).toBeCloseTo(j.len + 1);
        expect(lipAhead(j.x, j.z, yaw + Math.PI)).toBe(Infinity);
        expect(lipAhead(j.x + j.uz * j.w, j.z - j.ux * j.w, yaw)).toBe(Infinity);
    }
});

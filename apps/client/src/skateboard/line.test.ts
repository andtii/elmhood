import { inRing } from '@elmhood/protocol';
import { enterQuarter, stepQuarter, quarterPose } from './quarter.ts';
import { quarterDepth, quarterLocal, ahead } from './park.ts';
import { park } from '../../../../town/tiles/+1_+3/skate.ts';
import { describe, expect, it } from 'vitest';
import { attempt, balancePoints, catchAir, endCombo, loseCombo, newAir, newCombo, quiet, score, stepAir } from './tricks.ts';
import { basePose, catchSpin, newSpin, poseWithTurn, readTurn, stepSpin } from './rotation.ts';
import { manual, stepBalance } from './balance.ts';
import { catchRail, railTrick } from './grind.ts';

describe('a line through the park', () => {
    it('takes a quick direction without a spin and completes half turns with a hold', () => {
        for (const [seconds, degrees] of [[.08, 0], [.51, 180], [1, 360], [1.5, 540]]) {
            for (const dir of [-1, 1]) {
                const s = newSpin();
                for (let i = 0; i < seconds * 120; i++) stepSpin(s, dir, 1 / 120);
                expect(catchSpin(s)).toEqual({ clean: true, degrees, reverse: !!(degrees % 360) });
            }
        }
    });
    it('shows a recognisable board pose at each angle, without changing trick timing', () => {
        for (let i = -36; i <= 36; i++) {
            const angle = i * Math.PI / 12;
            const anim = poseWithTurn('sb-tailgrab', angle);
            expect(anim.startsWith('sb')).toBe(true);
            expect(basePose(anim)).toBe('sb-tailgrab');
            expect(Math.cos(angle - readTurn(anim))).toBeCloseTo(1);
        }
    });
    it('straightens a near miss but loses a sideways landing and the unbanked special', () => {
        const c = newCombo(80);
        for (const angle of [68, 115, 180, 430, 540, 270]) {
            const a = newAir(0);
            a.spin.degrees = angle;
            expect(catchAir('skate', a, c, 'flat', 0)).toBe(angle !== 270);
        }
        expect(c.mult).toBe(4);
        expect(c.special).toBe(1);
        loseCombo(c);
        expect([c.points, c.special, c.best, c.mult]).toEqual([0, 0, 80, 0]);
    });
    it('banks points times tricks only on rolling out and resets repeat decay', () => {
        const c = newCombo();
        for (let i = 0; i < 5; i++) score(c, 'skate', 'flip');
        expect(c.points).toBe(200 + 150 + 100 + 50 + 50);
        expect(quiet(c, 1.55)).toBe(0);
        score(c, 'skate', 'manual');
        expect(quiet(c, .2)).toBe(0);
        expect(quiet(c, 1.5)).toBe(615 * 6);
        expect(c.names).toEqual([]);
        score(c, 'skate', 'flip');
        expect(endCombo(c)).toBe(200);
        expect(c.best).toBe(3690);
    });
    it('gives a held grab a tweak bonus and spends special once, only on acceptance', () => {
        for (const button of ['flip', 'grab'] as const) {
            const c = newCombo(), a = newAir(0);
            attempt('skate', a, c, 'flip', 0, -1);
            expect(a.trick).toBe('varial');
            c.special = 1;
            expect(attempt('skate', a, c, button, 0, -1)).toBe(false);
            expect(c.special).toBe(1);
            stepAir(a, 1, false, .5);
            expect(attempt('skate', a, c, button, 0, -1)).toBe(true);
            expect(c.special).toBe(0);
            expect(a.trick).toBe(button === 'flip' ? 'double' : 'airwalk');
            for (let i = 0; i < 72; i++) stepAir(a, 1, true, 1 / 120);
            expect(catchAir('skate', a, c, 'quarter', 10)).toBe(true);
            expect(c.mult).toBe(3);
            expect(c.points).toBeGreaterThan(290 + 220 + 580);
        }
    });
    it('uses the approach and the lean for the rail contact', () => {
        const r = { ax: 0, az: 0, ay: 1, bx: 4, bz: 0, by: 1, ledge: false };
        for (const across of [0, 4]) {
            const g = catchRail('skate', [r], 1, 1.1, 0, 1.3, 4, -2, across)!;
            expect([-1, 0, 1].map(side => railTrick('skate', g, side))).toEqual(across ? ['nose', 'slide', 'tail'] : ['crook', 'grind', 'five']);
        }
    });
    it('needs speed, responds to countersteering and scores time only once', () => {
        expect(manual(1, .2)).toBeNull();
        const m = manual(-1, 9)!;
        expect(m.nose).toBe(true);
        const c = newCombo();
        score(c, 'skate', 'nmanual');
        for (let i = 0; i < 240; i++) {
            expect(stepBalance(m, 'skate', -Math.sign(m.balance), 1 / 60)).toBe(true);
            balancePoints(c, m.time, 1 / 60, 85);
        }
        expect(c.mult).toBe(1);
        expect(Math.abs(c.points - 420)).toBeLessThanOrEqual(1);
        m.balance = .99;
        expect(stepBalance(m, 'skate', 1, .05)).toBe(false);
    });
});

describe('the school park coping', () => {
    it('keeps the air above each lip, then rolls out onto the slab', () => {
        for (const q of park.quarters) for (const speed of [9, 10, 12, 14]) {
            const f = ahead(q.yaw);
            const o = enterQuarter(q, q.x, 100, q.z, -speed * f.x, -speed * f.z, 100)!;
            let flying = 0, back = false;
            for (let i = 0; i < 300; i++) {
                const state = stepQuarter(o, 0, 1 / 60, 9.81 * 1.6);
                const p = quarterPose(o, 100);
                expect(inRing(park.slab, p.x, p.z)).toBe(true);
                if (o.air) {
                    flying++;
                    expect(quarterLocal(q, p.x, p.z).u).toBeCloseTo(quarterDepth(q), 6);
                } else if (flying && o.vs < 0 && o.s > 0) back = true;
                if (state !== 'on') { expect(state).toBe('out'); break; }
            }
            expect(flying).toBeGreaterThan(50);
            expect(back).toBe(true);
            expect(o.s).toBe(0);
        }
    });
});

it('catches sideways drift at the end of the coping but allows a deliberate exit', () => {
    const q = park.quarters.find(ramp => ramp.yaw === 0)!;
    for (const steer of [0, -1]) {
        const o = enterQuarter(q, q.x + q.w / 2 - .3, 0, q.z, 3, 10, 0)!;
        let state = 'on';
        for (let i = 0; i < 300 && state === 'on'; i++) state = stepQuarter(o, steer, 1 / 60, 9.81 * 1.6);
        expect(state).toBe(steer ? 'off' : 'out');
    }
});

it('keeps steering rider-relative both ways and reserves airborne input for spins', () => {
    const q = park.quarters.find(ramp => ramp.yaw === 0)!;
    const o = enterQuarter(q, q.x, 0, q.z, 0, 10, 0)!;
    const step = () => stepQuarter(o, 1, 1 / 60, 9.81 * 1.6);
    step();
    expect(o.vl).toBeLessThan(0);
    o.vs = -10; o.vl = 0;
    step();
    expect(o.vl).toBeGreaterThan(0);
    o.air = true; o.ay = 2; o.vl = 0;
    step();
    expect(o.vl).toBe(0);
});

// The simple figures far off: as tall and as wide as the ones close by, and with feet that stay where they are put.
import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import { buildFigure } from '../kuller/figure.ts';
import { downAt, strideAt } from '../kuller/stride.ts';
import { lookOf } from './looks.ts';
import { PARTS, pawnLeg, stepOn, type Gait } from './pawns.ts';

const LEG_TOP = 0.36;
const box = (g: ReturnType<typeof PARTS.body>) => { g.computeBoundingBox(); return g.boundingBox!; };

describe('people far off', () => {
    it('have the outline of the figure they become close by', () => {
        const { dims } = buildFigure({ ...lookOf(0), hat: 'none', style: 'buzz', accessories: [] });
        const body = box(PARTS.body()), head = box(PARTS.head()), hair = box(PARTS.hair()), leg = box(PARTS.leg());
        expect(head.max.y).toBeCloseTo(dims.top, 2);
        expect(hair.max.y).toBeCloseTo(dims.top, 1);
        expect(body.min.y).toBeCloseTo(dims.base, 1);
        expect(body.max.x).toBeCloseTo(dims.R, 1);
        expect(leg.min.y).toBeCloseTo(-dims.leg, 2);
        expect(LEG_TOP).toBe(dims.leg);
    });

    it('cost little', () => {
        const n = (g: ReturnType<typeof PARTS.body>) => (g.index?.count ?? g.attributes.position.count) / 3;
        expect(n(PARTS.body()) + n(PARTS.head()) + n(PARTS.hair()) + 2 * n(PARTS.leg())).toBeLessThan(420);
    });

    it('put a foot down and leave it there while they go on over it', () => {
        const shoe = PARTS.leg(), at = shoe.getAttribute('position'), v = new Vector3(), m = new Matrix4(), speed = 1.35, dt = 1 / 60;
        const gait: Gait = { phase: 0, speed, sat: 0 }, leg = { turn: 0, up: 0, back: 0 }, down = downAt(strideAt(speed));
        let gone = 0, low = Infinity, first = NaN, slid = 0;
        for (let i = 0; gait.phase < down * 0.95; i++) {
            pawnLeg(gait, 1, false, leg);
            m.makeRotationX(leg.turn).setPosition(0, LEG_TOP + leg.up, leg.back - gone);
            let y = Infinity, z = 0;
            for (let k = 0; k < at.count; k++) { v.fromBufferAttribute(at, k).applyMatrix4(m); if (v.y < y) { y = v.y; } z += v.z / at.count; }
            low = Math.min(low, y);
            if (Number.isNaN(first)) first = z;
            slid = Math.max(slid, Math.abs(z - first));
            expect(Math.abs(y)).toBeLessThan(0.03);
            gait.phase = stepOn(gait.phase, speed, 1, dt); gone += speed * dt;
        }
        expect(gone).toBeGreaterThan(0.4);
        expect(low).toBeGreaterThan(-0.03);
        expect(slid).toBeLessThan(0.3);   // (it rolls from heel to toe; gliding it would be as far as they went)
        expect(slid).toBeLessThan(gone * 0.5);
    });

    it('stand still on both feet, and sit with their legs out', () => {
        const leg = { turn: 1, up: 1, back: 1 };
        for (const side of [1, -1]) {
            pawnLeg({ phase: 0.3, speed: 0, sat: 0 }, side, false, leg);
            expect([leg.turn, leg.up, leg.back].map((n) => Math.abs(n) < 0.01)).toEqual([true, true, true]);
            pawnLeg({ phase: 0.3, speed: 0, sat: 1 }, side, false, leg);
            expect(leg.turn).toBeGreaterThan(1.3);
        }
    });
});

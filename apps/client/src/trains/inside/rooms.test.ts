import { describe, expect, it } from 'vitest';
import type { BufferGeometry } from 'three';
import { ROOM } from '../cars/build.ts';
import { widthAt } from '../cars/shapes.ts';
import { SECTION as KROSA } from '../cars/krosatag.ts';
import { SECTION as ORE } from '../cars/oresund.ts';
import { SECTION as PAGA } from '../cars/pagatag.ts';
import { besideCar } from '../carPose.ts';
import { carModel } from '../cars/all.ts';
import { CARS, type CarType } from '../models.ts';
import { Matrix4 } from 'three';
import { makeModel } from '../makeModel.ts';
import { modelOf } from '../modelWorker.ts';
import { INSIDES } from './rooms.ts';
import { floorShade, footShade } from './shade.ts';

const TYPES = Object.keys(INSIDES) as CarType[];
const tris = (g: BufferGeometry) => g.index!.count / 3;

describe.each(TYPES)("a %s's inside, drawn", (type) => {
    const { plan, room } = INSIDES[type]!, g = modelOf(makeModel(`room:${room}`)).geo, p = g.attributes.position!;
    it('costs little', () => { expect(tris(g)).toBeLessThan(11000); expect(tris(g)).toBeGreaterThan(2000); });
    it('is in its own light, all of it', () => { const k = g.attributes.aKind!; for (let i = 0; i < k.count; i++) expect(k.getX(i)).toBe(ROOM); });
    it('stays within the car: nothing of it shows outside', () => {
        const section = type.startsWith('x11') ? KROSA : type.startsWith('x31') ? ORE : PAGA, half = CARS[type].len / 2;
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), y = p.getY(i), z = Math.abs(p.getZ(i));
            expect(z, `at ${x.toFixed(2)}, ${y.toFixed(2)}`).toBeLessThan(widthAt(section, y) + 0.001);
            expect(Math.abs(x)).toBeLessThan(half + 0.05);
        }
    });
    it('has the outside\'s doorways and windows', () => {
        expect(plan.doors).toEqual(carModel(type).doors);
    });
});

describe('the shade in a car', () => {
    it.each(TYPES)('is under the seats and by the walls of a %s, and not in the aisle', (type) => {
        const { plan } = INSIDES[type]!, s = plan.seats.find((q) => q.face === 'fwd' && !q.folds)!;
        expect(floorShade(plan, s.x, s.z)).toBeLessThan(0.55);
        expect(floorShade(plan, s.x, 0)).toBeGreaterThan(0.75);
        const door = plan.doors[0]!;
        expect(floorShade(plan, door.x, 0)).toBeGreaterThan(0.9);
        expect(floorShade(plan, door.x, plan.half)).toBeLessThan(0.7);
    });
    it('is at the foot of what stands there', () => { expect(footShade(0)).toBeLessThan(0.7); expect(footShade(1)).toBeGreaterThan(0.99); });
});

describe('how near a car one is', () => {
    const m = new Matrix4().makeRotationY(Math.PI / 2).setPosition(100, 3, 50);   // (its length along z)
    it('is 0 in it, and counts from its walls and ends', () => {
        expect(besideCar(m, { x: 100.5, y: 5, z: 58 }, 20)).toBe(0);
        expect(besideCar(m, { x: 106.5, y: 5, z: 50 }, 20)).toBeCloseTo(5, 6);
        expect(besideCar(m, { x: 100, y: 5, z: 72 }, 20)).toBeCloseTo(12, 6);
        expect(besideCar(m, { x: 104.5, y: 5, z: 64 }, 20)).toBeCloseTo(5, 6);
    });
});

import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { KEEP, NEAR, RADIUS, see, seeCut, seeFar, seeTick } from './seeThrough.ts';
import { towards } from '../rideview/orbit.ts';

// the camera 4.5 m south of and 2 m above the player's middle, looking at it
const cam = { x: 0, y: 3, z: 4.5 }, me = { x: 0, y: 1, z: 0 };
const len = Math.hypot(2, 4.5);
const along = (s: number, side = 0) => ({ x: side, y: cam.y + (me.y - cam.y) * s, z: cam.z + (me.z - cam.z) * s });

describe('seeCut', () => {
    it('cuts what is on the line between the camera and the player', () => {
        expect(seeCut(cam, me, along(0.5))).toBe(1);
        expect(seeCut(cam, me, along(0.6))).toBe(1);
    });
    it('keeps what is just in front of the player, and everything behind them', () => {
        expect(seeCut(cam, me, along(1 - (KEEP * 0.5) / len))).toBe(0);
        expect(seeCut(cam, me, along(1.5))).toBe(0);
        expect(seeCut(cam, me, { x: 0, y: 1, z: -20 })).toBe(0);
    });
    it('cuts an oval opening where the player stands, softly', () => {
        const centre = along(0.65);   // (farther from the camera than NEAR)
        // (as far to the side as it still cuts upwards, nothing goes: an oval)
        const r = RADIUS * 0.65 * 0.7;
        expect(seeCut(cam, me, { ...centre, y: centre.y + r })).toBeGreaterThan(0);
        expect(seeCut(cam, me, along(0.65, r))).toBe(0);
        expect(seeCut(cam, me, { ...centre, y: centre.y - RADIUS })).toBe(0);
        expect(seeCut(cam, me, { ...centre, y: 5 })).toBe(0);
        expect(seeCut(cam, me, along(0.65, RADIUS * 0.65 * 0.3))).toBe(1);
        expect(seeCut(cam, me, along(0.65, RADIUS * 0.65 * 1.05))).toBe(0);
        const edge = seeCut(cam, me, along(0.65, RADIUS * 0.65 * 0.49));
        expect(edge).toBeGreaterThan(0); expect(edge).toBeLessThan(1);
    });
    it('cuts whatever is right at the camera, anywhere in the picture', () => {
        expect(seeCut(cam, me, { x: cam.x + NEAR * 0.3, y: cam.y + 0.3, z: cam.z - 0.2 })).toBe(1);
        expect(seeCut(cam, me, { x: cam.x + 3, y: cam.y, z: cam.z - 1 })).toBe(0);
    });
    it('opens the middle of a large card whose corners all lie outside the hole (a spruce bough): so it is asked for each pixel', () => {
        const card = [[-1.6, -1.6], [1.6, -1.6], [1.6, 1.6], [-1.6, 1.6]].map(([u, v]) => ({ ...along(0.55, u), y: along(0.55).y + v! }));
        expect(card.map((q) => seeCut(cam, me, q))).toEqual([0, 0, 0, 0]);
        expect(seeCut(cam, me, along(0.55))).toBe(1);
    });
    it('cuts nothing while it is off', () => {
        expect(seeCut(cam, me, along(0.5), 0)).toBe(0);
        expect(seeCut(cam, me, along(0.5), 0.5)).toBe(0.5);
    });
});

describe('seeFar', () => {
    it('leaves out nothing that is cut, with the camera near or far, and is not much too large', () => {
        for (const back of [0.3, 1.5, 4.5, 9]) {
            const c = { x: 0, y: 1 + back * 0.4, z: back }, d2 = seeFar(Math.hypot(back * 0.4, back), null);
            let missed = 0, farthest = 0;
            for (let x = -4; x <= 4; x += 0.2) for (let y = -4; y <= 8; y += 0.2) for (let z = -4; z <= 13; z += 0.2) {
                if (seeCut(c, me, { x, y, z }) <= 0) continue;
                const p2 = (x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2;
                farthest = Math.max(farthest, p2);
                if (p2 >= d2) missed++;
            }
            expect(missed).toBe(0);
            expect(farthest).toBeGreaterThan(d2 * 0.4);
        }
    });
    it('is nothing when nothing is cut', () => { expect(seeFar(null, null)).toBe(0); });
});

describe('seeTick', () => {
    it('fades in and out, and is all off when off', () => {
        const at = new Vector3(1, 2, 3), eye = new Vector3(1, 4, 8);
        see.value.w = 0;
        seeTick(true, eye, at, 0.05);
        expect(see.value.w).toBeGreaterThan(0); expect(see.value.w).toBeLessThan(1);
        for (let k = 0; k < 20; k++) seeTick(true, eye, at, 0.05);
        expect(see.value.w).toBe(1);
        expect(see.value.toArray().slice(0, 3)).toEqual([1, 2, 3]);
        for (let k = 0; k < 20; k++) seeTick(false, eye, at, 0.05);
        expect(see.value.w).toBe(0);
    });
});

describe('towards', () => {
    it('comes in at once before a wall and goes out softly', () => {
        expect(towards(4.5, 4.5, 2, 1 / 60)).toBeCloseTo(2 - 0.6);
        const out = towards(1.4, 4.5, Infinity, 1 / 60);
        expect(out).toBeGreaterThan(1.4); expect(out).toBeLessThan(1.6);
        expect(towards(4.5, 4.5, Infinity, 1 / 60)).toBe(4.5);
    });
});

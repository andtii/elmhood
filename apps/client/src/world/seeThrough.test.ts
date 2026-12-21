import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { KEEP, NEAR, RADIUS, see, seeCut, seeFolds, seeTick } from './seeThrough.ts';
import { SPRUCE_CROWN, TRUNK } from './nature/species.ts';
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
    it('cuts a round hole as wide as RADIUS where the player stands, softly', () => {
        // half way, the hole is half as wide
        expect(seeCut(cam, me, along(0.5, RADIUS * 0.5 * 0.5))).toBe(1);
        expect(seeCut(cam, me, along(0.5, RADIUS * 0.5 * 1.05))).toBe(0);
        const edge = seeCut(cam, me, along(0.5, RADIUS * 0.5 * 0.8));
        expect(edge).toBeGreaterThan(0); expect(edge).toBeLessThan(1);
    });
    it('cuts whatever is right at the camera, anywhere in the picture', () => {
        expect(seeCut(cam, me, { x: cam.x + NEAR * 0.4, y: cam.y + 0.3, z: cam.z - 0.2 })).toBe(1);
        expect(seeCut(cam, me, { x: cam.x + 3, y: cam.y, z: cam.z - 1 })).toBe(0);
    });
    it('cuts nothing while it is off', () => {
        expect(seeCut(cam, me, along(0.5), 0)).toBe(0);
        expect(seeCut(cam, me, along(0.5), 0.5)).toBe(0.5);
    });
});

describe('seeFolds', () => {
    // a spruce 17 m high, its crown from 1.7 m, 4.4 m wide at the foot, scaled 1
    const tree = (x: number, z: number, y = 0) => seeFolds(cam, me, { x, y, z }, 1, 1, SPRUCE_CROWN);
    it('folds a spruce standing between the camera and the player', () => {
        expect(tree(0, 2.2)).toBe(true);
        expect(tree(1.5, 2.5)).toBe(true);   // beside the line, its branches across it
    });
    it('folds the spruce the camera is in', () => {
        expect(tree(cam.x + 1, cam.z + 1)).toBe(true);
    });
    it('keeps spruces off to the side, behind the player, and with the cut off', () => {
        expect(tree(9, 2.2)).toBe(false);
        expect(tree(0, -6)).toBe(false);   // (one 3 m behind has its low branches over the way)
        expect(tree(0, 1.5, 3)).toBe(false);   // on a bank: the line passes under its crown
        expect(seeFolds(cam, me, { x: 0, y: 0, z: 2.2 }, 1, 1, SPRUCE_CROWN, 0)).toBe(false);
    });
    it('folds a spruce whose low branches hold the camera though the way passes under them at the trunk', () => {
        const high = { x: 0, y: 2.4, z: 4.5 }, low = { x: 0, y: 0.95, z: 0 };
        expect(seeFolds(high, low, { x: 0, y: 0, z: 2.3 }, 1, 1.15, SPRUCE_CROWN)).toBe(true);
    });
    it('folds a trunk across the hole, and only that', () => {
        expect(seeFolds(cam, me, { x: 0.2, y: 0, z: 2.3 }, 1, 1, TRUNK)).toBe(true);
        expect(seeFolds(cam, me, { x: 2.5, y: 0, z: 2.3 }, 1, 1, TRUNK)).toBe(false);
    });
});

describe('seeTick', () => {
    it('fades in and out, and is all off when off', () => {
        const at = new Vector3(1, 2, 3);
        see.value.w = 0;
        seeTick(true, at, 0.05);
        expect(see.value.w).toBeGreaterThan(0); expect(see.value.w).toBeLessThan(1);
        for (let k = 0; k < 20; k++) seeTick(true, at, 0.05);
        expect(see.value.w).toBe(1);
        expect(see.value.toArray().slice(0, 3)).toEqual([1, 2, 3]);
        for (let k = 0; k < 20; k++) seeTick(false, at, 0.05);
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

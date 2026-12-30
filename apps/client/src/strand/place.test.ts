import { describe, expect, it } from 'vitest';
import { HALF, onStrip } from '../airplane/field.ts';
import { STAND } from '../airplane/flight.ts';
import { outside, pastBorder } from '../world/border.ts';
import { inClearing } from '../world/nature/clearings.ts';
import { FIELD_OUT, HIDE, MID, N, ON_FOOT, RING, SEA, shine, SHORE, SHORE_OUT, SHOW, STEP, WAVE, WOOD, WOOD_BACK, Walked, edge, heights, offStrand, onStrand, rise, shore, swash, through, wood, GLADE } from './place.ts';

/** Walks (`ground`: not in the air) in a line from (x0, z0) to (x1, z1), 1.2 m between the looks. */
function go(w: Walked, x0: number, z0: number, x1: number, z1: number, ground = true) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.2));
    for (let i = 0; i <= n; i++) w.look(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, ground);
    return w;
}

describe('who sees the portal in the wood', () => {
    const near = [WOOD.x, WOOD.z - 8] as const, far = [WOOD.x + 5, WOOD.z - RING - 20] as const;
    it('whoever walks up to it, from near by only', () => {
        const w = new Walked();
        go(w, ...far, WOOD.x, WOOD.z - SHOW - 2);
        expect(w.shown).toBe(false);
        go(w, WOOD.x, WOOD.z - SHOW - 2, ...near);
        expect(w.shown).toBe(true);
        go(w, ...near, WOOD.x, WOOD.z - HIDE + 1);
        expect(w.shown).toBe(true);
        go(w, WOOD.x, WOOD.z - HIDE + 1, WOOD.x, WOOD.z - HIDE - 1);
        expect(w.shown).toBe(false);
    });
    it('not whoever jumps there, from afar or within the ring, until they have walked: out and in again, or far enough within it', () => {
        const w = new Walked();
        w.look(74, -60, true);
        go(w, ...near, near[0], near[1] - 5);
        expect(w.shown).toBe(false);
        go(go(w, ...near, ...far), ...far, ...near);
        expect(w.shown).toBe(true);
        go(w, ...far, ...far); w.look(WOOD.x, WOOD.z - 40, true); go(w, WOOD.x, WOOD.z - 40, WOOD.x, WOOD.z - 40 + ON_FOOT - 2);
        expect(w.shown).toBe(false);
        go(w, WOOD.x, WOOD.z - 40 + ON_FOOT - 2, ...near);
        expect(w.shown).toBe(true);
        // standing still is no walk, and a new jump begins from nothing
        w.look(WOOD.x, WOOD.z - 30, true); w.look(...near, true);
        for (let i = 0; i < 100; i++) w.look(...near, true);
        expect(w.shown).toBe(false);
    });
    it('not whoever flies in, nor who lands there', () => {
        const w = new Walked();
        go(w, ...far, ...near, false);
        go(w, ...near, near[0], near[1] + 3);
        expect(w.shown).toBe(false);
    });
    it('a page that starts there shows it only to who had walked there', () => {
        expect(go(new Walked(), ...near, ...near).shown).toBe(false);
        expect(go(new Walked(true), ...near, ...near).shown).toBe(true);
        const w = go(new Walked(), ...far, ...near);
        expect(w.keep()).toBe(true);
        go(w, ...near, ...far);
        expect(w.keep()).toBe(false);
    });
    it('nor whoever has come home from the beach, to the airfield or by the map', () => {
        for (const at of [FIELD_OUT, WOOD_BACK]) {
            const w = go(new Walked(), ...far, ...near);
            w.look(SHORE_OUT.x, SHORE_OUT.z, true);
            w.look(at.x, at.z, true);
            expect(w.shown).toBe(false);
            expect(w.keep()).toBe(false);
            w.look(near[0], near[1], true);
            expect(go(w, ...near, near[0], near[1] - 3).shown).toBe(false);
        }
    });
});

describe('there and back', () => {
    it('one walks in at one and comes out before the other, not in it', () => {
        expect(through('inside', WOOD.x, WOOD.z, true)).toBe('there');
        expect(through('inside', WOOD.x, WOOD.z, false)).toBe('');
        expect(through('at', WOOD.x, WOOD.z - 4, true)).toBe('there');
        expect(through('at', WOOD.x, WOOD.z - 4, false)).toBe('');
        expect(through('inside', SHORE.x, SHORE.z, false)).toBe('home');
        for (const p of [WOOD_BACK, SHORE_OUT]) expect(through('inside', p.x, p.z, true)).toBe('');
        // (from the wood's one goes on away from it)
        expect(wood.local(WOOD_BACK.x - Math.sin(WOOD_BACK.yaw), WOOD_BACK.z - Math.cos(WOOD_BACK.yaw)).ahead).toBeGreaterThan(5.5);
    });
    it('the way home is seen as one comes out: near, ahead, a little to the right, its face turned here, on dry sand', () => {
        const dx = SHORE.x - SHORE_OUT.x, dz = SHORE.z - SHORE_OUT.z, off = Math.atan2(dx, -dz), { ahead, side } = shore.local(SHORE_OUT.x, SHORE_OUT.z);
        expect(Math.hypot(dx, dz)).toBeLessThan(22);
        expect(off).toBeGreaterThan(0.2);
        expect(off).toBeLessThan(0.65);
        expect(Math.abs(side) / ahead).toBeLessThan(0.1);
        expect(rise(SHORE.x - MID.x, SHORE.z - MID.z)).toBeGreaterThan(0.2);
    });
    it('and leads to the airfield: in the kommun, off the strip, clear of where the plane stands', () => {
        expect(outside(FIELD_OUT.x, FIELD_OUT.z)).toBe(0);
        const from = (p: { x: number; z: number }) => Math.hypot(p.x - FIELD_OUT.x, p.z - FIELD_OUT.z);
        expect(from(onStrip(336))).toBeGreaterThan(HALF + 5);
        expect(from(onStrip(STAND.s, STAND.w))).toBeGreaterThan(12);
    });
    it('the portal stands in the kommun, where one can walk up to it, a few steps from the place asked for', () => {
        for (let m = -1; m < 8; m++) for (const s of [-1.8, 0, 1.8]) expect(outside(WOOD.x + s, WOOD.z - m)).toBe(0);
        expect(Math.hypot(WOOD.x + 1013, WOOD.z - 4425)).toBeLessThan(12);
        // open all round it, and along the ways one comes: from the north and from the tower
        for (let a = 0; a < 6.3; a += 0.4) expect(inClearing([WOOD.x + 12 * Math.sin(a), WOOD.z + 12 * Math.cos(a)], GLADE)).toBe(true);
        for (const p of [[WOOD.x, WOOD.z - 40], [WOOD.x + 20, WOOD.z + 31]] as const) expect(inClearing([...p], GLADE)).toBe(true);
    });
    it('its light comes up little by little from where the portal begins to show', () => {
        expect(shine(HIDE)).toBe(0);
        expect(shine(SHOW)).toBeLessThan(0.2);
        expect(shine(SHOW)).toBeGreaterThan(0);
        expect(shine(30)).toBe(1);
    });
});

describe('the beach', () => {
    it('is far outside the kommun, and yet not past its border: one walks about there, and not off it', () => {
        expect(outside(MID.x, MID.z)).toBeGreaterThan(9000);
        expect(onStrand(MID.x, MID.z)).toBe(true);
        expect(onStrand(74, -60)).toBe(false);
        for (const p of [MID, SHORE, SHORE_OUT]) { expect(pastBorder(p.x, p.z)).toBe(false); expect(offStrand(p.x, p.z)).toBe(0); }
        expect(pastBorder(MID.x, MID.z + 60)).toBe(true);
        expect(pastBorder(MID.x, MID.z - 90)).toBe(true);
        expect(pastBorder(MID.x, MID.z + 400)).toBe(true);
    });
    it('goes gently from the wall down into the water, and deep enough to swim', () => {
        for (let u = -30; u <= 30; u += 5) {
            expect(Math.abs(rise(u, edge(u)))).toBeLessThan(0.05);
            for (let v = -50; v < 39; v++) expect(Math.abs(rise(u, v + 1) - rise(u, v))).toBeLessThan(0.35);
            expect(rise(u, edge(u) - 45)).toBeLessThan(-3);
        }
        expect(rise(SHORE_OUT.x - MID.x, SHORE_OUT.z - MID.z)).toBeGreaterThan(0.8);
    });
    it('has cliffs on both sides, and samples like a tile\'s', () => {
        for (const s of [-1, 1]) expect(rise(s * 60, 0)).toBeGreaterThan(4);
        const h = heights();
        expect(h.length).toBe(N * N);
        expect((N - 1) * STEP).toBe(250);
        expect(h.every((y) => Number.isFinite(y) && y > SEA - 30 && y < SEA + 25)).toBe(true);
    });
    it('the waves run up fast, slowly back, and come round without a leap', () => {
        expect(swash(0)).toBeCloseTo(0);
        expect(swash(WAVE * 0.28)).toBeCloseTo(1);
        expect(swash(WAVE - 0.001)).toBeCloseTo(0, 2);
        for (let t = 0; t < 2 * WAVE; t += 0.05) expect(Math.abs(swash(t + 0.05) - swash(t))).toBeLessThan(0.06);
    });
});

import { describe, expect, it } from 'vitest';
import { every, follow, FOLLOW_AFTER, glide, modeOf, nearest, NOT_FOLLOWING, skiWeather, speedFor, TRACKS, type Follow, type Track } from './track.ts';

// a square loop 100 m on a side
const sq: Track = { id: 'sq', name: 'Rundan', len: 400, pts: [0, 0, 100, 0, 100, 100, 0, 100, 0, 0] };

describe('elljusspår', () => {
    it('finds the nearest point, how far along and which way the track runs', () => {
        const n = nearest(40, 2, [sq])!;
        expect(n.d).toBeCloseTo(2);
        expect(n.along).toBeCloseTo(40);
        expect([n.ux, n.uz]).toEqual([1, 0]);
        expect(nearest(102, 50, [sq])!.along).toBeCloseTo(150);
    });

    it('is a ski track at +2 and colder with snow on the ground, with a little give; never without snow', () => {
        expect(skiWeather(5, 1, false)).toBe(false);
        expect(skiWeather(2, 1, false)).toBe(true);
        expect(skiWeather(2.3, 1, true)).toBe(true);      // doesn't thaw at once
        expect(skiWeather(2.6, 1, true)).toBe(false);
        // cold but green: no white strip through the wood
        expect(skiWeather(-8, 0, false)).toBe(false);
        expect(skiWeather(-8, 0.1, false)).toBe(false);
        expect(skiWeather(-8, 0.25, true)).toBe(true);    // the snow doesn't go at once either
        expect(skiWeather(-8, 0.1, true)).toBe(false);
        expect(modeOf({ t: 2, on: true }, false)).toBe('jog');
        expect(modeOf({ t: 2, on: true }, true)).toBe('ski');
        expect(modeOf(NOT_FOLLOWING, true)).toBe('');
    });

    /** Walks from (x, z) at (vx, vz) m/s for `s` seconds, looking five times a second. */
    const walk = (f: Follow, x: number, z: number, vx: number, vz: number, s: number, tracks = [sq]) => {
        const seen: Follow[] = [];
        for (let i = 1; i <= s * 5; i++) { f = follow(f, nearest(x + (vx * i) / 5, z + (vz * i) / 5, tracks), vx, vz, 0.2); seen.push(f); }
        return seen;
    };

    it('crossing the track at a right angle changes nothing', () => {
        // across the bottom side (z 0) from z −10 to z 10 at a walk, and at a run
        expect(walk(NOT_FOLLOWING, 50, -10, 0, 3, 7).some((f) => f.on)).toBe(false);
        expect(walk(NOT_FOLLOWING, 50, -10, 0, 7, 3).some((f) => f.on)).toBe(false);
        // slantwise, 45°, neither
        expect(walk(NOT_FOLLOWING, 40, -6, 2.1, 2.1, 6).some((f) => f.on)).toBe(false);
    });

    it('following it puts the gear on after a moment, either way round, and leaving it takes it off', () => {
        const seen = walk(NOT_FOLLOWING, 10, 1, 3, 0, 4);
        const at = seen.findIndex((f) => f.on);
        expect(at).toBeGreaterThan(0);
        expect((at + 1) * 0.2).toBeCloseTo(FOLLOW_AFTER, 5);
        expect(walk(NOT_FOLLOWING, 90, -1, -3, 0, 2).at(-1)!.on).toBe(true);
        // standing still on it keeps it on; a step aside too; walking off takes it off
        let f = seen.at(-1)!;
        f = follow(f, nearest(30, 1, [sq]), 0, 0, 0.2);
        expect(f.on).toBe(true);
        f = follow(f, nearest(30, 3.6, [sq]), 0, 3, 0.2);
        expect(f.on).toBe(true);
        f = follow(f, nearest(30, 5, [sq]), 0, 3, 0.2);
        expect(f).toEqual(NOT_FOLLOWING);
    });

    it('jogs instead of walking, skis faster, and running stays running on foot', () => {
        expect(speedFor('', false, 3, 7)).toBe(3);
        expect(speedFor('jog', false, 3, 7)).toBeGreaterThan(3);
        expect(speedFor('jog', true, 3, 7)).toBe(7);
        expect(speedFor('ski', true, 3, 7)).toBeGreaterThan(7);
    });

    it('glides on after you stop pushing', () => {
        let g = 0;
        for (let i = 0; i < 120; i++) g = glide(g, 1, 1 / 60);
        expect(g).toBeGreaterThan(0.8);
        const pushed = g;
        for (let i = 0; i < 60; i++) g = glide(g, 0, 1 / 60);
        expect(g).toBeGreaterThan(pushed * 0.55);       // still gliding a second later
        for (let i = 0; i < 600; i++) g = glide(g, 0, 1 / 60);
        expect(g).toBeLessThan(0.02);
        // held still (the map opened mid-glide): it stops at once and stays stopped
        for (let i = 0; i < 120; i++) g = glide(g, 1, 1 / 60);
        expect(glide(g, 0, 1 / 60, true)).toBe(0);
    });

    it('spaces lamps along the loop', () => {
        const l = every(sq, 40);
        expect(l.length).toBe(10);
        expect(l[0]).toMatchObject({ x: 20, z: 0 });
        expect(l[3]).toMatchObject({ x: 100, z: 40 });
    });

    it('has Klöxhultsrundan from OK Älme', () => {
        const t = TRACKS.find((q) => q.id === 'klöxhultsrundan')!;
        expect(t.len).toBeGreaterThan(2200);
        expect(nearest(t.pts[20], t.pts[21])!.d).toBeLessThan(0.01);
    });
});

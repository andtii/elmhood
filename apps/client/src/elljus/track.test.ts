import { describe, expect, it } from 'vitest';
import { every, glide, modeAt, nearest, skiWeather, speedFor, TRACKS, type Track } from './track.ts';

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

    it('is a jogging track in summer and a ski track at +2 and colder, with a little give', () => {
        expect(skiWeather(5, false)).toBe(false);
        expect(skiWeather(2, false)).toBe(true);
        expect(skiWeather(2.3, true)).toBe(true);      // doesn't thaw at once
        expect(skiWeather(2.6, true)).toBe(false);
        expect(modeAt(50, 1, false, [sq])).toBe('jog');
        expect(modeAt(50, 1, true, [sq])).toBe('ski');
        expect(modeAt(50, 10, true, [sq])).toBe('');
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
        expect(modeAt(t.pts[20], t.pts[21], false)).toBe('jog');
    });
});

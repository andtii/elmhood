import { describe, expect, it } from 'vitest';
import { placeAt, toWorld, loudness, curveDrop, routeFits, CONVERGENCE, type Place } from './geo.ts';
import type { Plane } from '@elmhood/protocol';

const plane = (o: Partial<Plane>): Plane => ({ id: 'x', call: '', type: '', cat: 'A3', lat: 56.5509334, lon: 14.1369001, alt: 10000, gs: 200, trk: 0, vs: 0, at: 0, ...o });

describe('planes geo', () => {
    it('puts the station at the origin and north at -z, turned by the convergence', () => {
        expect(toWorld(56.5509334, 14.1369001)).toEqual({ x: 0, z: -0 });
        const n = toWorld(56.5509334 + 0.09, 14.1369001);         // ~10 km north
        expect(n.z).toBeCloseTo(-10000, -2);
        expect(n.x).toBeCloseTo(10000 * Math.sin(-CONVERGENCE), -1); // grid north is east of true north here
        expect(n.x).toBeGreaterThan(100);
    });
    it('moves a plane on along its track, at most five, and neither into the ground nor out of the sky', () => {
        const out: Place = { x: 0, y: 0, z: 0, yaw: 0 };
        placeAt(plane({ trk: 90 + CONVERGENCE * 180 / Math.PI }), 10000, out);   // due grid east
        expect(out.x).toBeCloseTo(2000, 0);
        expect(out.z).toBeCloseTo(0, 0);
        placeAt(plane({ trk: 90 + CONVERGENCE * 180 / Math.PI, vs: -5 }), 600000, out);
        expect(out.x).toBeCloseTo(60000, 0);
        expect(out.y).toBeCloseTo(8500, 0);
        const height = (alt: number, vs: number) => placeAt(plane({ alt, vs }), 240000, out).y;
        expect([height(2000, -10), height(400, -5), height(400, 5), height(11000, 15)]).toEqual([600, 400, 1600, 13000]);
    });
    it('is a quiet rumble at cruise height and louder close by', () => {
        expect(loudness(11000)).toBeGreaterThan(0.08);
        expect(loudness(11000)).toBeLessThan(0.15);
        expect(loudness(1000)).toBeGreaterThan(0.9);
        expect(loudness(1000, 'A1')).toBeLessThan(loudness(1000));
    });
    it('lets far planes sink below the horizon', () => {
        expect(curveDrop(74000)).toBeGreaterThan(300);
        expect(curveDrop(1000)).toBeLessThan(0.1);
    });
    it('trusts a route only if the plane is anywhere near the way', () => {
        const route = { airline: 'SAS', from: 'CPH', fromCity: 'Copenhagen', fromLat: 55.618, fromLon: 12.656, to: 'ARN', toCity: 'Stockholm', toLat: 59.652, toLon: 17.919 };
        expect(routeFits(plane({ lat: 56.6, lon: 14.2, route }))).toBe(true);
        const stale = { ...route, from: 'MAN', fromLat: 53.35, fromLon: -2.28, to: 'AMS', toLat: 52.31, toLon: 4.76 };
        expect(routeFits(plane({ lat: 56.6, lon: 14.2, route: stale }))).toBe(false);
        expect(routeFits(plane({}))).toBe(false);
    });
});

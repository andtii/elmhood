// The trips in the real town: stops by the streets, ways along the lanes, pay.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { TownPlace } from '@elmhood/protocol';
import { buildGraph, type RoadsJson } from '@elmhood/traffic';
import { nearestLane } from './lanes.ts';
import { findWay, onWay, other, type Way } from './route.ts';
import { DRIVE, FETCH, fare, farText, pickTrip, stopsOf } from './trips.ts';
import { RANK } from './rank.ts';

const TOWN = resolve(process.cwd(), '../../town') + '/', read = <T>(f: string) => JSON.parse(readFileSync(TOWN + f, 'utf8')) as T;
const g = buildGraph(read<RoadsJson>('roads.gen.json')), places = read<{ places: TownPlace[] }>('places.gen.json').places, stops = stopsOf(g, places);
const run = (it: Generator<void, Way | null>) => { let n = 1; for (;;) { const r = it.next(); if (r.done) return { way: r.value, pieces: n }; n++; } };
const noon = { day: 2, min: 12 * 60 };
function rnd(seed: number) { let s = seed; return () => (s = (s * 48271) % 2147483647) / 2147483647; }

describe('trips', () => {
    it('has many stops, each by the kerb of its street, not in it', () => {
        expect(stops.length).toBeGreaterThan(120);
        const schools = new Set(places.filter((p) => p.kind === 'school' || p.kind === 'preschool').map((p) => p.id));
        for (const s of stops) {
            expect(schools.has(s.id)).toBe(false);
            const d = Math.hypot(s.x - s.on.x, s.z - s.on.z);
            expect(d, s.name).toBeGreaterThan(0.9);
            expect(d, s.name).toBeLessThan(8);
        }
    });
    it('goes from an open place near to another, and there is a way to nearly all of them', () => {
        const r = rnd(7);
        let ways = 0, none = 0;
        for (let i = 0; i < 60; i++) {
            const at = i % 2 ? stops[Math.floor(r() * stops.length)]! : RANK, t = pickTrip(stops, at, noon, r);
            if (!t) continue;
            const near = Math.hypot(t.from.x - at.x, t.from.z - at.z), far = Math.hypot(t.from.x - t.to.x, t.from.z - t.to.z);
            expect(near).toBeGreaterThanOrEqual(FETCH[0]); expect(near).toBeLessThanOrEqual(FETCH[1]);
            expect(far).toBeGreaterThanOrEqual(DRIVE[0]); expect(far).toBeLessThanOrEqual(DRIVE[1]);
            const { way, pieces } = run(findWay(g, t.from.on, t.to.on));
            if (!way) { none++; continue; }
            ways++;
            expect(pieces).toBeLessThan(40);
            expect(way.len).toBeGreaterThanOrEqual(far - 15);
            // in one piece, from the one to the other (or the other side of the street)
            for (let k = 2; k < way.pts.length; k += 2) expect(Math.hypot(way.pts[k]! - way.pts[k - 2]!, way.pts[k + 1]! - way.pts[k - 1]!)).toBeLessThan(260);
            expect(Math.hypot(way.pts.at(-2)! - t.to.on.x, way.pts.at(-1)! - t.to.on.z), t.to.name).toBeLessThan(9);
            expect(Math.hypot(way.pts[0]! - t.from.on.x, way.pts[1]! - t.from.on.z)).toBeLessThan(9);
        }
        expect(ways).toBeGreaterThan(40);
        expect(none).toBeLessThan(4);
    });
    it('goes nowhere at night when all is shut', () => {
        expect(pickTrip(stops.filter((s) => !s.hours.includes('24/7')), RANK, { day: 6, min: 4 * 60 }, rnd(3))).toBe(null);
    });
    it('turns round on the other lane of the street', () => {
        const on = nearestLane(g, RANK.x, RANK.z, RANK.yaw)!, o = other(g, on)!;
        expect(g.paths[o.lane]!.edge).toBe(g.paths[on.lane]!.edge);
        expect(Math.hypot(o.x - on.x, o.z - on.z)).toBeLessThan(5);
    });
    it('knows how far is left, and when it has been left', () => {
        const w: Way = { pts: [0, 0, 100, 0, 100, 50], len: 150 };
        expect(onWay(w, 40, 3)).toMatchObject({ off: 3, left: 110 });
        expect(onWay(w, 104, 30).left).toBeCloseTo(20);
        expect(onWay(w, 40, -60).off).toBeCloseTo(60);
    });
    it('pays by how far, and says distances short', () => {
        expect(fare(1300)).toBe(24);
        expect(fare(0)).toBe(10);
        expect(farText(1290)).toBe('1,3 km');
        expect(farText(243)).toBe('240 m');
    });
});

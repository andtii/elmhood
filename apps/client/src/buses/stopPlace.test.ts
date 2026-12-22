// The place to stand at a stop between the towns (stopPlace.ts): its shape on made-up ground, and on the committed
// lines and roads that no strip lies on another road or in a house.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import { prepare, type Line } from './plan.ts';
import { withLine } from './line.ts';
import { AHEAD, BEHIND, INNER, OUTER, placeTop, RAMP, stopPlace, stopsOut } from './stopPlace.ts';
import { TREE_ROOM } from '../world/light/roads.ts';

/** A way due north along x = 0, 200 m long. */
const north: Line = { xs: Float64Array.of(0, 0), zs: Float64Array.of(0, -200), s: Float64Array.of(0, 200), len: 200, slow: Float64Array.of(0, 200) };
const pole = { line: north, x: 3.2, z: -100, behind: BEHIND }, flat = () => 100;

describe('a place to stand at a stop between the towns', () => {
    const p = stopPlace(pole, flat)!;
    it('lies to the right of the way, from behind the pole to ahead of it', () => {
        for (const s of p) { expect(s.in[0]).toBeCloseTo(INNER, 9); expect(s.out[0]).toBeCloseTo(OUTER, 9); }
        expect(p[0]!.in[1]).toBeCloseTo(-100 + BEHIND + RAMP, 9);
        expect(p.at(-1)!.in[1]).toBeCloseTo(-100 - AHEAD - RAMP, 9);
    });
    it('is a kerb over the road, level by the pole, with a ramp down at each end', () => {
        expect(placeTop(p, 3.2, -100)).toBeCloseTo(100.19, 6);
        expect(placeTop(p, 2.4, -94)).toBeCloseTo(100.19, 6);       // by the rear door
        expect(placeTop(p, 3, -100 + BEHIND + RAMP - 0.05)!).toBeLessThan(100.05);
        expect(placeTop(p, 3, -100 - AHEAD - RAMP + 0.05)!).toBeLessThan(100.05);
    });
    it('ends where it ends', () => {
        for (const [x, z] of [[1.5, -100], [4.3, -100], [3, -85], [3, -110], [-3, -100]] as const) expect(placeTop(p, x, z), `${x}, ${z}`).toBeNull();
    });
    it('follows a hill, and is never under the verge beside it', () => {
        const hill = (x: number, z: number) => 100 - z * 0.05 + Math.max(0, x - 2) * 0.3;
        const h = stopPlace(pole, hill)!;
        for (let a = -8; a <= 2; a += 0.5) for (const x of [1.8, 3, 4]) expect(placeTop(h, x, -100 - a)! - hill(x, -100 - a), `${x} at ${a}`).toBeGreaterThan(0.02);
    });
    it('waits for the ground', () => expect(stopPlace(pole, (_x, z) => (z < -100 ? null : 100))).toBeNull());
    it('has no tree standing in it', () => expect(INNER + TREE_ROOM).toBeGreaterThan(OUTER + 0.2));
});

describe('the stops of the lines there are', () => {
    const root = join(import.meta.dirname, '../../../../town'), read = (f: string) => JSON.parse(readFileSync(join(root, f), 'utf8'));
    const roads = readdirSync(join(root, 'far')).filter((f) => /^r-?\d+_-?\d+\.json$/.test(f))
        .flatMap((f) => (read(`far/${f}`).roads as { w: number; p: number[] }[]))
        .map((r) => { const x = r.p.filter((_, i) => !(i % 2)).map((v) => v / 10), z = r.p.filter((_, i) => i % 2).map((v) => v / 10); return { ...r, x0: Math.min(...x), x1: Math.max(...x), z0: Math.min(...z), z1: Math.max(...z) }; });
    /** how far (x, z) is past the edge of the nearest road (negative: on it) */
    const pastEdge = (x: number, z: number) => {
        let best = Infinity;
        // (one whose box is farther off than the best so far isn't nearer)
        for (const r of roads) if (Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1)) - r.w / 2 < best) for (let k = 0; k + 3 < r.p.length; k += 2) {
            const ax = r.p[k]! / 10, az = r.p[k + 1]! / 10, dx = r.p[k + 2]! / 10 - ax, dz = r.p[k + 3]! / 10 - az;
            const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
            best = Math.min(best, Math.hypot(ax + u * dx - x, az + u * dz - z) - r.w / 2);
        }
        return best;
    };
    // a line is laid over the timetable of a town it calls in
    const towns = ['buses.json', ...readdirSync(join(root, 'areas')).map((a) => `areas/${a}/buses.json`)].filter((f) => existsSync(join(root, f))).map((f) => read(f) as BusTimetable);
    // (a line that drives out of the kommun has no stops out there)
    for (const f of readdirSync(join(root, 'bus-lines')).filter((l) => (read(`bus-lines/${l}`) as BusTimetable).between?.length)) it(`${f}: every stop has its place, beside the road and on no other`, () => {
        const line = read(`bus-lines/${f}`) as BusTimetable, p = towns.map((t) => prepare(withLine(t, line))).find((q) => q.between.size)!, stops = stopsOut(p);
        expect(stops.length).toBe(p.between.size);
        expect(stops.length).toBeGreaterThan(0);
        for (const s of stops) {
            const name = `${s.key} at ${s.x}, ${s.z}`, place = stopPlace(s, flat)!;
            expect(placeTop(place, s.x, s.z), name).not.toBeNull();           // the pole stands on it
            for (const c of place) for (const u of [0.15, 0.5, 1]) {
                const x = c.in[0] + (c.out[0] - c.in[0]) * u, z = c.in[1] + (c.out[1] - c.in[1]) * u;
                expect(pastEdge(x, z), `${name}, ${c.a} m along, ${u} across`).toBeGreaterThan(-0.15);
            }
        }
    });
});

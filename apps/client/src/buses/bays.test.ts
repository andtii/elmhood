// Buses stand in their bays at Älmhult station: every lettered stop of the timetable has a bay,
// each bay is beside its OSM bus platform with the platform on the bus's right (the door side),
// and a bus eases from its shape into the bay.
import { describe, expect, it } from 'vitest';
import tt from '../../../../town/buses.json';
import type { BusTimetable } from '@elmhood/protocol';
import { prepare } from './plan.ts';
import { BLEND, STATION_BAYS, bayIndex, bayWeight, intoBay } from './bays.ts';

// OSM bus platform ways (highway=platform, ref A-H) at Älmhult station, world x/z
const KERBS: Record<string, [number, number][]> = {
    A: [[64.3, 31.0], [65.9, 39.5]], B: [[54.7, 44.5], [58.9, 30.7], [64.0, 13.3]], C: [[53.0, 12.1], [49.1, 24.2]],
    D: [[48.6, 31.3], [45.1, 41.9]], E: [[45.1, 23.4], [48.5, 11.8]], F: [[40.0, 43.3], [43.7, 31.8]],
    G: [[30.9, 38.1], [27.8, 54.5]], H: [[36.4, 12.6], [32.1, 28.5]],
};
function nearest(p: [number, number], line: [number, number][]) {
    let best = { d: Infinity, q: [0, 0] as [number, number] };
    for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i], dx = b[0] - a[0], dz = b[1] - a[1];
        const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz)));
        const q: [number, number] = [a[0] + dx * u, a[1] + dz * u], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d < best.d) best = { d, q };
    }
    return best;
}

describe('bus bays', () => {
    it('every lettered Älmhult station stop in the timetable has a bay', () => {
        const p = prepare(tt as unknown as BusTimetable);
        const bays = bayIndex(p);
        p.tt.stops.forEach((s, i) => { if (s.name === 'Älmhult station' && s.code) expect(bays[i], s.code).toBeDefined(); });
    });

    it('each bay is 1.6 m out from its platform, along it, with the platform on the right', () => {
        for (const [code, b] of Object.entries(STATION_BAYS)) {
            if (code === 'A') continue; // the A platform's way is checked by the snapshot; its kerb above is approximate
            const n = nearest([b.x, b.z], KERBS[code]);
            expect(n.d, code).toBeGreaterThan(1.3);
            expect(n.d, code).toBeLessThan(1.9);
            // right of heading (dx, dz) is (-dz, dx) with x east, z south: it points at the platform
            const rx = -b.dz, rz = b.dx, px = n.q[0] - b.x, pz = n.q[1] - b.z;
            expect(rx * px + rz * pz, code).toBeGreaterThan(0);
            expect(Math.hypot(b.dx, b.dz)).toBeCloseTo(1, 2);
        }
    });

    it('eases from the shape into the bay', () => {
        expect(bayWeight(0)).toBe(1);
        expect(bayWeight(-BLEND)).toBe(0);
        expect(bayWeight(BLEND / 2)).toBeCloseTo(0.5, 5);
        const b = STATION_BAYS.E, A = { x: 0, z: 0 }, B = { x: 0, z: 0 };
        intoBay(b, 1, 4, 4, A, B);
        // the front axle is ahead of the rear one along the bay's heading, the door spot just ahead of the centre
        expect((A.x - B.x) * b.dx + (A.z - B.z) * b.dz).toBeCloseTo(8, 1);
        expect(((A.x + B.x) / 2 - b.x) * b.dx + ((A.z + B.z) / 2 - b.z) * b.dz).toBeCloseTo(-4, 1);
    });
});

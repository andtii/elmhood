// The inside of the buses: seats inside the walls, none in a doorway, the pram place or the aisle;
// and what the next-stop display says along a real trip.
import { describe, expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import timetable from '../../../../town/buses.json';
import { TOWN, REGIONAL } from './models.ts';
import { seatPlan, inDoorway, SEAT_W, CUSHION } from './seats.ts';
import { prepare } from '@elmhood/buses';
import { displayText, nextCall, endsInTown } from './next.ts';

describe('the seat plan', () => {
    for (const [name, spec] of [['town', TOWN], ['regional', REGIONAL]] as const) {
        it(`a ${name} bus has its seats inside, clear of the doors, the pram place and the aisle`, () => {
            const p = seatPlan(spec);
            expect(p.seats.length).toBeGreaterThan(24);
            expect(p.floor).toBeGreaterThan(spec.floor);
            expect(p.ceil - p.floor).toBeGreaterThan(1.95);
            for (const s of p.seats) {
                expect(Math.abs(s.x) + SEAT_W / 2).toBeLessThanOrEqual(p.wall + 1e-6);
                expect(s.z).toBeGreaterThan(p.cab);
                expect(s.z + CUSHION).toBeLessThan(p.rear);
                if (s.fold || s.z >= p.bench) continue;
                expect(Math.abs(s.x) - SEAT_W / 2).toBeGreaterThanOrEqual(p.aisle - 1e-6);
                for (const z of [s.z, s.z + CUSHION]) expect(inDoorway(spec, Math.abs(s.x) - SEAT_W / 2 + 0.01, z) && s.x > 0).toBe(false);
                if (s.x < 0 && s.z < p.bench) expect(s.z + CUSHION < p.pram[0] || s.z > p.pram[1]).toBe(true);
            }
            // no two seats overlap
            for (let i = 0; i < p.seats.length; i++) for (let j = i + 1; j < p.seats.length; j++) {
                const a = p.seats[i]!, b = p.seats[j]!;
                expect(Math.abs(a.x - b.x) >= SEAT_W - 1e-6 || Math.abs(a.z - b.z) >= CUSHION).toBe(true);
            }
        });
    }
});

describe('the next-stop display', () => {
    const p = prepare(timetable as unknown as BusTimetable);
    it('names each stop on the way, then the stop it stands at, and the end of a town trip', () => {
        const ti = p.tt.trips.findIndex((t) => p.tt.routes[t.r].town && t.c.length / 4 > 4 && t.c[t.c.length - 4]! >= 0);
        expect(ti).toBeGreaterThanOrEqual(0);
        const t = p.tt.trips[ti]!, n = t.c.length / 4;
        expect(endsInTown(p, ti)).toBe(true);
        for (let k = 1; k < n; k++) {
            if (t.c[4 * k]! < 0) continue;
            const name = p.tt.stops[t.c[4 * k]!]!.name, at = t.c[4 * k + 3]!, prev = t.c[4 * (k - 1) + 3]!;
            expect(nextCall(p, ti, (at + prev) / 2, false)).toBe(k);
            expect(displayText(p, ti, (at + prev) / 2, false)).toContain(`Nästa: ${name}`);
            expect(displayText(p, ti, at, true).startsWith(name)).toBe(true);
        }
        expect(displayText(p, ti, t.c[4 * (n - 1) + 3]!, true)).toContain('Slutstation');
    });
    it('names where a regional bus goes once its last stop in town is behind it', () => {
        const ti = p.tt.trips.findIndex((t) => !p.tt.routes[t.r].town && t.c[t.c.length - 4]! < 0);
        expect(ti).toBeGreaterThanOrEqual(0);
        const t = p.tt.trips[ti]!;
        expect(endsInTown(p, ti)).toBe(false);
        expect(nextCall(p, ti, t.c[t.c.length - 1]! + 1, false)).toBe(-1);
        expect(displayText(p, ti, t.c[t.c.length - 1]! + 1, false).length).toBeGreaterThan(1);
    });
});

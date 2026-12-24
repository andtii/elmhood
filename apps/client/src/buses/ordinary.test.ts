// The day ?buses=H shows, on the committed timetable: one with town buses, whatever holiday it is today.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import { ordinaryDay } from '@elmhood/buses';

const tt = JSON.parse(readFileSync(join(import.meta.dirname, '../../../../town/buses.json'), 'utf8')) as BusTimetable;
const townTrips = (d: string) => tt.trips.filter((t) => tt.routes[t.r]!.town && tt.services[t.svc]!.includes(tt.dates.indexOf(d))).length;

it('is the first Tuesday to Thursday that has town buses, from any day of the timetable but its last week', () => {
    for (const from of tt.dates.slice(0, -14)) {
        const d = ordinaryDay(tt, from);
        expect(d, from).toBeDefined();
        expect(d! >= from, from).toBe(true);
        expect(townTrips(d!), `${from} -> ${d}`).toBeGreaterThan(0);
    }
});
it('goes past a Thursday without any, as Christmas Eve', () => {
    const c = [0, 0, 28800, 0, 1, 29000, 29000, 500];
    const small = { dates: ['20261223', '20261224', '20261229'], services: [[0, 2]], routes: [{ town: true }], trips: [{ r: 0, svc: 0, c }] } as unknown as BusTimetable;
    expect(['20261223', '20261224', '20261225'].map((d) => ordinaryDay(small, d))).toEqual(['20261223', '20261229', '20261229']);
});

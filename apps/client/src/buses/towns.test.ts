import { describe, expect, it } from 'vitest';
import type { BusTimetable } from '@elmhood/protocol';
import region from '../../../../town/region.json';
import dio from '../../../../town/areas/dio/buses.json';
import liatorp from '../../../../town/areas/liatorp/buses.json';
import osby from '../../../../town/areas/osby/buses.json';
import lonsboda from '../../../../town/areas/lonsboda/buses.json';
import home from '../../../../town/buses.json';
import { BusTowns, RETRY_MS, type TimetableLoader } from './towns.ts';
import { departures, prepare, seenAt, serviceBase, type Live } from './plan.ts';
import type { TownBox } from '../world/stream/towns.ts';

const towns = region.towns as TownBox[];
const tick = () => new Promise((r) => setTimeout(r, 0));
const DIO = { x: 4760, z: -9160 };

function setup(fail = new Set<string>()) {
    const asked: string[] = [];
    let t = 0;
    const files: Record<string, TimetableLoader> = {
        dio: () => { asked.push('dio'); return fail.has('dio') ? Promise.reject(new Error('offline')) : Promise.resolve({ default: { name: 'dio' } }); },
        liatorp: () => { asked.push('liatorp'); return Promise.resolve({ default: { name: 'liatorp' } }); },
    };
    const b = new BusTowns<string>(towns, (k) => files[k], (tt) => (tt as unknown as { name: string }).name, () => {}, () => t);
    void b.load('', () => Promise.resolve({ default: { name: 'home' } }));
    return { b, asked, wait: (ms: number) => { t += ms; } };
}

describe('whose buses', () => {
    it('out there at a stop of a line between the towns, the nearest of its towns; elsewhere out there, Älmhult as before', async () => {
        const asked: string[] = [];
        const files: Record<string, TimetableLoader> = {
            osby: () => { asked.push('osby'); return Promise.resolve({ default: { name: 'osby' } }); },
            lonsboda: () => { asked.push('lonsboda'); return Promise.resolve({ default: { name: 'lonsboda' } }); },
        };
        const b = new BusTowns<string>(towns, (k) => files[k], (tt) => (tt as unknown as { name: string }).name, () => {}, () => 0, [['osby', 'lonsboda']]);
        void b.load('', () => Promise.resolve({ default: { name: 'home' } }));
        b.follow(4598, 18926);                       // Rönnebodaån: 5.4 km from Lönsboda, 10.8 km from Osby
        await tick();
        expect(b.area).toBe('lonsboda');
        expect(b.plan()).toBe('lonsboda');
        b.follow(-3251, 17852);                      // Svenstorp västra: nearer Osby
        await tick();
        expect(b.area).toBe('osby');
        b.follow(0, 10000);                          // out there, no line's box: Älmhult's, as before
        expect(b.area).toBe('');
        expect(asked).toEqual(['lonsboda', 'osby']);
    });
    it('in Älmhult no town\'s timetable is fetched', async () => {
        const { b, asked } = setup();
        for (const [x, z] of [[0, 0], [1900, -3000], [-1900, 2400]]) b.follow(x, z);
        await tick();
        expect(asked).toEqual([]);
        expect(b.plan()).toBe('home');
    });
    it('near a town its own buses, and Älmhult\'s again on the way back', async () => {
        const { b, asked } = setup();
        b.follow(DIO.x, DIO.z);
        await tick();
        expect(asked).toEqual(['dio']);
        expect(b.plan()).toBe('dio');
        b.follow(0, 0);
        expect(b.plan()).toBe('home');
        expect(b.plans.has('dio')).toBe(false);
    });
    it('the town ridden in stays until the ride ends', async () => {
        const { b } = setup();
        b.follow(DIO.x, DIO.z);
        await tick();
        b.follow(0, 0, true);
        expect(b.plan()).toBe('dio');
        b.follow(0, 0, false);
        expect(b.plan()).toBe('home');
    });
    it('a timetable that didn\'t come is asked for again, but not every frame', async () => {
        const fail = new Set(['dio']);
        const { b, asked, wait } = setup(fail);
        b.follow(DIO.x, DIO.z);
        await tick();
        b.follow(DIO.x, DIO.z);
        await tick();
        expect(asked).toEqual(['dio']);
        expect(b.plan()).toBeNull();
        fail.clear();
        wait(RETRY_MS);
        b.follow(DIO.x, DIO.z);
        await tick();
        expect(asked).toEqual(['dio', 'dio']);
        expect(b.plan()).toBe('dio');
    });
});

describe('the towns\' timetables', () => {
    const live: Live = { delay: new Map(), canceled: new Set() };
    for (const [name, tt, op] of [['Diö', dio, undefined], ['Liatorp', liatorp, undefined], ['Osby', osby, 'skane'], ['Lönsboda', lonsboda, 'skane']] as const) {
        it(`${name}: buses drive and leave on a weekday, from its own stops`, () => {
            const p = prepare(tt as unknown as BusTimetable);
            const day = p.tt.dates.find((d) => new Date(Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8))).getUTCDay() === 3)!;
            let seen = 0;
            for (let h = 6; h < 20; h += 0.25) seen += seenAt(p, serviceBase(day) + h * 3600000, live).length;
            expect(seen).toBeGreaterThan(0);
            const all = new Set(p.tt.stops.map((_, i) => i));
            expect(departures(p, all, serviceBase(day) + 7 * 3600000, live, 5).length).toBeGreaterThan(0);
            // a town of its own: none of Älmhult's stops
            const alm = new Set((home as unknown as BusTimetable).stops.map((s) => s.id));
            expect(p.tt.stops.filter((s) => alm.has(s.id))).toEqual([]);
            // whose live feed it follows (none: Kronoberg's)
            expect(p.tt.op).toBe(op);
        });
    }
});

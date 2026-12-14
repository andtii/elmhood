// The map's buses: timetables fetched only for the towns it shows, Skåne's live feed asked for only
// while a Skåne town is on it, and nothing at all while the map isn't updated (closed).
import { describe, expect, it } from 'vitest';
import type { BusLive, BusTimetable } from '@elmhood/protocol';
import home from '../../../../town/buses.json';
import osby from '../../../../town/areas/osby/buses.json';
import dio from '../../../../town/areas/dio/buses.json';
import { prepare, serviceBase } from '../buses/plan.ts';
import { BusGlide, MapBuses, POLL_MS } from './buses.ts';
import type { BusMark, BusSource } from '../buses/onMap.ts';

const TT: Record<string, unknown> = { '': home, osby, dio };
const BOXES = [
    { key: '', minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 },
    { key: 'dio', minX: -2000, maxX: 0, minZ: -12000, maxZ: -9000 },
    { key: 'osby', minX: 0, maxX: 2000, minZ: 20000, maxZ: 23000 },
];
const view = (cx: number, cz: number, half = 800) => ({ minX: cx - half, maxX: cx + half, minZ: cz - half, maxZ: cz + half });
const flush = () => new Promise((r) => setTimeout(r, 0));

function make(worldOp = 'krono') {
    const loaded: string[] = [], feeds: string[] = [];
    const live: BusLive = { source: 'live', now: 0, updated: 0, note: '', vehicles: [], updates: [] };
    const sources: BusSource[] = BOXES.map((b) => ({ ...b, load: async () => { loaded.push(b.key); return TT[b.key] as BusTimetable; } }));
    const mb = new MapBuses(sources, {
        have: (k) => (k === '' ? prepare(home as unknown as BusTimetable) : undefined),
        prepare: (tt) => prepare(tt),
        worldFeed: () => ({ op: worldOp, live: null }),
        fetchFeed: async (op) => { feeds.push(op); return live; },
    });
    return { mb, loaded, feeds };
}

describe('the buses on the town map', () => {
    it('fetch a town\'s timetable only once the map shows it', async () => {
        const { mb, loaded } = make();
        mb.update(view(0, 0), 0);
        await flush();
        expect(loaded).toEqual([]);             // Älmhult's the world has already
        expect(mb.shown).toEqual(['']);
        mb.update(view(1000, 21500), 1000);      // over Osby
        await flush();
        expect(loaded).toEqual(['osby']);
        mb.update(view(1000, 21500), 2000);
        await flush();
        expect(loaded).toEqual(['osby']);        // once
    });

    it('ask for Skåne\'s live feed only while a Skåne town is shown, at most every POLL_MS', async () => {
        const { mb, feeds } = make();
        mb.update(view(0, 0), 0); await flush();
        mb.update(view(-1000, -10500), 100); await flush();   // Diö: Kronoberg's, as the world's
        expect(feeds).toEqual([]);
        mb.update(view(1000, 21500), 1000); await flush();     // Osby: its timetable comes first
        mb.update(view(1000, 21500), 1100); await flush();
        expect(feeds).toEqual(['skane']);
        mb.update(view(1000, 21500), 1100 + POLL_MS / 2); await flush();
        expect(feeds).toEqual(['skane']);
        mb.update(view(1000, 21500), 1100 + POLL_MS); await flush();
        expect(feeds).toEqual(['skane', 'skane']);
        mb.update(view(0, 0), 1100 + 3 * POLL_MS); await flush();   // back over Älmhult: no more
        expect(feeds).toEqual(['skane', 'skane']);
    });

    it('take a feed from the world when it follows that operator', async () => {
        const { mb, feeds } = make('skane');
        mb.update(view(1000, 21500), 0); await flush();
        mb.update(view(1000, 21500), 10); await flush();
        expect(feeds).toEqual([]);
    });

    it('shows the buses of the towns on the map, and does nothing at all without updates', async () => {
        const { mb, loaded, feeds } = make();
        const d = (home as unknown as BusTimetable).dates.find((x) => x >= '20261215' && new Date(Date.UTC(+x.slice(0, 4), +x.slice(4, 6) - 1, +x.slice(6, 8))).getUTCDay() === 2)!;
        const noon = serviceBase(d) + 12.1 * 3600000;
        expect(mb.marks(noon)).toEqual([]);            // never updated: the map was never open
        expect(loaded).toEqual([]); expect(feeds).toEqual([]);
        mb.update({ minX: -3000, maxX: 3000, minZ: -12000, maxZ: 1000 }, 0); await flush();   // Älmhult and Diö
        const seen = new Set<string>();
        for (let h = 0; h < 10; h += 0.5) for (const m of mb.marks(noon + (h - 5) * 3600000)) seen.add(m.town);
        expect(seen).toEqual(new Set(['', 'dio']));
    });
});

describe('the buses glide between the moments the map works them out', () => {
    const mark = (key: string, x: number): BusMark => ({ key, town: '', bus: key, calls: 2, x, z: 0, dx: 1, dz: 0, line: '1', head: 'A', next: 'B', standing: false, delay: 0, live: false });
    it('works them out once a step, and puts each where it is between', () => {
        const calls: number[] = [];
        // a bus driving 10 m/s east from x = 0 at t = 0
        const compute = (t: number) => { calls.push(t); return [mark('a', t / 100)]; };
        const g = new BusGlide(200);
        expect(g.at(0, compute)[0]!.x).toBeCloseTo(0);
        expect(g.at(50, compute)[0]!.x).toBeCloseTo(0.5);
        expect(g.at(150, compute)[0]!.x).toBeCloseTo(1.5);
        expect(g.at(250, compute)[0]!.x).toBeCloseTo(2.5);
        expect(g.at(390, compute)[0]!.x).toBeCloseTo(3.9);
        // t = 0 and 200 at the start, 400 when the first step was passed: once a step
        expect(calls).toEqual([0, 200, 400]);
    });
    it('shows a bus that comes from the step it is there, and none that is gone', () => {
        const compute = (t: number) => (t < 200 ? [mark('a', 0)] : [mark('b', 5)]);
        const g = new BusGlide(200);
        expect(g.at(0, compute).map((m) => m.key)).toEqual(['a']);       // (a, which is gone at 200, still drawn until then)
        expect(g.at(210, compute).map((m) => m.key)).toEqual(['b']);
    });
    it('starts again after a jump in time (the map closed a while, or the dev clock)', () => {
        const calls: number[] = [];
        const compute = (t: number) => { calls.push(t); return [mark('a', t / 100)]; };
        const g = new BusGlide(200);
        g.at(0, compute);
        expect(g.at(10000, compute)[0]!.x).toBeCloseTo(100);
        expect(calls).toEqual([0, 200, 10000, 10200]);
    });
});

describe('a line between the towns on the map (buses/line.ts)', () => {
    it('with Älmhult, Diö, Liatorp and the line shown: every bus once, and a 123 on the road between the towns', async () => {
        const { busSources } = await import('../buses/onMap.ts');
        const { withLine } = await import('../buses/line.ts');
        const line = (await import('../../../../town/bus-lines/123-157.json')).default as unknown as BusTimetable;
        const sources = busSources().filter((s) => ['', 'dio', 'liatorp', 'line:123-157'].includes(s.key));
        expect(sources.map((s) => s.key).sort()).toEqual(['', 'dio', 'liatorp', 'line:123-157']);
        // the world has Älmhult's with the line laid over (store.ts); the map fetches the others itself
        const mb = new MapBuses(sources, {
            have: (k) => (k === '' ? prepare(withLine(home as unknown as BusTimetable, line)) : undefined),
            prepare: (tt) => prepare(tt),
            worldFeed: () => ({ op: 'krono', live: null }),
            fetchFeed: async () => null,
        });
        const all = { minX: -2000, maxX: 9000, minZ: -14000, maxZ: 3000 };
        mb.update(all, 0);
        for (let i = 0; i < 20 && mb.shown.length < 4; i++) await flush();
        for (let i = 0; i < 50; i++) { mb.update(all, 0); await flush(); }
        const DATE = '20261215', base = serviceBase(DATE);
        let between = 0;
        const boxes = sources.filter((s) => !s.key.startsWith('line:'));
        for (let h = 6; h < 20; h += 0.25) {
            const marks = mb.marks(base + h * 3600000);
            const seen = new Set<string>();
            for (const m of marks) { expect(seen.has(m.bus), `${m.bus} twice at ${h}`).toBe(false); seen.add(m.bus); }
            for (const m of marks) if (m.line === '123' && !boxes.some((b) => m.x >= b.minX && m.x <= b.maxX && m.z >= b.minZ && m.z <= b.maxZ)) between++;
        }
        expect(between, 'a 123 on the road between the towns').toBeGreaterThan(5);
    });
    it("562, folded from two operators' feeds: Lönsboda's and Älmhult's copy of a bus is one mark, and it drives between the towns", async () => {
        const { busSources } = await import('../buses/onMap.ts');
        const { withLine } = await import('../buses/line.ts');
        const line = (await import('../../../../town/bus-lines/562.json')).default as unknown as BusTimetable;
        const sources = busSources().filter((s) => ['', 'lonsboda', 'line:562'].includes(s.key));
        const mb = new MapBuses(sources, {
            have: (k) => (k === '' ? prepare(withLine(home as unknown as BusTimetable, line)) : undefined),
            prepare: (tt) => prepare(tt),
            worldFeed: () => ({ op: 'krono', live: null }),
            fetchFeed: async () => null,
        });
        const all = { minX: -3000, maxX: 12000, minZ: -4000, maxZ: 19000 };
        for (let i = 0; i < 50; i++) { mb.update(all, 0); await flush(); }
        expect(mb.shown.sort()).toEqual(['', 'line:562', 'lonsboda']);
        const DATE = '20261215', base = serviceBase(DATE);
        let between = 0;
        const boxes = sources.filter((s) => !s.key.startsWith('line:'));
        for (let h = 5; h < 23; h += 0.1) {
            const marks = mb.marks(base + h * 3600000).filter((m) => m.line === '562');
            // two copies of one bus would stand on one another
            for (let a = 0; a < marks.length; a++) for (let b = a + 1; b < marks.length; b++)
                expect(Math.hypot(marks[a]!.x - marks[b]!.x, marks[a]!.z - marks[b]!.z), `${marks[a]!.bus} and ${marks[b]!.bus} at ${h.toFixed(1)}`).toBeGreaterThan(30);
            for (const m of marks) if (!boxes.some((b) => m.x >= b.minX && m.x <= b.maxX && m.z >= b.minZ && m.z <= b.maxZ)) between++;
        }
        expect(between, 'a 562 on the road between the towns').toBeGreaterThan(20);
    });
});

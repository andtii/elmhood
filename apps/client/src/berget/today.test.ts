import { expect, test } from 'vitest';
import { KICKERS, makeWorld } from './features.ts';
import { DT, newRider, NO_INPUT, speedOf, step, trickOf, type Event } from './sim.ts';
import { forestX, makeField, pisteX, ravineX } from './terrain.ts';
import { count, dayOf, isDone, JOBS, jobsOf, today, type Did, type Job } from './today.ts';

const find = (text: string) => JOBS.flat().find((j) => j.text.includes(text)) as Job;

test('a new three each day, none of them yesterday\'s, and the same for everybody until midnight in Älmhult', () => {
    for (let d = 20000; d < 20600; d++) { const a = jobsOf(d), b = jobsOf(d + 1); expect(a.length).toBe(3); a.forEach((j, i) => expect(b[i]).not.toBe(j)); }
    expect(new Set(Array.from({ length: 504 }, (_, d) => jobsOf(d).map((j) => j.text).join())).size).toBe(504);
    expect(dayOf(Date.parse('2026-12-25T22:59:59Z')) + 1).toBe(dayOf(Date.parse('2026-12-25T23:00:00Z')));
    expect(dayOf(Date.parse('2026-07-01T21:59:59Z')) + 1).toBe(dayOf(Date.parse('2026-07-01T22:00:00Z')));
});

test('they are counted, finished once, and the day with all three once', () => {
    const day = Array.from({ length: 504 }, (_, d) => d).find((d) => jobsOf(d)[0] === find('fem hopp') && jobsOf(d)[1] === find('björn') && jobsOf(d)[2] === find('Tornhoppet'))!, t = today(null, day), k = KICKERS.findIndex((o) => o.name === 'Tornhoppet');
    const jump = { type: 'jump', k: 0, wish: false } as const;
    for (let i = 0; i < 4; i++) expect(count(t, jump)).toMatchObject({ changed: true, done: [] });
    expect(count(t, jump)).toMatchObject({ done: [find('fem hopp')], all: false }); expect(count(t, jump).changed).toBe(false);
    count(t, { type: 'jump', k, wish: false }); expect(isDone(t, 2)).toBe(false);
    expect(count(t, { type: 'jump', k, wish: true })).toMatchObject({ done: [find('Tornhoppet')], all: false });
    expect(count(t, { type: 'shaken' })).toMatchObject({ done: [find('björn')], all: true }); expect(t.days).toBe(1); expect(count(t, { type: 'shaken' }).all).toBe(false);
    // kept over a reload; gone the next day, but for how many days; and nonsense is nothing
    expect(today(JSON.parse(JSON.stringify(t)), day)).toEqual(t); expect(today(t, day + 1)).toEqual({ day: day + 1, n: [0, 0, 0], days: 1 });
    for (const bad of [null, 3, 'x', { day, n: [1], days: -2 }, { day, n: [1, 'a', 2] }]) expect(today(bad, day)).toEqual({ day, n: [0, 0, 0], days: 0 });
});

test('the tricks are known by the names the riding gives them', () => {
    const T = Math.PI * 2, named = (o: Partial<Parameters<typeof trickOf>[0]>): Did => ({ type: 'trick', name: trickOf({ gear: 'ski', spin: 0, flip: 0, grabT: [0, 0, 0, 0, 0], airT: 1, ...o }).name });
    const grab = find('grepp'), rail = find('två räcken'), turn = find('helt varv');
    for (const gear of ['ski', 'board'] as const) for (let g = 1; g < 5; g++) { const d = named({ gear, spin: T, grabT: [0, 1, 2, 3, 4].map((i) => (i === g ? 0.6 : 0)) }); expect(grab.is(d), JSON.stringify(d)).toBe(true); expect(turn.is(d)).toBe(true); expect(rail.is(d)).toBe(false); }
    for (const gear of ['ski', 'board'] as const) for (const across of [0, 6]) { const d = named({ gear, slid: 8, across }); expect(rail.is(d), JSON.stringify(d)).toBe(true); expect(grab.is(d), JSON.stringify(d)).toBe(false); expect(turn.is(d)).toBe(false); }
    expect(turn.is(named({ spin: T / 2 }))).toBe(false); expect(turn.is(named({ spin: T / 2, slid: 8 }))).toBe(false); expect(turn.is(named({ spin: T, slid: 8 }))).toBe(true); expect(turn.is(named({ flip: T }))).toBe(false); expect(grab.is(named({}))).toBe(false);
});

test('the speed and the long jumps asked for can be done, on skis and on a board', () => {
    const w = makeWorld(makeField()), said: string[] = [];
    for (const gear of ['ski', 'board'] as const) {
        let top = 0, far = 0;
        for (const run of [pisteX, forestX, ravineX]) for (const side of [-7, 0, 7]) {
            const z0 = run === pisteX ? 20 : 600, r = newRider(w, gear, run(z0) + side, z0, 0), ev: Event[] = []; r.vz = 6;
            for (let t = 0; t < 100 && r.z < 1950; t += DT) {
                const v = speedOf(r), a = r.z + 6 + v * 0.7; let d = r.yaw - Math.atan2(run(a) + side - r.x, a - r.z); d -= Math.round(d / 6.2832) * 6.2832;
                step(w, r, r.air ? NO_INPUT : { steer: Math.max(-1, Math.min(1, d * 2.6)), lean: 1, jump: false, grab: 0 }, ev); top = Math.max(top, v * 3.6);
            }
            for (const e of ev) if (e.type === 'land') far = Math.max(far, e.dist);
        }
        said.push(`${gear}: ${top.toFixed(0)} km/h, ${far.toFixed(0)} m`); expect(top, said.join('; ')).toBeGreaterThan(140); expect(far, said.join('; ')).toBeGreaterThan(60);
    }
}, 60000);

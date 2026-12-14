// What the station's loudspeakers say about the trains, and when.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sampleOthers, sampleTrains, type TrainCall } from '@elmhood/protocol';
import { announcement, BEFORE, comesAt, slug, stationNear, stationsAt, toAnnounce } from './station.ts';
import type { RailData } from '../world/rail/railData.ts';

const CLIPS = resolve(process.cwd(), 'src/ambience/clips');
const has = (k: string) => existsSync(`${CLIPS}/${k}.mp3`);
const MIN = 60_000;
/** 10:00 in Älmhult */
const NOW = Date.UTC(2026, 11, 9, 9, 0);
const call = (p: Partial<TrainCall>): TrainCall => ({ id: 'a', ident: '1', kind: 'oresund', product: '', operator: '', from: 'Kalmar C', to: 'Malmö C', dir: 'S', track: '1', arr: NOW, dep: NOW + 2 * MIN, ...p });

describe('a train that comes', () => {
    const say = (p: Partial<TrainCall>) => announcement(call(p), 'comes', has);
    it('says where it goes, which track it comes in on and when it leaves', () => {
        expect(say({})).toEqual(['oresund-malmo', 'spar-1', 'avgang', 'kl-10', 'min-2']);
        expect(say({ to: 'Köpenhamn H', track: '2' })!.slice(0, 2)).toEqual(['oresund-kopenhamn', 'spar-2']);
        expect(say({ kind: 'sj', to: 'Stockholm C' })![0]).toBe('mot-stockholm');
        expect(say({ to: 'Narvik' })![0]).toBe('ett-tag');
        expect(say({ dep: undefined })).toEqual(['oresund-malmo', 'spar-1']); // it ends here
        expect(say({ info: 'Spårändrat' })![0]).toBe('andrat-spar');
        expect(say({ pass: true })).toEqual(['passerar']);
        expect(say({ track: '' })).toBeNull();
        expect(say({ arr: undefined })).toBeNull();
    });
    it('gives the new time when it is late, and none that is gone', () => {
        expect(say({ arrEst: NOW + 9 * MIN, depEst: NOW + 10 * MIN })!.slice(2)).toEqual(['avgang', 'kl-10', 'min-10']);
        expect(say({ arrGps: NOW + 9 * MIN })).toEqual(['oresund-malmo', 'spar-1']);
    });
    it('is announced once, a little before, by the latest estimate', () => {
        const said = new Set<string>();
        const t = call({ arr: NOW - 2 * MIN, arrEst: NOW + BEFORE });
        expect(comesAt(t)).toBe(NOW + BEFORE);
        expect(toAnnounce([t], NOW - 1, said)).toBeNull();
        expect(toAnnounce([t], NOW + 100, said)).toEqual({ train: t, news: 'comes' });
        expect(toAnnounce([t], NOW + 200, said)).toBeNull();
        expect(toAnnounce([t], NOW + 60_000, new Set())).toBeNull(); // too late: you just came
    });
});

describe('a late train', () => {
    const late = call({ arr: NOW, dep: NOW + MIN, arrEst: NOW + 17 * MIN, depEst: NOW + 18 * MIN });
    const at = (t: TrainCall, min: number) => toAnnounce([t], NOW + min * MIN + 1000, new Set())?.news ?? null;
    it('says so with the new time', () => {
        expect(announcement(late, 'late', has)).toEqual(['oresund-malmo', 'forsenat', 'kl-10', 'min-18']);
        // only its arrival has a new time
        expect(announcement({ ...late, depEst: undefined }, 'late', has)).toEqual(['oresund-malmo', 'forsenat', 'kl-10', 'min-17']);
    });
    it('says it from five minutes before its time, every five minutes, until it comes', () => {
        const heard: [number, string][] = [];
        const said = new Set<string>();
        for (let s = -20 * 60; s < 25 * 60; s++) {
            const n = toAnnounce([late], NOW + s * 1000, said);
            if (n) heard.push([s / 60, n.news]);
        }
        expect(heard).toEqual([[-4, 'late'], [1, 'late'], [6, 'late'], [11, 'late'], [15.75, 'comes']]);
    });
    it('is not worth a word when it is a minute or two, has come, or runs through', () => {
        expect(at(late, 1)).toBe('late');
        expect(at({ ...late, arrEst: NOW + 2 * MIN, depEst: NOW + 3 * MIN }, -4)).toBeNull();
        expect(at({ ...late, arrAct: NOW }, 1)).toBeNull();
        expect(at({ ...late, pass: true }, 1)).toBeNull();
        expect(at({ ...late, dep: undefined, depEst: undefined }, 1)).toBeNull();
    });
});

describe('a cancelled train', () => {
    it('is said to be, three times', () => {
        const off = call({ canceled: true, dep: NOW });
        expect(announcement(off, 'canceled', has)).toEqual(['installt', 'oresund-malmo', 'avgang', 'kl-10', 'min-0']);
        const heard: number[] = [];
        const said = new Set<string>();
        for (let s = -20 * 60; s < 20 * 60; s++) if (toAnnounce([off], NOW + s * 1000, said)?.news === 'canceled') heard.push(s / 60);
        expect(heard).toEqual([-10, -5, 0]);
    });
});

describe('several trains at once', () => {
    it('lets the one that comes go first, and the others after it', () => {
        const off = call({ id: 'off', canceled: true, dep: NOW }), soon = call({ id: 'soon', arr: NOW + BEFORE });
        const said = new Set<string>();
        const next = (s: number) => toAnnounce([off, soon], NOW + s * 1000, said)?.train.id ?? null;
        expect([next(0), next(12), next(13)]).toEqual(['soon', 'off', null]);
    });
});

describe('the clips', () => {
    const lines = readFileSync(`${CLIPS}/phrases.txt`, 'utf8').trim().split('\n').map((l) => l.split('|')[0]!);
    it('are the ones written down', () => {
        expect(readdirSync(CLIPS).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort()).toEqual([...lines].sort());
        expect(Object.keys(JSON.parse(readFileSync(`${CLIPS}/index.json`, 'utf8'))).sort()).toEqual([...lines].sort());
        expect(new Set(lines).size).toBe(lines.length);
    });
    it('are there for every train of the sample timetable, whatever happens to it', () => {
        for (const c of sampleTrains(NOW)) for (const news of ['comes', 'late', 'canceled'] as const) {
            const a = announcement(c, news, has);
            for (const k of a ?? []) expect(has(k), k).toBe(true);
            if (a && a[0] !== 'passerar' && c.to !== 'Älmhult') expect(a, c.to).not.toContain('ett-tag');
        }
    });
    it('can say every time of day', () => {
        for (let m = 0; m < 24 * 60; m++) for (const k of announcement(call({ dep: NOW + m * MIN }), 'late', has)!) expect(has(k), k).toBe(true);
    });
    it('are named after the towns', () => {
        expect(slug('Hässleholm C')).toBe('hassleholm');
        expect(slug('Østerport')).toBe('osterport');
    });
});

describe('the towns\' stations', () => {
    const TOWN = resolve(process.cwd(), '../../town');
    const railOf = (f: string) => JSON.parse(readFileSync(`${TOWN}/${f}`, 'utf8')) as RailData;
    const home = railOf('rail.gen.json').stops;
    const trains = sampleTrains(NOW), others = sampleOthers(trains);
    const mid = (s: { a: [number, number]; b: [number, number] }) => [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2] as const;

    it('on a town\'s platform its loudspeakers say its own trains, not Älmhult\'s', () => {
        for (const [key, name] of [['osby', 'Osby'], ['killeberg', 'Killeberg'], ['dio', 'Diö']] as const) {
            const stops = railOf(`areas/${key}/rail.gen.json`).stops;
            const [x, z] = mid(stops[0]!);
            const near = stationNear(x + 4, z, stationsAt(key, stops, home, trains, others), 150)!;
            expect(near.station.name).toBe(name);
            expect(near.station.trains).toBe(others.find((b) => b.station === name)!.trains);
            expect(near.d).toBeLessThan(5);
            // something of it is said in the next hours, by the clips there are
            const said = new Set<string>();
            let heard = 0;
            for (let t = NOW; t < NOW + 3 * 3_600_000; t += 5000) {
                const a = toAnnounce(near.station.trains, t, said);
                if (a && announcement(a.train, a.news, has)) heard++;
            }
            expect(heard, name).toBeGreaterThan(0);
        }
    });
    it('in Älmhult, and in a town without a station of its own, it is Älmhult\'s as before', () => {
        const [x, z] = mid(home[0]!);
        const here = stationsAt('', [], home, trains, others);
        expect(here.map((s) => s.name)).toEqual(['Älmhult']);
        expect(stationNear(x, z, here, 150)!.station.trains).toBe(trains);
        expect(stationsAt('liatorp', railOf('areas/liatorp/rail.gen.json').stops, home, trains, others).map((s) => s.name)).toEqual(['Älmhult']);
        // far from every platform: nothing
        expect(stationNear(x + 2000, z, stationsAt('osby', railOf('areas/osby/rail.gen.json').stops, home, trains, others), 150)).toBeNull();
    });
    it('a train to Älmhult is "ett tåg" until its clip is made', () => {
        expect(announcement(call({ kind: 'pagatag', to: 'Älmhult' }), 'comes', has)![0]).toBe(has('pagatag-almhult') ? 'pagatag-almhult' : 'ett-tag');
    });
});

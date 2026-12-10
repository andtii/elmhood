// The town's own sounds: what is underfoot, the church clock, the station's announcements, cars.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { sampleTrains, type TrainCall } from '@elmhood/protocol';
import { rng } from '../world/nature/rand.ts';
import { announcement, BEFORE, carSound, CHURCH, comesAt, hum, slug, step, stride, strokes, surfaceAt, toAnnounce, trainSound, type Surface } from './town.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');
const load = (id: string) => JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;
const CLIPS = resolve(process.cwd(), 'src/ambience/clips');
const has = (k: string) => existsSync(`${CLIPS}/${k}.mp3`);

describe('underfoot', () => {
    const road = (kind: string, surface: string | undefined, x: number) => ({ edge: `w${x}:0`, kind, width: 4, pts: [[x, -100], [x, 100]] as [number, number][], surface });
    const tile = {
        roads: [road('residential', 'asphalt', 0), road('track', undefined, 30), road('path', 'paving_stones', 60)],
        areas: [{ id: 'f', kind: 'forest', ring: [[20, -50], [120, -50], [120, 50], [20, 50]] }, { id: 'p', kind: 'platform', ring: [[200, 0], [210, 0], [210, 10], [200, 10]] }],
    } as unknown as GenTile;
    it('is the street, the track, the wood, the lawn or the platform', () => {
        expect(surfaceAt(tile, 1, 0)).toBe('asphalt');
        expect(surfaceAt(tile, 3.5, 0)).toBe('asphalt'); // the pavement
        expect(surfaceAt(tile, 8, 0)).toBe('grass');
        expect(surfaceAt(tile, 30, 0)).toBe('gravel');
        expect(surfaceAt(tile, 60, 0)).toBe('stone');
        expect(surfaceAt(tile, 90, 0)).toBe('forest');
        expect(surfaceAt(tile, 205, 5)).toBe('stone');
    });
    it('is snow when it lies, but for the platforms', () => {
        expect(surfaceAt(tile, 1, 0, 0.8)).toBe('snow');
        expect(surfaceAt(tile, 1, 0, 0.1)).toBe('asphalt');
        expect(surfaceAt(tile, 205, 5, 1)).toBe('stone');
    });
    it('is hard on the real station square', () => {
        expect(['asphalt', 'stone']).toContain(surfaceAt(load('+0_+0'), 74, -60));
    });
    it('makes steps a speaker can play', () => {
        for (const s of ['asphalt', 'stone', 'gravel', 'grass', 'forest', 'snow'] as Surface[]) {
            const g = step(s, rng(5), 1);
            expect(g.length).toBeGreaterThan(0);
            expect(g.length).toBeLessThanOrEqual(5);
            for (const x of g) { expect(x.t + x.d).toBeLessThan(0.4); expect(x.f).toBeGreaterThan(50); expect(x.f).toBeLessThan(11000); }
        }
        // a wet street splashes, and nobody runs with the strides of a walk
        expect(step('asphalt', rng(1), 1).length).toBe(step('asphalt', rng(1), 0).length + 1);
        expect(1.4 / stride(1.4)).toBeGreaterThan(1.5);
        expect(7 / stride(7)).toBeLessThan(4.5);
    });
});

describe('the church clock', () => {
    it('strikes the hour and then is still', () => {
        expect(strokes(9, 0)).toBe(1);
        expect(strokes(9, 5)).toBe(3);
        expect(strokes(9, 59)).toBe(9);
        expect(strokes(9, 60)).toBe(0);
        expect(strokes(13, 59)).toBe(1);
        expect(strokes(12, 59)).toBe(12);
    });
    it('sleeps at night', () => { for (const h of [0, 3, 6, 22, 23]) expect(strokes(h, 30)).toBe(0); });
    it('hangs in Älmhults kyrka', () => {
        const b = load('-2_+0').buildings.find((x) => x.id === 'w343321680')!;
        expect(b.name).toBe('Älmhults kyrka');
        expect(Math.hypot(b.obb.cx - CHURCH.x, b.obb.cz - CHURCH.z)).toBeLessThan(5);
    });
});

describe('the station', () => {
    const NOW = Date.UTC(2026, 11, 9, 9, 0);
    const call = (p: Partial<TrainCall>): TrainCall => ({ id: 'a', ident: '1', kind: 'oresund', product: '', operator: '', from: 'Kalmar C', to: 'Malmö C', dir: 'S', track: '1', arr: NOW + BEFORE, ...p });
    it('says where the train goes and which track it comes in on', () => {
        expect(announcement(call({}), has)).toEqual(['mot-malmo', 'spar-1']);
        expect(announcement(call({ to: 'Köpenhamn H', track: '2' }), has)).toEqual(['mot-kopenhamn', 'spar-2']);
        expect(announcement(call({ to: 'Narvik' }), has)).toEqual(['ett-tag', 'spar-1']);
        expect(announcement(call({ pass: true }), has)).toEqual(['passerar']);
        expect(announcement(call({ canceled: true }), has)).toBeNull();
        expect(announcement(call({ track: '' }), has)).toBeNull();
        expect(announcement(call({ arr: undefined, dep: NOW }), has)).toBeNull();
    });
    it('says it once, a little before the train comes, by the latest estimate', () => {
        const said = new Set<string>();
        const t = call({ arr: NOW, arrEst: NOW + BEFORE });
        expect(comesAt(t)).toBe(NOW + BEFORE);
        expect(toAnnounce([t], NOW - 1, said)).toBeNull();
        expect(toAnnounce([t], NOW + 100, said)).toBe(t);
        expect(toAnnounce([t], NOW + 200, said)).toBeNull();
        expect(toAnnounce([t], NOW + 60_000, new Set())).toBeNull(); // too late: you just came
    });
    it('has a clip for every train of the sample timetable, and every clip written down', () => {
        for (const c of sampleTrains(NOW)) {
            const a = announcement(c, has);
            for (const k of a ?? []) expect(has(k), k).toBe(true);
            if (a && c.to !== 'Älmhult') expect(a[0], c.to).not.toBe('ett-tag');
        }
        const written = readFileSync(`${CLIPS}/phrases.txt`, 'utf8').trim().split('\n').map((l) => l.split('|')[0]).sort();
        expect(readdirSync(CLIPS).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort()).toEqual(written);
        expect(slug('Hässleholm C')).toBe('hassleholm');
    });
});

describe('traffic', () => {
    it('is louder nearer and faster', () => {
        expect(carSound(5, 14).gain).toBeGreaterThan(carSound(40, 14).gain);
        expect(carSound(5, 14).gain).toBeGreaterThan(3 * carSound(5, 0).gain);
        expect(carSound(5, 14, 1).bright).toBeGreaterThan(2 * carSound(5, 14, 0).bright);
        expect(hum(50, 12)).toBeGreaterThan(hum(50, 0));
        expect(hum(500, 12)).toBe(0);
        expect(trainSound(10, 40).gain).toBeGreaterThan(trainSound(10, 0).gain);
        expect(trainSound(10, 0).gain).toBeGreaterThan(0);
    });
});

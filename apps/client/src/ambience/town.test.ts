// The town's own sounds: what is underfoot, the church clock, cars.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { rng } from '../world/nature/rand.ts';
import { boatSound, BOAT_EAR, carSound, churchAt, CHURCHES, hum, step, stride, strokes, surfaceAt, trainSound, type Surface, MOWER_EAR, mowerSound, toolStroke } from './town.ts';
import { strokesBy } from '../townsfolk/tools.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');
const load = (id: string) => JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;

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
        const where: [string, string, string][] = [['-2_+0', 'w343321680', 'Älmhults kyrka']];
        expect(CHURCHES.map((c) => c.name)).toEqual(where.map((w) => w[2]));
        for (const [tile, id, name] of where) {
            const b = load(tile).buildings.find((x) => x.id === id)!;
            const c = CHURCHES.find((x) => x.name === name)!;
            expect(b.name).toBe(name);
            expect(Math.hypot(b.obb.cx - c.x, b.obb.cz - c.z)).toBeLessThan(5);
        }
    });
    it('is heard from the church nearest, and from none between the towns', () => {
        expect(churchAt(-400, -200)?.church.name).toBe('Älmhults kyrka');
        const two = [...CHURCHES, { name: 'Den andra', x: 0, z: -219, reach: 950, note: 294 }];
        expect(churchAt(-400, -200, two)?.church.name).toBe('Älmhults kyrka');
        expect(churchAt(-100, -200, two)?.church.name).toBe('Den andra');
        expect(churchAt(4760, -9160)).toBeNull(); // Diö
        expect(churchAt(-400, -200)!.d).toBeLessThan(120);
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

it('hears the engine at rest and brighter water under way, neither beyond earshot', () => {
    const idle = boatSound(4, 0), fast = boatSound(4, 18);
    expect(idle.gain).toBeGreaterThan(0);
    expect(idle.wash).toBe(0);
    expect(fast.bright).toBeGreaterThan(idle.bright);
    expect(fast.wash).toBeGreaterThan(0);
    expect(fast.hiss).toBeGreaterThan(idle.hiss);
    expect(boatSound(BOAT_EAR + 1, 18).gain).toBe(0);
});

describe('the work in the gardens', () => {
    it('is heard near by, the mower farthest, never as loud as a voice', () => {
        for (const d of [0, 5, 20, 60]) expect(mowerSound(d, true).gain).toBeGreaterThan(mowerSound(d + 5, true).gain);
        expect(mowerSound(3, true).gain).toBeLessThan(0.25); expect(mowerSound(3, true).gain).toBeGreaterThan(mowerSound(3, false).gain);
        expect(mowerSound(MOWER_EAR, true).gain).toBeLessThan(0.01);
    });
    it('has a stroke of its own for each tool, over before the next begins', () => {
        for (const [work, every] of [['rake', 2.33], ['broom', 2.33], ['shovel', 3.31]] as const) {
            expect(strokesBy(work, 100 + every) - strokesBy(work, 100)).toBeCloseTo(1, 1);
            const g = toolStroke(work, () => 0.5);
            expect(g.length).toBeGreaterThan(0);
            for (const n of g) expect(n.t + n.d).toBeLessThan(every);
        }
    });
});

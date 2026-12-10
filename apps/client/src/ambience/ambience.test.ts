// The soundscape's pure parts: what is around a spot, how loud each layer is there at an hour in a
// season, and which birds sing.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { airOf, dayOfYear, newAir, ramp, type Air } from './air.ts';
import { environment } from '../sky/environment.ts';
import { brightness, bustle, carry, cricketing, duck, hushGain, LAYERS, mix, panOf, silence, snowHush } from './mix.ts';
import { nowhere, ringDist, sense, sounding, WATER_EAR, type Place } from './sense.ts';
import { chorus, KIND, singersIn, SLOT, weights, type Singing } from './singers.ts';
import { sing, songLength, type Species } from './songs.ts';
import { rng } from '../world/nature/rand.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');
const load = (id: string) => sounding(JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile);

const air = (p: Partial<Air> = {}): Air => ({ ...newAir(), doy: 130, sun: 40, hour: 12, ...p });
const MAY_DAWN = air({ doy: 130, hour: 4.5, sun: 2, rising: true });
const MAY_NOON = air({ doy: 130, hour: 13, sun: 50, rising: false });
const JAN_NOON = air({ doy: 12, hour: 12, sun: 12, rising: true, temp: -2 });
const JULY_NIGHT = air({ doy: 212, hour: 23.5, sun: -9, temp: 17, wind: 2 });
const at = (p: Partial<Place>) => ({ ...nowhere(), ...p });
const levels = (p: Place, a: Air) => mix(p, a, silence());

describe('air', () => {
    it('reads the environment', () => {
        const a = airOf({ ...environment, date: '2026-03-01', hour: 7, sunElevation: 5, snowCover: 0.5 }, newAir());
        expect(a.doy).toBe(60);
        expect(a).toMatchObject({ rising: true, sun: 5, snow: 0.5 });
        expect(dayOfYear('2026-12-31')).toBe(365);
    });
    it('ramps either way round', () => {
        expect([ramp(-1, 0, 2), ramp(1, 0, 2), ramp(3, 0, 2)]).toEqual([0, 0.5, 1]);
        expect([ramp(-1, 2, 0), ramp(1, 2, 0), ramp(3, 2, 0)]).toEqual([1, 0.5, 0]);
    });
});

describe('what is around', () => {
    const ids = ['-1_+0', '+0_+0', '+1_+0', '-1_+1', '+0_+1', '+1_+1', '-1_-1', '+0_-1', '+1_-1'];
    it('is town on the station square', () => {
        const p = sense(74, -60, ids.map(load), 30, false, nowhere());
        expect(p.town).toBeGreaterThan(0.5);
        expect(p.woods).toBeLessThan(0.2);
        expect(p.rails).toBeGreaterThan(0);
    });
    it('is woods deep in a forest tile, with nothing of the town', () => {
        const t = load('-7_-5');
        // the forest tree with the most others around it
        let best = -1, bx = 0, bz = 0;
        for (let i = 0; i < t.trees.length; i += 3) {
            if (!t.trees[i + 2]) continue;
            let n = 0;
            for (let j = 0; j < t.trees.length; j += 3) if (Math.hypot(t.trees[j]! - t.trees[i]!, t.trees[j + 1]! - t.trees[i + 1]!) < 30) n++;
            if (n > best) { best = n; bx = t.trees[i]!; bz = t.trees[i + 1]!; }
        }
        const p = sense(bx, bz, [t], Infinity, false, nowhere());
        expect(p.woods).toBe(1);
        expect(p.town).toBeLessThan(0.2);
        expect(p.rails).toBe(0);
    });
    it('hears water from the shore, from its side', () => {
        const lake = { ...load('+0_+0'), trees: new Float32Array(), houses: new Float32Array(), bounds: { minX: 0, maxX: 250, minZ: -250, maxZ: 0 }, water: [[[100, -100], [200, -100], [200, -200], [100, -200]]] as [number, number][][] };
        const p = sense(95, -150, [lake], Infinity, false, nowhere());
        expect(p.water).toBeGreaterThan(0.8);
        expect(p.waterX).toBeCloseTo(1);
        expect(sense(100 - WATER_EAR, -150, [lake], Infinity, false, nowhere()).water).toBe(0);
        const q = { x: 0, z: 0 };
        expect(ringDist(lake.water[0]!, 150, -150, q)).toBe(0);
        expect(ringDist(lake.water[0]!, 150, -90, q)).toBe(10);
    });
});

describe('the mix', () => {
    it('keeps every level in 0..1', () => {
        for (const a of [MAY_DAWN, MAY_NOON, JAN_NOON, JULY_NIGHT, air({ wind: 30, rain: 1 })]) {
            for (const p of [nowhere(), at({ town: 1, homes: 1, trees: 1, woods: 1, water: 1, rails: 1, hall: 1, traffic: 1 })]) {
                const l = levels(p, a);
                for (const k of LAYERS) { expect(l[k], k).toBeGreaterThanOrEqual(0); expect(l[k], k).toBeLessThanOrEqual(1); }
            }
        }
    });
    it('hums in town by day, less at night, hardly in the woods', () => {
        const day = levels(at({ town: 1, traffic: 1 }), MAY_NOON).town, night = levels(at({ town: 1 }), air({ hour: 3, sun: -5 })).town;
        expect(day).toBeGreaterThan(0.9);
        expect(night).toBeLessThan(day * 0.3);
        expect(levels(at({ town: 1 }), MAY_NOON).town).toBeLessThan(day * 0.5); // no cars about
        expect(levels(at({ woods: 1, trees: 1 }), MAY_NOON).town).toBeLessThan(0.1);
        expect(bustle(17)).toBeGreaterThan(bustle(22));
    });
    it('rustles with the wind, and little where the leaves have fallen', () => {
        const tree = at({ trees: 1 });
        expect(levels(tree, air({ wind: 12 })).leaves).toBeGreaterThan(2 * levels(tree, air({ wind: 2 })).leaves);
        expect(levels(tree, { ...JAN_NOON, wind: 10 }).leaves).toBeLessThan(0.5 * levels(tree, air({ wind: 10 })).leaves);
        // spruces sough all year
        expect(levels(at({ trees: 1, woods: 1 }), { ...JAN_NOON, wind: 10 }).leaves).toBeGreaterThan(0.3);
    });
    it('has crickets on warm summer nights only', () => {
        expect(cricketing(JULY_NIGHT)).toBeGreaterThan(0.8);
        for (const a of [{ ...JULY_NIGHT, sun: 30 }, { ...JULY_NIGHT, doy: 20 }, { ...JULY_NIGHT, temp: 5 }, { ...JULY_NIGHT, rain: 1 }]) expect(cricketing(a)).toBe(0);
    });
    it('rains on the ground outside and on the roof inside', () => {
        const wet = air({ rain: 0.8 });
        expect(levels(nowhere(), wet).rain).toBeGreaterThan(0.5);
        expect(levels(nowhere(), wet).roof).toBe(0);
        expect(levels(at({ hall: 1 }), wet).rain).toBe(0);
        expect(levels(at({ hall: 1 }), wet).roof).toBeGreaterThan(0.5);
        expect(levels(nowhere(), air({ rain: 0, snowfall: 1 })).rain).toBe(0);
    });
    it('goes still and dull in snow', () => {
        const white = snowHush(air({ snow: 1 })), bare = snowHush(air());
        expect(bare).toBe(0);
        expect(hushGain(white)).toBeLessThan(0.8 * hushGain(bare));
        expect(snowHush(air({ snowfall: 1 }))).toBeGreaterThan(0.4);
        expect(brightness(0, bare)).toBe(20000);
        expect(brightness(0, white)).toBeLessThan(6000);
        expect(brightness(1, bare)).toBeLessThan(brightness(0, white));
    });
    it('makes room for voices and the radio', () => {
        expect(duck(false, false, false)).toBe(1);
        expect(duck(true, false, false)).toBeLessThan(0.5);
        expect(duck(false, true, false)).toBeLessThan(0.5);
        expect(duck(true, true, true)).toBe(duck(true, false, false));
    });
    it('places sounds', () => {
        // looking north (z = -1): east is right
        expect(panOf(20, 0, 0, -1)).toBeGreaterThan(0.8);
        expect(panOf(-20, 0, 0, -1)).toBeLessThan(-0.8);
        expect(panOf(0, -20, 0, -1)).toBeCloseTo(0);
        expect(carry(0, 50)).toBe(1);
        expect(carry(50, 50)).toBe(0);
        expect(carry(NaN, 50)).toBe(0);
    });
});

describe('birds', () => {
    const sum = (a: Air, forest: boolean) => weights(a, forest, []);
    it('sing most at dawn in spring, least on a winter noon, and not at night', () => {
        expect(sum(MAY_DAWN, true)).toBeGreaterThan(1.3 * sum(MAY_NOON, true));
        expect(sum(MAY_NOON, true)).toBeGreaterThan(2 * sum(JAN_NOON, true));
        expect(sum(air({ sun: -20, hour: 0, doy: 170 }), false)).toBe(0);
        expect(sum(air({ ...MAY_DAWN, rain: 1 }), true)).toBeLessThan(0.5 * sum(MAY_DAWN, true));
        expect(chorus(MAY_DAWN).dawn).toBeGreaterThan(chorus(MAY_NOON).dawn);
    });
    it('are the same on every client, from real trees', () => {
        const run = () => { const out: Singing[] = []; for (let s = 1000; s < 1200; s++) singersIn(42, 300, () => true, s, MAY_DAWN, out); return out; };
        const a = run();
        expect(a).toEqual(run());
        expect(a.length).toBeGreaterThan(100);
        for (const b of a) { expect(b.tree).toBeGreaterThanOrEqual(0); expect(b.tree).toBeLessThan(300); expect(b.delay).toBeLessThan(SLOT); }
        expect(new Set(a.map((b) => b.species)).size).toBeGreaterThan(3);
        expect(a.some((b) => b.species === 'owl')).toBe(false);
        expect(singersIn(42, 0, () => true, 1000, MAY_DAWN, [])).toEqual([]);
    });
    it('are few in winter, and owls call at night', () => {
        const all = (a: Air) => { const out: Singing[] = []; for (let s = 0; s < 400; s++) singersIn(7, 300, () => true, s, a, out); return out; };
        expect(all(JAN_NOON).length).toBeLessThan(0.5 * all(MAY_DAWN).length);
        const night = all(air({ doy: 60, sun: -30, hour: 1 }));
        expect(night.length).toBeGreaterThan(0);
        expect(new Set(night.map((b) => b.species))).toEqual(new Set(['owl']));
    });
    it('have songs a speaker can play', () => {
        for (const sp of [...Object.keys(KIND), 'jackdaw'] as Species[]) {
            for (let seed = 1; seed < 20; seed++) {
                const s = sing(sp, rng(seed));
                expect(s.notes.length, sp).toBeGreaterThan(0);
                expect(songLength(s), sp).toBeLessThan(14);
                let t = -1;
                for (const n of s.notes) {
                    expect(n.t, sp).toBeGreaterThanOrEqual(t);
                    t = n.t + n.d - 1e-9;
                    expect(Math.min(n.f0, n.f1), sp).toBeGreaterThan(200);
                    expect(Math.max(n.f0, n.f1), sp).toBeLessThan(11000);
                    expect(n.g, sp).toBeLessThanOrEqual(1);
                }
            }
        }
    });
});

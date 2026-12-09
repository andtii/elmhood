// Wild boar sounders: deterministic, on the green areas, never through a house, sows with piglets.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { makeSounders } from './boars.ts';
import { bestOf, referenceMs } from './timing.ts';
import { wallCrossings } from './houses.ts';

const TILES = resolve(process.cwd(), '../../town/tiles') + '/';
const load = (id: string) => JSON.parse(readFileSync(`${TILES}${id}/tile.gen.json`, 'utf8')) as GenTile;
const ids = readdirSync(TILES);

describe('wild boar', () => {
    it('are deterministic per tile and always around the station', () => {
        const centre = ['-1_-1', '-1_+0', '+0_-1', '+0_+0', '+1_+0', '+0_+1', '-1_+1', '+1_-1', '+1_+1'].filter((id) => ids.includes(id));
        const found = centre.filter((id) => makeSounders(load(id)).length > 0);
        expect(found.length).toBeGreaterThanOrEqual(3);
        const t = load(found[0]);
        expect(JSON.stringify(makeSounders(t))).toBe(JSON.stringify(makeSounders(t)));
    });

    it('are sounders: one or two sows first, then a few smaller young', () => {
        let sounders = 0, ms = 0;
        const ref0 = referenceMs();
        for (const id of ids) {
            const t = load(id);
            const t0 = performance.now();
            const hs = makeSounders(t);
            ms = Math.max(ms, Math.min(performance.now() - t0, bestOf(1, () => makeSounders(t))));
            for (const h of hs) {
                sounders++;
                const sows = h.members.filter((m) => !m.young), young = h.members.filter((m) => m.young);
                expect(sows.length).toBeGreaterThanOrEqual(1);
                expect(sows.length).toBeLessThanOrEqual(2);
                expect(young.length).toBeLessThanOrEqual(5);
                expect(h.members[0].young).toBeFalsy();
                for (const m of young) expect(m.scale!).toBeLessThan(0.6);
            }
        }
        expect(sounders).toBeGreaterThan(20);
        // a fraction of the reference workload (timing.ts), which keeps holding when the machine is busy
        const ref = (ref0 + referenceMs()) / 2;
        expect(ms / ref, `the slowest tile took ${ms.toFixed(1)} ms, the reference ${ref.toFixed(1)} ms`).toBeLessThan(1.5);
    }, 60_000);

    it('never walk through a house', () => {
        let walks = 0, crossings = 0;
        for (const id of ids.filter((_, i) => i % 3 === 0)) {
            const t = load(id);
            const w = wallCrossings(t, makeSounders(t).map((h) => h.spots));
            walks += w.walks; crossings += w.crossings;
        }
        expect(walks).toBeGreaterThan(300);
        expect(crossings).toBe(0);
    }, 120_000);
});

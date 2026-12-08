// Wild boar sounders: deterministic, on the green areas, never through a house, sows with piglets.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { makeSounders } from './boars.ts';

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
        for (const id of ids) {
            const t = load(id);
            const t0 = performance.now();
            const hs = makeSounders(t);
            ms = Math.max(ms, performance.now() - t0);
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
        expect(ms).toBeLessThan(150);
    }, 60_000);

    it('never walk through a house', () => {
        const cross = (a: number[], b: number[], c: number[], d: number[]) => {
            const o = (p: number[], q: number[], r: number[]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
            return (o(c, d, a) > 0) !== (o(c, d, b) > 0) && (o(a, b, c) > 0) !== (o(a, b, d) > 0);
        };
        let checked = 0;
        for (const id of ids.filter((_, i) => i % 3 === 0)) {
            const t = load(id);
            for (const h of makeSounders(t)) for (const a of h.spots) for (const b of h.spots) {
                if (a === b) continue;
                checked++;
                for (const bl of t.buildings) {
                    if (Math.hypot(bl.obb.cx - a[0], bl.obb.cz - a[1]) > 250) continue;
                    const f = bl.footprint;
                    for (let i = 0, j = f.length - 1; i < f.length; j = i++) expect(cross(a, b, f[j], f[i])).toBe(false);
                }
            }
        }
        expect(checked).toBeGreaterThan(300);
    }, 60_000);
});

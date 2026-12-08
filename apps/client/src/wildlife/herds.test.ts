// Herds are the same on every client, spread over the forest tiles, and move continuously.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { makeHerds, deerPose, type DeerPose } from './herds.ts';

const TILES = resolve(process.cwd(), '../../town/tiles') + '/';
const load = (id: string) => JSON.parse(readFileSync(`${TILES}${id}/tile.gen.json`, 'utf8')) as GenTile;
const ids = readdirSync(TILES);
const pose = (): DeerPose => ({ x: 0, z: 0, yaw: 0, moving: false, speed: 0, graze: 0 });

describe('deer herds', () => {
    it('are deterministic per tile', () => {
        const t = load(ids.find((id) => makeHerds(load(id)).length > 0)!);
        expect(JSON.stringify(makeHerds(t))).toBe(JSON.stringify(makeHerds(t)));
    });

    it('live in a good share of the town, in small herds near their tile', () => {
        let tiles = 0, deer = 0;
        for (const id of ids.slice(0, 120)) {
            const t = load(id);
            const hs = makeHerds(t);
            if (hs.length) tiles++;
            for (const h of hs) {
                expect(h.members.length).toBeGreaterThanOrEqual(1);
                expect(h.members.length).toBeLessThanOrEqual(4);
                deer += h.members.length;
                for (const [x, z] of h.spots) {
                    expect(x).toBeGreaterThan(t.bounds.minX - 10);
                    expect(x).toBeLessThan(t.bounds.maxX + 10);
                    expect(z).toBeGreaterThan(t.bounds.minZ - 10);
                    expect(z).toBeLessThan(t.bounds.maxZ + 10);
                }
            }
        }
        expect(tiles).toBeGreaterThan(30);
        expect(deer).toBeGreaterThan(tiles);
    });

    it('never walk through a house', () => {
        const cross = (a: number[], b: number[], c: number[], d: number[]) => {
            const o = (p: number[], q: number[], r: number[]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
            return (o(c, d, a) > 0) !== (o(c, d, b) > 0) && (o(a, b, c) > 0) !== (o(a, b, d) > 0);
        };
        let checked = 0, ms = 0;
        for (const id of ids.filter((_, i) => i % 4 === 0)) {
            const t = load(id);
            const t0 = performance.now();
            const hs = makeHerds(t);
            ms = Math.max(ms, performance.now() - t0);
            for (const h of hs) for (const a of h.spots) for (const b of h.spots) {
                if (a === b) continue;
                checked++;
                for (const bl of t.buildings) {
                    if (Math.hypot(bl.obb.cx - a[0], bl.obb.cz - a[1]) > 250) continue;
                    const f = bl.footprint;
                    for (let i = 0, j = f.length - 1; i < f.length; j = i++) expect(cross(a, b, f[j], f[i])).toBe(false);
                }
            }
        }
        expect(checked).toBeGreaterThan(500);
        expect(ms).toBeLessThan(100); // per tile, on the main thread when a tile loads
    }, 60_000);

    it('move without jumps, no faster than a trot', () => {
        const t = load(ids.find((id) => makeHerds(load(id)).some((h) => h.members.length > 1))!);
        const h = makeHerds(t).find((x) => x.members.length > 1)!;
        const T0 = 1_765_000_000; // seconds
        for (let m = 0; m < h.members.length; m++) {
            const a = pose(), b = pose();
            let moved = 0;
            deerPose(h, m, T0, a);
            for (let s = 1; s <= 600 * 10; s++) {
                deerPose(h, m, T0 + s / 10, b);
                const d = Math.hypot(b.x - a.x, b.z - a.z);
                expect(d).toBeLessThan(0.6); // < 6 m/s
                moved += d;
                Object.assign(a, b);
            }
            expect(moved).toBeGreaterThan(10); // they do roam in ten minutes
        }
    });
});

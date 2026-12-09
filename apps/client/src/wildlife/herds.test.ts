// Herds are the same on every client, spread over the forest tiles, and move continuously.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { makeHerds, deerPose, type DeerPose } from './herds.ts';
import { bestOf, referenceMs } from './timing.ts';
import { wallCrossings } from './houses.ts';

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

    it('never walk through a house, and are quick to make', () => {
        const ref0 = referenceMs();
        let walks = 0, crossings = 0, worst = 0;
        for (const id of ids.filter((_, i) => i % 4 === 0)) {
            const t = load(id);
            const t0 = performance.now();
            const hs = makeHerds(t);
            worst = Math.max(worst, Math.min(performance.now() - t0, bestOf(1, () => makeHerds(t))));
            const w = wallCrossings(t, hs.map((h) => h.spots));
            walks += w.walks; crossings += w.crossings;
        }
        expect(walks).toBeGreaterThan(500);
        expect(crossings).toBe(0);
        // per tile, on the main thread when a tile loads: at most a few times the reference
        // workload (timing.ts), which keeps holding when the machine is busy
        const ref = (ref0 + referenceMs()) / 2;
        expect(worst / ref, `the slowest tile took ${worst.toFixed(1)} ms, the reference ${ref.toFixed(1)} ms`).toBeLessThan(3);
    }, 120_000);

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

describe('the wall check', () => {
    it('finds a walk straight through a house', () => {
        const t = load(ids.find((id) => load(id).buildings.length > 0)!);
        const b = t.buildings[0];
        const xs = b.footprint.map((p) => p[0]), zs = b.footprint.map((p) => p[1]);
        const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
        const a = [Math.min(...xs) - 5, cz], c = [Math.max(...xs) + 5, cz];
        expect(wallCrossings(t, [[a, c]]).crossings).toBeGreaterThan(0);
    });
});

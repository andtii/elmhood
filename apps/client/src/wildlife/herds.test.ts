// Herds are the same on every client, spread over the forest tiles, and move continuously.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { inRing, segDist } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { makeHerds, deerPose, inCentre, inTown, thinned, type DeerPose, type Herd } from './herds.ts';
import { makeSounders } from './boars.ts';
import { makeRabbits } from './rabbits.ts';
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

    it('are hardly ever on a road with cars', () => {
        const cars = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service']);
        let on = 0, n = 0, herds = 0, still = 0;
        const at = pose();
        for (const id of ids) {
            const t = load(id);
            if (!inTown(t)) continue;
            const roads = t.roads.filter((r) => cars.has(r.kind) && !r.tunnel && !r.bridge);
            for (const h of makeHerds(t)) { herds++; if (h.spots.every(([x, z]) => Math.hypot(x - h.spots[0]![0], z - h.spots[0]![1]) < 15)) still++; }
            for (const h of makeHerds(t)) for (let m = 0; m < h.members.length; m++) for (let i = 0; i < 40; i++) {
                deerPose(h, m, 1_765_000_000 + i * 37, at); n++;
                if (roads.some((r) => r.pts.some((p, j) => j > 0 && segDist(at.x, at.z, r.pts[j - 1]!, p) < r.width / 2))) on++;
            }
        }
        expect(n).toBeGreaterThan(5000);
        expect(on / n).toBeLessThan(0.03); // (a fifth of the time when the street deer had their spots on the streets)
        expect(still / herds, 'herds with hardly any room to move').toBeLessThan(0.03);
    }, 60_000);

    it('are a tenth fewer in town than there would be, and the others stay', () => {
        const herds: Herd[] = Array.from({ length: 2000 }, (_, i) => ({ id: `t#${i}`, spots: [[0, 0]], members: [{ ox: 0, oz: 0, phase: i }, { ox: 1, oz: 1, phase: i + 0.5 }], period: 40, shift: 0, seed: i }));
        const left = thinned(structuredClone(herds)), deer = left.reduce((s, h) => s + h.members.length, 0);
        expect(deer / 4000).toBeGreaterThan(0.88);
        expect(deer / 4000).toBeLessThan(0.92);
        for (const h of left) { const was = herds.find((q) => q.id === h.id)!; for (const m of h.members) expect(was.members).toContainEqual(m); }
    });

    it('stand in no car park nor on the bus terminal, nor walk through one', () => {
        let lots = 0;
        for (const id of ids.filter((id, i) => i % 5 === 0 || id === '+0_-1')) {
            const t = load(id), rings = t.areas.filter((a) => a.kind === 'parking' || a.kind === 'bus_station').map((a) => a.ring);
            if (!rings.length) continue;
            lots++;
            for (const h of [...makeHerds(t), ...makeSounders(t), ...makeRabbits(t)]) for (const a of h.spots) for (const b of h.spots) for (let u = 0; u <= 0.5; u += 0.25) {
                const x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u;
                if (rings.some((r) => inRing(r, x, z))) expect.fail(`${h.id} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
            }
        }
        expect(lots).toBeGreaterThan(20);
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

const tid = (tx: number, ty: number) => `${tx >= 0 ? '+' : '-'}${Math.abs(tx)}_${ty >= 0 ? '+' : '-'}${Math.abs(ty)}`;
const around = (cx: number, cy: number) => [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => tid(cx + dx, cy + dy))).filter((id) => ids.includes(id));

describe("a town's centre", () => {
    /** The middle tiles of the region's towns (town/region.json). */
    const MIDDLES: [string, number, number][] = [['Diö', 19, 36], ['Liatorp', 31, 49]];
    it("is Älmhult's 3 × 3 tiles round the station, as it was", () => {
        for (let tx = -12; tx <= 12; tx++) for (let ty = -12; ty <= 12; ty++) expect(inCentre(tx, ty), `${tx}, ${ty}`).toBe(Math.abs(tx) <= 1 && Math.abs(ty) <= 1);
    });
    it('is the 3 × 3 tiles round the middle of each town of the region, and no farther', () => {
        for (const [, cx, cy] of MIDDLES) {
            for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) expect(inCentre(cx + dx, cy + dy)).toBe(true);
            for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) expect(inCentre(cx + dx, cy + dy)).toBe(false);
        }
    });
    it('has its street animals in every town: boar and rabbits wherever it has greens and lawns', () => {
        for (const [name, cx, cy] of MIDDLES) {
            const tiles = around(cx, cy).map(load);
            expect(tiles.length, name).toBe(9);
            expect(tiles.reduce((n, t) => n + makeHerds(t).length, 0), `${name}: deer`).toBeGreaterThan(0);
            expect(tiles.reduce((n, t) => n + makeSounders(t).length, 0), `${name}: boar`).toBeGreaterThan(0);
            expect(tiles.reduce((n, t) => n + makeRabbits(t).length, 0), `${name}: rabbits`).toBeGreaterThan(0);
        }
    });
});

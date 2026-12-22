// Moose are few, live in the woods and fields round the towns, and never come into a town's core:
// checked against every real tile, with the built land of the tile and of all its neighbours.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { inRing, segDist, segSegDist, segsCross, tileId } from '@elmhood/protocol';
import { deerPose, inCentre, type DeerPose, type XZ } from './herds.ts';
import { BIG_ROADS, BUILT, HOUSE_OFF, KEEP_OFF, REST, TOWNS, active, makeMoose, rhythm } from './moose.ts';
import { bestOf, referenceMs } from './timing.ts';

const TILES = resolve(process.cwd(), '../../town/tiles') + '/';
const cache = new Map<string, GenTile | null>();
const load = (id: string) => {
    if (!cache.has(id)) {
        const p = `${TILES}${id}/tile.gen.json`;
        cache.set(id, existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as GenTile) : null);
    }
    return cache.get(id)!;
};
const ids = readdirSync(TILES).filter((id) => existsSync(`${TILES}${id}/tile.gen.json`));
const all = ids.map((id) => ({ t: load(id)!, herds: makeMoose(load(id)!) }));
const pose = (): DeerPose => ({ x: 0, z: 0, yaw: 0, moving: false, speed: 0, graze: 0 });

/** Distance from the walk a-b (a point when a === b) to a ring, 0 if it is inside or goes in. */
function walkToRing(a: XZ, b: XZ, ring: XZ[]) {
    if (inRing(ring, a[0], a[1]) || inRing(ring, b[0], b[1])) return 0;
    let d = Infinity;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) d = Math.min(d, segSegDist(a, b, ring[j], ring[i]));
    return d;
}

type Boxed = { ring: XZ[]; x0: number; x1: number; z0: number; z1: number };
const boxed = (ring: XZ[]): Boxed => { const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]); return { ring, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; };

/** How far the walk a-b is from the nearest of `rings`, or `keep` when none is as near: one whose box is farther off isn't
 *  measured, and the test asks `expect` once a walk (once a ring took most of a minute on a busy machine). */
function nearest(a: XZ, b: XZ, rings: Boxed[], keep: number) {
    const x0 = Math.min(a[0], b[0]) - keep, x1 = Math.max(a[0], b[0]) + keep, z0 = Math.min(a[1], b[1]) - keep, z1 = Math.max(a[1], b[1]) + keep;
    let d = keep;
    for (const r of rings) if (r.x1 >= x0 && r.x0 <= x1 && r.z1 >= z0 && r.z0 <= z1) d = Math.min(d, walkToRing(a, b, r.ring));
    return d;
}

/** The built land and houses of a tile and its eight neighbours. */
function builtAround(t: GenTile) {
    const built: Boxed[] = [], houses: Boxed[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const n = load(tileId(t.tx + dx, t.ty + dy));
        if (!n) continue;
        for (const a of n.areas) if (BUILT.has(a.kind)) built.push(boxed(a.ring as XZ[]));
        for (const b of n.buildings) houses.push(boxed(b.footprint as XZ[]));
    }
    return { built, houses };
}

describe('moose', () => {
    it('are few: a group in about one tile in ten, of one to three', () => {
        const withMoose = all.filter((a) => a.herds.length > 0);
        const n = withMoose.reduce((s, a) => s + a.herds.reduce((k, h) => k + h.members.length, 0), 0);
        expect(withMoose.length).toBeGreaterThan(ids.length * 0.04);
        expect(withMoose.length).toBeLessThan(ids.length * 0.15);
        for (const a of withMoose) {
            expect(a.herds.length).toBe(1);
            const h = a.herds[0];
            expect(h.members.length).toBeGreaterThanOrEqual(1);
            expect(h.members.length).toBeLessThanOrEqual(3);
            // a bull walks alone; calves only with a cow
            if (h.members.some((m) => m.male)) expect(h.members.length).toBe(1);
            if (h.members.some((m) => m.young)) expect(h.members[0].young).toBeFalsy();
        }
        expect(n).toBeGreaterThan(withMoose.length);
        expect(withMoose.some((a) => a.herds[0].members.some((m) => m.male))).toBe(true);
        expect(withMoose.some((a) => a.herds[0].members.some((m) => m.young))).toBe(true);
    });

    it('are the same on every client', () => {
        const a = all.find((x) => x.herds.length)!;
        expect(JSON.stringify(makeMoose(a.t), (k, v) => (k === 'moves' ? undefined : v))).toBe(JSON.stringify(a.herds, (k, v) => (k === 'moves' ? undefined : v)));
    });

    it('never stand or walk in a town core: far from built land (theirs and the neighbours\'), houses and the towns\' middles', () => {
        let walks = 0;
        for (const { t, herds } of all) {
            if (!herds.length) continue;
            expect(inCentre(t.tx, t.ty)).toBe(false);
            const { built, houses } = builtAround(t);
            for (const h of herds) for (const a of h.spots) for (const b of h.spots) {
                walks++;
                expect(Math.min(...TOWNS.map((c) => segDist(c.x, c.z, a, b) - c.r))).toBeGreaterThanOrEqual(0);
                expect(nearest(a, b, built, KEEP_OFF)).toBeGreaterThanOrEqual(KEEP_OFF);
                expect(nearest(a, b, houses, HOUSE_OFF)).toBeGreaterThanOrEqual(HOUSE_OFF);
            }
        }
        expect(walks).toBeGreaterThan(1000);
    });

    it('stay out of the core all day as they move, the herd\'s members and their offsets too', () => {
        for (const { t, herds } of all) for (const h of herds) {
            const { built } = builtAround(t);
            const p = pose();
            for (let s = 0; s < 86400; s += 97) for (let m = 0; m < h.members.length; m++) {
                deerPose(h, m, 1_766_000_000 + s, p);
                const at: XZ = [p.x, p.z];
                expect(Math.min(...TOWNS.map((c) => Math.hypot(p.x - c.x, p.z - c.z) - c.r))).toBeGreaterThan(-10);
                expect(nearest(at, at, built, KEEP_OFF)).toBeGreaterThan(KEEP_OFF - 10);
            }
        }
    });

    it('keep off the big roads and the railway, never walking over them', () => {
        for (const { t, herds } of all) for (const h of herds) {
            const lines = [...t.roads.filter((r) => BIG_ROADS.has(r.kind) && !r.tunnel).map((r) => r.pts as XZ[]), ...t.rails.map((r) => r.pts as XZ[])];
            for (const a of h.spots) for (const b of h.spots) for (const l of lines) {
                for (let i = 1; i < l.length; i++) {
                    if (a !== b) expect(segsCross(a, b, l[i - 1], l[i])).toBe(false);
                    else expect(segDist(a[0], a[1], l[i - 1], l[i])).toBeGreaterThanOrEqual(20);
                }
            }
        }
    });

    it('move about at dawn and dusk, and stay put for longer at midday and at night', () => {
        // 18 December 2026: sunrise 08:30, sunset 15:30 (Swedish time, UTC+1)
        const at = (h: number) => Date.UTC(2026, 11, 18, h - 1, 0) / 1000;
        expect(active(at(8))).toBe(true);
        expect(active(at(16))).toBe(true);
        expect(active(at(12))).toBe(false);
        expect(active(at(2))).toBe(false);
        const period = 200, moves = rhythm(period, 0);
        const k = (h: number) => Math.floor(at(h) / period);
        expect(moves(k(8)) - moves(k(8) - 1)).toBe(1);
        const noon = Array.from({ length: 2 * REST }, (_, i) => moves(k(12) + i));
        expect(new Set(noon).size).toBeLessThanOrEqual(3);
    });

    it('are quick to make', () => {
        const ref0 = referenceMs();
        let worst = 0;
        for (const { t } of all.filter((_, i) => i % 3 === 0)) worst = Math.max(worst, bestOf(1, () => makeMoose(t)));
        const ref = (ref0 + referenceMs()) / 2;
        expect(worst).toBeLessThan(ref * 4 + 5);
    });
});

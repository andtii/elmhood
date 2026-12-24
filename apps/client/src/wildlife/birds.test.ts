// Birds: flocks sit in tree crowns, fly between trees in an arc, and a scared flock leaves early.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { placeTrees } from '../world/nature/placement.ts';
import { birdPose, flightTime, makeFlocks, newPose, perchAt, treeAt, type Flock } from './birds.ts';
import { feeding, forage, openGround, PATCH } from './forage.ts';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { inRing } from '@elmhood/protocol';
import { topOf } from './rows.ts';
import { siteOf } from '../world/site.ts';

const TILES = resolve(process.cwd(), '../../town/tiles') + '/';
const load = (id: string) => JSON.parse(readFileSync(`${TILES}${id}/tile.gen.json`, 'utf8')) as GenTile;
const centre = ['-1_-1', '-1_+0', '+0_-1', '+0_+0', '+1_+0', '+0_+1', '-1_+1', '+1_-1', '+1_+1'].filter((id) => readdirSync(TILES).includes(id));
const pose = newPose, other = newPose();

function someFlock(): { t: GenTile; f: Flock } {
    for (const id of centre) { const t = load(id); const fs = makeFlocks(t); if (fs.length) return { t, f: fs[0] }; }
    throw new Error('no flock around the station');
}

describe('birds', () => {
    it('have flocks around the station, the same on every client', () => {
        const found = centre.filter((id) => makeFlocks(load(id)).length > 0);
        expect(found.length).toBeGreaterThanOrEqual(5);
        const t = load(found[0]);
        expect(JSON.stringify(makeFlocks(t))).toBe(JSON.stringify(makeFlocks(t)));
    });

    it('sit up in the crowns, and never in the same tree twice in a row', () => {
        const { t, f } = someFlock();
        const trees = placeTrees(t);
        for (const p of f.trees) {
            const tree = trees.find((q) => q.x === p.x && q.z === p.z)!;
            expect(p.y - tree.y).toBeGreaterThan(3);    // up in the crown, not on the ground
        }
        for (let k = 0; k < 200; k++) expect(treeAt(f, k)).not.toBe(treeAt(f, k + 1));
    });

    it('fly from one tree to the next at the end of each move, higher than both on the way', () => {
        const { f } = someFlock();
        const p = pose();
        const k = 10, t0 = k * f.period - f.shift;          // move k starts here
        birdPose(f, 0, t0 + 1, p);
        expect(p.flying).toBe(false);
        const A = f.trees[treeAt(f, k)], B = f.trees[treeAt(f, k + 1)];
        expect(Math.hypot(p.x - A.x, p.z - A.z)).toBeLessThanOrEqual(A.r + 0.01);
        // somewhere near the end of the period every bird is in the air, above the line between
        const D = flightTime(f, A, B);
        let flew = false;
        for (let u = f.period - D - 1.5; u < f.period; u += 0.1) {
            birdPose(f, 0, t0 + u, p);
            if (p.flying) { flew = true; expect(p.y).toBeGreaterThan(Math.min(A.y, B.y) - 1); }
        }
        expect(flew).toBe(true);
        birdPose(f, 0, t0 + f.period + 0.5, p);
        expect(p.flying).toBe(false);
        expect(Math.hypot(p.x - B.x, p.z - B.z)).toBeLessThanOrEqual(B.r + 0.01);
    });

    it('leave at once when scared, and wait in the next tree', () => {
        const { f } = someFlock();
        const p = pose();
        const k = 20, t0 = k * f.period - f.shift, at = t0 + 2;
        const scare = { k, at };
        const B = f.trees[treeAt(f, k + 1)];
        birdPose(f, 0, at + 0.8, p, scare);
        expect(p.flying).toBe(true);
        birdPose(f, 0, at + flightTime(f, f.trees[treeAt(f, k)], B) + 1.5, p, scare);
        expect(p.flying).toBe(false);
        expect(Math.hypot(p.x - B.x, p.z - B.z)).toBeLessThanOrEqual(B.r + 0.01);
    });

    /** A move of this flock on the ground, on a summer noon, and when it begins (s). */
    const NOON = Date.UTC(2026, 5, 10, 10) / 1000;
    const down = (f: Flock) => { let k = Math.floor((NOON + f.shift) / f.period); if ((k & 1) === 0) k++; return { k, t0: k * f.period - f.shift }; };
    const flocks = centre.flatMap((id) => makeFlocks(load(id)).filter((f) => f.ground.length));

    it('come down every other time by day, never at night', () => {
        expect(flocks.length).toBeGreaterThanOrEqual(5);
        for (const f of flocks) {
            const { k } = down(f), late = Math.floor((NOON + 13 * 3600 + f.shift) / f.period) | 1;
            expect([perchAt(f, k).ground, perchAt(f, k + 1).ground, perchAt(f, late).ground]).toEqual([true, undefined, undefined]);
        }
        expect([feeding(NOON), feeding(NOON + 13 * 3600)]).toEqual([true, false]);
    });

    it('come down clear of streets, houses, trees and things', () => {
        for (const id of centre) {
            const t = load(id), site = siteOf(t);
            const steps = openGround(t);
            let s = steps.next();
            while (!s.done) s = steps.next();
            const bad = s.value.filter(([x, z]) => site.onRoad(x, z, PATCH) || site.inHouse(x, z) || site.atPoint(x, z, PATCH) || site.atBarrier(x, z, PATCH));
            expect(bad, id).toEqual([]);
        }
    });

    it('keep to their patch, apart from each other, and never jump', () => {
        const p = pose(), q = pose();
        let far = 0, near = Infinity, step = 0;
        for (const f of flocks.slice(0, 6)) for (let i = 0; i < f.birds.length; i++) {
            const g = f.ground[0]!;
            forage(f, i, g, NOON, q);
            for (let t = NOON; t < NOON + 20; t += 1 / 30) {
                forage(f, i, g, t, p);
                far = Math.max(far, Math.hypot(p.x - g.x, p.z - g.z));
                step = Math.max(step, Math.hypot(p.x - q.x, p.z - q.z) * 30, Math.abs(p.hop - q.hop) * 30);
                q.x = p.x; q.z = p.z; q.hop = p.hop;
                if (i > 0) { forage(f, i - 1, g, t, other); near = Math.min(near, Math.hypot(other.x - p.x, other.z - p.z)); }
            }
        }
        expect(far).toBeLessThanOrEqual(PATCH + 0.01);
        expect(near).toBeGreaterThan(0.1);
        expect(step).toBeLessThan(4);   // m/s: a sparrow's quickest hop
    });

    it('fly up when scared on the ground, and are in a tree after', () => {
        for (const f of flocks) {
            const p = pose(), { k, t0 } = down(f), at = t0 + 5, scare = { k, at };
            birdPose(f, 0, at - 0.1, p, scare);
            expect([p.ground, p.flying]).toEqual([true, false]);
            birdPose(f, 0, at + 0.6, p, scare);
            expect(p.flying).toBe(true);
            birdPose(f, 0, Math.min(t0 + f.period - 0.01, at + flightTime(f, perchAt(f, k), perchAt(f, k + 1)) + 0.5), p, scare);
            expect([p.ground, p.flying]).toEqual([false, false]);
        }
    });

    it('sit in a row on lamps and on roofs as they are drawn, by day alone', () => {
        const root = resolve(process.cwd(), '../..');
        let roofs = 0, lamps = 0;
        const wrong: string[] = [];
        for (const id of ['+2_+0', '-2_+1', '+1_+2']) {
            const { t, hand } = loadedTile(root, id)!, site = siteOf(t);
            for (const f of makeFlocks(t, hand)) for (const h of f.high) {
                const row = h.row!, gap = Math.min(...row.flatMap((p, i) => row.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.z - q.z))));
                if (row.length !== f.birds.length || gap < 0.12) wrong.push(`${f.id}: ${row.length} places, ${gap.toFixed(2)} m apart`);
                if (f.kind === 'sparrow') { lamps++; continue; }
                roofs++;
                const b = t.buildings.find((q) => inRing(q.footprint, h.x, h.z))!, top = topOf(b, site);
                for (const p of row) if (Math.abs(top(p.x, p.z) - p.y) > 0.06) wrong.push(`${b.id}: ${(p.y - top(p.x, p.z)).toFixed(2)} m over its roof`);
            }
        }
        expect(wrong).toEqual([]);
        expect([roofs > 0, lamps > 0]).toEqual([true, true]);
        const f = { ...flocks[0]!, high: [{ x: 0, y: 5, z: 0, r: 1, h: 0, row: [], along: 0 }] };
        const at = (s: number) => Array.from({ length: 40 }, (_, i) => perchAt(f, (Math.floor((s + f.shift) / f.period) & ~1) + 2 * (i % 20)));
        expect(at(NOON).some((p) => p.row)).toBe(true);
        expect(at(NOON + 12 * 3600).some((p) => p.row)).toBe(false);
    });
});

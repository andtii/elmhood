// Birds: flocks sit in tree crowns, fly between trees in an arc, and a scared flock leaves early.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { placeTrees } from '../world/nature/placement.ts';
import { birdPose, flightTime, makeFlocks, treeAt, type BirdPose, type Flock } from './birds.ts';

const TILES = resolve(process.cwd(), '../../town/tiles') + '/';
const load = (id: string) => JSON.parse(readFileSync(`${TILES}${id}/tile.gen.json`, 'utf8')) as GenTile;
const centre = ['-1_-1', '-1_+0', '+0_-1', '+0_+0', '+1_+0', '+0_+1', '-1_+1', '+1_-1', '+1_+1'].filter((id) => readdirSync(TILES).includes(id));
const pose = (): BirdPose => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, flying: false, k: 0 });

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
});

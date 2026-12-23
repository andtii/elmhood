// What grows on a wood's floor: the same every time, only on the floor, and clear of the trunks and the mushrooms.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { berriesAt } from '@elmhood/town-kit';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { isWood } from '../light/tileColour.ts';
import { shroomsOf } from '../../svamp/patches.ts';
import { sedge } from './sedge.ts';
import { STEP_HEIGHT } from '../../physics/playerBody.ts';
import { logAlong, logColliders, undergrowthOf } from './undergrowthPlan.ts';

const ROOT = resolve(process.cwd(), '../..');
const woodOf = (id: string) => { const t = loadedTile(ROOT, id)!.t; return { t, trees: t.trees.flatMap((w) => (w[3]?.[0] === 'f' ? [[w[0], w[1]] as const] : [])) }; };

describe('undergrowth', () => {
    const { t, trees } = woodOf('+2_-1'), list = undergrowthOf(trees, t.bounds);
    it('is the same every time, within its tile, and none where no wood stands', () => {
        expect(undergrowthOf(trees, t.bounds)).toEqual(list);
        expect(list.length).toBeGreaterThan(trees.length / 2);
        expect(list.filter((g) => g.x <= t.bounds.minX || g.x >= t.bounds.maxX || g.z <= t.bounds.minZ || g.z >= t.bounds.maxZ)).toEqual([]);
        expect(undergrowthOf([], t.bounds)).toEqual([]);
    });
    it('has its blueberry mostly where the ground is painted with it', () => {
        const mean = (kind: string) => { const own = list.filter((g) => g.kind === kind); return own.reduce((a, g) => a + berriesAt(g.x, g.z), 0) / own.length; };
        expect(mean('berries')).toBeGreaterThan(mean('rough') + 0.3);
    });
    it('is asked off paths, houses and lawns', () => {
        const off = list.filter((g) => !isWood(t, g.x, g.z)).length;
        expect(off).toBeGreaterThan(0);            // the wood has edges and paths ...
        expect(off).toBeLessThan(list.length / 2); // ... and is a wood
    });
    it('has a tuft of sedge as high and wide as one by a brook, in few triangles', () => {
        for (const g of [sedge(false), sedge(true)]) {
            g.computeBoundingBox();
            const { min, max } = g.boundingBox!;
            expect(min.y).toBe(0); expect(max.y).toBeGreaterThan(0.4); expect(max.y).toBeLessThan(0.46);
            for (const wide of [max.x - min.x, max.z - min.z]) { expect(wide).toBeGreaterThan(0.45); expect(wide).toBeLessThan(0.65); }
            expect(g.index!.count / 3).toBeLessThan(70);
        }
    });
    it('has young spruces, stumps and a fallen trunk here and there, clear of every trunk, so few that one walks freely', () => {
        const of = (kind: string) => list.filter((g) => g.kind === kind), off = (x: number, z: number) => Math.min(...trees.map(([a, b]) => Math.hypot(a - x, b - z)));
        expect(of('young').length / trees.length).toBeGreaterThan(0.2); expect(of('young').length / trees.length).toBeLessThan(0.45);
        expect(of('stump').length).toBeGreaterThan(3); expect(of('log').length).toBeGreaterThan(0); expect(of('log').length).toBeLessThan(trees.length * 0.06);
        for (const g of [...of('young'), ...of('stump')]) expect(off(g.x, g.z)).toBeGreaterThan(2.2);
        for (const g of of('log')) for (const [x, z] of logAlong(g)) { expect(off(x, z)).toBeGreaterThan(0.95); expect(x > t.bounds.minX && x < t.bounds.maxX && z > t.bounds.minZ && z < t.bounds.maxZ).toBe(true); }
    });
    it('has its young spruces in thickets, and most trees have none by them', () => {
        const young = list.filter((g) => g.kind === 'young'), round = young.map((g) => young.filter((o) => o !== g && Math.hypot(o.x - g.x, o.z - g.z) < 6).length);
        expect(round.filter((n) => n >= 2).length / young.length).toBeGreaterThan(0.6);
        expect(trees.filter(([x, z]) => !young.some((g) => Math.hypot(g.x - x, g.z - z) < 6)).length / trees.length).toBeGreaterThan(0.4);
    });
    it('has only its fallen trunks solid, low enough to step over', () => {
        const solid = logColliders(list, () => 10), logs = list.filter((g) => g.kind === 'log');
        expect(solid.length).toBe(logs.length * 5 * 5);
        for (let k = 0; k < solid.length; k += 5) expect(solid[k + 1]! + solid[k + 4]! - 10).toBeLessThan(STEP_HEIGHT);
    });
    it('hides hardly any mushroom', () => {
        const shrooms = shroomsOf(t, '2026-09-10'), low = list.filter((g) => isWood(t, g.x, g.z));
        expect(shrooms.length).toBeGreaterThan(20);
        const hidden = shrooms.filter((m) => low.some((g) => Math.hypot(g.x - m.x, g.z - m.z) < 0.7)).length;
        expect(hidden / shrooms.length, `${hidden} of ${shrooms.length}`).toBeLessThan(0.1);
    });
});

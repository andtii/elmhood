import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { inRing } from '@elmhood/protocol';
import { placeTrees, TRUNK } from '../world/nature/placement.ts';
import { shroomsOf } from './patches.ts';
import { KINDS } from './season.ts';

/** Forests near town: east, north-west and further east. */
const FORESTS: [number, number][] = [[690, 165], [-225, -640], [975, -40]];

const root = `${process.cwd()}/../../town/tiles`;
const tile = (id: string) => JSON.parse(readFileSync(`${root}/${id}/tile.gen.json`, 'utf8')) as GenTile;
const idOf = (x: number, z: number) => { const tx = Math.floor(x / 250), ty = Math.floor(-z / 250); return `${tx < 0 ? '-' : '+'}${Math.abs(tx)}_${ty < 0 ? '-' : '+'}${Math.abs(ty)}`; };

describe('mushrooms: where they grow', () => {
    const forest = tile('+2_-1');
    it('fills a forest tile in September, by the right trees, clear of trunks, houses and water', () => {
        const all = shroomsOf(forest, '2026-09-10');
        expect(all.length).toBeGreaterThan(30);
        expect(new Set(all.map((s) => s.id)).size).toBe(all.length);
        const trees = placeTrees(forest);
        for (const s of all) {
            expect(idOf(s.x, s.z)).toBe('+2_-1');
            for (const tr of trees) expect(Math.hypot(tr.x - s.x, tr.z - s.z), s.id).toBeGreaterThan(TRUNK[tr.sp].r * tr.s);
            for (const b of forest.buildings) expect(inRing(b.footprint as [number, number][], s.x, s.z), s.id).toBe(false);
            for (const a of forest.areas) if (a.kind === 'water') expect(inRing(a.ring as [number, number][], s.x, s.z), s.id).toBe(false);
            // by a tree it grows by, within 5 m
            expect(trees.some((tr) => KINDS[s.kind].under.includes(tr.sp) && Math.hypot(tr.x - s.x, tr.z - s.z) < 5), s.id).toBe(true);
        }
        expect(new Set(all.map((s) => s.kind)).size).toBeGreaterThan(1);
    });
    it('is the same for everyone today, and new tomorrow; nothing out of season, nothing in the town centre', () => {
        expect(shroomsOf(forest, '2026-09-10')).toEqual(shroomsOf(forest, '2026-09-10'));
        expect(shroomsOf(forest, '2026-09-11')).not.toEqual(shroomsOf(forest, '2026-09-10'));
        expect(shroomsOf(forest, '2027-03-01')).toEqual([]);
        expect(shroomsOf(forest, '2026-12-19').every((s) => s.kind === 'trattkantarell')).toBe(true);
        expect(shroomsOf(tile('+0_+0'), '2026-09-10')).toEqual([]);
    });
    it('has mushrooms in the forests near town, in high season and in December', () => {
        for (const [x, z] of FORESTS) {
            const t = tile(idOf(x, z));
            for (const [d, least] of [['2026-09-10', 10], ['2026-12-19', 4]] as const) {
                const near = shroomsOf(t, d).filter((s) => Math.hypot(s.x - x, s.z - z) < 150);
                expect(near.length, `${x},${z} ${d}`).toBeGreaterThanOrEqual(least);
            }
        }
    });
});

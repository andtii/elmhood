// Rabbits: deterministic, on lawns around the station, never hopping through a house.
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GenTile } from '@elmhood/town-kit';
import { makeRabbits } from './rabbits.ts';
import { wallCrossings } from './houses.ts';

const TILES = resolve(process.cwd(), '../../town/tiles') + '/';
const load = (id: string) => JSON.parse(readFileSync(`${TILES}${id}/tile.gen.json`, 'utf8')) as GenTile;
const centre = ['-1_-1', '-1_+0', '+0_-1', '+0_+0', '+1_+0', '+0_+1', '-1_+1', '+1_-1', '+1_+1'].filter((id) => readdirSync(TILES).includes(id));

describe('rabbits', () => {
    it('live around the station, the same on every client', () => {
        const found = centre.filter((id) => makeRabbits(load(id)).length > 0);
        expect(found.length).toBeGreaterThanOrEqual(4);
        const t = load(found[0]);
        expect(JSON.stringify(makeRabbits(t))).toBe(JSON.stringify(makeRabbits(t)));
    });

    it('are small groups, young ones smaller, and never hop through a wall', () => {
        let walks = 0, crossings = 0;
        for (const id of centre) {
            const t = load(id);
            const hs = makeRabbits(t);
            for (const h of hs) {
                expect(h.members.length).toBeGreaterThanOrEqual(1);
                expect(h.members.length).toBeLessThanOrEqual(6);
                for (const m of h.members) if (m.young) expect(m.scale!).toBeLessThan(0.8);
            }
            const w = wallCrossings(t, hs.map((h) => h.spots));
            walks += w.walks; crossings += w.crossings;
        }
        expect(walks).toBeGreaterThan(0);
        expect(crossings).toBe(0);
    });
});

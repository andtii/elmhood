// Gardens and the streets' own things (shelters, stands, signs, parked cars) keep out of each other, all over the town.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { refineBuildings, type GenTile } from '@elmhood/town-kit';
import { planGardens } from './gardens/plan.ts';
import { distToLine } from './nature/clearings.ts';
import { siteOf } from './site.ts';
import { clearBays, standingIn } from './standing.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');

describe('gardens beside the streets', () => {
    it('no hedge or garden thing stands in a shelter, a stand, a sign or a parked car', () => {
        const bad: string[] = [];
        let looked = 0;
        for (const id of readdirSync(TILES)) {
            const f = `${TILES}/${id}/streets.gen.json`;
            if (!existsSync(f)) continue;
            const s = JSON.parse(readFileSync(f, 'utf8')), points = standingIn(s);
            // (planning a tile's gardens takes a while: the tiles where something could meet)
            if (!s.things?.length && !s.bays?.some((r: { id: string }) => r.id.startsWith('garage'))) continue;
            const raw = JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;
            const t = { ...raw, buildings: refineBuildings(raw.buildings) };
            const gardens = planGardens(t, undefined, siteOf(t, points));
            clearBays(gardens, s);
            for (const g of gardens) for (const p of points) {
                looked++;
                for (const x of g.things) if (x.kind !== 'mailbox' && Math.hypot(x.x - p[0], x.z - p[1]) < (x.kind === 'car' ? 2.5 : 0.8)) bad.push(`${id} ${g.id} ${x.kind} at ${p}`);
                for (const h of g.fences) if (distToLine(p, h.pts) < 0.3) bad.push(`${id} ${g.id} ${h.kind} at ${p}`);
            }
        }
        expect(looked).toBeGreaterThan(1000);
        expect(bad).toEqual([]);
    }, 60_000);
});

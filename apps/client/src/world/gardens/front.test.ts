// Before the houses nobody has seen stand as many trees and bushes as before those seen, where there is a garden to stand in.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildingFacade, frontDoor, houseLook, isHouse, refineBuildings, type GenTile } from '@elmhood/town-kit';
import { frontPlants } from './front.ts';
import { planGardens } from './plan.ts';
import { siteOf } from '../site.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { distToLine } from '../nature/clearings.ts';

const tile = (id: string) => { const t = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/tiles', id, 'tile.gen.json'), 'utf8')) as GenTile; return { ...t, buildings: refineBuildings(t.buildings) }; };

describe('what grows before a house', () => {
    it('is as much as before those seen, the same every time', () => {
        const all = Array.from({ length: 3000 }, (_, i) => frontPlants(`w${i * 7919}`)), share = (f: (l: (typeof all)[0]) => boolean) => all.filter(f).length / all.length;
        expect(share((l) => l.length > 0)).toBeCloseTo(177 / 194, 1);
        expect(share((l) => l.some((p) => p.kind !== 'bush' && p.kind !== 'thuja'))).toBeGreaterThan(0.5);
        expect(all.flat().length / all.length).toBeCloseTo(2.4, 0);
        for (const l of all) for (const p of l) expect(p.high > 0.8 && p.high <= 13).toBe(true);
        expect(frontPlants('w1409241344')).toEqual(frontPlants('w1409241344'));
    });
    it('stands before most of those with room for it, out of the path and the drive and off the walls', () => {
        let homes = 0, green = 0;
        const bad: string[] = [];
        for (const id of ['-4_+2', '+5_+2', '-6_+0', '+4_+10', '-7_-7']) {
            const t = tile(id), site = siteOf(t);
            for (const g of planGardens(t, () => false, site)) {
                const b = t.buildings.find((o) => o.id === g.id), f = b && isHouse(b) && buildingFacade(b, { ...site.door(b), style: houseLook(b).style }), d = f && frontDoor(b!, f);
                if (!d) continue;
                const before = g.things.filter((x) => (x.kind === 'tree' || x.kind === 'bush' || x.kind === 'thuja') && (x.x - d.x) * d.nx + (x.z - d.z) * d.nz > 0.2);
                // (a house right by the street has no garden before it)
                if ([1, 2, 3].every((u) => inRing(g.plot, d.x + d.nx * u - d.nz * 2, d.z + d.nz * u + d.nx * 2))) { homes++; if (before.length) green++; }
                for (const x of before) if (site.inHouse(x.x, x.z) || g.strips.some((s) => distToLine([x.x, x.z], [s.a, s.b]) < s.w / 2)) bad.push(`${g.id} ${x.kind}`);
            }
        }
        expect(homes).toBeGreaterThan(80);
        expect(green / homes).toBeGreaterThan(0.75);
        expect(bad).toEqual([]);
    });
});

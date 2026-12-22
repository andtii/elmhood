// Gardens and the streets' own things (shelters, stands, signs, parked cars) keep out of each other, all over the town.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { refineBuildings, type GenTile } from '@elmhood/town-kit';
import { carsAt, garagesOf } from './gardens/garageDrives.ts';
import { planGardens } from './gardens/plan.ts';
import { distToLine } from './nature/clearings.ts';
import { siteOf } from './site.ts';
import { clearBays, standingIn } from './standing.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');

describe('gardens beside the streets', () => {
    it('no hedge or garden thing stands in a shelter, a stand, a sign or a parked car, and no car on a lawn', () => {
        const bad: string[] = [];
        let looked = 0, before = 0;
        for (const id of readdirSync(TILES)) {
            const f = `${TILES}/${id}/streets.gen.json`;
            if (!existsSync(f)) continue;
            const s = JSON.parse(readFileSync(f, 'utf8')), stand = standingIn(s);
            // (planning a tile's gardens takes a while: the tiles where something could meet)
            if (!s.things?.length && !s.bays?.some((r: { id: string }) => r.id.startsWith('garage'))) continue;
            const raw = JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;
            const t = { ...raw, buildings: refineBuildings(raw.buildings) };
            const site = siteOf(t, stand), gardens = planGardens(t, undefined, site, garagesOf(s)), cars = carsAt(t, s, gardens, site), strips = gardens.flatMap((g) => g.strips);
            clearBays(gardens, s, cars);
            // a car before a garage has a drive under it, all the way to the street, or stands where all is paved
            for (const [x, z, a] of cars.flatMap((r) => r.at)) {
                before++;
                const on = (u: number) => strips.some((q) => q.kind === 'drive' && !q.open && distToLine([x + Math.sin(a) * u, z + Math.cos(a) * u], [q.a, q.b]) < q.w / 2);
                if (![-2, 0, 2].every(on) && !site.onPaving(x, z)) bad.push(`${id}: a car on the grass at ${x}, ${z}`);
            }
            const points = [...stand, ...cars.flatMap((r) => r.at.map((p): [number, number] => [p[0], p[1]]))];
            for (const g of gardens) for (const p of points) {
                looked++;
                for (const x of g.things) if (x.kind !== 'mailbox' && Math.hypot(x.x - p[0], x.z - p[1]) < (x.kind === 'car' ? 2.5 : 0.8)) bad.push(`${id} ${g.id} ${x.kind} at ${p}`);
                for (const h of g.fences) if (distToLine(p, h.pts) < 0.3) bad.push(`${id} ${g.id} ${h.kind} at ${p}`);
            }
        }
        expect(looked).toBeGreaterThan(1000);
        expect(before).toBeGreaterThan(100);
        expect(bad).toEqual([]);
    }, 60_000);
});

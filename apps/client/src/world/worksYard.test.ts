// The works nobody has made by hand: what stands in their yards stands clear, and their walls have doors.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { FacadeStyle, LocalFrame, MeshBuilder, addBuilding, buildingFacade, facadeStyle, gatesOf, refineBuildings, type GenTile } from '@elmhood/town-kit';
import { drawYards, worksYards } from './worksYard.ts';
import { siteOf } from './site.ts';

const ROOT = resolve(process.cwd(), '../../town/tiles');
const tile = (id: string) => { const t = JSON.parse(readFileSync(`${ROOT}/${id}/tile.gen.json`, 'utf8')) as GenTile; return { ...t, buildings: refineBuildings(t.buildings) }; };
const hand = (id: string) => (b: string) => existsSync(`${ROOT}/${id}/buildings/${b}`);
const IDS = ['-2_-3', '-2_-4', '+0_-8', '-1_+2', '-1_-5'], HALF = { container: [3, 1.2], pallets: [0.6, 0.4], goods: [0.6, 0.4], skip: [2.3, 1.05], trailer: [6.8, 1.25] } as const;

describe('works', () => {
    it('have things in their yards, off the houses, the roads, the parking and the gates', () => {
        const bad: string[] = [];
        let n = 0;
        for (const id of IDS) {
            const t = tile(id), site = siteOf(t), things = worksYards(t, hand(id), site);
            expect(worksYards(t, hand(id), site)).toEqual(things);
            n += things.length;
            const gates = t.buildings.filter((b) => !hand(id)(b.id) && facadeStyle(b) === FacadeStyle.Industrial && b.area >= 250).flatMap((b) => { const how = site.door(b), f = buildingFacade(b, how); return f ? gatesOf(b, f, how) : []; });
            for (const it of things) {
                const f = new LocalFrame(it.x, it.z, it.angle, 0), [hl, hw] = HALF[it.kind];
                for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]] as const) {
                    const [x, , z] = f.P(u * hl, v * hw, 0);
                    if (site.inHouse(x, z) || site.onRoad(x, z, 0.3) || site.onArea(x, z, /^(parking|grass|forest|water)$/)) bad.push(`${id} ${it.kind} at ${x.toFixed(1)},${z.toFixed(1)}`);
                }
                for (const g of gates) { const dx = it.x - g.x, dz = it.z - g.z, out = dx * g.nx + dz * g.nz; if (out > 0 && out < g.deep * 0.7 && Math.abs(dx * g.nz - dz * g.nx) < g.wide * 0.73) bad.push(`${id} ${it.kind} before a gate`); }
            }
        }
        expect(bad).toEqual([]);
        expect(n).toBeGreaterThan(40);
    });
    it('are none on a tile without such land', () => {
        const t = tile('-4_+2');
        expect(worksYards(t, () => false, siteOf(t))).toEqual([]);
    });
    it('cost little, walls and yards together, and are solid', () => {
        for (const id of IDS) {
            const t = tile(id), site = siteOf(t), m = new MeshBuilder(), solid = new MeshBuilder(), things = worksYards(t, hand(id), site);
            drawYards(things, m, solid, () => 0);
            expect(solid.triangles > 0).toBe(things.length > 0);
            expect(m.triangles).toBeLessThan(9000);
            for (const b of t.buildings) if (!hand(id)(b.id) && facadeStyle(b) === FacadeStyle.Industrial) {
                const w = new MeshBuilder(), how = site.door(b);
                addBuilding(w, b, { ...how, details: { solid: new MeshBuilder(), site: how } });
                expect(w.triangles).toBeLessThan(6000);
            }
        }
    });
});

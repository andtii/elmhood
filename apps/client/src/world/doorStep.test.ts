// What is at the homes' front doors (town-kit's door-step.ts): a mat on the landing, and the number the map has for the house, few triangles.
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { FacadeStyle, MeshBuilder, buildingFacade, doorStep, isHouse, numberIn, outOfDoor, placeOpenings, plainStyle, stairDoors } from '@elmhood/town-kit';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { edgeDist } from '../../../../packages/protocol/src/segment.ts';
import { siteOf } from './site.ts';

const ROOT = resolve(process.cwd(), '../..');

describe('at the front doors', () => {
    it('a number is the address\' own, and none is made up', () => {
        expect(['Eriksgatan 29', 'Skånevägen 1B', 'Källargatan 4 a', 'Växjövägen 326'].map(numberIn)).toEqual(['29', '1B', '4A', '326']);
        expect([undefined, 'Ekvägen', 'Eriksgatan 25A,25B', 'Bäckgatan 17-13', 'Kunskapsgatan 5k'].map(numberIn)).toEqual([null, null, null, null, null]);
    });
    it('a mat lies on the landing, never without one, and all of it is close to the wall', () => {
        const bad: string[] = [];
        let homes = 0, mats = 0, numbers = 0;
        for (const id of ['+0_+2', '+2_+1', '+1_+3', '-6_-5']) {
            const { t, hand } = loadedTile(ROOT, id)!, site = siteOf(t);
            for (const b of t.buildings) {
                if (hand.has(b.id)) continue;
                const s = site.door(b), m = new MeshBuilder(), bare = new MeshBuilder(), f = buildingFacade(b, s);
                doorStep(m, b, s, s);
                doorStep(bare, { ...b, address: undefined }, s, s);
                doorStep(bare, b, s, s, () => true);   // (a shop's own front: nothing)
                if (!isHouse(b)) { if (m.triangles && plainStyle(f!.style) !== FacadeStyle.Apartments) bad.push(`${b.id} is no home`); continue; }
                homes++;
                if (bare.triangles) mats++;
                if (m.triangles > bare.triangles) { numbers++; if (!numberIn(b.address)) bad.push(`${b.id} has a number`); }
                if (bare.triangles && outOfDoor(b, f!, s)?.[0]?.y == null) bad.push(`${b.id}: a mat and no landing`);
                expect(m.triangles).toBeLessThan(70);
                const { position: p } = m.geometry().attributes;
                for (let i = 0; i < (p?.count ?? 0); i++) if (edgeDist(b.footprint, p!.getX(i), p!.getZ(i)) > 0.75) { bad.push(`${b.id}: out from the wall`); break; }
            }
        }
        expect(bad).toEqual([]);
        expect(mats).toBeGreaterThan(homes * 0.5);
        expect(numbers).toBeGreaterThan(10);
    });
    it('flats have an entry phone by each stairwell door, clear of the openings that were seen, and a number only where there is no doubt whose it is', () => {
        const bad: string[] = [];
        let doors = 0, phones = 0;
        for (const id of ['+0_+2', '+0_-3', '+1_+1', '+1_-1', '+3_+1']) {
            const { t, hand } = loadedTile(ROOT, id)!, site = siteOf(t);
            for (const b of t.buildings) {
                const s = site.door(b), f = hand.has(b.id) ? null : buildingFacade(b, s);
                if (!f || plainStyle(f.style) !== FacadeStyle.Apartments) continue;
                const at = stairDoors(b, f, s), m = new MeshBuilder(), plain = new MeshBuilder();
                doorStep(m, b, s, s);
                doorStep(plain, { ...b, address: undefined }, s, s);
                doors += at.length;
                expect(m.triangles).toBeLessThan(at.length * 60 + 60);
                if (m.triangles > plain.triangles && (at.length !== 1 || !numberIn(b.address))) bad.push(`${b.id}: a number`);
                const { position: p } = m.geometry().attributes, placed = placeOpenings(new MeshBuilder(), b), near = new Set<number>();
                for (let i = 0; i < (p?.count ?? 0); i++) {
                    const x = p!.getX(i), y = p!.getY(i) - b.base, z = p!.getZ(i), d = at.findIndex((q) => Math.hypot(q.x - x, q.z - z) < 1.9);
                    if (d < 0) { bad.push(`${b.id}: by no door`); break; }
                    if (y < at[d]!.y + 0.5) continue;
                    near.add(d);
                    if (placed.some((q) => { const [ox, , oz] = q.wall.w.at(q.a, 0); return Math.hypot(ox - x, oz - z) < q.o.w / 2 && y > q.y && y < q.y + q.o.h; })) { bad.push(`${b.id}: before an opening`); break; }
                }
                phones += near.size;
            }
        }
        expect(bad).toEqual([]);
        expect(doors).toBeGreaterThan(10);
        expect(phones).toBeGreaterThan(doors * 0.8);
    });
});

// The lamps by the doors: at a wall, clear of windows and of each other, and few triangles.
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { FacadeStyle, MeshBuilder, buildingFacade, doorLamps, gatesOf, isHouse, placeOpenings, plainStyle } from '@elmhood/town-kit';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { edgeDist } from '../../../../packages/protocol/src/segment.ts';
import { siteOf } from './site.ts';

const ROOT = resolve(process.cwd(), '../..');

describe('the lamps by the doors', () => {
    it('hang on the wall by a door, clear of the openings that were seen', () => {
        const bad: string[] = [];
        let homes = 0, lit = 0;
        for (const id of ['+0_+0', '+2_+0', '-7_-6', '+3_+4', '-3_-3', '+1_-4', '-2_-4']) {
            const { t, hand } = loadedTile(ROOT, id)!, site = siteOf(t);
            for (const b of t.buildings) {
                if (hand.has(b.id)) continue;
                const m = new MeshBuilder(), at = doorLamps(m, b, site.door(b), site.door(b));
                if (isHouse(b)) homes++;
                lit += at.length;
                expect(m.triangles).toBeLessThan(at.length > 1 ? 12 * at.length + 1 : 25);
                for (const [x, y, z] of at) {
                    const off = edgeDist(b.footprint, x, z);
                    if (off > 0.7) bad.push(`${id} ${b.id}: ${off.toFixed(1)} m from the wall`);
                    if (y > b.base + b.height) bad.push(`${id} ${b.id}: over the eaves`);
                    for (const p of placeOpenings(new MeshBuilder(), b)) {
                        const [px, , pz] = p.wall.w.at(p.a, 0), v = y - b.base;
                        if (Math.hypot(px - x, pz - z) < p.o.w / 2 + 0.05 && v > p.y && v < p.y + p.o.h && p.wall.w.n[0] * (x - px) + p.wall.w.n[2] * (z - pz) > 0.1) bad.push(`${id} ${b.id}: before a ${p.o.kind ?? 'window'}`);
                    }
                }
            }
        }
        expect(bad).toEqual([]);
        expect(homes).toBeGreaterThan(60);
        expect(lit).toBeGreaterThan(homes * 0.45);
    });
    it('are the same on every page', () => {
        const { t } = loadedTile(ROOT, '-3_-3')!, site = siteOf(t), all = () => t.buildings.flatMap((b) => doorLamps(new MeshBuilder(), b, site.door(b), site.door(b)));
        expect(all()).toEqual(all());
    });
    it('shine over the gates and steel doors of a works, each at one of them, no two in one place', () => {
        let works = 0, lit = 0;
        for (const id of ['+0_+2', '-2_-5', '+0_-8']) {
            const { t, hand } = loadedTile(ROOT, id)!, site = siteOf(t);
            for (const b of t.buildings) {
                const s = site.door(b), f = hand.has(b.id) ? null : buildingFacade(b, s);
                if (!f || plainStyle(f.style) !== FacadeStyle.Industrial) continue;
                const m = new MeshBuilder(), at = doorLamps(m, b, s, s), ways = gatesOf(b, f, s);
                works++; lit += at.length;
                expect(m.triangles).toBe(0);   // (their fittings are drawn with the gates)
                expect(at.length).toBeLessThanOrEqual(ways.length);
                expect(new Set(at.map((p) => p.map((v) => v.toFixed(1)).join())).size, b.id).toBe(at.length);
                for (const [x, y, z] of at) {
                    expect(y).toBeGreaterThan(b.base + 2); expect(y).toBeLessThan(b.base + b.height + 0.3);
                    expect(Math.min(...ways.map((w) => Math.hypot(w.x - x, w.z - z))), b.id).toBeLessThan(0.8);
                }
            }
        }
        expect(works).toBeGreaterThan(5);
        expect(lit).toBeGreaterThan(works * 2);
    });
});

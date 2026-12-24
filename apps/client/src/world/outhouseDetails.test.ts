// What ends the roofs of garages and sheds: over the walls and near them, never into a neighbour, and few triangles.
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { FacadeStyle, MeshBuilder, buildingFacade, doorLamps, doorRamp, outhouseDetails, plainStyle, walled } from '@elmhood/town-kit';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { outsideDist } from '../../../../packages/protocol/src/segment.ts';
import { siteOf } from './site.ts';

const ROOT = resolve(process.cwd(), '../..');

describe('the roof edges and gutters of garages and sheds', () => {
    it('hold to their own walls and clear of the houses beside them', () => {
        const bad: string[] = [];
        let flat = 0, edged = 0, gabled = 0, guttered = 0;
        for (const id of ['+2_+0', '-7_-6', '-4_-2', '+1_-3', '-5_-4', '-3_+2']) {
            const { t, hand } = loadedTile(ROOT, id)!, site = siteOf(t);
            for (const b of t.buildings) {
                if (hand.has(b.id) || !walled(b)) continue;
                const s = site.door(b), f = buildingFacade(b, s), style = f && plainStyle(f.style), m = new MeshBuilder();
                outhouseDetails(m, b, { ...s, groundAt: undefined });   // (without the ground no ramp: what is at the roof alone)
                if (style !== FacadeStyle.Garage && style !== FacadeStyle.Shed) { expect(m.triangles, b.id).toBe(0); continue; }
                if (b.roof.shape === 'flat') { flat++; if (m.triangles) edged++; } else { gabled++; if (m.triangles > 16) guttered++; }
                expect(m.triangles, b.id).toBeLessThanOrEqual(b.roof.shape === 'flat' ? b.footprint.length * 6 : 60);
                if (!m.triangles) continue;
                const p = m.geometry().getAttribute('position');
                for (let i = 0; i < p.count; i++) {
                    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), off = outsideDist(b.footprint, x, z);
                    // (a corner's edge stands out both ways)
                    if (off > (b.roof.shape === 'flat' ? 0.25 : 0.5)) bad.push(`${id} ${b.id}: ${off.toFixed(2)} m from its walls`);
                    if (y > b.base + b.height + Math.max(0.1, b.roof.height)) bad.push(`${id} ${b.id}: over its roof`);
                }
            }
        }
        expect(bad).toEqual([]);
        expect(edged).toBeGreaterThan(flat * 0.9);
        expect(guttered).toBeGreaterThan(gabled * 0.35);
    });
    it('are not on carports, open roofs, trolley shelters or barns, and no lamp hangs there', () => {
        const seen: Record<string, number> = {}, bad: string[] = [];
        for (const id of ['+1_-4', '+1_-3', '-7_-6', '+5_+0', '+6_+4', '+4_-2']) {
            const { t, hand } = loadedTile(ROOT, id)!, site = siteOf(t);
            for (const b of t.buildings) {
                if (hand.has(b.id) || !/^(carport|roof|trolleys|barn)$/.test(b.kind)) continue;
                const m = new MeshBuilder(), s = site.door(b);
                outhouseDetails(m, b, s);
                if (doorLamps(m, b, s, s).length || m.triangles) bad.push(`${id} ${b.id} ${b.kind}`);
                seen[b.kind] = (seen[b.kind] ?? 0) + 1;
            }
        }
        expect(bad).toEqual([]);
        expect(seen.carport).toBeGreaterThan(20); expect(seen.roof).toBeGreaterThan(2); expect(seen.trolleys).toBeGreaterThan(4);
    });
    it('leave out the wall another house stands against, and go round the other corners', () => {
        const ring: [number, number][] = [[0, 0], [4, 0], [4, 6], [0, 6]], b = { id: 'w1', kind: 'garage', footprint: ring, area: 24, base: 0, height: 2.4, levels: 1, rect: 1, heightSource: 'default', roof: { shape: 'flat', height: 0 }, obb: { cx: 2, cz: 3, len: 6, wid: 4, angle: Math.PI / 2 } } as unknown as Parameters<typeof outhouseDetails>[1];
        const box = (against?: (x: number, z: number) => boolean) => { const m = new MeshBuilder(); outhouseDetails(m, b, { against }); const n = m.triangles, g = m.geometry(); g.computeBoundingBox(); return { n, ...g.boundingBox! }; };
        const free = box(), by = box((x) => x > 4);
        expect(free.n).toBe(24); expect(by.n).toBe(18);
        expect([free.min.x, free.max.x, free.min.z, free.max.z].map((v) => +v.toFixed(2))).toEqual([-0.16, 4.16, -0.16, 6.16]);
        expect(by.max.x).toBeCloseTo(4, 2);
    });
    it('lead up from the ground to a door that lies over it, and are left out where it doesn\'t', () => {
        const ring: [number, number][] = [[0, 0], [4, 0], [4, 6], [0, 6]], b = { id: 'w1', kind: 'garage', footprint: ring, area: 24, base: 10, height: 2.4, levels: 1, rect: 1, heightSource: 'default', roof: { shape: 'flat', height: 0 }, obb: { cx: 2, cz: 3, len: 6, wid: 4, angle: Math.PI / 2 } } as unknown as Parameters<typeof outhouseDetails>[1];
        const at = (ground: (x: number, z: number) => number) => { const o = { doorEdge: 0, groundAt: ground }; return doorRamp(b, buildingFacade(b, o)!, o, new MeshBuilder()); };
        expect(at(() => 10)).toBeNull(); expect(at(() => 8)).toBeNull();
        const r = at(() => 9.6)!, falls = at((_, z) => 9.7 + 0.05 * Math.min(0, z))!;
        expect(r.g).toBeCloseTo(-0.4); expect(r.out).toBeCloseTo(0.3 + 0.4 / 0.33, 2); expect(r.half).toBeLessThan(2);
        expect(falls.g).toBeLessThan(-0.33);   // (its foot is where the ground is farther down)
    });
});

import { describe, expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { ROOTS_OUT, ROOTS_UP } from '../world/nature/trunkLine.ts';
import { newScare, newSquirrelPose, ON_AT, onBark, scared, squirrelPose, squirrelsOf, treeAt, type Squirrel, type Tree } from './squirrels.ts';

const tile = (id: string, more: Partial<GenTile> = {}) => ({ id, tx: 0, ty: 0, bounds: { minX: 0, maxX: 250, minZ: 0, maxZ: 250 }, buildings: [], areas: [], roads: [], trees: [], ...more }) as unknown as GenTile;
const trees: Tree[] = Array.from({ length: 16 }, (_, i) => ({ x: 60 + (i % 4) * 11 + (i % 3), z: 60 + Math.floor(i / 4) * 12, r: 0.25 }));
const all = Array.from({ length: 60 }, (_, i) => squirrelsOf(tile(`t${i}`), trees)).flat();

describe('squirrels', () => {
    it('live in about every other tile with trees, the same every time, and nowhere without', () => {
        expect(all.length).toBeGreaterThan(25); expect(all.length).toBeLessThan(75);
        expect(Array.from({ length: 60 }, (_, i) => squirrelsOf(tile(`t${i}`), trees)).flat()).toEqual(all);
        expect(squirrelsOf(tile('t1'), trees.slice(0, 2))).toEqual([]);
        for (const s of all) for (let k = -5; k < 20; k++) expect(treeAt(s, k)).not.toBe(treeAt(s, k + 1));
    });
    it('never cross a street or go through a house', () => {
        const road = { kind: 'residential', width: 5, pts: [[0, 78], [250, 78]] }, house = { footprint: [[70, 0], [74, 0], [74, 250], [70, 250]] };
        for (let i = 0; i < 40; i++) {
            for (const s of squirrelsOf(tile(`t${i}`, { roads: [road] } as never), trees)) expect(new Set(s.trees.map((t) => t.z > 78)).size).toBe(1);
            for (const s of squirrelsOf(tile(`t${i}`, { buildings: [house] } as never), trees)) expect(new Set(s.trees.map((t) => t.x > 72)).size).toBe(1);
        }
    });
    it('keep off car parks, and live in no tree on one', () => {
        const ring = [[79, 50], [120, 50], [120, 120], [79, 120]];
        for (let i = 0; i < 40; i++) for (const s of squirrelsOf(tile(`t${i}`, { areas: [{ id: 'p', kind: 'parking', ring }] } as never), trees)) for (const t of s.trees) expect(t.x).toBeLessThan(79 - 1.8);
    });
    it('go without a jump, never into a trunk, up it and down again, and sit on the grass', () => {
        for (const s of all.slice(0, 12)) {
            const a = newSquirrelPose(), b = newSquirrelPose();
            let high = 0, sat = 0;
            for (let t = 9000; t < 9200; t += 0.05) {
                squirrelPose(s, t, a); squirrelPose(s, t + 0.05, b);
                expect(Math.hypot(a.x - b.x, a.z - b.z, a.h - b.h)).toBeLessThan(0.55);
                for (const w of s.trees) expect(Math.hypot(a.x - w.x, a.z - w.z)).toBeGreaterThan(w.r * 0.9);
                high = Math.max(high, a.h); if (a.sit > 0.9) { sat++; expect(a.h).toBe(0); }
            }
            expect(high).toBeGreaterThan(1.9); expect(sat).toBeGreaterThan(100);
        }
    });
    it('leap on to a trunk and off it over its roots, which reach out less and less up to where it lands', () => {
        const r = 0.3, line = [[-0.1, 0, 0, r], [1.7, -0.04, 0.03, 0.22], [3.5, -0.09, 0.07, 0.16]] as const, t: Tree = { x: 5, z: 5, r, foot: r * ROOTS_OUT, line, top: 3.2 }, o = newSquirrelPose();
        for (const up of [1, -1]) for (let h = 0; h < 3.2; h += 0.02) {
            onBark(t, 0.7, h, up, o);
            const out = Math.hypot(o.x - 5, o.z - 5), wide = ROOTS_OUT - 1, root = o.h > ROOTS_UP ? 0 : r * (1 + wide * (o.h > 0.24 ? 0.42 * (ROOTS_UP - o.h) / (ROOTS_UP - 0.24) : 1 - 0.58 * Math.max(0, o.h - 0.05) / 0.19));
            expect(out, `${h.toFixed(2)} m up`).toBeGreaterThan(root);
            expect(o.rear).toBe(Math.min(1, h / ON_AT));
        }
        expect(o.h).toBeGreaterThan(3); expect(Math.hypot(o.x - 5, o.z - 5)).toBeLessThan(0.3);
    });
    it('are off up the far side of a tree when somebody comes, and home again when they have gone', () => {
        const s = all[0] as Squirrel, o = newSquirrelPose(), c = newScare(), was = newSquirrelPose();
        let t = 9000;
        while (squirrelPose(s, t, o).sit < 1) t += 0.1;
        const px = o.x + 2, pz = o.z;
        let x = o.x, z = o.z, h = 0;
        const step = (x1: number, z1: number) => { t += 0.03; squirrelPose(s, t, o); const other = scared(s, c, 0.03, x1, z1, o); expect(Math.hypot(o.x - x, o.z - z, o.h - h)).toBeLessThan(0.45); x = o.x; z = o.z; h = o.h; return other; };
        for (let i = 0; i < 200; i++) step(px, pz);
        const tree = s.trees[c.tree]!;
        expect(h).toBeGreaterThan(3);
        // (the trunk is between them)
        expect((x - tree.x) * (px - tree.x) + (z - tree.z) * (pz - tree.z)).toBeLessThan(0);
        let other = true;
        for (let i = 0; i < 4000 && other; i++) other = step(px + 60, pz);
        expect(other).toBe(false);
        expect(Math.hypot(squirrelPose(s, t, was).x - x, was.z - z)).toBeLessThan(0.45);
    });
});

// No bicycle stands in a wall: neither in a stand, wherever the map has it, nor where one gets off it.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import RAPIER from '@dimforge/rapier3d-compat';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { sim } from '../physics/loop.ts';
import type { StreetData } from '../world/ground/streetPaint.ts';
import { movedAside, standsClear } from './aside.ts';
import { leftAt } from './headway.ts';
import { slotsIn, standsOf } from './slots.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');
const read = <T>(f: string) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as T : undefined);

describe('a bicycle stand', () => {
    it('has all its places clear of walls, fences, hedges and houses, in every tile, and is never far from where the map has it', () => {
        const bad: string[] = []; let n = 0;
        for (const id of readdirSync(TILES)) {
            const t = read<GenTile>(`${TILES}/${id}/tile.gen.json`);
            if (!t) continue;
            const streets = read<StreetData>(`${TILES}/${id}/streets.gen.json`);
            const mapped = [...t.props.filter((p) => p.kind === 'bicycle_parking').map((p) => p.p), ...(streets?.things ?? []).filter((q) => q.k === 'rack').map((q) => q.p)];
            standsOf(t, streets).forEach((s, i) => {
                n++;
                if (!s.slots.every((b) => standsClear(t, b.x, b.z, s.a))) bad.push(`${id} ${s.x},${s.z}`);
                expect(Math.hypot(s.x - mapped[i]![0], s.z - mapped[i]![1])).toBeLessThan(1.6);
            });
        }
        expect(n).toBeGreaterThan(50);
        expect(bad).toEqual([]);
    });
    it('goes back from a wall no more than it takes, and stays where it stands free', () => {
        const wall = (z: number) => ({ buildings: [], barriers: [{ id: 'w', kind: 'wall', h: 1.1, pts: [[-5, z], [5, z]] as XZ[] }] }) as unknown as GenTile;
        const by = movedAside(wall(0.6), [0, 0], 0, slotsIn);
        expect(by[0]).toBeCloseTo(0); expect(by[1]).toBeLessThan(-0.5); expect(by[1]).toBeGreaterThan(-0.8);
        expect(movedAside(wall(3), [0, 0], 0, slotsIn)).toEqual([0, 0]);
    });
});

describe('a bicycle one gets off', () => {
    const before = sim.world;
    beforeAll(async () => {
        await RAPIER.init();
        const w = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
        // a wall across the way north, its near side at z = -0.5
        w.createCollider(RAPIER.ColliderDesc.cuboid(6, 1, 0.1).setTranslation(0, 1, -0.6));
        w.step(); sim.world = w as never;
    });
    afterAll(() => { sim.world = before; });
    it('stands with its front wheel before the wall one rode up to, not in it', () => {
        const at = leftAt(0, 0, 0, 0);          // facing north (-z)
        expect(at.z).toBeGreaterThan(0.35); expect(at.x).toBeCloseTo(0.55);
        const slant = leftAt(0, 0, 0.3, 0.8);   // at a slant
        expect(slant.z - Math.cos(0.8) * 0.85).toBeGreaterThan(-0.5);
    });
    it('stands beside us where nothing is in the way', () => {
        const at = leftAt(0, 0, 5, 0);
        expect(at.x).toBeCloseTo(0.55); expect(at.z).toBeCloseTo(5);
    });
});

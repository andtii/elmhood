// A tile.tsx's `topAt`: the generated pavement where there is one, else the terrain, against the
// physics the game loads for the station's tile (+0_+0), the map's benches and signs on its pavements.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import RAPIER from '@dimforge/rapier3d-compat';
import type { GenTile } from '@elmhood/town-kit';
import { sim } from '../../physics/loop.ts';
import type { StreetData } from './streetPaint.ts';
import { registerTerrain, sampleGrid, unregisterTerrain } from '../terrain.ts';
import { workTile, type TileWork } from '../tileWork.ts';
import { topAtOf } from './topAt.ts';

const ROOT = resolve(process.cwd(), '../..'), ID = '+0_+0';
let t: GenTile, w: TileWork;
const heightAt = (x: number, z: number) => sampleGrid(t.terrain[0], x, z);

beforeAll(async () => {
    await RAPIER.init();
    const dir = `${ROOT}/town/tiles/${ID}`, s = `${dir}/streets.gen.json`;
    t = JSON.parse(readFileSync(`${dir}/tile.gen.json`, 'utf8')) as GenTile;
    const streets = existsSync(s) ? JSON.parse(readFileSync(s, 'utf8')) as StreetData : undefined;
    w = workTile({ tile: t, streets, hand: t.buildings.map((b) => b.id), shops: [], gardens: false });
    registerTerrain(t);
}, 120_000);
afterAll(() => { sim.world = null; unregisterTerrain(ID); });

/** The tile's props standing well up on a pavement (not those on its edge: a crossing's sign at the kerb), and those on the terrain. */
const on = () => t.props.flatMap((p, i) => (w.tops.props[i]! > heightAt(p.p[0], p.p[1]) + 0.1 ? [{ x: p.p[0], z: p.p[1], top: w.tops.props[i]! }] : []));
const off = () => t.props.filter((_, i) => !Number.isFinite(w.tops.props[i]));

describe("a tile.tsx's topAt", () => {
    it('is the terrain while the physics has no ground there', () => {
        sim.world = null;
        const p = on()[0]!;
        expect(topAtOf(heightAt)(p.x, p.z)).toBe(heightAt(p.x, p.z));
    });
    it("is the pavement's top where the tile's ground has one, and the terrain elsewhere", () => {
        const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
        for (const c of w.colliders) world.createCollider(RAPIER.ColliderDesc.trimesh(c.vertices, c.indices));
        world.step();
        sim.world = world;
        const topAt = topAtOf(heightAt), paved = on(), bare = off();
        expect(paved.length).toBeGreaterThan(5);
        for (const p of paved) {
            expect(topAt(p.x, p.z)).toBeCloseTo(p.top, 2);
            expect(p.top - heightAt(p.x, p.z)).toBeGreaterThan(0.1);   // (heightAt alone would sink it)
        }
        expect(bare.length).toBeGreaterThan(5);
        for (const p of bare) expect(Math.abs(topAt(p.p[0], p.p[1]) - heightAt(p.p[0], p.p[1]))).toBeLessThan(0.05);
    });
});

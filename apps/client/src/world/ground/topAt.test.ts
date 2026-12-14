// A tile.tsx's `topAt`: the generated pavement where there is one, else the terrain, against the
// physics the game loads for the station's tile (+0_+0), the map's benches and signs on its
// pavements; never another thing standing there (ground/groundRay.ts).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import RAPIER from '@dimforge/rapier3d-compat';
import type { GenTile } from '@elmhood/town-kit';
import { sim } from '../../physics/loop.ts';
import type { StreetData } from './streetPaint.ts';
import { registerTerrain, sampleGrid, unregisterTerrain } from '../terrain.ts';
import { workTile, type TileWork } from '../tileWork.ts';
import { groundColliders } from './groundRay.ts';
import { standOn } from './standOn.ts';
import { topAtOf } from './topAt.ts';

const ROOT = resolve(process.cwd(), '../..'), ID = '+0_+0';
let t: GenTile, w: TileWork, world: RAPIER.World;
const heightAt = (x: number, z: number) => sampleGrid(t.terrain[0], x, z);

/** The tile's colliders made as madeTiles.ts makes them, its ground counted; their handles. */
function mount(): number[] {
    return w.colliders.map((c, i) => {
        const h = world.createCollider(RAPIER.ColliderDesc.trimesh(c.vertices, c.indices)).handle;
        if (i < w.groundPieces) groundColliders.add(h);
        return h;
    });
}
function unmount(handles: number[]) {
    for (const h of handles) { groundColliders.delete(h); world.removeCollider(world.getCollider(h)!, false); }
}

beforeAll(async () => {
    await RAPIER.init();
    const dir = `${ROOT}/town/tiles/${ID}`, s = `${dir}/streets.gen.json`;
    t = JSON.parse(readFileSync(`${dir}/tile.gen.json`, 'utf8')) as GenTile;
    const streets = existsSync(s) ? JSON.parse(readFileSync(s, 'utf8')) as StreetData : undefined;
    w = workTile({ tile: t, streets, hand: t.buildings.map((b) => b.id), shops: [], gardens: false });
    registerTerrain(t);
    world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
}, 120_000);
afterAll(() => { sim.world = null; unregisterTerrain(ID); groundColliders.clear(); });

/** The tile's props standing well up on a pavement (not those on its edge: a crossing's sign at the kerb), and those on the terrain. */
const on = () => t.props.flatMap((p, i) => (w.tops.props[i]! > heightAt(p.p[0], p.p[1]) + 0.1 ? [{ x: p.p[0], z: p.p[1], top: w.tops.props[i]! }] : []));
const off = () => t.props.filter((_, i) => !Number.isFinite(w.tops.props[i]));
/** A box standing on the pavement at (x, z), `h` high: a bench's seat, a planter. */
const box = (x: number, top: number, z: number, h: number) => world.createCollider(RAPIER.ColliderDesc.cuboid(0.4, h / 2, 0.4).setTranslation(x, top + h / 2, z)).handle;

describe("a tile.tsx's topAt", () => {
    it('is the terrain while the physics has no ground there', () => {
        sim.world = null;
        const p = on()[0]!;
        expect(topAtOf(heightAt)(p.x, p.z)).toBe(heightAt(p.x, p.z));
    });
    it("is the pavement's top where the tile's ground has one, and the terrain elsewhere", () => {
        const handles = mount();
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
        unmount(handles);
    });
    it('is never the top of something standing there: a bench (above the 0.5 m it looks) or a low planter', () => {
        const handles = mount();
        const p = on()[0]!, q = on()[1]!;
        const bench = box(p.x, p.top, p.z, 0.45), planter = box(q.x, q.top, q.z, 0.25);
        world.step();
        sim.world = world;
        const topAt = topAtOf(heightAt);
        expect(topAt(p.x, p.z)).toBeCloseTo(p.top, 2);   // not sunk to the terrain under the bench
        expect(topAt(q.x, q.z)).toBeCloseTo(q.top, 2);   // not lifted onto the planter
        expect(standOn(p.x, p.z)!.y).toBeCloseTo(p.top, 2);
        expect(standOn(q.x, q.z)!.y).toBeCloseTo(q.top, 2);
        for (const h of [bench, planter]) world.removeCollider(world.getCollider(h)!, false);
        unmount(handles);
    });
    it('after its tile is taken down and made again: the new ground, and nothing of the old', () => {
        const old = mount();
        unmount(old);
        expect(groundColliders.size).toBe(0);
        const fresh = mount();
        world.step();
        sim.world = world;
        const p = on()[0]!;
        expect(topAtOf(heightAt)(p.x, p.z)).toBeCloseTo(p.top, 2);
        unmount(fresh);
        world.step();
        expect(topAtOf(heightAt)(p.x, p.z)).toBe(heightAt(p.x, p.z));   // gone with its tile
    });
});

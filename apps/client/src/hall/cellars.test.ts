// @vitest-environment happy-dom
// Down to the cellar and up again: nowhere on the way may the rule for whoever is under a hall's
// floor (Halls.tsx, trappedUnder) take one for that and put them out on the street.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import RAPIER from '@dimforge/rapier3d-compat';
import { LocalFrame, MeshBuilder, type GenTile } from '@elmhood/town-kit';
import { cutTerrainCollider } from '../world/ground/shape.ts';
import { sampleGrid } from '../world/terrain.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { hallsByTile } from './found.ts';
import { floorBelow, trappedUnder } from './geom.ts';
import { Labels } from '../minigolf/labels.ts';
import { buildRoom } from '../minigolf/room.ts';
import type { Hall } from './types.ts';
import { course } from '../../../../town/tiles/+4_+0/minigolf.ts';
import { CELLAR_FLOOR, FLOOR, STAIRS, VF, pubCollider } from '../../../../town/tiles/+1_+1/buildings/w552878075/pub.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';

const TILES = resolve(process.cwd(), '../../town/tiles');
const load = (id: string) => JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;

/** The halls that have another one within a storey and a half over them, with the points over the lower one's floor. */
function cellars(list: Hall[]) {
    const out: { low: Hall; high: Hall; at: [number, number][] }[] = [];
    for (const low of list) for (const high of list) {
        if (low.floorY >= high.floorY || high.floorY - low.floorY > 5) continue;
        const xs = low.floor.map((p) => p[0]), zs = low.floor.map((p) => p[1]), at: [number, number][] = [];
        for (let x = Math.min(...xs); x < Math.max(...xs); x += 1) for (let z = Math.min(...zs); z < Math.max(...zs); z += 1)
            if (inRing(low.floor, x, z) && inRing(high.floor, x, z)) at.push([x, z]);
        if (at.length) out.push({ low, high, at });
    }
    return out;
}

describe('a cellar under a hall', () => {
    const found = [...hallsByTile].filter(([id]) => existsSync(`${TILES}/${id}/tile.gen.json`)).flatMap(([id, halls]) => {
        const t = load(id), list = halls(t);
        return cellars(list).map((c) => ({ ...c, t, list }));
    });
    it('is there in the town', () => expect(found.map((c) => c.low.id)).toContain('two-guys-kallaren'));
    for (const { low, high, at, t, list } of found) it(`${low.id}: at every height up to ${high.id} one is where one should be`, () => {
        const bad = new Set<string>();
        for (const [x, z] of at) {
            const ground = sampleGrid(t.terrain[0], x, z);
            for (let y = low.floorY; y <= high.floorY + 0.5; y += 0.01) if (trappedUnder(list, x, y, z, ground)) bad.add((y - high.floorY).toFixed(2));
        }
        expect([...bad]).toEqual([]);
    });
});

describe('the stairs at Two Guys', () => {
    const t = load('+1_+1'), g = t.buildings.find((b) => b.id === 'w552878075')!, f = LocalFrame.of(g);
    const list = hallsByTile.get('+1_+1')!(t), [room, cellar] = list as [Hall, Hall];
    let world: RAPIER.World;
    beforeAll(async () => {
        await RAPIER.init();
        world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
        // the house, and the ground with the stairwell left out of it, as the tile has them
        const q = t.terrain[0], n = q.n, pos = new Float32Array(n * n * 3), idx: number[] = [];
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pos.set([q.origin[0] + i * q.step, q.heights[j * n + i]!, q.origin[1] + j * q.step], (j * n + i) * 3);
        for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + n + 1, a + 1, a, a + n, a + n + 1); }
        for (const c of [pubCollider(g), cutTerrainCollider(pos, idx, room.cuts ?? [])]) world.createCollider(RAPIER.ColliderDesc.trimesh(c.vertices, c.indices));
        world.step();
    }, 60000);
    afterAll(() => world.free());

    /** Walks from the street (or the cellar) the length of the stairs at `speed`: where it ended, above the
     *  base, and where on the way, between any two ticks, the rule would have put it out. */
    function walk(speed: number, down: boolean, u: number, hz = 60, jump = false) {
        world.timestep = 1 / hz;
        const p = new PlayerBody(RAPIER, world), dir = f.N(0, down ? -1 : 1, 0), put: string[] = [];
        const [x, y, z] = down ? f.P(u, VF + 0.3, FLOOR) : f.P(u, STAIRS.v0 - 1.5, CELLAR_FLOOR);
        p.place(x, y + 0.1, z);
        const length = down ? VF + 0.3 - STAIRS.v0 + 1 : STAIRS.v1 - STAIRS.v0 + 1.9;
        for (let i = 0, gone = 0; gone < length && i < 20 * hz; i++) {
            world.step();
            p.step(1 / hz, { x: dir[0] * speed, z: dir[2] * speed, jump: jump && i % hz === 0 });
            for (const k of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
                const c = p.prev.clone().lerp(p.curr, k);
                if (trappedUnder(list, c.x, c.y, c.z, sampleGrid(t.terrain[0], c.x, c.z))) put.push((c.y - g.base - FLOOR).toFixed(2));
            }
            gone = (p.curr.x - x) * dir[0] + (p.curr.z - z) * dir[2];
        }
        const end = p.curr.y - g.base;
        p.dispose();
        return { end, put };
    }

    const mid = (STAIRS.u0 + STAIRS.u1) / 2;
    for (const [what, speed, jump] of [['slowly', 0.8, false], ['walking', 3, false], ['running', 7, false], ['jumping', 3, true], ['running and jumping', 7, true]] as const) {
        for (const u of [mid - 0.3, mid, mid + 0.3]) it(`${what}, ${(u - STAIRS.u0).toFixed(1)} m from the wall: down and up, and never out on the street`, () => {
            const down = walk(speed, true, u, 60, jump), up = walk(speed, false, u, 60, jump);
            expect([down.put, up.put]).toEqual([[], []]);
            expect(down.end).toBeLessThan(CELLAR_FLOOR + 1.2);
            expect(up.end).toBeGreaterThan(FLOOR - 0.1);
            if (!jump) { expect(down.end).toBeCloseTo(CELLAR_FLOOR, 0); expect(up.end).toBeCloseTo(FLOOR, 0); }
            expect(cellar.floorY).toBeCloseTo(g.base + CELLAR_FLOOR);
        });
    }
});

describe('a room deep under the ground (#1235)', () => {
    let world: RAPIER.World;
    beforeAll(async () => { await RAPIER.init(); world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); });
    afterAll(() => world.free());

    it('in no room of the town is anybody taken for fallen through the ground, wherever they stand or jump', () => {
        const p = new PlayerBody(RAPIER, world), put: string[] = [];
        let deep = 0;
        for (const [id, halls] of hallsByTile) {
            if (!existsSync(`${TILES}/${id}/tile.gen.json`)) continue;
            const t = load(id), list = halls(t);
            for (const h of list) {
                const xs = h.floor.map((q) => q[0]), zs = h.floor.map((q) => q[1]);
                for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.5) {
                    if (!inRing(h.floor, x, z)) continue;
                    const ground = sampleGrid(t.terrain[0], x, z);
                    if (ground - h.floorY > 6) deep++;
                    for (const up of [0, 1]) {
                        p.place(x, h.floorY + up, z);
                        const c = p.collider.translation(), y = c.y;
                        p.rescue(floorBelow(list, c.x, c.y, c.z, ground));
                        if (p.collider.translation().y !== y) put.push(`${h.id} ${x.toFixed(1)},${z.toFixed(1)}`);
                    }
                }
            }
        }
        p.dispose();
        expect(deep).toBeGreaterThan(100);   // the bangolf's back rows: there is something to test
        expect(put).toEqual([]);
    }, 30000);

    it('whoever falls out of it all the same comes back into it, and whoever falls through the ground beside it onto the ground', () => {
        const t = load('+4_+0'), list = hallsByTile.get('+4_+0')!(t), h = list.find((q) => q.id === 'bangolf')!;
        const x = (h.floor[0]![0] + h.floor[2]![0]) / 2, z = (h.floor[0]![1] + h.floor[2]![1]) / 2;
        expect(floorBelow(list, x, h.floorY - 7, z, 144)).toBe(h.floorY);
        expect(floorBelow(list, x, h.ceilingY + 0.5, z, 144)).toBe(144);
        expect(floorBelow(list, x + 60, h.floorY - 7, z, 144)).toBe(144);
        expect(floorBelow(list, x, h.floorY, z, null)).toBeNull();
    });

    it('running up and down every metre of the bangolf cellar one is still in it', () => {
        const t = load('+4_+0'), list = hallsByTile.get('+4_+0')!(t), c = course(t), r = c.room!, f = new LocalFrame(r.cx, r.cz, r.angle, r.floorY);
        const solid = new MeshBuilder();
        buildRoom(new MeshBuilder(), solid, c, new Labels());
        const mesh = solid.trimesh();
        const col = world.createCollider(RAPIER.ColliderDesc.trimesh(mesh.vertices, mesh.indices));
        world.timestep = 1 / 60;
        world.step();
        const p = new PlayerBody(RAPIER, world), out: string[] = [];
        for (const across of [false, true]) for (let a = (across ? r.v0 : r.u0) + 0.5; a < (across ? r.v1 : r.u1); a += 1) {
            const long = across ? r.u1 - r.u0 : r.v1 - r.v0, [x, y, z] = across ? f.P(r.u0 + 0.5, a, 0) : f.P(a, r.v0 + 0.5, 0), dir = across ? f.N(1, 0, 0) : f.N(0, 1, 0);
            p.place(x, y + 0.1, z);
            for (let i = 0; i < (long / 7) * 60; i++) {
                p.step(1 / 60, { x: dir[0] * 7, z: dir[2] * 7, jump: i % 90 === 0 });
                const q = p.collider.translation(), ground = sampleGrid(t.terrain[0], q.x, q.z);
                p.rescue(floorBelow(list, q.x, q.y, q.z, ground));
                if (p.curr.y < r.floorY - 0.1 || p.curr.y > r.ceilingY || trappedUnder(list, p.curr.x, p.curr.y, p.curr.z, ground)) { out.push(`${across ? 'v' : 'u'} ${a}: ${p.curr.x.toFixed(1)},${p.curr.z.toFixed(1)}`); break; }
            }
        }
        p.dispose(); world.removeCollider(col, false);
        expect(out).toEqual([]);
    }, 30000);
});

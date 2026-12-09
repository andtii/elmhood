// Tree trunks are solid: sizes from the placement, a player never gets inside a trunk, a ball
// bounces off a thin one, and a whole real forest tile becomes one collider.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import RAPIER from '@dimforge/rapier3d-compat';
import type { GenTile } from '@elmhood/town-kit';
import { PlayerBody, RADIUS } from './playerBody.ts';
import { createProp, addProp, removeProp, afterStep } from './props/registry.ts';
import { trunkTrimesh, SIDES, TRUNK_TRIANGLES } from './trunks.ts';
import { placeTrees, trunkColliders, TRUNK, MIN_TRUNK_R, type TreeInst } from '../world/nature/placement.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });

function flatWorld() {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.timestep = DT;
    world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0)); // top at y = 0
    return world;
}
/** The trunks as the game adds them (one trimesh, like every static collider of a tile). */
function addTrunks(world: RAPIER.World, trunks: Float32Array) {
    const m = trunkTrimesh(trunks);
    return world.createCollider(RAPIER.ColliderDesc.trimesh(m.vertices, m.indices));
}

const tree = (sp: TreeInst['sp'], x: number, z: number, s = 1): TreeInst =>
    ({ sp, x, y: -0.1, z, yaw: 0, s, sy: s, hsl: [0, 0, 0] });

const TILES = resolve(process.cwd(), '../../town/tiles') + '/';
const realTile = (id: string) => JSON.parse(readFileSync(`${TILES}${id}/tile.gen.json`, 'utf8')) as GenTile;

describe('trunk sizes', () => {
    it('scale with the tree and never go below the sapling minimum', () => {
        const c = trunkColliders([tree('linden', 1, 2, 1), tree('linden', 5, 6, 2), tree('birch', 0, 0, 0.35)]);
        expect(c.length).toBe(15);
        expect([c[0], c[2]]).toEqual([1, 2]);
        expect(c[3]).toBeCloseTo(TRUNK.linden.r);
        expect(c[8]).toBeCloseTo(TRUNK.linden.r * 2);
        expect(c[9]).toBeGreaterThan(c[4] * 1.9);       // twice as tall
        expect(c[13]).toBeCloseTo(MIN_TRUNK_R, 6);      // 0.19 x 0.35 is under the minimum
        expect(c[1]).toBeLessThan(0);                   // starts in the ground, no gap underneath
        for (let i = 0; i < c.length; i += 5) expect(c[i + 1] + c[i + 4]).toBeGreaterThan(2.4); // above a jump
    });

    it('every tree of a real forest tile gets one, deterministically', () => {
        const t = realTile('+4_+6');
        const a = trunkColliders(placeTrees(t)), b = trunkColliders(placeTrees(t));
        expect(a.length).toBe(t.trees.length * 5);
        expect(t.trees.length).toBeGreaterThan(1000);
        expect(Array.from(a)).toEqual(Array.from(b));
        for (let i = 0; i < a.length; i += 5) {
            expect(a[i + 3]).toBeGreaterThanOrEqual(MIN_TRUNK_R);
            expect(a[i + 3]).toBeLessThan(1);
        }
    });
});

describe('trunk colliders', () => {
    it('are closed prisms whose flat sides touch the radius', () => {
        const m = trunkTrimesh(new Float32Array([10, -0.2, 20, 0.5, 4, 0, 0, 0, 0.2, 3]));
        expect(m.vertices.length).toBe(2 * SIDES * 2 * 3);
        expect(m.indices.length).toBe(2 * TRUNK_TRIANGLES * 3);
        for (let i = 0; i < SIDES * 2; i++) {
            const d = Math.hypot(m.vertices[i * 3] - 10, m.vertices[i * 3 + 2] - 20);
            expect(d).toBeGreaterThanOrEqual(0.5 / Math.cos(Math.PI / SIDES) - 1e-6); // flat sides on the radius
            expect([-0.2, 3.8]).toContain(+m.vertices[i * 3 + 1].toFixed(4));
        }
        // the first trunk's walls face away from its axis, its top faces up
        for (let k = 0; k < TRUNK_TRIANGLES; k++) {
            const [a, b, c] = [0, 1, 2].map((j) => m.indices[k * 3 + j]).map((i) => [m.vertices[i * 3], m.vertices[i * 3 + 1], m.vertices[i * 3 + 2]]);
            const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
            const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
            if (k < SIDES * 2) {
                const out = [(a[0] + b[0] + c[0]) / 3 - 10, 0, (a[2] + b[2] + c[2]) / 3 - 20];
                expect(n[0] * out[0] + n[2] * out[2]).toBeGreaterThan(0);
            } else expect(n[1]).toBeGreaterThan(0);
        }
        // the second trunk's indices point at its own vertices
        for (let k = TRUNK_TRIANGLES * 3; k < m.indices.length; k++) expect(m.indices[k]).toBeGreaterThanOrEqual(SIDES * 2);
    });

    it('a running player never gets inside the bark (head on, or glancing past)', () => {
        for (const z of [0, 0.2, -0.45]) {
            const world = flatWorld();
            const trunks = trunkColliders([tree('linden', 5, 0)]);
            addTrunks(world, trunks);
            const p = new PlayerBody(RAPIER, world);
            p.place(0, 0, z);
            const r = trunks[3];
            let closest = Infinity;
            for (let i = 0; i < 120; i++) {
                world.step();
                p.step(DT, { x: 6, z: 0, jump: false });
                closest = Math.min(closest, Math.hypot(p.curr.x - 5, p.curr.z));
            }
            expect(closest).toBeGreaterThan(r + RADIUS - 0.03);
            expect(closest).toBeLessThan(r + RADIUS + 0.15); // it did touch
        }
    });

    it('a walking player stops dead against a wide spruce', () => {
        const world = flatWorld();
        addTrunks(world, trunkColliders([tree('spruce', 5, 0, 1.2)]));
        const p = new PlayerBody(RAPIER, world);
        p.place(0, 0, 0);
        for (let i = 0; i < 180; i++) { world.step(); p.step(DT, { x: 1.4, z: 0, jump: false }); }
        expect(p.curr.x).toBeLessThan(5 - TRUNK.spruce.r * 1.2 - RADIUS + 0.05);
        expect(Math.abs(p.curr.z)).toBeLessThan(0.3);
    });

    it('a ball kicked hard at a thin birch bounces back instead of passing through', () => {
        for (const speed of [12, 25, 40]) {
            const world = flatWorld();
            addTrunks(world, trunkColliders([tree('birch', 6, 0, 0.5)]));
            world.step();
            const prop = createProp(RAPIER, world, { id: 1, kind: 'ball', x: 0, z: 0, yaw: 0 }, 0, '+0_+0');
            addProp(prop);
            prop.body.wakeUp();
            prop.kickedAt = 0; // kicked: not put back to sleep as a fresh spawn
            prop.body.setLinvel({ x: speed, y: 0, z: 0 }, true);
            let maxX = 0, minVx = 0;
            for (let i = 0; i < 60; i++) {
                world.step();
                afterStep(prop, DT);
                maxX = Math.max(maxX, prop.body.translation().x);
                minVx = Math.min(minVx, prop.body.linvel().x);
            }
            expect(maxX, `${speed} m/s`).toBeLessThan(6);
            expect(minVx, `${speed} m/s`).toBeLessThan(-1); // bounced back
            removeProp(prop);
        }
    });

    it('a wheelie bin pushed into a trunk stops at it', () => {
        const world = flatWorld();
        addTrunks(world, trunkColliders([tree('maple', 3, 0)]));
        world.step();
        const prop = createProp(RAPIER, world, { id: 2, kind: 'bin', x: 0, z: 0, yaw: 0 }, 0, '+0_+0');
        addProp(prop);
        prop.body.wakeUp();
        prop.kickedAt = 0;
        prop.body.setLinvel({ x: 6, y: 0, z: 0 }, true);
        let maxX = 0;
        for (let i = 0; i < 90; i++) { world.step(); afterStep(prop, DT); maxX = Math.max(maxX, prop.body.translation().x); }
        expect(maxX).toBeLessThan(3 - TRUNK.maple.r);
        removeProp(prop);
    });
});

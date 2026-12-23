// Riding a bicycle over the railway where the streets cross it, on the towns' own solid ground: on the carriageway and on the pavement, both ways.
import { resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { tileId, tileOfWorld, wrapAngle } from '@elmhood/protocol';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import file from '../../../../town/crossings.json';
import { sim } from '../physics/loop.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { sampleGrid } from '../world/terrain.ts';
import { workTile } from '../world/tileWork.ts';
import { cycleTick } from './cycle.ts';
import { stance } from './pose.ts';
import type { Ride } from './ride.ts';
import { underOnPath } from './wheelGround.ts';

const DT = 1 / 60, FROM = 16;
beforeAll(async () => { await RAPIER.init(); });
afterAll(() => { sim.world = null; });

for (const id of ['skanevagen', 'virdavagen', 'virestadsvagen']) it(`rides over ${id} on the street and the pavement, with hardly a bump`, () => {
    const c = file.crossings.find((q) => q.id === id)!, { tx, ty } = tileOfWorld(c.x, c.z), l = loadedTile(resolve(process.cwd(), '../..'), tileId(tx, ty))!, [ux, uz] = c.dir as [number, number];
    const w = workTile({ tile: l.t, streets: l.streets, hand: l.t.buildings.map((b) => b.id), shops: [], gardens: false }), world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    for (const m of w.colliders.slice(0, w.groundPieces)) world.createCollider(RAPIER.ColliderDesc.trimesh(m.vertices, m.indices));
    world.step();
    sim.world = world;
    const b = new PlayerBody(RAPIER, world);
    for (const way of [1, -1]) for (const side of [-c.half - 0.8, -1.5, 1.5, c.half + 0.8]) {
        const at = (s: number) => [c.x + ux * s * way - uz * side, c.z + uz * s * way + ux * side] as const, aim = Math.atan2(-ux * way, -uz * way), [x0, z0] = at(-FROM);
        const r: Ride = { v: 0, yaw: aim, rate: 0, stuck: 0 }, fit = { y: 0, pitch: 0 };
        b.place(x0, sampleGrid(l.t.terrain[0]!, x0, z0) + 0.3, z0);
        b.cycling(true);
        let slow = 99, jolt = 0, was = NaN, rise = 0, s = -FROM;
        for (let i = 0; i < 60 * 8 && s < 9; i++) {
            world.step();
            stance(underOnPath, b.curr.x, b.curr.y, b.curr.z, r.yaw, fit);
            const dx = b.curr.x - c.x, dz = b.curr.z - c.z, off = (-uz * dx + ux * dz - side) * way;
            s = (ux * dx + uz * dz) * way;
            // back to its line when the wheel wanders
            cycleTick(r, b, { ahead: 1, aim: wrapAngle(aim + Math.max(-0.4, Math.min(0.4, off * 0.3))), fast: false, brake: false }, fit.pitch, DT);
            if (s > -4 && s < 6) { const up = b.curr.y - was; slow = Math.min(slow, r.v); jolt = Math.max(jolt, Math.abs(up - rise)); }
            rise = b.curr.y - was; was = b.curr.y;
        }
        const what = `way ${way}, ${side.toFixed(1)} m beside the middle`;
        expect(s, what).toBeGreaterThan(9);
        // (a hedge's corner by the pavement slows one there, never the rails)
        expect(slow, what).toBeGreaterThan(Math.abs(side) < c.half ? 7 : 2.5); expect(jolt, what).toBeLessThan(0.06);
    }
});

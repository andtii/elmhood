// A truck driven about at random over the whole track as it is built: never thrown up in the air, and out of the ring of tyres only
// by the ways out at its ends.
import { afterAll, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { sim } from '../physics/loop.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { Car, type Round } from '../taxi/car.ts';
import { inFrame, onTrack, TRACK } from './depot.ts';
import { GAP, JUMP_TOP, JUMPS, moundCorners, ringStops, tyres, WRECK, WRECKS } from './track.ts';
import { TRUCK } from './truck.ts';

afterAll(() => { sim.world = null; });

it('a truck driven anyhow stays near the ground, and within the tyres', async () => {
    await RAPIER.init();
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), C = RAPIER.ColliderDesc;
    world.createCollider(C.cuboid(400, 1, 400).setTranslation(TRACK.x, -1, TRACK.z));
    for (const j of JUMPS) world.createCollider(C.convexHull(new Float32Array(moundCorners(j).flatMap(([a, b, y]) => { const p = onTrack(a, b); return [p.x, y, p.z]; })))!);
    for (const w of WRECKS) { const p = onTrack(w.a, w.b), y = (TRACK.yaw + w.yaw) / 2; world.createCollider(C.cuboid(WRECK.halfWid, WRECK.high / 2, WRECK.halfLen).setTranslation(p.x, WRECK.high / 2, p.z).setRotation({ x: 0, y: Math.sin(y), z: 0, w: Math.cos(y) })); }
    for (const t of tyres()) world.createCollider(C.cylinder(0.4, 0.58).setTranslation(t.x, 0.4, t.z));
    world.step();
    sim.world = world;
    const b = new PlayerBody(RAPIER, world);
    let seed = 7, top = 0, through = 0, flew = 0;
    const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const round: Round = { who: [], n: 0, zebras: [], closed: null, limit: 2, pace: 1, street: false, edge: (x, z, vx, vz) => { const l = Math.hypot(vx, vz); return ringStops(x, z, vx / l, vz / l, TRUCK.halfLen); } };
    for (let n = 0; n < 40; n++) {
        const s = onTrack(-27, n % 2 ? -6 : 6), car = new Car(RAPIER, s.x, 0, s.z, TRACK.yaw, TRUCK);
        let aim = TRACK.yaw, ahead = 1, was = inFrame(car.x, car.z);
        for (let i = 0; i < 40 * 60; i++) {
            if (i % 50 === 0) { ahead = car.stuck > 0.5 ? -1 : 1; aim += (chance() - 0.5) * 2.5; }
            car.tick(b, { ahead, aim, brake: false }, round, 1 / 60);
            const f = inFrame(car.x, car.z), inside = (p: typeof f) => Math.abs(p.a) < TRACK.half && Math.abs(p.b) < TRACK.wide;
            if (inside(was) !== inside(f) && !(Math.abs(f.b) < GAP / 2 + 0.5)) through++;
            if (car.air) flew++;
            top = Math.max(top, car.y); was = f;
        }
    }
    expect(through).toBe(0);
    expect(top).toBeLessThan(JUMP_TOP + 1);
    // (and yet it flies)
    expect(flew).toBeGreaterThan(60);
}, 60000);

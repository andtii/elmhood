// The whole game against a real Rapier world: the tower's own collider (tile +2_-1's) on flat
// ground, the player at the door, up the lift, the gear from the rack, a run off the edge, the
// flight and the landing. Same order as the game: the world steps, then the player moves.
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { MeshBuilder } from '@elmhood/town-kit';
import { towerSolid } from '../../../../town/tiles/+2_-1/landmark.ts';
import { PlayerBody } from '../physics/playerBody.ts';
import { Pilot } from './pilot.ts';
import { LIFT } from './lift.ts';
import { ARRIVE, DOOR, ROOF_Y, TOWER } from './site.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });

function towerWorld() {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    // the ground, level with the door's sill, and the tower
    world.createCollider(RAPIER.ColliderDesc.cuboid(800, 1, 800).setTranslation(TOWER.x, DOOR.y - 1, TOWER.z));
    const m = new MeshBuilder();
    towerSolid(m);
    const t = m.trimesh();
    world.createCollider(RAPIER.ColliderDesc.trimesh(t.vertices, t.indices));
    return world;
}

/** Ticks like Player.tsx does: busy, the pilot moves the body; else the motor walks, the way `yaw` faces. */
function run(world: RAPIER.World, b: PlayerBody, pilot: Pilot, seconds: number, yaw: () => number, ahead = 0, until?: () => boolean) {
    for (let t = 0; t < seconds; t += DT) {
        world.step();
        const y = yaw();
        if (pilot.busy) pilot.tick(b, { ahead: 0, aim: pilot.flight?.yaw ?? y, pull: false }, DT);
        else {
            b.step(DT, { x: -Math.sin(y) * ahead, z: -Math.cos(y) * ahead, jump: false });
            pilot.walked(b, y);
        }
        if (until?.()) return t;
    }
    return -1;
}

describe('a jump from Vattentornet', () => {
    it('goes up in the lift, takes a parachute, runs off the roof and floats down far away', () => {
        const world = towerWorld(), b = new PlayerBody(RAPIER, world), pilot = new Pilot(RAPIER, world);
        let facing = DOOR.yaw;
        pilot.onPlaced = (y) => { facing = y; };
        b.place(DOOR.x, DOOR.y, DOOR.z);
        run(world, b, pilot, 0.5, () => facing);
        expect(pilot.promptAt(b, true)).toBe('up');
        expect(pilot.promptAt(b, false)).toBe('');           // not from a bicycle, nor in a game
        pilot.press(b, true);
        expect(pilot.ride?.up).toBe(true);
        run(world, b, pilot, LIFT.time + 0.5, () => facing);
        expect(pilot.ride).toBe(null);
        expect(b.curr.y).toBeCloseTo(ROOF_Y, 0);
        expect(Math.hypot(b.curr.x - ARRIVE.x, b.curr.z - ARRIVE.z)).toBeLessThan(0.3);
        expect(facing).toBe(ARRIVE.yaw);
        expect(pilot.keepsPosition(b)).toBe(false);          // a reload doesn't start on the roof

        // the rack: a parachute, wings, none, a parachute again
        expect(pilot.promptAt(b, true)).toBe('chute');
        pilot.press(b, true);
        expect(pilot.gear).toBe('chute');
        expect(pilot.promptAt(b, true)).toBe('wings');

        // walking about on the roof (and so jumping on it) doesn't open it
        run(world, b, pilot, 0.5, () => facing);
        expect(pilot.flight).toBe(null);

        // turn round and run out over the edge
        facing = ARRIVE.yaw + Math.PI;
        const took = run(world, b, pilot, 4, () => facing, 7, () => !!pilot.flight);
        expect(took).toBeGreaterThan(0);
        expect(pilot.anim()).toBe('fly');
        const from = { x: b.curr.x, z: b.curr.z };
        const landed = run(world, b, pilot, 60, () => facing, 0, () => !pilot.busy);
        expect(landed).toBeGreaterThan(15);
        expect(pilot.gear).toBe('');                          // spent
        expect(b.curr.y).toBeCloseTo(DOOR.y, 0);
        expect(Math.hypot(b.curr.x - from.x, b.curr.z - from.z)).toBeGreaterThan(200);
        // and walks on from there
        run(world, b, pilot, 1, () => facing);
        expect(b.motor.grounded).toBe(true);
    });

    it('on wings, flies off and lands on its belly running on a little', () => {
        const world = towerWorld(), b = new PlayerBody(RAPIER, world), pilot = new Pilot(RAPIER, world);
        b.place(ARRIVE.x, ARRIVE.y, ARRIVE.z);
        run(world, b, pilot, 0.3, () => ARRIVE.yaw);
        pilot.press(b, true); pilot.press(b, true);
        expect(pilot.gear).toBe('wings');
        run(world, b, pilot, 4, () => ARRIVE.yaw + Math.PI, 7, () => !!pilot.flight);
        expect(pilot.anim()).toBe('wings');
        const from = { x: b.curr.x, z: b.curr.z };
        expect(run(world, b, pilot, 60, () => ARRIVE.yaw + Math.PI, 0, () => !pilot.busy)).toBeGreaterThan(0);
        expect(Math.hypot(b.curr.x - from.x, b.curr.z - from.z)).toBeGreaterThan(250);
        expect(b.impact).toBeGreaterThan(0);
    });

    it('comes down in the lift with the gear hung back, and stops when told to', () => {
        const world = towerWorld(), b = new PlayerBody(RAPIER, world), pilot = new Pilot(RAPIER, world);
        b.place(ARRIVE.x, ARRIVE.y, ARRIVE.z);
        run(world, b, pilot, 0.3, () => 0);
        pilot.press(b, true);
        expect(pilot.gear).toBe('chute');
        pilot.stop();
        expect(pilot.gear).toBe('');
    });
});

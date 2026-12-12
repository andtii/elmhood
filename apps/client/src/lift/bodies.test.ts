// A lift against a real Rapier world and the real player body, in the game's tick order
// (physics/loop.ts): the lift steps and its car moves (pre), the world steps, the player moves.
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { PlayerBody } from '../physics/playerBody.ts';
import { LiftBodies } from './bodies.ts';
import { newLift, stepLift, type LiftState } from './machine.ts';
import { doorPlane } from './geom.ts';
import type { Lift } from './types.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });

// facing +z: the bottom door opens to -z (the platform), the top one to +z (the bridge deck)
const TOP = 6.6;
const LIFT: Lift = {
    id: 't', x: 0, z: 0, front: [0, 1], width: 1.4, depth: 1.6, height: 2.3, doorWidth: 1, doorHeight: 2.1,
    stops: [{ y: 0, side: -1, name: 'Perrong' }, { y: TOP, side: 1, name: 'Bron' }],
};

function scene() {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    const plane = doorPlane(LIFT);
    // the platform (top at y 0) south of the shaft, the deck (top at TOP) north of it, nothing in the shaft
    world.createCollider(RAPIER.ColliderDesc.cuboid(10, 1, 5).setTranslation(0, -1, -plane - 5));
    world.createCollider(RAPIER.ColliderDesc.cuboid(10, 0.25, 5).setTranslation(0, TOP - 0.25, plane + 5));
    world.createCollider(RAPIER.ColliderDesc.cuboid(10, 1, 10).setTranslation(0, -3, 0));   // the pit's floor, far down
    const lift = newLift(LIFT);
    const bodies = new LiftBodies(RAPIER, world, LIFT, lift.y);
    const p = new PlayerBody(RAPIER, world);
    return { world, lift, bodies, p };
}

type S = ReturnType<typeof scene>;
/** `secs` of ticks, walking towards z `goZ` (null: standing). Returns the ticks' feet heights. */
function run(sc: S, secs: number, goZ: number | null, each?: (s: LiftState) => void) {
    const { world, lift, bodies, p } = sc;
    for (let i = 0; i < secs / DT; i++) {
        stepLift(LIFT, lift, { player: { x: p.curr.x, y: p.curr.y, z: p.curr.z }, remote: null }, DT);
        bodies.update(lift, DT);
        world.step();
        const vz = goZ == null ? 0 : Math.max(-2, Math.min(2, (goZ - p.curr.z) * 4));
        p.step(DT, { x: 0, z: Math.abs(vz) < 0.05 ? 0 : vz, jump: false });
        each?.(lift);
    }
}

/** Standing still until `done` (at most `secs`). */
function runUntil(sc: S, secs: number, done: (s: LiftState) => boolean, each?: (s: LiftState) => void) {
    for (let i = 0; i < secs / DT && !done(sc.lift); i++) run(sc, DT, null, each);
}

describe('a lift with the real player body', () => {
    it('carries a player up 6.6 m and down again, and lets them walk out at the top', () => {
        const sc = scene();
        sc.p.place(0, 0, -2.5);
        run(sc, 0.5, null);
        // the car stands at the bottom: walking up calls it, the doors open
        run(sc, 2.5, -1.6);
        expect(sc.lift.doors).toBe(1);
        // in, and stand still: it shuts and goes up with us
        run(sc, 2, 0);
        expect(Math.abs(sc.p.curr.z)).toBeLessThan(0.3);
        let worst = 0, ride = 0, xz = 0;
        const z0 = sc.p.curr.z;
        runUntil(sc, 20, (s) => s.stop === 1 && s.doors === 1, (s) => {
            if (s.phase !== 'moving') return;
            ride++;
            worst = Math.max(worst, Math.abs(sc.p.curr.y - s.y));
            xz = Math.max(xz, Math.hypot(sc.p.curr.x, sc.p.curr.z - z0));
        });
        expect(ride).toBeGreaterThan(5 / DT);              // it rode for real
        expect(worst).toBeLessThan(0.12);                  // feet stayed on the floor all the way
        expect(xz).toBeLessThan(0.1);                      // not flung about
        expect(sc.lift.stop).toBe(1);
        expect(sc.p.curr.y).toBeGreaterThan(TOP - 0.1); expect(sc.p.curr.y).toBeLessThan(TOP + 0.1);
        // out onto the deck, just as the doors start to shut: stepping in, they open again
        run(sc, 3.7, null);
        expect(sc.lift.phase).toBe('closing');
        run(sc, 3, 3);
        expect(sc.p.curr.z).toBeGreaterThan(2.5);
        expect(sc.p.curr.y).toBeGreaterThan(TOP - 0.1); expect(sc.p.curr.y).toBeLessThan(TOP + 0.1);
        // and back in, and down
        run(sc, 3, 0);
        runUntil(sc, 20, (s) => s.stop === 0 && s.doors === 1);
        expect(sc.lift.stop).toBe(0);
        expect(sc.p.curr.y).toBeGreaterThan(-0.1); expect(sc.p.curr.y).toBeLessThan(0.1);
        expect(Math.abs(sc.p.curr.z)).toBeLessThan(0.5);
    });

    it('keeps people out of the shaft while the car is away', () => {
        const sc = scene();
        sc.lift.y = TOP; sc.lift.stop = 1;               // the car stands at the top
        sc.bodies.update(sc.lift, DT);
        sc.p.place(0, 0, -2.5);
        run(sc, 0.5, null);
        // walk hard at the bottom landing door at once: it is shut, the car still on its way down
        run(sc, 1.5, 0);
        expect(sc.p.curr.z).toBeLessThan(-doorPlane(LIFT) + 0.1);
        expect(sc.p.curr.y).toBeGreaterThan(-0.1);
        // at the top, nobody walks off the deck into the shaft
        const sc2 = scene();
        sc2.p.place(0, TOP, 3);
        run(sc2, 0.5, null);
        run(sc2, 3, 0);
        expect(sc2.p.curr.z).toBeGreaterThan(doorPlane(LIFT) - 0.1);
        expect(sc2.p.curr.y).toBeGreaterThan(TOP - 0.1);
    });
});

// Picking up, carrying and throwing: the rules alone, then the hands in a real Rapier world with
// the player's body (carry it along, a wall stops it, throw it, the carrier doesn't bump it).
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { pickTarget, holdPoint, carryVelocity, slipped, throwVelocity, CARRY, THROW, type Near } from './carry.ts';
import { Hands } from './hands.ts';
import { createProp, addProp, removeProp, afterStep, props, hooks, type Prop } from './registry.ts';
import { PlayerBody } from '../playerBody.ts';
import { DEFAULT_GROUPS, HELD_GROUPS } from '../groups.ts';
import { debug } from '../debug.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });

const at = { x: 0, y: 0, z: 0 };
const near = (id: number, kind: Near['kind'], x: number, z: number, y = 0.1): Near => ({ id, kind, x, y, z });

describe('carry rules', () => {
    it('picks the nearest carriable prop in reach, preferring what is in front', () => {
        // facing north (-z) at yaw 0
        expect(pickTarget(at, 0, [near(1, 'ball', 0, -1.2), near(2, 'ball', 0, 1.0)])).toBe(1);
        expect(pickTarget(at, 0, [near(1, 'ball', 0, -1.5), near(2, 'cone', 0.3, -0.6)])).toBe(2);
        expect(pickTarget(at, 0, [near(1, 'bin', 0, -0.8)])).toBe(-1);           // pushed, not carried
        expect(pickTarget(at, 0, [near(1, 'ball', 0, -2.5)])).toBe(-1);          // out of reach
        expect(pickTarget(at, 0, [near(1, 'ball', 0, -1, 3)])).toBe(-1);         // up on a roof
        expect(pickTarget(at, 0, [near(1, 'ball', 0, 1.5)])).toBe(-1);           // behind, not close
        expect(pickTarget(at, 0, [near(1, 'ball', 0, 0.5)])).toBe(1);            // behind, at your feet
        expect(pickTarget(at, Math.PI / 2, [near(1, 'ball', -1, 0), near(2, 'ball', 0, -1)])).toBe(1); // facing west
        expect(pickTarget(at, 0, [near(1, 'ball', 0, -1)], 0)).toBe(-1);         // only list[0..n)
    });

    it('holds in front of the chest and steers there, capped', () => {
        const h = holdPoint({ x: 10, y: 2, z: 5 }, Math.PI / 2, { x: 0, y: 0, z: 0 });
        expect(h.x).toBeCloseTo(10 - CARRY.ahead);
        expect(h.y).toBeCloseTo(2 + CARRY.height);
        expect(h.z).toBeCloseTo(5);
        const v = carryVelocity({ x: 0, y: 0, z: 0 }, { x: 0.1, y: 0, z: 0 }, DT, { x: 0, y: 0, z: 0 });
        expect(v.x).toBeCloseTo(0.1 * CARRY.gain / DT);
        const far = carryVelocity({ x: 0, y: 0, z: 0 }, { x: 5, y: 5, z: 0 }, DT, { x: 0, y: 0, z: 0 });
        expect(Math.hypot(far.x, far.y, far.z)).toBeCloseTo(CARRY.maxSpeed);
        expect(slipped({ x: 0, y: 0, z: 0 }, { x: 0, y: CARRY.slip + 0.1, z: 0 })).toBe(true);
        expect(slipped({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 })).toBe(false);
    });

    it('throws along the facing, up a little more than the camera looks, plus your own speed', () => {
        const v = throwVelocity('ball', 0, 0, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
        expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(THROW.ball!);
        expect(v.z).toBeLessThan(0);                           // north
        expect(Math.atan2(v.y, -v.z)).toBeCloseTo(CARRY.lift);
        const down = throwVelocity('ball', 0, -1.4, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
        expect(down.y).toBeGreaterThan(0);                     // never straight into the ground
        const run = throwVelocity('crate', 0, 0, { x: 0, y: -3, z: -7 }, { x: 0, y: 0, z: 0 });
        expect(run.z).toBeCloseTo(-Math.cos(CARRY.lift) * THROW.crate! - 7);
        expect(run.y).toBeCloseTo(Math.sin(CARRY.lift) * THROW.crate!); // falling doesn't throw it down
    });
});

function setup(kind: Prop['kind'], x: number, z: number) {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.timestep = DT;
    world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0));
    world.step();
    const prop = createProp(RAPIER, world, { id: 7, kind, x, z, yaw: 0 }, 0, '+0_+0');
    addProp(prop);
    const p = new PlayerBody(RAPIER, world);
    p.place(0, 0, 0);
    const hands = new Hands();
    let mine = true, touched = 0, t = 0;
    hooks.touched = () => { touched++; };
    p.onTouch = () => { debug.events.carrierTouched = (debug.events.carrierTouched ?? 0) + 1; };
    const run = (ticks: number, want: { x: number; z: number }, yaw = 0, pitch = 0, busy = false) => {
        for (let i = 0; i < ticks; i++) {
            world.step();
            t += DT;
            p.step(DT, { x: want.x, z: want.z, jump: false });
            hands.tick(p.curr, p.vel, yaw, pitch, DT, t, () => mine, busy);
            if (props.has(prop.id)) afterStep(prop, DT);
        }
    };
    const done = () => { hooks.touched = null; if (props.has(prop.id)) removeProp(prop); };
    return { world, prop, p, hands, run, done, lose: () => { mine = false; }, touched: () => touched };
}

describe('hands in a real world', () => {
    it('pick up a ball in front, carry it along at chest height, and it never bumps the carrier', () => {
        const s = setup('ball', 0, -1.2);
        s.run(10, { x: 0, z: 0 });
        expect(s.hands.near).toBe(s.prop.id);
        s.hands.press();
        s.run(1, { x: 0, z: 0 });
        expect(s.hands.held).toBe(s.prop);
        expect(s.touched()).toBe(1);                                   // claimed (sync.ts)
        expect(s.prop.collider.collisionGroups()).toBe(HELD_GROUPS);
        debug.events.carrierTouched = 0;
        s.run(120, { x: 0, z: -3 });                                    // walk north 2 s
        const b = s.prop.body.translation();
        expect(b.y).toBeGreaterThan(0.85); expect(b.y).toBeLessThan(1.25);
        expect(b.z).toBeLessThan(s.p.curr.z - 0.4);                    // ahead of the player
        expect(Math.abs(b.x - s.p.curr.x)).toBeLessThan(0.2);
        expect(s.p.curr.z).toBeLessThan(-5);                            // walked freely, not blocked by it
        expect(debug.events.carrierTouched).toBe(0);
        expect(s.prop.body.isSleeping()).toBe(false);
        s.run(200, { x: 0, z: 0 });                                     // standing still for 3 s
        expect(s.hands.held).toBe(s.prop);                              // still held, not put to rest
        expect(s.prop.body.isSleeping()).toBe(false);
        s.done();
    });

    it('throw it: it flies ahead, falls, and is a normal loose body again', () => {
        const s = setup('ball', 0, -1.2);
        s.run(10, { x: 0, z: 0 });
        s.hands.press(); s.run(30, { x: 0, z: 0 });
        s.hands.press(); s.run(1, { x: 0, z: 0 });
        expect(s.hands.held).toBe(null);
        expect(s.prop.held).toBe(false);
        expect(s.prop.collider.collisionGroups()).toBe(DEFAULT_GROUPS);
        expect(s.prop.body.gravityScale()).toBe(1);
        let maxY = 0;
        for (let i = 0; i < 120; i++) { s.run(1, { x: 0, z: 0 }); maxY = Math.max(maxY, s.prop.body.translation().y); }
        expect(s.prop.body.translation().z).toBeLessThan(-8);          // thrown north, far
        expect(maxY).toBeGreaterThan(1.3);                              // in an arc
        s.run(600, { x: 0, z: 0 });
        expect(s.prop.body.translation().y).toBeLessThan(0.2);         // back on the ground
        s.done();
    });

    it('a wall stops a carried crate, and the grip slips when the player is carried off without it', () => {
        const s = setup('crate', 0, -1.2);
        s.world.createCollider(RAPIER.ColliderDesc.cuboid(5, 2, 0.1).setTranslation(0, 2, -4)); // wall across the way
        s.run(10, { x: 0, z: 0 });
        s.hands.press(); s.run(30, { x: 0, z: 0 });
        expect(s.hands.held).toBe(s.prop);
        let minZ = 0;
        for (let i = 0; i < 240; i++) { s.run(1, { x: 0, z: -2 }); minZ = Math.min(minZ, s.prop.body.translation().z); }
        expect(minZ).toBeGreaterThan(-4 + 0.1);                         // never through the wall
        expect(s.p.curr.z).toBeLessThan(-3.4);                          // walked up to the wall, through its own crate
        s.done();
        // the player is carried off without it (a respawn, a train pulling away): the grip slips
        const t = setup('crate', 0, -1.2);
        t.world.createCollider(RAPIER.ColliderDesc.cuboid(5, 2, 0.1).setTranslation(0, 2, -2.5));
        t.run(10, { x: 0, z: 0 });
        t.hands.press(); t.run(30, { x: 0, z: 0 });
        expect(t.hands.held).toBe(t.prop);
        t.p.place(0, 0, -6);                                            // on the far side of the wall
        t.run(1, { x: 0, z: 0 });
        expect(t.hands.held).toBe(null);
        expect(t.prop.held).toBe(false);
        expect(t.prop.body.translation().z).toBeGreaterThan(-2.5);     // left behind, not pulled through
        t.done();
    });

    it('lets go when someone else takes it, when flying, and when its tile unloads', () => {
        const s = setup('cone', 0.2, -1);
        s.run(10, { x: 0, z: 0 });
        s.hands.press(); s.run(5, { x: 0, z: 0 });
        expect(s.hands.held).toBe(s.prop);
        s.lose();
        s.run(1, { x: 0, z: 0 });
        expect(s.hands.held).toBe(null);
        expect(s.prop.collider.collisionGroups()).toBe(DEFAULT_GROUPS);
        s.done();
        const f = setup('cone', 0.2, -1);
        f.run(10, { x: 0, z: 0 });
        f.hands.press(); f.run(5, { x: 0, z: 0 });
        f.run(1, { x: 0, z: 0 }, 0, 0, true);
        expect(f.hands.held).toBe(null);
        f.done();
        const u = setup('cone', 0.2, -1);
        u.run(10, { x: 0, z: 0 });
        u.hands.press(); u.run(5, { x: 0, z: 0 });
        removeProp(u.prop); u.world.removeRigidBody(u.prop.body);    // its tile unloaded
        u.run(1, { x: 0, z: 0 });
        expect(u.hands.held).toBe(null);
        u.done();
    });

    // PHYS_BENCH=1: the hands' cost per tick with 9 tiles × 40 props loaded, empty (scanning) and carrying
    it.runIf(process.env.PHYS_BENCH)('cost per tick', () => {
        const s = setup('ball', 0, -1.2);
        const extra: Prop[] = [];
        for (let i = 0; i < 359; i++) {
            const q = createProp(RAPIER, s.world, { id: 100 + i, kind: (['ball', 'cone', 'crate', 'bin'] as const)[i % 4], x: (i % 19) * 3 + 10, z: Math.floor(i / 19) * 3 + 10, yaw: 0 }, 0, '+0_+0');
            addProp(q); extra.push(q);
        }
        const h = new Hands(), far = { x: 30, y: 0, z: 30 }, vel = { x: 0, y: 0, z: 0 };
        const N = 20000;
        let t0 = performance.now();
        for (let i = 0; i < N; i++) h.tick(far, vel, 0, 0, DT, i * DT, () => true, false);
        const empty = (performance.now() - t0) / N * 1000;
        s.run(10, { x: 0, z: 0 }); s.hands.press(); s.run(1, { x: 0, z: 0 });
        expect(s.hands.held).toBe(s.prop);
        t0 = performance.now();
        for (let i = 0; i < N; i++) s.hands.tick(s.p.curr, s.p.vel, 0, 0, DT, i * DT, () => true, false);
        const held = (performance.now() - t0) / N * 1000;
        console.log(`hands.tick: empty ${empty.toFixed(2)} µs, carrying ${held.toFixed(2)} µs (360 props)`);
        for (const q of extra) removeProp(q);
        s.done();
    });

    it("a wheelie bin can't be picked up", () => {
        const s = setup('bin', 0, -1.2);
        s.run(10, { x: 0, z: 0 });
        expect(s.hands.near).toBe(-1);
        s.hands.press(); s.run(1, { x: 0, z: 0 });
        expect(s.hands.held).toBe(null);
        s.done();
    });
});

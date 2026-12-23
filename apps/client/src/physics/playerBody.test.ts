// The player's body against a real Rapier world: walking, jumping, kerbs, walls, steep slopes,
// riding a moving carrier and being hit by one. Same tick order as the game (physics/loop.ts):
// carriers move (pre), the world steps, the player moves (post).
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { PlayerBody, FOOT } from './playerBody.ts';
import { PLAYER } from './motor.ts';
import { addCarrier, removeCarrier, newCarrier, moveCarrier, type Carrier } from './carriers.ts';
import { debug } from './debug.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });

function flatWorld() {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0)); // top at y = 0
    return world;
}

const still = { x: 0, z: 0, jump: false };

/** Runs `ticks` ticks; `pre` moves carriers, `want` gives the input per tick. */
function run(world: RAPIER.World, p: PlayerBody, ticks: number, want: (i: number) => { x: number; z: number; jump: boolean } = () => still, pre?: (i: number) => void, each?: (i: number) => void) {
    for (let i = 0; i < ticks; i++) {
        pre?.(i);
        world.step();
        p.step(DT, want(i));
        each?.(i);
    }
}

/** A box carrier (20 m long along local x, 3 m wide, 4 m tall from y = 0.5) with a kinematic body. */
function carrierBox(world: RAPIER.World, pose: Matrix4) {
    const pos = new Vector3(), q = new Quaternion(), s = new Vector3();
    pose.decompose(pos, q, s);
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pos.x, pos.y, pos.z).setRotation(q));
    const box = { cx: 0, cy: 2.5, cz: 0, hx: 10, hy: 2, hz: 1.5 };
    const col = world.createCollider(RAPIER.ColliderDesc.cuboid(box.hx, box.hy, box.hz).setTranslation(box.cx, box.cy, box.cz), body);
    const c = newCarrier(pose, box);
    addCarrier(col.handle, c);
    const move = (m: Matrix4) => {
        m.decompose(pos, q, s);
        moveCarrier(c, m, DT, false);
        body.setTranslation(pos, true);
        body.setRotation(q, true);
    };
    return { body, col, carrier: c as Carrier, move, dispose: () => removeCarrier(col.handle) };
}

describe('PlayerBody on flat ground', () => {
    it('settles on the ground and stays there', () => {
        const world = flatWorld(), p = new PlayerBody(RAPIER, world);
        p.place(0, 0.5, 0);
        run(world, p, 60);
        expect(p.curr.y).toBeGreaterThan(-0.01);
        expect(p.curr.y).toBeLessThan(0.06);
        expect(p.motor.grounded).toBe(true);
    });

    it('walks at walking speed after a short run-up, and coasts to a stop', () => {
        const world = flatWorld(), p = new PlayerBody(RAPIER, world);
        p.place(0, 0, 0);
        run(world, p, 10);
        run(world, p, 120, () => ({ x: 3, z: 0, jump: false }));
        expect(p.curr.x).toBeGreaterThan(5.5);
        expect(p.curr.x).toBeLessThan(6);
        expect(p.vel.x).toBeCloseTo(3, 1);
        const x = p.curr.x;
        run(world, p, 60);
        expect(p.curr.x - x).toBeGreaterThan(0.1);   // momentum: not an instant stop
        expect(p.curr.x - x).toBeLessThan(0.4);
        expect(p.vel.x).toBe(0);
    });

    it('jumps about 0.9 m and lands, reporting the impact', () => {
        const world = flatWorld(), p = new PlayerBody(RAPIER, world);
        p.place(0, 0, 0);
        run(world, p, 10);
        let peak = 0;
        run(world, p, 90, (i) => ({ x: 0, z: 0, jump: i === 0 }), undefined, () => { peak = Math.max(peak, p.curr.y); });
        // v²/2g ≈ 0.89 m, plus the discrete steps and the controller's 3 cm gap
        expect(peak).toBeGreaterThan(0.85);
        expect(peak).toBeLessThan(1.05);
        expect(p.curr.y).toBeLessThan(0.06);
        expect(p.impact).toBeGreaterThan(4);
        expect(p.motor.grounded).toBe(true);
    });

    it('steps up a kerb and a flight of stairs', () => {
        const world = flatWorld();
        world.createCollider(RAPIER.ColliderDesc.cuboid(4, 0.075, 4).setTranslation(6, 0.075, 0)); // 15 cm kerb from x = 2
        for (let k = 0; k < 6; k++) world.createCollider(RAPIER.ColliderDesc.cuboid(0.15, 0.09 * (k + 1), 2).setTranslation(-2 - 0.3 * k, 0.09 * (k + 1), 0)); // 18 cm risers going -x
        world.createCollider(RAPIER.ColliderDesc.cuboid(3, 0.54, 2).setTranslation(-6.65, 0.54, 0));  // landing at 1.08 m
        const p = new PlayerBody(RAPIER, world);
        p.place(0, 0, 0);
        run(world, p, 10);
        run(world, p, 150, () => ({ x: 3, z: 0, jump: false }));
        expect(p.curr.x).toBeGreaterThan(4);
        expect(p.curr.y).toBeCloseTo(0.15, 1);
        const q = new PlayerBody(RAPIER, world);
        q.place(-1, 0, 0);
        run(world, q, 10);
        run(world, q, 150, () => ({ x: -2, z: 0, jump: false }));
        expect(q.curr.x).toBeLessThan(-3.3);
        expect(q.curr.y).toBeCloseTo(1.08, 1);
    });

    it('stops at a wall, losing the velocity into it', () => {
        const world = flatWorld();
        world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 3, 5).setTranslation(3.5, 3, 0)); // wall face at x = 3
        const p = new PlayerBody(RAPIER, world);
        p.place(0, 0, 0);
        run(world, p, 10);
        run(world, p, 180, () => ({ x: 7, z: 0, jump: false }));
        expect(p.curr.x).toBeLessThan(3 - 0.25);
        expect(p.curr.x).toBeGreaterThan(3 - 0.4);
        expect(Math.abs(p.motor.vx)).toBeLessThan(0.5);
    });

    // a wall one touches is what the probe meets first, at no distance: it isn't the end of the ground
    it('stands and jumps with a wall at its side that it touches', () => {
        const world = flatWorld();
        world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 3, 5).setTranslation(1.5, 3, 0)); // wall face at x = 1
        for (const into of [0, 0.02, 0.1]) {
            const p = new PlayerBody(RAPIER, world);
            p.place(1 - 0.3 + into, 0, 0);
            run(world, p, 30);
            let fastest = 0;
            run(world, p, 200, () => ({ x: 2, z: 1, jump: false }), undefined, () => { fastest = Math.min(fastest, p.vel.y); });
            expect(p.motor.grounded, `${into} m into it`).toBe(true);
            expect(fastest).toBeGreaterThan(-0.5);
            expect(p.curr.y).toBeGreaterThan(-0.02);
            const y = p.curr.y;
            let peak = 0;
            run(world, p, 40, (i) => ({ x: 0, z: 0, jump: i === 0 }), undefined, () => { peak = Math.max(peak, p.curr.y - y); });
            expect(peak).toBeGreaterThan(0.6);
            p.dispose();
        }
    });

    it('is no faster than it goes: at rest on the edge of something low, and in the tick it lands', () => {
        const world = flatWorld();
        world.createCollider(RAPIER.ColliderDesc.cuboid(0.3, 0.25, 0.3).setTranslation(0, 0.25, 0)); // half a metre high
        for (const off of [0.32, 0.4, 0.5, 0.55, 0.58]) for (const push of [0, -3]) {
            const p = new PlayerBody(RAPIER, world);
            p.place(off, 1.2, 0.1);
            let wrong = 0;
            run(world, p, 180, () => ({ x: push, z: 0, jump: false }), undefined, () => { wrong = Math.max(wrong, (p.curr.y - p.prev.y) / DT - p.vel.y); });
            expect(wrong, `${off} m from its middle, pushing ${push}`).toBeLessThan(2.7);   // (the controller lifts it 4 cm off what it stands in)
            expect(p.vel.y).toBeGreaterThan(-0.5);
            expect(p.impact).toBeGreaterThan(1);
            p.dispose();
        }
    });

    it('falls along a wall it is pressed against, and has no ground to jump from there', () => {
        const world = flatWorld();
        world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 10, 5).setTranslation(1.5, 10, 0));
        const p = new PlayerBody(RAPIER, world);
        p.place(0.66, 9, 0);
        run(world, p, 60, (i) => ({ x: 4, z: 1, jump: i % 10 === 5 }), undefined, () => { expect(p.motor.grounded).toBe(false); });
        expect(p.curr.y).toBeLessThan(1.6);
        expect(p.vel.y).toBeLessThan(-14);
    });

    it('slides down a slope too steep to stand on', () => {
        const world = flatWorld();
        // a 55° ramp rising toward -x around x = 0
        const a = (55 * Math.PI) / 180;
        const q = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -a);
        world.createCollider(RAPIER.ColliderDesc.cuboid(6, 0.5, 6).setTranslation(-3, 3, 0).setRotation(q));
        const p = new PlayerBody(RAPIER, world);
        p.place(-3, 7.5, 0);
        const y0 = p.curr.y;
        run(world, p, 60);
        expect(p.motor.grounded).toBe(false);
        expect(p.curr.y).toBeLessThan(y0 - 1);
        expect(p.curr.x).toBeGreaterThan(-3);  // downhill is +x
    });
});

describe('PlayerBody and carriers', () => {
    const onRoof = (world: RAPIER.World, carrierX: number) => {
        const car = carrierBox(world, new Matrix4().setPosition(carrierX, 0, 0));
        const p = new PlayerBody(RAPIER, world);
        p.place(carrierX + 3, 4.6, 0);
        run(world, p, 20);
        return { car, p };
    };

    it('stands on a carrier roof and rides it as it moves, without sliding', () => {
        const world = flatWorld();
        const { car, p } = onRoof(world, 0);
        expect(p.riding).toBe(car.carrier);
        expect(p.curr.y).toBeCloseTo(4.5, 1);
        let x = 0;
        // accelerate at 1 m/s² to 10 m/s, then cruise: the rider keeps its place on the roof
        run(world, p, 600, () => still, (i) => { x += Math.min(10, (i + 1) * DT) * DT; car.move(new Matrix4().setPosition(x, 0, 0)); });
        expect(x).toBeGreaterThan(40);
        expect(p.curr.x - x).toBeCloseTo(3, 1);
        expect(p.curr.z).toBeCloseTo(0, 2);
        expect(p.vel.x).toBeCloseTo(10, 0);
        car.dispose();
    });

    it('turns with a carrier going round a curve', () => {
        const world = flatWorld();
        const { car, p } = onRoof(world, 0);
        const yaw0 = 0;
        let yaw = yaw0, turned = 0;
        run(world, p, 120, () => still, () => { yaw += 0.005; car.move(new Matrix4().makeRotationY(yaw)); }, () => { turned += p.turned; });
        expect(turned).toBeCloseTo(yaw - yaw0, 3);
        // the point 3 m along the car's x stays 3 m along it
        const local = p.curr.clone().applyMatrix4(new Matrix4().makeRotationY(yaw).invert());
        expect(local.x).toBeCloseTo(3, 1);
        expect(local.z).toBeCloseTo(0, 1);
        car.dispose();
    });

    it('jumping off a moving carrier keeps its speed', () => {
        const world = flatWorld();
        const { car, p } = onRoof(world, 0);
        let x = 0;
        run(world, p, 60, () => still, () => { x += 8 * DT; car.move(new Matrix4().setPosition(x, 0, 0)); });
        run(world, p, 20, (i) => ({ x: 0, z: 0, jump: i === 0 }), () => { x += 8 * DT; car.move(new Matrix4().setPosition(x, 0, 0)); });
        expect(p.riding).toBe(null);
        expect(p.vel.x).toBeCloseTo(8, 0);
        car.dispose();
    });

    it('is never run through by a carrier: pushed aside and knocked off its feet', () => {
        const world = flatWorld();
        const car = carrierBox(world, new Matrix4().setPosition(-40, 0, 0));
        const p = new PlayerBody(RAPIER, world);
        p.place(0, 0, 0.3);
        run(world, p, 10);
        debug.events = {};
        let x = -40, inside = 0;
        const local = new Vector3(), inv = new Matrix4();
        run(world, p, 150, () => still, () => { x += 25 * DT; car.move(new Matrix4().setPosition(x, 0, 0)); }, () => {
            local.set(p.curr.x, p.curr.y + FOOT, p.curr.z).applyMatrix4(inv.makeTranslation(-x, 0, 0));
            if (Math.abs(local.x) < 10 && Math.abs(local.z) < 1.5 && local.y < 4.5 && local.y > 0.5) inside++;
        });
        expect(x).toBeGreaterThan(20);               // the car has gone past
        expect(inside).toBe(0);
        expect(Math.abs(p.curr.z)).toBeGreaterThan(1.5 + 0.29);
        expect(p.curr.y).toBeGreaterThan(-0.05);     // never under the ground
        expect(debug.events.knock ?? 0).toBeGreaterThan(0);
        car.dispose();
    });

    it('a carrier jumping several metres in one tick (clock snap) still cannot swallow the player', () => {
        const world = flatWorld();
        const car = carrierBox(world, new Matrix4().setPosition(-14, 0, 0));
        const p = new PlayerBody(RAPIER, world);
        p.place(0, 0, -0.4);
        run(world, p, 10);
        // one 12 m jump puts the player inside the box, 2 m behind its front
        run(world, p, 1, () => still, () => { car.move(new Matrix4().setPosition(-2, 0, 0)); });
        expect(Math.abs(p.curr.z)).toBeGreaterThan(1.5 + 0.29);
        expect(p.curr.y).toBeGreaterThan(-0.05);
        car.dispose();
    });
});

describe('the motor config is the game one', () => {
    it('uses a walkable limit of 40°', () => { expect(Math.round((PLAYER.maxSlope * 180) / Math.PI)).toBe(40); });
});

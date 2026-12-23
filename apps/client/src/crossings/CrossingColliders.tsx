// The barriers and posts of the level crossing beside the player, solid. The barriers move with the shared clock
// as they are drawn, and are carriers (physics/carriers.ts), as the cars are: one that comes down on somebody
// pushes them aside, and nobody walks through one that is down.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { Matrix4, Quaternion, Vector3 } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { barrierAt, type Crossing } from '@elmhood/protocol';
import { me } from '../state.ts';
import { clock, onTick } from '../physics/loop.ts';
import { addCarrier, moveCarrier, newCarrier, removeCarrier, type Carrier } from '../physics/carriers.ts';
import { heightAt } from '../world/terrain.ts';
import { layoutOf, type Arm } from './layout.ts';
import { armMatrix, armYaw } from './model.ts';
import { closings, crossingNear, CROSSINGS_OFF } from './store.ts';

const NEAR = 60, GONE = 80;
/** What is solid of a barrier: from under it to a little over it, so nobody ducks or steps over (m, half; and its middle under the axle). */
const HY = 0.4, CY = -0.22, HZ = 0.08, CZ = 0.15;

type Solid = { crossing: Crossing; arms: { arm: Arm; y: number; body: RAPIER.RigidBody; handle: number; carrier: Carrier }[]; posts: RAPIER.RigidBody };

export const CrossingColliders = component((ctx) => {
    if (CROSSINGS_OFF) return () => null;
    const rapier = useRapier(), R = rapier.rapier!;
    const m = new Matrix4(), q = new Quaternion(), v = new Vector3(), one = new Vector3();
    let solid: Solid | null = null, wait = 0;

    const make = (world: RAPIER.World, crossing: Crossing): Solid | null => {
        const l = layoutOf(crossing), feet = [...l.posts, ...l.arms].map((p) => heightAt(p.x, p.z)), roads = l.arms.map((a) => heightAt(...a.road));
        if (feet.includes(null) || roads.includes(null)) return null;
        const posts = world.createRigidBody(R.RigidBodyDesc.fixed()), c = l.cabinet, by = heightAt(c.x, c.z) ?? feet[0]!;
        q.setFromAxisAngle(v.set(0, 1, 0), Math.atan2(c.nx, c.nz));
        world.createCollider(R.ColliderDesc.cuboid(0.85, 0.85, 0.42).setTranslation(c.x, by + 0.82, c.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }), posts);
        l.posts.forEach((p, i) => world.createCollider(R.ColliderDesc.cylinder(1.5, 0.08).setTranslation(p.x, feet[i]! + 1.5, p.z), posts));
        l.arms.forEach((a, i) => {
            const turn = q.setFromAxisAngle(v.set(0, 1, 0), armYaw(a));
            world.createCollider(R.ColliderDesc.cuboid(0.25, 0.6, 0.22).setTranslation(a.x, feet[l.posts.length + i]! + 0.6, a.z).setRotation({ x: turn.x, y: turn.y, z: turn.z, w: turn.w }), posts);
        });
        const arms = l.arms.map((arm, i) => {
            armMatrix(arm, roads[i]!, barrierAt(closings(clock.t), crossing.id, clock.t), m).decompose(v, q, one);
            const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(v.x, v.y, v.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }));
            const box = { cx: arm.len / 2, cy: CY, cz: CZ, hx: arm.len / 2, hy: HY, hz: HZ };
            const c = world.createCollider(R.ColliderDesc.cuboid(box.hx, box.hy, box.hz).setTranslation(box.cx, box.cy, box.cz), body), carrier = newCarrier(m, box);
            addCarrier(c.handle, carrier);
            return { arm, y: roads[i]!, body, handle: c.handle, carrier };
        });
        return { crossing, arms, posts };
    };
    const drop = (world: RAPIER.World | null) => {
        for (const a of solid?.arms ?? []) { removeCarrier(a.handle); world?.removeRigidBody(a.body); }
        if (solid) world?.removeRigidBody(solid.posts);
        solid = null;
    };

    const off = onTick('pre', (dt, world) => {
        wait -= dt;
        if (wait <= 0) {
            wait = 0.5;
            const near = crossingNear(me.position.x, me.position.z, GONE);
            if (solid && near?.crossing !== solid.crossing) drop(world);
            if (!solid && near && near.d < NEAR) solid = make(world, near.crossing);
        }
        if (!solid) return;
        const down = barrierAt(closings(clock.t), solid.crossing.id, clock.t);
        for (const a of solid.arms) {
            armMatrix(a.arm, a.y, down, m);
            moveCarrier(a.carrier, m, (clock.t - clock.prev) / 1000, clock.snapped);
            m.decompose(v, q, one);
            a.body.setTranslation(v, true);
            a.body.setRotation(q, true);
        }
    });
    ctx.onUnmounted(() => { off(); drop(rapier.world ?? null); });
    return () => null;
});

// Other players as bodies: each one within RANGE of the local player gets a kinematic capsule
// the size of a player's, moved every tick to its interpolated pose (the one the drawing uses,
// net.ts poseAt), so loose props bounce off people. The local player doesn't collide with these
// capsules through the character controller (groups.ts): it bumps into them softly (crowd.ts),
// as a mover this component reports.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import type RAPIER from '@dimforge/rapier3d-compat';
import { remotes, poseAt } from '../net/net.ts';
import { me } from '../state.ts';
import { onTick } from './loop.ts';
import { HALF, RADIUS, FOOT, HEIGHT } from './playerBody.ts';
import { MOVER_GROUPS } from './groups.ts';
import { addMoverSource, slot } from './movers.ts';
import { trackVelocity, type Track } from './track.ts';

/** Players farther than this from the local player have no body (m). */
export const RANGE = 40;

type Entry = { body: RAPIER.RigidBody; track: Track; y: number; seen: boolean };

export const RemoteBodies = component((ctx) => {
    const rapier = useRapier();
    const R = rapier.rapier!;
    const bodies = new Map<number, Entry>();
    const pose = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };
    const at = { x: 0, y: 0, z: 0 };

    const drop = (world: RAPIER.World, id: number, e: Entry) => {
        if (world.getRigidBody(e.body.handle)) world.removeRigidBody(e.body);
        bodies.delete(id);
    };

    const offTick = onTick('pre', (_dt, world) => {
        const now = performance.now();
        for (const e of bodies.values()) e.seen = false;
        for (const [id, r] of remotes) {
            if (!r.samples.length) continue;
            poseAt(r, now, pose);
            if (Math.hypot(pose.x - me.position.x, pose.z - me.position.z) > RANGE) continue;
            let e = bodies.get(id);
            if (!e) {
                const body = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(pose.x, pose.y + FOOT, pose.z));
                world.createCollider(R.ColliderDesc.capsule(HALF, RADIUS).setCollisionGroups(MOVER_GROUPS).setFriction(0.5), body);
                e = { body, track: { x: pose.x, z: pose.z, vx: 0, vz: 0, t: now }, y: pose.y, seen: true };
                bodies.set(id, e);
            }
            e.seen = true;
            trackVelocity(e.track, pose.x, pose.z, now);
            e.y = pose.y;
            at.x = pose.x; at.y = pose.y + FOOT; at.z = pose.z;
            e.body.setNextKinematicTranslation(at);
        }
        for (const [id, e] of bodies) if (!e.seen) drop(world, id, e);
    });

    const offSource = addMoverSource((out, n, x, z) => {
        for (const e of bodies.values()) {
            const k = e.track;
            if (Math.abs(k.x - x) > 3 || Math.abs(k.z - z) > 3) continue; // only who might touch
            const m = slot(out, n++);
            m.x = k.x; m.y = e.y; m.z = k.z;
            m.vx = k.vx; m.vz = k.vz;
            m.r = RADIUS; m.h = HEIGHT;
        }
        return n;
    });

    ctx.onUnmounted(() => {
        offTick(); offSource();
        const world = rapier.world;
        if (world) for (const [id, e] of bodies) drop(world, id, e);
        bodies.clear();
    });
    return () => null;
});

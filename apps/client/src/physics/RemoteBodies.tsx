// Other players as bodies: each one within RANGE of the local player gets a kinematic capsule
// the size of a player's (capsules.ts), moved every tick to its interpolated pose (the one the
// drawing uses, net.ts poseAt), so loose props bounce off people and the local player bumps into
// them (crowd.ts).
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { remotes, poseAt, INTERP_DELAY } from '../net/net.ts';
import { sameWorld } from '../adventure/wear.ts';
import { me } from '../state.ts';
import { onTick } from './loop.ts';
import { RADIUS, HEIGHT } from './playerBody.ts';
import { addMoverSource } from './movers.ts';
import { CapsuleSet } from './capsules.ts';
import { alongs } from '../bikes/store.ts';
import { FEED_RANGE } from './feeds.ts';
import { atWheel } from '@elmhood/protocol';
import { RIDE_ANIM } from '../trains/ride.ts';
import { alongVehicle } from '../vehicles/along.ts';

/** Players farther than this from the local player have no body (m), or than the feeds reach when that is farther. */
export const RANGE = 40;

export const RemoteBodies = component((ctx) => {
    const rapier = useRapier();
    const set = new CapsuleSet<number>(rapier.rapier!);
    const pose = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };

    const offTick = onTick('pre', (_dt, world) => {
        const now = performance.now();
        set.begin();
        for (const [id, r] of remotes) {
            if (!r.samples.length) continue;
            if (!sameWorld(r.samples[r.samples.length - 1]!.e.adv)) continue;   // Liatorp Adventures: another world (adventure/wear.ts)
            poseAt(r, now, pose);
            alongVehicle(r, now, pose, INTERP_DELAY); // riding a bus: where they are in it now (vehicles/along.ts)
            if (atWheel(pose.anim) || alongs.has(id)) continue; // in a car, at the wheel or along, which is solid itself (taxi/TaxiBodies.tsx)
            if (pose.anim === RIDE_ANIM || Math.hypot(pose.x - me.position.x, pose.z - me.position.z) > Math.max(RANGE, FEED_RANGE)) continue; // a rider is in a train
            set.put(world, id, pose.x, pose.y, pose.z, RADIUS, HEIGHT, now);
        }
        set.end(world);
    });
    const offSource = addMoverSource(set.source);

    ctx.onUnmounted(() => { offTick(); offSource(); set.clear(rapier.world); });
    return () => null;
});

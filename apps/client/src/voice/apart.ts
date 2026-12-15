// How far away another player is, for whom the voice calls (mesh.ts).
import type { EntityState } from '@elmhood/protocol';
import { inTrain, type Rider } from '../trains/inside/others.ts';
import { RIDE_ANIM, voiceTogether } from '../trains/ride.ts';

type Me = { anim: string; position: { x: number; y: number; z: number }; velocity: { x: number; z: number } };
type Other = { kind: string; test?: boolean; samples: readonly { t: number; e: EntityState }[] };

const at: Rider = { x: 0, y: 0, z: 0, yaw: 0, anim: '', speed: 0, dir: 0 };
const still = (vx: number, vz: number) => Math.hypot(vx, vz) < 1;

/** Metres from me to `r`, or NaN when they are out of reach whatever the distance. `now`: performance.now(). */
export function apart(me: Me, r: Other, now: number): number {
    const s = r.samples[r.samples.length - 1];
    // (a load test's player: nobody there to talk with)
    if (!s || r.kind !== 'player' || r.test) return NaN;
    // riders call riders, and those on foot only while the train stands (trains/ride.ts): else out of reach
    if (!voiceTogether(me.anim === RIDE_ANIM, still(me.velocity.x, me.velocity.z), s.e.anim === RIDE_ANIM, still(s.e.vx, s.e.vz))) return NaN;
    // a rider is where their place in the train is now: where they said they were is 55 m back after a second of a
    // stalled network, and the call would be hung up on (as they are drawn: net/RemotePlayers.tsx)
    const p = inTrain(r.samples, now, at) ? at : s.e;
    return Math.hypot(p.x - me.position.x, p.y - me.position.y, p.z - me.position.z);
}

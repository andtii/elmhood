// Upright kinematic capsules for things that move by their own rules near the local player:
// other players (net.ts), deer and boar (the shared clock), commuters (the timetable). Each tick,
// before the world steps, the owner puts every one within range at its pose (`begin`, `put`,
// `end`); unseen ones are removed. Loose props bounce off them; the local player meets them
// through crowd.ts (they are movers, `source`), not the character controller (groups.ts).
import type RAPIER from '@dimforge/rapier3d-compat';
import { MOVER_GROUPS } from './groups.ts';
import { slot, type MoverSource } from './movers.ts';
import { trackVelocity, type Track } from './track.ts';

type Entry = { body: RAPIER.RigidBody; track: Track; y: number; r: number; h: number; seen: boolean };

/** Movers farther than this (m, along x or z) from the player are not worth the crowd maths. */
const REACH = 3;

export class CapsuleSet<K> {
    private readonly entries = new Map<K, Entry>();
    private readonly at = { x: 0, y: 0, z: 0 };

    constructor(private readonly R: typeof RAPIER) {}

    get size() { return this.entries.size; }

    begin() { for (const e of this.entries.values()) e.seen = false; }

    /** Feet at (x, y, z) at time `now` (ms), radius `r`, height `h` (fixed per key once made). */
    put(world: RAPIER.World, key: K, x: number, y: number, z: number, r: number, h: number, now: number) {
        let e = this.entries.get(key);
        const half = Math.max(0, h / 2 - r);
        if (!e) {
            const body = world.createRigidBody(this.R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + h / 2, z));
            world.createCollider(this.R.ColliderDesc.capsule(half, r).setCollisionGroups(MOVER_GROUPS).setFriction(0.5), body);
            e = { body, track: { x, z, vx: 0, vz: 0, t: now }, y, r, h, seen: true };
            this.entries.set(key, e);
        }
        e.seen = true;
        trackVelocity(e.track, x, z, now);
        e.y = y;
        this.at.x = x; this.at.y = y + e.h / 2; this.at.z = z;
        e.body.setNextKinematicTranslation(this.at);
    }

    /** Removes everything not put since `begin`. */
    end(world: RAPIER.World) {
        for (const [k, e] of this.entries) if (!e.seen) this.drop(world, k, e);
    }

    clear(world: RAPIER.World | null) {
        if (world) for (const [k, e] of this.entries) this.drop(world, k, e);
        this.entries.clear();
    }

    /** Reports the capsules near the player as movers (movers.ts). */
    readonly source: MoverSource = (out, n, x, z) => {
        for (const e of this.entries.values()) {
            const k = e.track;
            if (Math.abs(k.x - x) > REACH || Math.abs(k.z - z) > REACH) continue;
            const m = slot(out, n++);
            m.x = k.x; m.y = e.y; m.z = k.z;
            m.vx = k.vx; m.vz = k.vz;
            m.r = e.r; m.h = e.h;
        }
        return n;
    };

    private drop(world: RAPIER.World, k: K, e: Entry) {
        if (world.getRigidBody(e.body.handle)) world.removeRigidBody(e.body);
        this.entries.delete(k);
    }
}

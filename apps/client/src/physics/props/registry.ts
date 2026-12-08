// The loose props that exist now (on loaded tiles), by id and by collider handle, and what
// happens when the player touches one. Plain data: Props.tsx creates and draws them.
import type RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';
import type { Spawn } from './spawn.ts';
import { KINDS, type PropKind } from './kinds.ts';
import { kickImpulse, KICK_COOLDOWN, type Vec } from '../kick.ts';
import { count } from '../debug.ts';

export type Prop = {
    id: number;
    kind: PropKind;
    tile: string;
    body: RAPIER.RigidBody;
    collider: RAPIER.Collider;
    /** pose at the last two ticks: x y z qx qy qz qw */
    prev: Float32Array;
    curr: Float32Array;
    /** sim time (s) of the last kick, for the cooldown */
    kickedAt: number;
    /** ticks until a new prop is put to sleep (its first contacts with the ground wake it) */
    fresh: number;
};

export const props = new Map<number, Prop>();
const byCollider = new Map<number, Prop>();

export function addProp(p: Prop) { props.set(p.id, p); byCollider.set(p.collider.handle, p); }
export function removeProp(p: Prop) { props.delete(p.id); byCollider.delete(p.collider.handle); }
export function propOfCollider(handle: number): Prop | undefined { return byCollider.get(handle); }

/**
 * After each physics step: a new prop goes (back) to sleep once its ground contacts exist (they
 * wake it), so a freshly loaded tile costs nothing; an awake prop's pose is captured for drawing.
 * Returns whether it is awake.
 */
export function afterStep(p: Prop): boolean {
    if (p.fresh > 0 && --p.fresh === 0 && p.kickedAt < 0) p.body.sleep();
    if (p.body.isSleeping()) {
        if (p.prev[0] !== p.curr[0] || p.prev[1] !== p.curr[1] || p.prev[2] !== p.curr[2]) p.prev.set(p.curr);
        return false;
    }
    capture(p);
    return true;
}

/** Read the body's pose into `p.curr` (after moving the old one to `p.prev`). */
export function capture(p: Prop) {
    p.prev.set(p.curr);
    const t = p.body.translation(), r = p.body.rotation();
    const c = p.curr;
    c[0] = t.x; c[1] = t.y; c[2] = t.z; c[3] = r.x; c[4] = r.y; c[5] = r.z; c[6] = r.w;
}

const imp: Vec = { x: 0, y: 0, z: 0 };

/**
 * The player (moving at `v`) touched the prop with this collider at sim time `now` (s): kick it
 * if it is kickable and not kicked a moment ago. Returns the prop, or undefined if not a prop.
 */
export function touchProp(handle: number, v: Vec, now: number): Prop | undefined {
    const p = byCollider.get(handle);
    if (!p) return undefined;
    const spec = KINDS[p.kind];
    if (now - p.kickedAt < KICK_COOLDOWN) return p;
    kickImpulse(v, spec.mass, spec.kick, imp);
    if (imp.x || imp.y || imp.z) {
        p.body.applyImpulse(imp, true);
        p.kickedAt = now;
        count('kick');
    }
    return p;
}

const q = new Quaternion(), up = new Vector3(0, 1, 0);

/** A sleeping dynamic body for spawn `s` standing on ground at height `groundY` (not registered). */
export function createProp(R: typeof RAPIER, world: RAPIER.World, s: Spawn, groundY: number, tile: string): Prop {
    const spec = KINDS[s.kind];
    q.setFromAxisAngle(up, s.yaw);
    const desc = R.RigidBodyDesc.dynamic().setTranslation(s.x, groundY + spec.rest + 0.005, s.z)
        .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
        .setLinearDamping(spec.linearDamping).setAngularDamping(spec.angularDamping)
        .setCcdEnabled(!!spec.ccd).setSleeping(true);
    const body = world.createRigidBody(desc);
    const sh = spec.shape;
    const cd = 'ball' in sh ? R.ColliderDesc.ball(sh.ball)
        : 'box' in sh ? R.ColliderDesc.cuboid(sh.box[0], sh.box[1], sh.box[2])
            : R.ColliderDesc.cone(sh.cone[0], sh.cone[1]);
    cd.setMass(spec.mass).setFriction(spec.friction).setRestitution(spec.restitution);
    const collider = world.createCollider(cd, body);
    const p: Prop = { id: s.id, kind: s.kind, tile, body, collider, prev: new Float32Array(7), curr: new Float32Array(7), kickedAt: -1, fresh: 2 };
    capture(p);
    p.prev.set(p.curr);
    return p;
}

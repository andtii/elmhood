// The loose props that exist now (on loaded tiles), by id and by collider handle, and what
// happens when the player touches one. Plain data: Props.tsx creates and draws them.
import type RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';
import type { Spawn } from './spawn.ts';
import { KINDS, type PropKind } from './kinds.ts';
import { kickImpulse, KICK_COOLDOWN, type Vec } from '../kick.ts';
import { count } from '../debug.ts';
import { newNet, type NetState } from './sync.ts';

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
    /** who owns it on the network, its stream (sync.ts) */
    net: NetState;
    /** carried by the local player (props/hands.ts): never put to rest */
    held: boolean;
    /** s it has been crawling (see afterStep) */
    slowFor: number;
};

/** Slower than this (m/s, rad/s) for REST_AFTER s counts as at rest: Rapier has no rolling
 *  resistance, so a ball on a gentle slope would creep (and stay owned) forever. */
const REST_SPEED = 0.15, REST_SPIN = 0.6, REST_AFTER = 1.5;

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
export function afterStep(p: Prop, dt: number): boolean {
    if (p.fresh > 0 && --p.fresh === 0 && p.kickedAt < 0 && p.net.owner === 0) p.body.sleep();
    if (p.body.isDynamic() && !p.body.isSleeping() && !p.held) {
        const roll = KINDS[p.kind].rolling ?? 0;
        if (roll > 0) rollingResistance(p, roll * 9.81 * dt);
        const v = p.body.linvel(), w = p.body.angvel();
        const slow = Math.hypot(v.x, v.y, v.z) < REST_SPEED && Math.hypot(w.x, w.y, w.z) < REST_SPIN;
        p.slowFor = slow ? p.slowFor + dt : 0;
        if (p.slowFor > REST_AFTER) { p.body.sleep(); p.slowFor = 0; }
    }
    if (p.body.isSleeping()) {
        if (p.prev[0] !== p.curr[0] || p.prev[1] !== p.curr[1] || p.prev[2] !== p.curr[2]) p.prev.set(p.curr);
        return false;
    }
    capture(p);
    return true;
}

/**
 * Slow a rolling body by `dv` (m/s) this tick, its spin in step: what grass or asphalt does to a
 * ball. Only on the ground (not climbing or falling fast) and never past a stop.
 */
function rollingResistance(p: Prop, dv: number) {
    const v = p.body.linvel();
    const h = Math.hypot(v.x, v.z);
    if (h < 1e-4 || Math.abs(v.y) > 1.5) return;
    const k = Math.max(0, h - dv) / h;
    p.body.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, false);
    const w = p.body.angvel();
    p.body.setAngvel({ x: w.x * k, y: w.y, z: w.z * k }, false);
}

/** Read the body's pose into `p.curr` (after moving the old one to `p.prev`). */
export function capture(p: Prop) {
    p.prev.set(p.curr);
    const t = p.body.translation(), r = p.body.rotation();
    const c = p.curr;
    c[0] = t.x; c[1] = t.y; c[2] = t.z; c[3] = r.x; c[4] = r.y; c[5] = r.z; c[6] = r.w;
}

const imp: Vec = { x: 0, y: 0, z: 0 };

/** Set by Props.tsx: a touched prop becomes ours to simulate (sync.ts) before it is kicked. */
export const hooks = {
    touched: null as ((p: Prop) => void) | null,
    /** Set while a match is played there (court/football.ts): what lies on the pitch isn't drawn, so there is one ball. */
    away: null as ((x: number, z: number) => boolean) | null,
};

/**
 * The player (moving at `v`) touched the prop with this collider at sim time `now` (s): kick it
 * if it is kickable and not kicked a moment ago. Returns the prop, or undefined if not a prop.
 */
export function touchProp(handle: number, v: Vec, now: number): Prop | undefined {
    const p = byCollider.get(handle);
    if (!p) return undefined;
    hooks.touched?.(p);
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
    const p: Prop = { id: s.id, kind: s.kind, tile, body, collider, prev: new Float32Array(7), curr: new Float32Array(7), kickedAt: -1, fresh: 2, net: newNet(), held: false, slowFor: 0 };
    capture(p);
    p.prev.set(p.curr);
    return p;
}

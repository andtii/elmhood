// Loose props shared between players (docs/design/physics.md, "Multiplayer authority"): the
// client that last touched a body owns it and streams its state through the server; everyone
// else draws it from that stream. The server relays, checks and arbitrates (server/src/
// bodies.velt); it never simulates.
//
//   touch a body you don't own  -> simulate it at once (no waiting), send a claim
//   granted (own)               -> you own it; stream it while it is awake, nearest-first rates
//   refused (deny)              -> follow the owner's stream again
//   it falls asleep             -> one last update with sleep = 1: the server releases it
//   its tile unloads            -> release with the last state: the server hands it on
//   someone else's state        -> the body turns kinematic and follows it ~100 ms behind
//   handed to you (owner left)  -> you take over from its last state
//   released at rest            -> it is put there, asleep
//
// All wire encoding is in @elmhood/protocol's bodies.ts; this module only fills Body records.
import type RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion } from 'three';
import {
    bodiesMsg, releaseMsg, claimMsg, newerSeq, nextSeq, MAX_LIST,
    type Body, type BodyOut, type BodiesOutMsg, type OwnMsg, type DenyMsg, type ClientMessage,
} from '@elmhood/protocol';
import { props, type Prop } from './registry.ts';
import { count } from '../debug.ts';

/** Remote bodies are drawn this far in the past (ms), like remote players (net.ts). */
export const BODY_INTERP = 100;
/** Late packets: extrapolate at most this far (ms). */
const MAX_EXTRAPOLATE = 250;
/** A claim for one body is sent at most this often (ms). */
const CLAIM_EVERY = 300;
/** A claim without an answer this long (ms) is given up. */
const CLAIM_TIMEOUT = 2000;
/** On a grant our sequence jumps this far ahead of what we heard (states still in flight). */
const SEQ_JUMP = 1024;

export type NetState = {
    owner: number;          // 0 nobody, our id, or another client's
    seq: number;            // the last seq we sent, or the newest we heard
    sentSeq: number;        // the highest seq we sent (-1: none), to tell our echoes from hand-overs
    sentAt: number;         // ms of our last update for it
    sentSleep: boolean;     // our last update said asleep
    claimedAt: number;      // ms of our last claim
    claiming: boolean;      // a claim is waiting for the server's own / deny
    samples: { t: number; b: BodyOut }[]; // the owner's stream (when it is someone else)
};

export const newNet = (): NetState => ({ owner: 0, seq: 0, sentSeq: -1, sentAt: -1e9, sentSleep: true, claimedAt: -1e9, claiming: false, samples: [] });

/** How often (ms) the owner sends a body, by distance (m) to the nearest other player. */
export function sendInterval(nearest: number): number {
    if (nearest < 30) return 1000 / 15;
    if (nearest < 100) return 1000 / 5;
    if (nearest < 400) return 1000 / 2;
    return 1000;     // nobody near: still keep the server's copy fresh for late comers
}

export type Pose = { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number };
const qa = new Quaternion(), qb = new Quaternion();

/**
 * The owner's body at time `t` (ms, receive clock): interpolated between the samples around it
 * (slerp for the rotation), or extrapolated with velocity from the newest (capped) when late.
 * False when there are no samples.
 */
export function sampleAt(samples: { t: number; b: BodyOut }[], t: number, out: Pose): boolean {
    if (!samples.length) return false;
    let i = samples.length - 1;
    while (i > 0 && samples[i - 1].t > t) i--;
    const b = samples[i], a = samples[Math.max(0, i - 1)];
    if (t >= b.t || a === b) {
        const dt = b.b.sleep ? 0 : Math.max(0, Math.min(t - b.t, MAX_EXTRAPOLATE)) / 1000;
        out.x = b.b.x + b.b.vx * dt; out.y = b.b.y + b.b.vy * dt; out.z = b.b.z + b.b.vz * dt;
        out.qx = b.b.qx; out.qy = b.b.qy; out.qz = b.b.qz; out.qw = b.b.qw;
        return true;
    }
    const u = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
    out.x = a.b.x + (b.b.x - a.b.x) * u; out.y = a.b.y + (b.b.y - a.b.y) * u; out.z = a.b.z + (b.b.z - a.b.z) * u;
    qa.set(a.b.qx, a.b.qy, a.b.qz, a.b.qw); qb.set(b.b.qx, b.b.qy, b.b.qz, b.b.qw);
    qa.slerp(qb, u);
    out.qx = qa.x; out.qy = qa.y; out.qz = qa.z; out.qw = qa.w;
    return true;
}

export type SyncIO = {
    send(m: ClientMessage): void;
    /** our client id (-1 offline) */
    me(): number;
    online(): boolean;
    /** receive clock, ms */
    now(): number;
    /** distance (m) from (x, z) to the nearest other player (Infinity when alone) */
    nearestOther(x: number, z: number): number;
};

export class PropSync {
    /** the latest server state of bodies not spawned here yet (their tile is still loading) */
    private pending = new Map<number, BodyOut>();
    private readonly pose: Pose = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 };
    private readonly batch: Body[] = [];

    constructor(private readonly R: typeof RAPIER, private readonly io: SyncIO) {}

    private body(p: Prop, sleep: boolean): Body {
        const t = p.body.translation(), q = p.body.rotation(), v = p.body.linvel(), w = p.body.angvel();
        p.net.seq = nextSeq(p.net.seq);
        p.net.sentSeq = p.net.seq;
        return { id: p.id, seq: p.net.seq, x: t.x, y: t.y, z: t.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w, vx: v.x, vy: v.y, vz: v.z, wx: w.x, wy: w.y, wz: w.z, sleep: sleep ? 1 : 0 };
    }

    /** Simulate it here (we own it, or nobody does). */
    private local(p: Prop) {
        if (!p.body.isDynamic()) p.body.setBodyType(this.R.RigidBodyType.Dynamic, true);
        p.net.samples.length = 0;
    }

    /** Follow someone else's stream. */
    private remote(p: Prop) {
        if (!p.body.isKinematic()) p.body.setBodyType(this.R.RigidBodyType.KinematicPositionBased, true);
    }

    /** Put the body at a received state (for a take-over, or at rest). */
    private place(p: Prop, b: BodyOut, wake: boolean) {
        p.body.setTranslation({ x: b.x, y: b.y, z: b.z }, wake);
        p.body.setRotation({ x: b.qx, y: b.qy, z: b.qz, w: b.qw }, wake);
        if (p.body.isDynamic()) {
            p.body.setLinvel({ x: b.vx, y: b.vy, z: b.vz }, wake);
            p.body.setAngvel({ x: b.wx, y: b.wy, z: b.wz }, wake);
        }
        p.fresh = 0;
    }

    /** The local player touched prop `p`: own it (optimistically) if someone else does. */
    touched(p: Prop) {
        const me = this.io.me();
        if (!this.io.online() || p.net.owner === me) return;
        const now = this.io.now();
        this.local(p);
        if (now - p.net.claimedAt < CLAIM_EVERY) return;
        p.net.claimedAt = now;
        p.net.claiming = true;
        p.net.owner = me;      // until the server says otherwise
        p.net.sentSleep = false;
        this.io.send(claimMsg(p.id));
        count('claim');
    }

    /** A prop was just created (its tile loaded): apply what the server already said about it. */
    spawned(p: Prop) {
        const b = this.pending.get(p.id);
        if (!b) return;
        this.pending.delete(p.id);
        this.apply(p, b);
    }

    /** A prop is about to be removed with its tile: hand it back if we own it and it moves. */
    removing(p: Prop) {
        if (p.net.owner === this.io.me() && this.io.online() && !p.body.isSleeping()) {
            this.io.send(releaseMsg([this.body(p, false)]));
            count('release');
        }
    }

    /** A server message about bodies, or null when the connection dropped. */
    receive(m: BodiesOutMsg | OwnMsg | DenyMsg | null) {
        if (m === null) { // offline: nobody owns anything any more; simulate everything here
            for (const p of props.values()) { if (p.net.owner !== 0) { p.net.owner = 0; this.local(p); } }
            this.pending.clear();
            return;
        }
        if (m.type === 'own') {
            const p = props.get(m.id);
            if (!p) return;
            p.net.claiming = false;
            p.net.owner = m.owner;
            if (m.owner === this.io.me()) {
                this.local(p);
                p.net.seq = (p.net.seq + SEQ_JUMP) % 4294967296;
            }
            return;
        }
        if (m.type === 'deny') {
            const p = props.get(m.id);
            if (!p) return;
            p.net.claiming = false;
            p.net.owner = m.owner;
            count('denied');
            if (m.owner !== 0) this.remote(p);
            return;
        }
        for (const b of m.list) {
            const p = props.get(b.id);
            if (p) this.apply(p, b);
            else this.pending.set(b.id, b);
        }
    }

    private apply(p: Prop, b: BodyOut) {
        const me = this.io.me(), n = p.net;
        if (n.claiming) {
            if (this.io.now() - n.claimedAt < CLAIM_TIMEOUT && b.owner !== me) return; // wait for own / deny
            n.claiming = false;
        }
        if (b.owner === me) {
            // our own update coming back (also one sent before we let it go to sleep)
            if (n.owner === me || (n.sentSeq >= 0 && !newerSeq(b.seq, n.sentSeq))) return;
            // handed to us (its owner left): carry on from its last state
            n.owner = me;
            if (newerSeq(b.seq, n.seq)) n.seq = b.seq;
            this.local(p);
            this.place(p, b, !b.sleep);
            n.sentSleep = !!b.sleep;
            count('takeover');
            return;
        }
        if (b.owner === n.owner && b.seq !== n.seq && !newerSeq(b.seq, n.seq)) return; // stale
        n.seq = b.seq;
        n.owner = b.owner;
        if (b.owner === 0) {
            // released (at rest, or its owner left with nobody near): put it there and let it be
            this.local(p);
            this.place(p, b, false);
            p.body.sleep();
            return;
        }
        this.remote(p);
        const s = n.samples;
        s.push({ t: this.io.now(), b });
        if (s.length > 12) s.shift();
    }

    /** Before the world steps: bodies owned elsewhere move to where their owner's stream says. */
    beforeStep() {
        const t = this.io.now() - BODY_INTERP;
        const me = this.io.me();
        for (const p of props.values()) {
            const n = p.net;
            if (n.owner === 0 || n.owner === me || !n.samples.length) continue;
            if (!sampleAt(n.samples, t, this.pose)) continue;
            const o = this.pose;
            p.body.setNextKinematicTranslation({ x: o.x, y: o.y, z: o.z });
            p.body.setNextKinematicRotation({ x: o.qx, y: o.qy, z: o.qz, w: o.qw });
        }
    }

    /** After the world steps: stream the bodies we own (awake ones by priority, and each one's sleep). */
    afterStep() {
        if (!this.io.online()) return;
        const me = this.io.me(), now = this.io.now();
        const list = this.batch;
        list.length = 0;
        for (const p of props.values()) {
            const n = p.net;
            if (n.owner !== me) continue;
            const asleep = p.body.isSleeping();
            if (asleep) {
                if (!n.sentSleep) { list.push(this.body(p, true)); n.sentSleep = true; n.sentAt = now; n.owner = 0; }
                continue;
            }
            const t = p.body.translation();
            if (now - n.sentAt < sendInterval(this.io.nearestOther(t.x, t.z))) continue;
            list.push(this.body(p, false));
            n.sentSleep = false;
            n.sentAt = now;
        }
        for (let i = 0; i < list.length; i += MAX_LIST) this.io.send(bodiesMsg(list.slice(i, i + MAX_LIST)));
    }
}

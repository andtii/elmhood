// Birds: the flocks of birds.ts, in a few InstancedMeshes (body, head, half a wing, legs) rewritten every
// frame. Perched birds sit in the crown with their wings folded and turn now and then; on the ground they hop
// about and peck (forage.ts); a flock flies with beating wings (jackdaws glide between beats). Walk under the
// tree a flock sits in, or up to one on the ground, and it flies off to its next tree at once (each page's own;
// the other players one sees scare them too).
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { Euler, Group, Matrix4, Quaternion, Vector3 } from 'three';
import { me } from '../state.ts';
import { detailLoaders, tileData } from '../world/tileIndex.ts';
import { groundUnder } from '../world/ground/groundRay.ts';
import { contactAt, SMALL_FAR, standsAt, UNDER_FEET } from '../world/contact.ts';
import { heightAt } from '../world/terrain.ts';
import { serverNow } from '../trains/timetable.ts';
import { poseAt, remotes } from '../net/net.ts';
import { birdPose, flocksIn, KINDS, newPose, type Flock } from './birds.ts';
import { liveFlocks, scaredFlocks } from './liveFlocks.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { ARM, birdBody, birdHead, birdLegs, birdMaterial, birdWing, HEAD, LEGS, NECK, SIZE, TINT, WING_ROOT } from './birdModel.ts';
import { Pool } from './pool.ts';
import { clatter } from './birdSound.ts';

const VIEW = 220;      // draw birds within this distance of the player
const SCARE = 7;       // metres (along the ground) under a perched flock that flush it
/** So near a flock on the ground lets somebody come (m), standing or walking, and at a run. */
const BOLD = { jackdaw: { walk: 5, run: 8 }, sparrow: { walk: 3.8, run: 6.5 } } as const;
/** Within this (m) a flock's place on the ground is looked up on the street's surface, and other players scare it. */
const CLOSE = 60;
const CALM = ['calm', 'off'].includes(new URLSearchParams(location.search).get('deer') ?? '');

export const Birds = component((ctx) => {
    const root = new Group();
    root.name = 'birds';
    const geos = [birdBody(), birdHead(), birdWing(), birdLegs()] as const;
    // (no shadows: up in a crown's own, and too small on the ground)
    const pools = geos.map((g, i) => new Pool(g, birdMaterial, root, i === 2 ? 256 : 128, false)), [bodies, heads, wings, legs] = pools as [Pool, Pool, Pool, Pool];
    const flocks = liveFlocks, scared = scaredFlocks;
    let sync = 1, making: { id: string; steps: ReturnType<typeof flocksIn> } | null = null;
    const pose = newPose(), other = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };
    const m = new Matrix4(), part = new Matrix4(), hand = new Matrix4(), tmp = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ');
    const p = new Vector3(), sc = new Vector3(), mirror = new Matrix4().makeScale(-1, 1, 1);
    /** Who may scare them: this player first, then the others near; how fast each goes (m/s). */
    const people: { x: number; y: number; z: number; v: number; s: number }[] = [];
    let nPeople = 0, wasX = NaN, wasZ = NaN, mySpeed = 0;
    const person = (x: number, y: number, z: number, v: number) => { const o = people[nPeople] ??= { x, y, z, v, s: 0 }; o.x = x; o.y = y; o.z = z; o.v = v; nPeople++; };
    /** How much higher than the terrain the street lies at a flock's place on the ground: looked up now and then. */
    const lifts = new Map<string, { x: number; z: number; y: number; at: number }>();
    function lift(f: Flock, x: number, y: number, z: number, now: number): number {
        let l = lifts.get(f.id);
        if (!l) lifts.set(f.id, l = { x: NaN, z: NaN, y: 0, at: -Infinity });
        if (Math.hypot(l.x - x, l.z - z) > 1 || Number.isNaN(l.x) || now - l.at > 2) {
            const top = groundUnder(x, y, z);
            l.x = x; l.z = z; l.at = now;
            l.y = top === null ? 0 : Math.max(0, Math.min(0.4, top - y));
        }
        return l.y;
    }
    /** Is one of `people` so near this bird that it flies? */
    function frightened(kind: Flock['kind']): boolean {
        if (pose.high) return false;   // (nobody gets near them up there)
        for (let i = 0; i < nPeople; i++) {
            const o = people[i]!, d = Math.hypot(pose.x - o.x, pose.z - o.z), up = pose.y - o.y;
            if (pose.ground ? d < (o.v > 3 ? BOLD[kind].run : BOLD[kind].walk) && Math.abs(up) < 4 : d < SCARE && up < 18) return true;
        }
        return false;
    }

    useTimedFrame('djur', (_, rawDt) => {
        sync += Math.min(rawDt, 0.1);
        if (making) {
            const s = making.steps.next();
            if (s.done) { flocks.set(making.id, s.value); making = null; sync = 0.9; }
        } else if (sync > 1) {
            sync = 0;
            // (one tile at a time, a step a frame: looking for open ground and at roofs takes a few ms)
            for (const id of tileData.keys()) if (!flocks.has(id)) { making = { id, steps: flocksIn(tileData.get(id)!, detailLoaders.get(id)) }; break; }
            for (const id of flocks.keys()) if (!tileData.has(id)) {
                for (const f of flocks.get(id)!) { scared.delete(f.id); lifts.delete(f.id); }
                flocks.delete(id);
            }
        }
        const t = serverNow() / 1000, ms = performance.now();
        const px = me.position.x, pz = me.position.z;
        if (rawDt > 0 && !Number.isNaN(wasX)) mySpeed += (Math.hypot(px - wasX, pz - wasZ) / rawDt - mySpeed) * Math.min(1, rawDt * 8);
        wasX = px; wasZ = pz;
        nPeople = 0;
        if (me.anim !== RIDE_ANIM) person(px, me.position.y, pz, mySpeed);
        for (const r of remotes.values()) {
            if (r.kind !== 'player' || !r.samples.length) continue;
            poseAt(r, ms, other);
            if (other.anim !== RIDE_ANIM && Math.hypot(other.x - px, other.z - pz) < CLOSE + 20) person(other.x, other.y, other.z, other.anim === 'run' ? 5 : 1);
        }
        for (const list of flocks.values()) for (const f of list) {
            const tree0 = f.trees[0];
            if (Math.hypot(tree0.x - px, tree0.z - pz) > VIEW + 120) continue;
            const K = KINDS[f.kind], tint = TINT[f.kind], s = SIZE[f.kind];
            let sc0 = scared.get(f.id);
            for (let i = 0; i < f.birds.length; i++) {
                birdPose(f, i, t, pose, sc0);
                if (sc0 && pose.k !== sc0.k) { scared.delete(f.id); sc0 = undefined; }
                const d = Math.hypot(pose.x - px, pose.z - pz);
                // someone walks right under the tree, or up to them on the ground: the whole flock takes off
                if (!CALM && !sc0 && !pose.flying && d < CLOSE && frightened(f.kind)) {
                    if (d < 30) clatter(d);
                    sc0 = { k: pose.k, at: t };
                    scared.set(f.id, sc0);
                    birdPose(f, i, t, pose, sc0);
                }
                if (d > VIEW) continue;
                const b = f.birds[i];
                let foot = pose.y;
                if (pose.ground || pose.high) {
                    // the terrain where it stands, and the street over it; let go of over the first metres of a flight
                    if (pose.ground && !pose.flying) foot = heightAt(pose.x, pose.z) ?? pose.y;
                    const near = pose.flying ? Math.max(0, 1 - 4 * Math.min(pose.way, 1 - pose.way)) : 1;
                    if (pose.ground && d < CLOSE) foot += near * lift(f, pose.x, foot, pose.z, t);
                    foot += near * LEGS * s;
                }
                e.set(pose.pitch - 0.62 * pose.peck, pose.yaw, 0);
                q.setFromEuler(e);
                m.compose(p.set(pose.x, foot + pose.hop - 0.012 * s * pose.peck, pose.z), q, sc.set(s, s, s));
                bodies.push(m, tint);
                // the head: down and out to peck, nodding at every step on foot, turned to look
                const nod = pose.stride > 0 ? 0.012 * Math.sin(pose.stride * Math.PI * 2) : 0;
                part.makeRotationFromEuler(e.set(pose.peck * -0.75 - (pose.flying ? pose.pitch * 0.6 : pose.pitch), pose.look, 0))
                    .setPosition(NECK[0], NECK[1] - 0.012 * pose.peck, NECK[2] - nod - 0.012 * pose.peck);
                heads.push(tmp.multiplyMatrices(m, part), HEAD[f.kind]);
                if ((pose.ground || pose.high) && !pose.flying && d < CLOSE) {
                    e.set(pose.stride > 0 ? 0.25 * Math.sin(pose.stride * Math.PI * 2) : 0, pose.yaw, 0);
                    if (pose.ground) standsAt(pose.x, foot - LEGS * s, pose.z, pose.yaw, 0.02 * s, 0.05 * s, UNDER_FEET * contactAt(d, SMALL_FAR), 0.06 * s);
                    legs.push(tmp.compose(p.set(pose.x, foot + pose.hop - LEGS * s, pose.z), q.setFromEuler(e), sc), tint);
                }
                // wings: beating in flight (a jackdaw glides now and then; faster going up and landing), folded back else
                let up: number, sweep: number, fold: number, tilt = 0;
                if (pose.flying) {
                    const hard = pose.way < 0.15 || pose.way > 0.88, glide = !hard && f.kind === 'jackdaw' && Math.sin(t * 0.9 + b.phase) > 0.55;
                    const a = (t + b.phase) * K.flap * Math.PI * 2;
                    up = glide ? 0.12 : (hard ? 1.1 : 0.85) * Math.sin(a) + 0.12;
                    // the hand comes after: bent down as the wing is lifted, out straight as it is pressed down
                    fold = glide ? -0.1 : -0.55 * Math.cos(a) - 0.2;
                    sweep = 0.05;
                } else { up = -0.06; sweep = 1.5; fold = 0; tilt = -1.1; } // along its side, the leading edge down
                e.set(tilt, -sweep, up, 'YXZ');
                part.makeRotationFromEuler(e).setPosition(WING_ROOT[0], WING_ROOT[1] - (pose.flying ? 0 : 0.022), WING_ROOT[2]);
                // folded the hand lies along the tail
                hand.makeRotationFromEuler(e.set(0, pose.flying ? -0.12 : -0.1, fold)).setPosition(pose.flying ? ARM : 0.06, 0, 0);
                hand.premultiply(part);
                wings.push(tmp.multiplyMatrices(m, part), tint);
                wings.push(tmp.multiplyMatrices(m, mirror).multiply(part), tint);
                if (d < CLOSE) { // far off the arm alone
                    wings.push(tmp.multiplyMatrices(m, hand), tint);
                    wings.push(tmp.multiplyMatrices(m, mirror).multiply(hand), tint);
                }
            }
        }
        for (const l of pools) l.flush();
    });

    ctx.onUnmounted(() => { flocks.clear(); scared.clear(); for (const l of pools) l.dispose(); for (const g of geos) g.dispose(); });
    return () => <primitive object={root} />;
});

// Herd animals around Älmhult (roe deer, wild boar). Positions come from the species' herds (the
// same on every client, from the shared clock); on top of that each client lets its animals react
// to its own player: they look up when someone comes close and run off when someone comes too
// close, then wander back. Every species is drawn with three InstancedMeshes (body, head, legs)
// rewritten every frame, and three coarser ones without shadows for those farther off; young ones
// are the same parts, scaled down and tinted.
import { wrapAngle } from '@elmhood/protocol';
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import { Color, Group, Matrix4, Quaternion, Vector3, Euler, Frustum, Sphere, type BufferGeometry, type Camera, type Material } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { footing, newFooting } from './footing.ts';
import { tileData } from '../world/tileIndex.ts';
import { serverNow } from '../trains/timetable.ts';
import { asideOf, shrubsNow, type Shrubs } from './shrubs.ts';
import { deerPose, keepClear, type Herd, type DeerPose, type XZ } from './herds.ts';
import { contactAt, SMALL_FAR, standsAt, UNDER_FEET } from '../world/contact.ts';
import { breath, BREATH_SEEN, muzzleOf, newLungs, type Lungs } from '../world/breath.ts';
import { carsAt } from '../traffic/passing.ts';
import { LITE } from '../device.ts';
import { coarse } from './coarse.ts';
import { Pool, WHITE } from './pool.ts';
import { leap, rock, stepAt, type Step } from './gait.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { endOffer, offer, offerTick, pickFor, step as stepTo, type Giver } from './tame.ts';
import { remotes } from '../net/net.ts';
import { avatarGroups } from '../net/RemotePlayers.tsx';
import { feed, feedPush, FEED_RANGE } from '../physics/feeds.ts';
import { pastures } from '../world/light/state.ts';
import type { Pasture } from '../world/light/pastures.ts';

export type Rig = {
    neck: { y: number; z: number };
    /** [x, y, z] of left fore, right fore, left hind, right hind */
    legs: [number, number, number][];
};

export type Species = {
    name: string;
    herds(t: GenTile): Herd[];
    /** those in a pasture between the towns (grazers.ts) */
    pastured?(p: Pasture): Herd[];
    rig: Rig;
    parts(): { body: BufferGeometry; head: BufferGeometry; leg: BufferGeometry };
    material: Material;
    size: number;          // overall scale (a touch larger than life reads better at a distance)
    /** solid body for physics, in model metres (× size): two upright capsules of radius `r` and
     *  height `h`, `along` (at most `r`, so they overlap) in front of and behind the centre
     *  (physics/feeds.ts) */
    body: { r: number; h: number; along: number };
    alert: number;         // metres: look up and watch the player
    flee: number;          // metres: run off
    fleeSpeed: number;     // m/s
    fleeTime: [number, number];
    returnSpeed: number;   // m/s, walking back to the herd afterwards
    /** metres per stride: walking, and running (above `runAbove` m/s) */
    stride: { walk: number; run: number; runAbove: number };
    /** running gait: bound (fore pair, hind pair, like a deer) or a fast trot (diagonal pairs) */
    bound: boolean;
    head: {
        watch: number;     // head pitch while watching the player
        down: number;      // head pitch with the head right down (grazing, rooting)
        sway: number;      // side-to-side swing while down (a boar's snout working the turf)
        dip: number;       // how much the body sinks with the head down
        reach?: number;    // how far the neck comes down out of the shoulders then, metres (a short snout has to reach the ground)
    };
    youngTint?: Color;
    /** a part on the head that only the males carry (a bull moose's antlers), in the head's frame */
    headgear?: () => BufferGeometry;
    /** called (on this client only) when one of them first looks up at the local player, with its
     *  place and how far off the player is: a call, a snort */
    onAlert?: (x: number, y: number, z: number, dist: number) => void;
    /** called (on this client only) when a tame one begins to eat from the local player's hand (tame.ts) */
    onEat?: (dist: number) => void;
    /** drawn within this distance of the player (m) */
    view: number;
    /** how coarse it is from farther off (m, coarse.ts) */
    far: number;
};

/** Dev: `?deer=calm` lets you walk right up to the animals (they neither watch nor flee); with
 *  `?deer=off` there are none. */
const DEER = new URLSearchParams(location.search).get('deer'), CALM = DEER === 'calm', OFF = DEER === 'off';
/** Within this distance of the player an animal has all its detail, and a shadow (m). */
const NEAR = LITE ? 32 : 48;
/** And so near it goes round bushes (m). */
const BUSHES = 60;

/** Local (per-client) state of one animal. */
type Local = {
    sx: number; sz: number;         // how far it has stepped round a bush
    fx: number; fz: number;         // flight offset from the shared pose
    flee: number; dirX: number; dirZ: number; rest: number;
    x: number; z: number; y: number; yaw: number; speed: number;
    gait: number; lungs: Lungs; run: number; head: number;
    watching: boolean;
};

/** A herd with its members' names (in `locals`, and for their hind parts in the physics' feed): made once, not every frame. */
type Kept = { h: Herd; keys: string[]; backs: string[] };
const kept = (h: Herd): Kept => ({ h, keys: h.members.map((_, i) => `${h.id}/${i}`), backs: h.members.map((_, i) => `${h.id}/${i}b`) });

const tmp = new Matrix4();
const leg: Step = { turn: 0, up: 0 };

/** A leg goes out or in under the body by so much of its length at most. */
const GIVES = 0.3;

export function animalLayer(S: Species) {
    return component((ctx) => {
        const root = new Group();
        root.name = S.name;
        const geos = S.parts();
        const muzzle = muzzleOf(geos.head), mouth = new Vector3();
        const far = { body: coarse(geos.body, S.far), head: coarse(geos.head, S.far * 0.7), leg: coarse(geos.leg, S.far * 0.3) };
        const gear = S.headgear?.();
        const gears = gear ? [gear, coarse(gear, S.far * 0.5)] : [];
        const pools = [geos, far].map((g, i) => ({
            bodies: new Pool(g.body, S.material, root, 32, i === 0), heads: new Pool(g.head, S.material, root, 32, i === 0),
            legs: new Pool(g.leg, S.material, root, 128, i === 0),
            gear: gears[i] ? new Pool(gears[i], S.material, root, 8, i === 0) : null,
        }));
        const three = useThree(), frustum = new Frustum(), view = new Matrix4(), ball = new Sphere(new Vector3(), 2);
        const tint = S.youngTint ?? WHITE;

        const herds = new Map<string, Kept[]>();
        const locals = new Map<string, Local>();
        let sync = 1, shrubs: Shrubs = new Map();
        const pose: DeerPose = { x: 0, z: 0, yaw: 0, moving: false, speed: 0, graze: 0 };
        const clear: XZ = [0, 0];
        const m = new Matrix4(), part = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ');
        const p = new Vector3(), scale = new Vector3(), foot = newFooting(), hooves: [number, number, number, number] = [0, 0, 0, 0];
        const solid = feed(S.name);
        let hadTame = false;
        // the tame ones there are, and the other players who hold a twig out to one (tame.ts)
        const tameKeys = new Set<string>(), givers = new Map<number, Giver>(), taken = new Set<string>();
        const lookForGivers = () => {
            for (const [id, r] of remotes) {
                const at = r.samples[r.samples.length - 1]?.e.anim === 'give' ? avatarGroups.get(id)?.position : undefined;
                if (!at) { givers.delete(id); continue; }
                const g = givers.get(id);
                if (g) { g.x = at.x; g.z = at.z; } else givers.set(id, { x: at.x, z: at.z, key: '' });
            }
            taken.clear();
            if (offer.key) taken.add(offer.key);
            for (const [id, g] of givers) { if (!remotes.has(id)) givers.delete(id); else if (g.key) taken.add(g.key); }
            for (const g of givers.values()) if (!g.key) {
                g.key = pickFor(g.x, g.z, [...tameKeys].flatMap((k) => { const L = locals.get(k); return L ? [[k, L] as const] : []; }), taken);
                if (g.key) taken.add(g.key);
            }
        };

        if (!OFF) useTimedFrame('djur', (_, rawDt) => {
            const dt = Math.min(rawDt, 0.1);
            // herds follow the loaded tiles
            sync += dt;
            if (sync > 1) {
                sync = 0;
                shrubs = shrubsNow();
                for (const id of tileData.keys()) if (!herds.has(id)) herds.set(id, S.herds(tileData.get(id)!).map(kept));
                if (S.pastured) for (const [id, list] of pastures) if (!herds.has(id)) herds.set(id, list.flatMap((q) => S.pastured!(q)).map(kept));
                for (const id of herds.keys()) if (!tileData.has(id) && !(S.pastured && pastures.has(id))) {
                    for (const { keys } of herds.get(id)!) for (const key of keys) locals.delete(key);
                    herds.delete(id);
                }
            }
            const cam = three.camera as unknown as Camera;
            frustum.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
            const t = serverNow() / 1000;
            const cars = carsAt(Math.floor(t * 1000)); // they step out of the cars' way
            const px = me.position.x, pz = me.position.z, py = me.position.y;
            solid.n = 0; solid.t = performance.now();
            let nearest = '', nearestD = Infinity, tame = false;
            if (hadTame) lookForGivers();
            tameKeys.clear();
            for (const list of herds.values()) for (const own of list) {
                const h = own.h;
                if (!h.spots.length) continue;
                for (let i = 0; i < h.members.length; i++) {
                    const mem = h.members[i];
                    const k = mem.scale ?? 1;
                    deerPose(h, i, t, pose);
                    if (cars.n > 0) { keepClear(pose.x, pose.z, cars.list, cars.n, clear); pose.x = clear[0]; pose.z = clear[1]; }
                    const key = own.keys[i];
                    let L = locals.get(key);
                    const fresh = !L;
                    if (!L) {
                        L = { sx: 0, sz: 0, fx: 0, fz: 0, flee: 0, dirX: 0, dirZ: 0, rest: 0, x: pose.x, z: pose.z, y: 0, yaw: pose.yaw, speed: 0, gait: Math.random(), lungs: newLungs(Math.random()), run: 0, head: 0, watching: false };
                        locals.set(key, L);
                    }
                    // round the bushes set out by hand, at a walk (near by, where one sees it)
                    if (Math.hypot(pose.x - px, pose.z - pz) < BUSHES) asideOf(shrubs, pose.x, pose.z, (S.body.r + 0.6 * S.body.along) * S.size * k, clear); else clear[0] = clear[1] = 0;
                    const ax = clear[0] - L.sx, az = clear[1] - L.sz, far = Math.hypot(ax, az), go = fresh || far < 1e-4 ? 1 : Math.min(1, (1.4 + pose.speed) * dt / far);
                    L.sx += ax * go; L.sz += az * go;
                    pose.x += L.sx; pose.z += L.sz;
                    // reacting to the local player
                    const bx = pose.x + L.fx, bz = pose.z + L.fz;
                    const dx = bx - px, dz = bz - pz, dist = Math.hypot(dx, dz);
                    const near = Math.abs(py - (L.y || py)) < 20 && me.anim !== RIDE_ANIM; // not while flying high above, nor at a train's window
                    if (h.tame && near && dist < nearestD && !taken.has(key)) { nearest = key; nearestD = dist; }
                    const called = h.tame && offer.on && offer.key === key;
                    let giver: Giver | null = null, fed = false;
                    if (h.tame) { tameKeys.add(key); if (!called) for (const g of givers.values()) if (g.key === key) giver = g; }
                    if (!CALM && !h.tame && near && dist < S.flee && L.flee <= 0) {
                        L.flee = S.fleeTime[0] + Math.random() * S.fleeTime[1]; L.rest = 8 + Math.random() * 6;
                        const a = Math.atan2(dz, dx) + (Math.random() - 0.5) * 0.8;
                        L.dirX = Math.cos(a); L.dirZ = Math.sin(a);
                    }
                    if (h.tame) tame = true;
                    if (called) {
                        // to the hand held out (tame.ts), wherever its family goes meanwhile
                        const to = stepTo(L.x, L.z, px, pz, S.size * k, !!mem.young, dt);
                        L.fx = to.x - pose.x; L.fz = to.z - pose.z; L.rest = 5;
                        offer.x = to.x; offer.z = to.z;
                        if (offerTick(to.there, dist, dt) === 'eats') S.onEat?.(dist);
                    } else if (giver) {
                        const to = stepTo(L.x, L.z, giver.x, giver.z, S.size * k, !!mem.young, dt);
                        L.fx = to.x - pose.x; L.fz = to.z - pose.z; L.rest = 5; fed = to.there;
                    } else if (L.flee > 0) {
                        L.flee -= dt;
                        L.fx += L.dirX * S.fleeSpeed * dt; L.fz += L.dirZ * S.fleeSpeed * dt;
                    } else if (L.rest > 0) {
                        L.rest -= dt;
                    } else {
                        const o = Math.hypot(L.fx, L.fz);
                        if (o > 0.01) { const f = Math.max(0, o - S.returnSpeed * dt) / o; L.fx *= f; L.fz *= f; }
                    }
                    const x = pose.x + L.fx, z = pose.z + L.fz;
                    if (Math.hypot(x - px, z - pz) > S.view) { L.x = x; L.z = z; continue; }
                    const ground = heightAt(x, z);
                    if (ground === null) continue;
                    // speed and heading from the actual motion
                    const mx = x - L.x, mz = z - L.z, step = Math.hypot(mx, mz);
                    const v = fresh || step > 30 ? 0 : step / Math.max(dt, 1e-3);
                    L.speed += (v - L.speed) * Math.min(1, dt * 6);
                    let wantYaw = L.yaw;
                    if (step > 0.002 && !fresh) wantYaw = Math.atan2(-mx, -mz);
                    else if (!pose.moving) wantYaw = pose.yaw;
                    const watching = !CALM && near && dist < (h.tame ? 7 : S.alert) && L.flee <= 0;
                    if (watching && L.speed < 0.3) wantYaw = Math.atan2(dx, dz); // face the player
                    if (giver && fed) wantYaw = Math.atan2(x - giver.x, z - giver.z);
                    if (watching && !L.watching && S.onAlert && !h.tame) S.onAlert(x, ground, z, dist);
                    L.watching = watching;
                    L.yaw += wrapAngle(wantYaw - L.yaw) * Math.min(1, dt * (L.speed > 3 ? 8 : 3));
                    L.x = x; L.z = z; L.y = ground;
                    // solid near the player: two capsules along the body (MoverBodies.tsx)
                    if (Math.hypot(x - px, z - pz) < FEED_RANGE) {
                        const sz = S.size * k, a = S.body.along * sz, fx = -Math.sin(L.yaw) * a, fz = -Math.cos(L.yaw) * a;
                        feedPush(solid, key, x + fx, ground, z + fz, S.body.r * sz, S.body.h * sz);
                        feedPush(solid, own.backs[i], x - fx, ground, z - fz, S.body.r * sz, S.body.h * sz);
                    }
                    const headTarget = watching || giver || L.speed > 0.3 ? 0 : pose.graze;
                    L.head += (headTarget - L.head) * Math.min(1, dt * 2.5);

                    // gait: walk (diagonal pairs), then bound (fore pair, hind pair) or a fast trot;
                    // small legs take more strides for the same speed
                    const running = L.speed > S.stride.runAbove;
                    L.gait += dt * L.speed / ((running ? S.stride.run : S.stride.walk) * k);
                    const ph = L.gait * Math.PI * 2;
                    L.run += ((running ? 1 : 0) - L.run) * Math.min(1, dt * 7);
                    const much = Math.min(1, L.speed / 0.2), walks = much * (1 - L.run);
                    const dip = ((S.bound ? 0 : 0.03 * Math.abs(Math.sin(ph))) * L.run + 0.01 * Math.sin(ph * 2) * walks) * k, bob = dip + (S.bound ? 0.14 * leap(L.gait) * L.run * k : 0);
                    const rocks = S.bound ? 0.13 * rock(L.gait) * L.run : 0, pitch = rocks - L.head * 0.08;

                    standsAt(x, ground, z, L.yaw, S.body.r * 0.7 * S.size * k, (S.body.along + S.body.r * 0.7) * S.size * k, UNDER_FEET * contactAt(Math.hypot(x - px, z - pz), SMALL_FAR));
                    // far off, only what the camera sees; near by, also what may throw a shadow into its picture
                    const close = Math.hypot(x - px, z - pz) < NEAR;
                    if (!close && !frustum.intersectsSphere((ball.center.set(x, ground + 0.5, z), ball))) continue;
                    const { bodies, heads, legs, gear: gearPool } = pools[close ? 0 : 1];

                    const c = mem.coat ?? (mem.young ? tint : WHITE);
                    const s = S.size * k, legsAt = S.rig.legs, sin = Math.sin(L.yaw), cos = Math.cos(L.yaw);
                    // on a slope: by the ground under each hoof near by, along the body alone from far off
                    const under = (lx: number, lz: number) => heightAt(x + (lx * cos + lz * sin) * s, z + (lz * cos - lx * sin) * s) ?? ground;
                    const fore = legsAt[0]![2], hind = legsAt[2]![2], wide = legsAt[1]![0] - legsAt[0]![0];
                    if (close) for (let li = 0; li < 4; li++) hooves[li] = under(legsAt[li]![0], legsAt[li]![2]);
                    else { hooves[0] = hooves[1] = under(0, fore); hooves[2] = hooves[3] = under(0, hind); }
                    footing(hooves, (hind - fore) * s, wide * s, GIVES * legsAt[0]![1] * s, foot);
                    // (walking, the weight goes over the legs of one side and then the other's)
                    e.set(foot.pitch + pitch, L.yaw, foot.roll + 0.018 * Math.sin(ph) * walks);
                    q.setFromEuler(e);
                    m.compose(p.set(x, foot.y + bob - L.head * S.head.dip * k, z), q, scale.set(s, s, s));
                    bodies.push(m, c);
                    // head: up and alert, or down to the ground (a boar's snout works side to side)
                    const eats = fed || (called && offer.eating);
                    const headPitch = eats ? (mem.young ? 0.42 : -0.32) + 0.05 * Math.sin(t * 9) : watching ? S.head.watch : S.head.down * L.head + 0.25 * L.run + 0.045 * Math.sin(ph * 2 + 1) * walks;
                    const sway = S.head.sway * L.head * Math.sin(t * 2.3 + mem.phase);
                    e.set(headPitch, sway, 0);
                    part.makeRotationFromEuler(e).setPosition(0, S.rig.neck.y - (S.head.reach ?? 0) * (eats || watching ? 0 : L.head), S.rig.neck.z);
                    heads.push(tmp.multiplyMatrices(m, part), c);
                    if (breath.now > 0 && dist < BREATH_SEEN) {
                        mouth.set(0, muzzle.y, muzzle.z).applyMatrix4(tmp);
                        breath.breathe(L.lungs, dt, L.speed * 0.6, mouth.x, mouth.y, mouth.z, -Math.sin(L.yaw), -Math.cos(L.yaw), muzzle.big * s);
                    }
                    if (gearPool && mem.male) gearPool.push(tmp, c);
                    for (let li = 0; li < S.rig.legs.length; li++) {
                        const at = S.rig.legs[li];
                        const len = at[1], long = 1 / S.size;
                        let swing = 0, lift = 0;
                        if (L.run < 0.99) { stepAt('walk', li, L.gait, len, S.stride.walk * long, much, leg); swing = leg.turn * (1 - L.run); lift = leg.up * (1 - L.run); }
                        if (L.run > 0.01) { stepAt(S.bound ? 'bound' : 'trot', li, L.gait, len, S.stride.run * long, much, leg); swing += leg.turn * L.run; lift += leg.up * L.run; }
                        // (the hooves go by the ground, not by how the body rocks over them)
                        swing -= rocks;
                        lift += at[2] * rocks - dip / s + foot.up[li]! / s;
                        if (!running && L.head > 0.5 && li < 2) swing += (li === 0 ? 0.12 : -0.05) * L.head; // splayed to reach the ground
                        part.makeRotationX(swing).setPosition(at[0], at[1] + lift, at[2]);
                        legs.push(tmp.multiplyMatrices(m, part), c);
                    }
                }
            }
            // (only the layer that has tame ones: the others know nothing of the offer)
            if (tame || hadTame) { offer.near = nearest; offer.nearD = nearestD; if (!tame) endOffer(); hadTame = tame; }
            for (const q of pools) { q.bodies.flush(); q.heads.flush(); q.legs.flush(); q.gear?.flush(); }
        });

        ctx.onUnmounted(() => {
            solid.n = 0;
            for (const q of pools) { q.bodies.dispose(); q.heads.dispose(); q.legs.dispose(); q.gear?.dispose(); }
            for (const g of [geos, far]) { g.body.dispose(); g.head.dispose(); g.leg.dispose(); }
            for (const g of gears) g.dispose();
        });
        return () => <primitive object={root} />;
    });
}

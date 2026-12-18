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
import { Color, Group, InstancedMesh, Matrix4, Quaternion, Vector3, Euler, Frustum, Sphere, type BufferGeometry, type Camera, type Material } from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { tileData } from '../world/tileIndex.ts';
import { serverNow } from '../trains/timetable.ts';
import { deerPose, keepClear, type Herd, type DeerPose, type XZ } from './herds.ts';
import { carsAt } from '../traffic/passing.ts';
import { TOUCH } from '../device.ts';
import { coarse } from './coarse.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { feed, feedPush, FEED_RANGE } from '../physics/feeds.ts';

export type Rig = {
    neck: { y: number; z: number };
    /** [x, y, z] of left fore, right fore, left hind, right hind */
    legs: [number, number, number][];
};

export type Species = {
    name: string;
    herds(t: GenTile): Herd[];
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
    legSwing: { walk: number; run: number };
    head: {
        watch: number;     // head pitch while watching the player
        down: number;      // head pitch with the head right down (grazing, rooting)
        sway: number;      // side-to-side swing while down (a boar's snout working the turf)
        dip: number;       // how much the body sinks with the head down
    };
    youngTint?: Color;
    /** a part on the head that only the males carry (a bull moose's antlers), in the head's frame */
    headgear?: () => BufferGeometry;
    /** called (on this client only) when one of them first looks up at the local player, with its
     *  place and how far off the player is: a call, a snort */
    onAlert?: (x: number, y: number, z: number, dist: number) => void;
    /** drawn within this distance of the player (m) */
    view: number;
    /** how coarse it is from farther off (m, coarse.ts) */
    far: number;
};

/** Dev: `?deer=calm` lets you walk right up to the animals (they neither watch nor flee); with
 *  `?deer=off` there are none. */
const DEER = new URLSearchParams(location.search).get('deer'), CALM = DEER === 'calm', OFF = DEER === 'off';
/** Within this distance of the player an animal has all its detail, and a shadow (m). */
const NEAR = TOUCH ? 32 : 48;

/** Local (per-client) state of one animal. */
type Local = {
    fx: number; fz: number;         // flight offset from the shared pose
    flee: number; dirX: number; dirZ: number; rest: number;
    x: number; z: number; y: number; yaw: number; speed: number;
    gait: number; head: number;
    watching: boolean;
};

const tmp = new Matrix4();
const WHITE = new Color(1, 1, 1);

class Pool {
    mesh: InstancedMesh;
    n = 0;
    constructor(private geo: BufferGeometry, private mat: Material, private root: Group, cap: number, private shadow: boolean) { this.mesh = this.make(cap); }
    private make(cap: number) {
        const m = new InstancedMesh(this.geo, this.mat, cap);
        m.count = 0; m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = true;
        m.setColorAt(0, WHITE);
        this.root.add(m);
        return m;
    }
    push(mat: Matrix4, c: Color) {
        if (this.n >= this.mesh.instanceMatrix.count) {
            const old = this.mesh;
            this.mesh = this.make(old.instanceMatrix.count * 2);
            const oc = new Color();
            for (let i = 0; i < this.n; i++) {
                old.getMatrixAt(i, tmp); this.mesh.setMatrixAt(i, tmp);
                old.getColorAt(i, oc); this.mesh.setColorAt(i, oc);
            }
            this.root.remove(old); old.dispose();
        }
        this.mesh.setColorAt(this.n, c);
        this.mesh.setMatrixAt(this.n++, mat);
    }
    flush() {
        this.mesh.count = this.n;
        this.mesh.visible = this.n > 0;
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
        this.n = 0;
    }
    dispose() { this.root.remove(this.mesh); this.mesh.dispose(); }
}


export function animalLayer(S: Species) {
    return component((ctx) => {
        const root = new Group();
        root.name = S.name;
        const geos = S.parts();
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

        const herds = new Map<string, Herd[]>();
        const locals = new Map<string, Local>();
        let sync = 1;
        const pose: DeerPose = { x: 0, z: 0, yaw: 0, moving: false, speed: 0, graze: 0 };
        const clear: XZ = [0, 0];
        const m = new Matrix4(), part = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ');
        const p = new Vector3(), scale = new Vector3();
        const solid = feed(S.name);

        if (!OFF) useTimedFrame('djur', (_, rawDt) => {
            const dt = Math.min(rawDt, 0.1);
            // herds follow the loaded tiles
            sync += dt;
            if (sync > 1) {
                sync = 0;
                for (const id of tileData.keys()) if (!herds.has(id)) herds.set(id, S.herds(tileData.get(id)!));
                for (const id of herds.keys()) if (!tileData.has(id)) {
                    for (const h of herds.get(id)!) h.members.forEach((__, i) => locals.delete(`${h.id}/${i}`));
                    herds.delete(id);
                }
            }
            const cam = three.camera as unknown as Camera;
            frustum.setFromProjectionMatrix(view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
            const t = serverNow() / 1000;
            const cars = carsAt(Math.floor(t * 1000)); // they step out of the cars' way
            const px = me.position.x, pz = me.position.z, py = me.position.y;
            solid.n = 0; solid.t = performance.now();
            for (const list of herds.values()) for (const h of list) {
                if (!h.spots.length) continue;
                for (let i = 0; i < h.members.length; i++) {
                    const mem = h.members[i];
                    const k = mem.scale ?? 1;
                    deerPose(h, i, t, pose);
                    if (cars.n > 0) { keepClear(pose.x, pose.z, cars.list, cars.n, clear); pose.x = clear[0]; pose.z = clear[1]; }
                    const key = `${h.id}/${i}`;
                    let L = locals.get(key);
                    const fresh = !L;
                    if (!L) {
                        L = { fx: 0, fz: 0, flee: 0, dirX: 0, dirZ: 0, rest: 0, x: pose.x, z: pose.z, y: 0, yaw: pose.yaw, speed: 0, gait: Math.random(), head: 0, watching: false };
                        locals.set(key, L);
                    }
                    // reacting to the local player
                    const bx = pose.x + L.fx, bz = pose.z + L.fz;
                    const dx = bx - px, dz = bz - pz, dist = Math.hypot(dx, dz);
                    const near = Math.abs(py - (L.y || py)) < 20 && me.anim !== RIDE_ANIM; // not while flying high above, nor at a train's window
                    if (!CALM && near && dist < S.flee && L.flee <= 0) {
                        L.flee = S.fleeTime[0] + Math.random() * S.fleeTime[1]; L.rest = 8 + Math.random() * 6;
                        const a = Math.atan2(dz, dx) + (Math.random() - 0.5) * 0.8;
                        L.dirX = Math.cos(a); L.dirZ = Math.sin(a);
                    }
                    if (L.flee > 0) {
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
                    const watching = !CALM && near && dist < S.alert && L.flee <= 0;
                    if (watching && L.speed < 0.3) wantYaw = Math.atan2(dx, dz); // face the player
                    if (watching && !L.watching && S.onAlert) S.onAlert(x, ground, z, dist);
                    L.watching = watching;
                    L.yaw += wrapAngle(wantYaw - L.yaw) * Math.min(1, dt * (L.speed > 3 ? 8 : 3));
                    L.x = x; L.z = z; L.y = ground;
                    // solid near the player: two capsules along the body (MoverBodies.tsx)
                    if (Math.hypot(x - px, z - pz) < FEED_RANGE) {
                        const sz = S.size * k, a = S.body.along * sz, fx = -Math.sin(L.yaw) * a, fz = -Math.cos(L.yaw) * a;
                        feedPush(solid, key, x + fx, ground, z + fz, S.body.r * sz, S.body.h * sz);
                        feedPush(solid, `${key}b`, x - fx, ground, z - fz, S.body.r * sz, S.body.h * sz);
                    }
                    const headTarget = watching || L.speed > 0.3 ? 0 : pose.graze;
                    L.head += (headTarget - L.head) * Math.min(1, dt * 2.5);

                    // gait: walk (diagonal pairs), then bound (fore pair, hind pair) or a fast trot;
                    // small legs take more strides for the same speed
                    const running = L.speed > S.stride.runAbove;
                    const bounding = running && S.bound;
                    L.gait += dt * L.speed / ((running ? S.stride.run : S.stride.walk) * k);
                    const ph = L.gait * Math.PI * 2;
                    const amp = running ? S.legSwing.run : Math.min(L.speed / (S.stride.walk * k), 1) * S.legSwing.walk;
                    const bob = (bounding ? 0.12 * Math.max(0, Math.sin(ph)) : (running ? 0.03 : 0.012) * Math.abs(Math.sin(ph * 2)) * (amp > 0.05 ? 1 : 0)) * k;
                    const pitch = (bounding ? 0.12 * Math.sin(ph + 0.6) : 0) - L.head * 0.08;
                    // slope: pitch along the ground
                    const fy = heightAt(x - Math.sin(L.yaw) * 0.5, z - Math.cos(L.yaw) * 0.5) ?? ground;
                    const by = heightAt(x + Math.sin(L.yaw) * 0.5, z + Math.cos(L.yaw) * 0.5) ?? ground;
                    const slope = Math.atan2(fy - by, 1);

                    // far off, only what the camera sees; near by, also what may throw a shadow into its picture
                    const close = Math.hypot(x - px, z - pz) < NEAR;
                    if (!close && !frustum.intersectsSphere((ball.center.set(x, ground + 0.5, z), ball))) continue;
                    const { bodies, heads, legs, gear: gearPool } = pools[close ? 0 : 1];

                    const c = mem.young ? tint : WHITE;
                    const s = S.size * k;
                    e.set(slope + pitch, L.yaw, 0);
                    q.setFromEuler(e);
                    m.compose(p.set(x, ground + bob - L.head * S.head.dip * k, z), q, scale.set(s, s, s));
                    bodies.push(m, c);
                    // head: up and alert, or down to the ground (a boar's snout works side to side)
                    const headPitch = watching ? S.head.watch : S.head.down * L.head + (running ? 0.25 : 0);
                    const sway = S.head.sway * L.head * Math.sin(t * 2.3 + mem.phase);
                    e.set(headPitch, sway, 0);
                    part.makeRotationFromEuler(e).setPosition(0, S.rig.neck.y, S.rig.neck.z);
                    heads.push(tmp.multiplyMatrices(m, part), c);
                    if (gearPool && mem.male) gearPool.push(tmp, c);
                    S.rig.legs.forEach(([lx, ly, lz], li) => {
                        const fore = li < 2;
                        const off = bounding ? (fore ? 0 : 0.5) + (li % 2) * 0.08 : [0.25, 0.75, 0, 0.5][li];
                        let swing = amp * Math.sin(ph + off * Math.PI * 2);
                        if (!running && L.head > 0.5 && fore) swing += (li === 0 ? 0.12 : -0.05) * L.head; // splayed to reach the ground
                        part.makeRotationX(swing).setPosition(lx, ly, lz);
                        legs.push(tmp.multiplyMatrices(m, part), c);
                    });
                }
            }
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

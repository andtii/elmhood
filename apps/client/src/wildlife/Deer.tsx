// Roe deer around Älmhult. Positions come from herds.ts (the same on every client, from the shared
// clock); on top of that each client lets its deer react to its own player: they look up when
// someone comes close and bound away when someone comes too close, then wander back. All deer are
// drawn with three InstancedMeshes (body, head, legs) rewritten every frame.
import { component } from 'sigx';
import { useFrame } from '@sigx/three';
import { Group, InstancedMesh, Matrix4, Quaternion, Vector3, Euler, type BufferGeometry } from 'three';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { tileData } from '../world/tileIndex.ts';
import { serverNow } from '../trains/timetable.ts';
import { makeHerds, deerPose, type Herd, type DeerPose } from './herds.ts';
import { RIG, deerBody, deerHead, deerLeg, deerMaterial } from './model.ts';

const VIEW = 320;        // draw deer within this distance of the player
const SIZE = 1.15;       // a touch larger than life, so they read at a distance
const ALERT = 25;        // metres: look up and watch the player
const FLEE = 9;          // metres: bound away
const FLEE_SPEED = 9;    // m/s
const RETURN_SPEED = 1.2; // m/s, walking back to the herd afterwards
/** Dev: `?deer=calm` lets you walk right up to them (they neither watch nor flee), to look at the model. */
const CALM = new URLSearchParams(location.search).get('deer') === 'calm';

/** Local (per-client) state of one deer. */
type Local = {
    fx: number; fz: number;         // flight offset from the shared pose
    flee: number; dirX: number; dirZ: number; rest: number;
    x: number; z: number; y: number; yaw: number; speed: number;
    gait: number; head: number; seen: number;
};

class Pool {
    mesh: InstancedMesh;
    n = 0;
    constructor(private geo: BufferGeometry, private root: Group, cap: number) { this.mesh = this.make(cap); }
    private make(cap: number) {
        const m = new InstancedMesh(this.geo, deerMaterial, cap);
        m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
        this.root.add(m);
        return m;
    }
    push(mat: Matrix4) {
        if (this.n >= this.mesh.instanceMatrix.count) {
            const old = this.mesh;
            this.mesh = this.make(old.instanceMatrix.count * 2);
            for (let i = 0; i < this.n; i++) { old.getMatrixAt(i, tmp); this.mesh.setMatrixAt(i, tmp); }
            this.root.remove(old); old.dispose();
        }
        this.mesh.setMatrixAt(this.n++, mat);
    }
    flush() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.n = 0; }
    dispose() { this.root.remove(this.mesh); this.mesh.dispose(); }
}
const tmp = new Matrix4();

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export const Deer = component((ctx) => {
    const root = new Group();
    root.name = 'deer';
    const geos = { body: deerBody(), head: deerHead(), leg: deerLeg() };
    const bodies = new Pool(geos.body, root, 32), heads = new Pool(geos.head, root, 32), legs = new Pool(geos.leg, root, 128);

    const herds = new Map<string, Herd[]>();
    const locals = new Map<string, Local>();
    let sync = 1;
    const pose: DeerPose = { x: 0, z: 0, yaw: 0, moving: false, speed: 0, graze: 0 };
    const m = new Matrix4(), part = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ');
    const p = new Vector3(), one = new Vector3(SIZE, SIZE, SIZE);

    useFrame((_, rawDt) => {
        const dt = Math.min(rawDt, 0.1);
        // herds follow the loaded tiles
        sync += dt;
        if (sync > 1) {
            sync = 0;
            for (const id of tileData.keys()) if (!herds.has(id)) herds.set(id, makeHerds(tileData.get(id)!));
            for (const id of herds.keys()) if (!tileData.has(id)) {
                for (const h of herds.get(id)!) h.members.forEach((__, i) => locals.delete(`${h.id}/${i}`));
                herds.delete(id);
            }
        }
        const t = serverNow() / 1000;
        const px = me.position.x, pz = me.position.z, py = me.position.y;
        for (const list of herds.values()) for (const h of list) {
            if (!h.spots.length) continue;
            for (let i = 0; i < h.members.length; i++) {
                deerPose(h, i, t, pose);
                const key = `${h.id}/${i}`;
                let L = locals.get(key);
                const fresh = !L;
                if (!L) {
                    L = { fx: 0, fz: 0, flee: 0, dirX: 0, dirZ: 0, rest: 0, x: pose.x, z: pose.z, y: 0, yaw: pose.yaw, speed: 0, gait: Math.random(), head: 0, seen: 0 };
                    locals.set(key, L);
                }
                // reacting to the local player
                const bx = pose.x + L.fx, bz = pose.z + L.fz;
                const dx = bx - px, dz = bz - pz, dist = Math.hypot(dx, dz);
                const near = Math.abs(py - (L.y || py)) < 20; // not while flying high above
                if (!CALM && near && dist < FLEE && L.flee <= 0) {
                    L.flee = 2.5 + Math.random(); L.rest = 8 + Math.random() * 6;
                    const a = Math.atan2(dz, dx) + (Math.random() - 0.5) * 0.8;
                    L.dirX = Math.cos(a); L.dirZ = Math.sin(a);
                }
                if (L.flee > 0) {
                    L.flee -= dt;
                    L.fx += L.dirX * FLEE_SPEED * dt; L.fz += L.dirZ * FLEE_SPEED * dt;
                } else if (L.rest > 0) {
                    L.rest -= dt;
                } else {
                    const o = Math.hypot(L.fx, L.fz);
                    if (o > 0.01) { const k = Math.max(0, o - RETURN_SPEED * dt) / o; L.fx *= k; L.fz *= k; }
                }
                const x = pose.x + L.fx, z = pose.z + L.fz;
                if (Math.hypot(x - px, z - pz) > VIEW) { L.x = x; L.z = z; continue; }
                const ground = heightAt(x, z);
                if (ground === null) continue;
                // speed and heading from the actual motion
                const mx = x - L.x, mz = z - L.z, step = Math.hypot(mx, mz);
                const v = fresh || step > 30 ? 0 : step / Math.max(dt, 1e-3);
                L.speed += (v - L.speed) * Math.min(1, dt * 6);
                let wantYaw = L.yaw;
                if (step > 0.002 && !fresh) wantYaw = Math.atan2(-mx, -mz);
                else if (!pose.moving) wantYaw = pose.yaw;
                const watching = !CALM && near && dist < ALERT && L.flee <= 0;
                if (watching && L.speed < 0.3) wantYaw = Math.atan2(dx, dz); // face the player
                L.yaw += wrap(wantYaw - L.yaw) * Math.min(1, dt * (L.speed > 3 ? 8 : 3));
                L.x = x; L.z = z; L.y = ground;
                const headTarget = watching || L.speed > 0.3 ? 0 : pose.graze;
                L.head += (headTarget - L.head) * Math.min(1, dt * 2.5);

                // gait: walk (diagonal pairs) or bound (fore pair, hind pair)
                const running = L.speed > 2.5;
                L.gait += dt * L.speed / (running ? 2.6 : 1.1);
                const ph = L.gait * Math.PI * 2;
                const amp = running ? 0.75 : Math.min(L.speed / 1.1, 1) * 0.38;
                const bob = running ? 0.12 * Math.max(0, Math.sin(ph)) : 0.012 * Math.abs(Math.sin(ph * 2)) * (amp > 0.05 ? 1 : 0);
                const pitch = (running ? 0.12 * Math.sin(ph + 0.6) : 0) - L.head * 0.08;
                // slope: pitch along the ground
                const fy = heightAt(x - Math.sin(L.yaw) * 0.5, z - Math.cos(L.yaw) * 0.5) ?? ground;
                const by = heightAt(x + Math.sin(L.yaw) * 0.5, z + Math.cos(L.yaw) * 0.5) ?? ground;
                const slope = Math.atan2(fy - by, 1);

                e.set(slope + pitch, L.yaw, 0);
                q.setFromEuler(e);
                m.compose(p.set(x, ground + bob - L.head * 0.04, z), q, one);
                bodies.push(m);
                // head: up and alert, or down to the grass
                const headPitch = watching ? 0.15 : -1.95 * L.head + (running ? 0.25 : 0);
                part.makeRotationX(headPitch).setPosition(0, RIG.neck.y, RIG.neck.z);
                heads.push(tmp.multiplyMatrices(m, part));
                RIG.legs.forEach(([lx, ly, lz], li) => {
                    const fore = li < 2;
                    const off = running ? (fore ? 0 : 0.5) + (li % 2) * 0.08 : [0.25, 0.75, 0, 0.5][li];
                    let swing = amp * Math.sin(ph + off * Math.PI * 2);
                    if (!running && L.head > 0.5 && fore) swing += (li === 0 ? 0.12 : -0.05) * L.head; // splayed to reach the grass
                    part.makeRotationX(swing).setPosition(lx, ly, lz);
                    legs.push(tmp.multiplyMatrices(m, part));
                });
            }
        }
        bodies.flush(); heads.flush(); legs.flush();
    });

    ctx.onUnmounted(() => {
        bodies.dispose(); heads.dispose(); legs.dispose();
        geos.body.dispose(); geos.head.dispose(); geos.leg.dispose();
    });
    return () => <primitive object={root} />;
});

// Car traffic, drawn (docs/design/traffic.md). The server simulates the cars and sends each car's
// motion segment when it changes (store.ts); every frame each car's pose comes from its segment
// at the frame's sim time, so all players see the same car in the same place. Two InstancedMeshes
// per car type (painted body, trim), rewritten every frame; no allocation per frame.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import { Color, Euler, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import { BRAKE, LEFT, RIGHT, type CarPose } from '@elmhood/traffic';
import { me, teleport } from '../state.ts';
import { serverNow, startTimetable } from '../trains/timetable.ts';
import { renderTime } from '../physics/loop.ts';
import { figureMaterial } from '../kuller/material.ts';
import { environment } from '../sky/environment.ts';
import { Glare, beamGeometry, beamMaterial, lightsOn } from '../sky/headlights.ts';
import { light } from '../sky/materials.ts';
import { traffic, startTraffic } from './store.ts';
import { carModels, paintOf } from './models.ts';
import { carGround, newGround, type Ground } from './ground.ts';
import { pruneHeights } from './heights.ts';

/** Draw cars within this distance of the player (m); the server sends the 3×3 tiles around us. */
const VIEW = 420;
/** Indicators: on and off for this long each (ms). */
const BLINK_MS = 400;
/** Headlights light the road within this distance of the player (m). */
const BEAM = 130;
const SIDES = [-1, 1] as const;

class Pool {
    mesh: InstancedMesh;
    n = 0;
    constructor(private geo: BufferGeometry, private mat: Material, private root: Group, cap: number, private painted: boolean, private shadows = true) {
        this.mesh = this.make(cap);
    }
    private make(cap: number) {
        const m = new InstancedMesh(this.geo, this.mat, cap);
        m.count = 0;
        m.frustumCulled = false;
        m.castShadow = this.shadows;
        m.receiveShadow = this.shadows;
        if (this.painted) m.setColorAt(0, new Color(1, 1, 1));
        this.root.add(m);
        return m;
    }
    push(m: Matrix4, paint: Color | null) {
        if (this.n >= this.mesh.instanceMatrix.count) {
            const old = this.mesh;
            this.mesh = this.make(old.instanceMatrix.count * 2);
            for (let i = 0; i < this.n; i++) {
                old.getMatrixAt(i, tmp); this.mesh.setMatrixAt(i, tmp);
                if (this.painted) { old.getColorAt(i, tmpC); this.mesh.setColorAt(i, tmpC); }
            }
            this.root.remove(old); old.dispose();
        }
        this.mesh.setMatrixAt(this.n, m);
        if (paint) this.mesh.setColorAt(this.n, paint);
        this.n++;
    }
    flush() {
        this.mesh.count = this.n;
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
        this.n = 0;
    }
    dispose() { this.root.remove(this.mesh); this.mesh.dispose(); }
}
const tmp = new Matrix4();
const tmpC = new Color();

/** A car's world matrix from its pose and the road under it (wheels on the road, pitched with it). */
export function carMatrix(p: CarPose, g: Ground, out: Matrix4, q: Quaternion, e: Euler, v: Vector3, s: Vector3): Matrix4 {
    e.set(g.pitch, p.yaw, 0, 'YXZ');
    q.setFromEuler(e);
    v.set(p.x, g.y, p.z);
    return out.compose(v, q, s);
}

export const Cars = component((ctx) => {
    const three = useThree();
    startTimetable();
    startTraffic();
    const root = new Group();
    root.name = 'cars';
    const bodyMat = figureMaterial;
    const trimMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 });
    trimMat.defines!.NO_WEATHER = '';
    const models = carModels();
    const bodies = models.map((m) => new Pool(m.body, bodyMat, root, 16, true));
    const trims = models.map((m) => new Pool(m.trim, trimMat, root, 16, false));
    // lamps that light up (unlit material, drawn only while on): brake lights, indicators
    const lampMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const brakes = models.map((m) => new Pool(m.brake, lampMat, root, 16, false, false));
    const lefts = models.map((m) => new Pool(m.left, lampMat, root, 8, false, false));
    const rights = models.map((m) => new Pool(m.right, lampMat, root, 8, false, false));
    // head and tail lamps, lit at night and in bad weather; the headlights' light on the road
    const nights = models.map((m) => new Pool(m.lamps, lampMat, root, 16, false, false));
    const beamGeo = beamGeometry(2.2);
    const beams = new Pool(beamGeo, beamMaterial(), root, 16, false, false);
    const glare = new Glare();
    root.add(glare.points);
    const lamps = [...brakes, ...lefts, ...rights, ...nights, beams];

    const pose: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
    const ground = newGround();
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), one = new Vector3(1, 1, 1);
    let frames = 0;

    useTimedFrame('trafik', () => {
        const view = traffic.view;
        if (!view) return;
        const rt = renderTime();
        const t = rt !== null && Number.isFinite(rt) ? rt : serverNow();
        // indicators blink on the server clock, so every client blinks a car's in step
        const blink = Math.floor(t / BLINK_MS) % 2 === 0;
        const dark = lightsOn(light.night, light.grey, Math.max(environment.rain, environment.snowfall, environment.fog));
        const cam = three.camera.position;
        const px = me.position.x, pz = me.position.z;
        for (const id of view.cars.keys()) {
            if (!view.pose(id, t, pose)) continue;
            const dx = pose.x - px, dz = pose.z - pz;
            if (dx * dx + dz * dz > VIEW * VIEW) continue;
            if (!carGround(id, pose, ground)) continue;
            const type = (pose.kind >> 4) % models.length;
            carMatrix(pose, ground, m, q, e, v, one);
            bodies[type].push(m, paintOf(pose.kind));
            trims[type].push(m, null);
            if (dark) {
                nights[type].push(m, null);
                if (light.night > 0.05 && dx * dx + dz * dz < BEAM * BEAM) beams.push(m, null);
                // the glare of lamps that point our way (-z is forward)
                const ax = cam.x - pose.x, az = cam.z - pose.z;
                if (-Math.sin(pose.yaw) * ax - Math.cos(pose.yaw) * az > 0.35 * Math.hypot(ax, az)) {
                    const [hx, hy, hz] = models[type].headlamp;
                    for (const sx of SIDES) { v.set(sx * hx, hy, hz - 0.05).applyMatrix4(m); glare.add(v.x, v.y, v.z); }
                }
            }
            const lit = view.signals(id, pose.v);
            if (lit & BRAKE) brakes[type].push(m, null);
            if (blink && (lit & LEFT)) lefts[type].push(m, null);
            if (blink && (lit & RIGHT)) rights[type].push(m, null);
        }
        for (const p of bodies) p.flush();
        for (const p of trims) p.flush();
        for (const p of lamps) p.flush();
        glare.flush(light.night);
        if (++frames % 600 === 0) pruneHeights();
    });

    // dev builds: lets the headless traffic check read where this client shows each car
    if (import.meta.env.DEV) {
        (window as unknown as { __traffic: unknown }).__traffic = {
            traffic,
            /** every known car at server time t (default now): [id, x, z, yaw, v] */
            cars(t?: number): (number | string)[][] {
                const view = traffic.view;
                if (!view) return [];
                const out: (number | string)[][] = [];
                const p: CarPose = { x: 0, z: 0, yaw: 0, v: 0, kind: 0, len: 0 };
                for (const id of view.cars.keys()) if (view.exact(id, t ?? serverNow(), p)) out.push([id, p.x, p.z, p.yaw, p.v, JSON.stringify(view.cars.get(id)!.seg)]);
                return out;
            },
            serverNow,
            teleport,
            /** a car's current segment and cursor (debugging) */
            seg(id: number) { const c = traffic.view?.cars.get(id); return c ? { seg: c.seg, cur: c.cur, d: c.d } : null; },
        };
    }

    ctx.onUnmounted(() => {
        for (const p of [...bodies, ...trims, ...lamps]) p.dispose();
        beamGeo.dispose();
        glare.dispose();
        trimMat.dispose();
        lampMat.dispose();
    });
    return () => <primitive object={root} />;
});

// The monster truck track in the world (depot.ts, track.ts): its earth with the jumps in it (ground.ts), the crushed
// cars, the tyres round it, the gantry over the way in and the lamps (props.ts). Made once the ground under it is there and the player
// is within reach; let go farther off. What a truck drives on or into is solid: the jumps, the wrecks, the
// tyres, the towers and masts. The wrecks are the traffic's cars (traffic/models.ts), run over, in a little
// fleet of their own with the traffic's material, so they have windows, wheels, and snow in winter as the cars do.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useRapier } from '@sigx/three-rapier';
import type RAPIER from '@dimforge/rapier3d-compat';
import { Color, DoubleSide, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, Vector3, type WebGLRenderer } from 'three';
import { onTick } from '../physics/loop.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { carModels, TAXI as TAXI_MODEL } from '../traffic/models.ts';
import { Fleet } from '../vehicles/fleet.ts';
import { vehicleMaterial } from '../vehicles/material.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { addLamps, lampHalos, removeLamps, type Lamp } from '../sky/lamps.ts';
import { light } from '../sky/materials.ts';
import { inFrame, onTrack, TRACK } from './depot.ts';
import { finishMaterial } from './finish.ts';
import { groundMaterial } from './ground.ts';
import { banner, crushed, earth, GATE, MASTS, standing, tyre, tyrePicture } from './props.ts';
import { ruts } from './ruts.ts';
import { JUMPS, tyres, WRECK, WRECKS, type Jump } from './track.ts';

/** Made within this distance of the track's middle (m), let go beyond the second. */
const MAKE = 320, DROP = 420;
/** The tyres' rubber, and the paint on the uppermost of some: by the way in and out, and at the jumps. */
const RUBBER = new Color('#232325'), PAINTS = [new Color('#c92a20'), new Color('#e9e6dd')];
/** How willingly snow lies on a wreck (as on a parked car), and how much of its paint is left. */
const SNOW = 0.9;
/** What is left of their paint: dull, some of it rust. */
const WRECK_PAINT = ['#7d4a32', '#56707d', '#8c8a7a', '#3f5a46', '#9a3b2f'];

/** The wrecks' shapes, by WRECKS' order: the traffic's cars but the taxi. */
const shapes = () => {
    const n = carModels().length, pick = (seed: number) => { const k = seed % n; return k === TAXI_MODEL ? (k + 1) % n : k; };
    return WRECKS.map((w) => pick(w.seed));
};
/** Their fleet, made once, each a shape of its own that has been run over (props.ts), with the traffic's material. */
let fleet: Fleet | null = null;
const wreckFleet = () => fleet ??= new Fleet('skrotbilar', shapes().map((k, i) => crushed(carModels()[k]!.geo, carModels()[k]!.height, WRECKS[i]!.seed)), vehicleMaterial, { near: 1, far: 1 });

/** Where each wreck is: its matrix and its box. */
function wreckPlaces(ground: (x: number, z: number) => number) {
    const models = carModels(), kinds = shapes(), q = new Quaternion(), e = new Euler();
    return WRECKS.map((w, i) => {
        const p = onTrack(w.a, w.b), model = models[kinds[i]!]!, yaw = TRACK.yaw + w.yaw, y = ground(p.x, p.z);
        // (a little askew, as they were dropped there)
        q.setFromEuler(e.set(0, yaw, ((i * 3) % 5 - 2) * 0.03, 'YXZ'));
        const m = new Matrix4().compose(new Vector3(p.x, y - 0.02, p.z), q, new Vector3(1, 1, 1));
        return { m, model: i, x: p.x, y, z: p.z, q: { x: q.x, y: q.y, z: q.z, w: q.w }, hx: model.width / 2, hz: model.len / 2, paint: new Color(WRECK_PAINT[i % WRECK_PAINT.length]!), seed: (w.seed % 97) / 97 };
    });
}

/** What is solid of a jump, a wedge: its corners in the world. */
function wedge(j: Jump, ground: number): number[] {
    const back = j.a - (j.way * j.len) / 2, lip = j.a + (j.way * j.len) / 2, pts: number[] = [];
    for (const b of [j.b - j.wide / 2, j.b + j.wide / 2]) {
        const p0 = onTrack(back, b), p1 = onTrack(lip, b);
        pts.push(p0.x, ground - 0.3, p0.z, p1.x, ground - 0.3, p1.z, p1.x, ground + j.high, p1.z);
    }
    return pts;
}
export const Track = component((ctx) => {
    const rapier = useRapier(), canvas = (useThree().gl as unknown as WebGLRenderer).domElement;
    const root = new Group();
    let made: { group: Group; colliders: RAPIER.Collider[]; dispose: () => void; frame: (gl: WebGLRenderer) => void; forget: () => void } | null = null;
    let tick = 0, since = 0, drawn = 0;
    /** Puts the wrecks in their fleet anew (it draws only those it reckons in view, as it was laid). */
    let lay: (() => void) | null = null;

    const make = (world: RAPIER.World): boolean => {
        const R = rapier.rapier!;
        const ground = (x: number, z: number) => heightAt(x, z);
        // (all of it under the track must be there)
        for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]] as const) {
            const p = onTrack(a * TRACK.half, b * TRACK.wide);
            if (ground(p.x, p.z) === null) return false;
        }
        const colliders: RAPIER.Collider[] = [], group = new Group(), over = (x: number, z: number) => ground(x, z)!, halts: (() => void)[] = [];
        // the earth, with the jumps in it, and what stands on it
        const soil = groundMaterial(), floor = new Mesh(earth(over), soil.materials), wares = finishMaterial(), still = new Mesh(standing(over), wares);
        floor.receiveShadow = floor.castShadow = still.receiveShadow = still.castShadow = true;
        wares.live.snow.value = 1;
        group.add(floor, still);
        halts.push(soil.dispose, () => { floor.geometry.dispose(); still.geometry.dispose(); wares.dispose(); });
        for (const j of JUMPS) {
            const mid = onTrack(j.a, j.b), hull = R.ColliderDesc.convexHull(new Float32Array(wedge(j, ground(mid.x, mid.z)!)));
            if (hull) colliders.push(world.createCollider(hull.setFriction(0.9)));
        }
        // the crushed cars (drawn by their fleet, below)
        const wrecks = wreckPlaces(over);
        for (const w of wrecks) colliders.push(world.createCollider(R.ColliderDesc.cuboid(w.hx, WRECK.high / 2, w.hz).setTranslation(w.x, w.y + WRECK.high / 2, w.z).setRotation(w.q).setFriction(0.8)));
        // the tyres round the edge: two high, half buried, none quite as the next
        const ring = tyres(), pic = tyrePicture(), rubber = new MeshStandardMaterial({ map: pic.map, bumpMap: pic.bump, bumpScale: 1.6, roughness: 0.9, side: DoubleSide }), stack = new InstancedMesh(tyre(), rubber, ring.length * 2);
        const q = new Quaternion(), e = new Euler(), m = new Matrix4(), v = new Vector3(), one = new Vector3(1, 1, 1);
        ring.forEach((t, i) => {
            const g0 = ground(t.x, t.z)!, f = inFrame(t.x, t.z), paint = Math.abs(f.a) > TRACK.half - 0.1 && Math.abs(f.b) < 9 || i % 8 < 2;
            [0.17, 0.5].forEach((up, k) => {
                const s = i * 2 + k, off = ((s * 37) % 11 - 5) * 0.012;
                stack.setMatrixAt(s, m.compose(v.set(t.x + off, g0 + up, t.z - off), q.setFromEuler(e.set(((s * 13) % 7 - 3) * 0.018, s * 1.7, ((s * 5) % 7 - 3) * 0.018)), one));
                stack.setColorAt(s, k && paint ? PAINTS[i % 2]! : RUBBER);
            });
            colliders.push(world.createCollider(R.ColliderDesc.cylinder(0.4, 0.58).setTranslation(t.x, g0 + 0.4, t.z)));
        });
        stack.castShadow = stack.receiveShadow = true;
        group.add(stack);
        halts.push(() => { stack.geometry.dispose(); stack.dispose(); rubber.dispose(); pic.map.dispose(); pic.bump.dispose(); });
        // the gantry's towers and the lamps' masts (drawn with what stands, above)
        for (const [a, b, high, r] of [...GATE.b.map((b) => [-TRACK.half, b, GATE.high, 0.2] as const), ...MASTS.map((w) => [w.a, w.b, w.high, 0.15] as const)]) {
            const p = onTrack(a, b);
            colliders.push(world.createCollider(R.ColliderDesc.cylinder(high / 2, r).setTranslation(p.x, (ground(p.x, p.z) ?? 0) + high / 2, p.z)));
        }
        const lamps: Lamp[] = MASTS.map((w) => { const p = onTrack(w.a, w.b), t = onTrack(w.to.a, w.to.b); return { x: p.x, y: (ground(p.x, p.z) ?? 0) + w.high, z: p.z, r: 24, k: 1.1, pool: [t.x, t.z] }; }), halos = lampHalos(lamps);
        addLamps('monsterbana', lamps);
        group.add(halos);
        halts.push(() => { removeLamps('monsterbana'); halos.geometry.dispose(); });
        // the banner under the gantry, to be read from both sides
        const cloth = banner(), sheet = new PlaneGeometry(GATE.banner.w, GATE.banner.h), paper = new MeshStandardMaterial({ map: cloth, roughness: 0.75 }), mid = onTrack(-TRACK.half, 0), g1 = ground(mid.x, mid.z)!;
        for (const [turn, out] of [[Math.PI, -0.02], [0, 0.02]] as const) {
            const board = new Mesh(sheet, paper), p = onTrack(-TRACK.half + out * -1, 0);
            board.position.set(p.x, g1 + GATE.banner.y, p.z);
            board.rotation.y = TRACK.yaw + turn;
            board.castShadow = turn === 0;
            group.add(board);
        }
        halts.push(() => { sheet.dispose(); paper.dispose(); cloth.dispose(); });
        group.add(wreckFleet().root);
        root.add(group);
        lay = () => wreckFleet().park(() => { for (const w of wrecks) wreckFleet().push(w.model, true, w.m, w.paint, 0, 0, 0, SNOW, 0, 0, 0, w.seed); });
        made = {
            group, colliders, dispose: () => { for (const h of halts) h(); },
            forget: soil.forget,
            frame: (gl) => { soil.paint(gl); if (ruts.fresh) { ruts.fresh = false; soil.pressed.needsUpdate = true; } wares.live.lamps.value = light.night > 0.04 ? 1.6 : 0; },
        };
        return true;
    };

    const off = onTick('pre', (_dt, world) => {
        if (tick++ % 30) return;
        const f = inFrame(me.position.x, me.position.z), far = Math.hypot(Math.max(0, Math.abs(f.a) - TRACK.half), Math.max(0, Math.abs(f.b) - TRACK.wide));
        if (!made && far < MAKE) make(world);
        else if (made && far > DROP) {
            for (const c of made.colliders) world.removeCollider(c, false);
            root.remove(made.group); made.dispose(); made = null; lay = null;
            wreckFleet().park(() => {}); wreckFleet().flush();
        }
    });
    useTimedFrame('monsterbana', ({ gl }, dt) => {
        // (the marks go to the graphics card ten times a second at most)
        if (made && (drawn -= dt) <= 0) { drawn = 0.1; made.frame(gl as unknown as WebGLRenderer); }
        if (!lay || (since -= dt) > 0) return;
        since = 1;
        lay(); wreckFleet().flush();
    });
    const lost = () => made?.forget();
    canvas.addEventListener('webglcontextrestored', lost);
    ctx.onUnmounted(() => {
        off(); canvas.removeEventListener('webglcontextrestored', lost);
        if (lay) { wreckFleet().park(() => {}); wreckFleet().flush(); }
        if (made) { const w = rapier.world; if (w) for (const c of made.colliders) w.removeCollider(c, false); made.dispose(); }
    });
    return () => <primitive object={root} />;
});

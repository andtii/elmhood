// The monster truck track in the world (depot.ts, track.ts): a floor of packed earth, the jumps, the crushed
// cars, the tyres round it and the sign over the way in. Made once the ground under it is there and the player
// is within reach; let go farther off. What a truck drives on or into is solid: the jumps, the wrecks, the
// tyres, the sign's posts. The wrecks are the traffic's cars (traffic/models.ts), pressed flat, in a little
// fleet of their own with the traffic's material, so they have windows, wheels, and snow in winter as the cars do.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import type RAPIER from '@dimforge/rapier3d-compat';
import { BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Euler, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { onTick } from '../physics/loop.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { carModels, TAXI as TAXI_MODEL } from '../traffic/models.ts';
import { Fleet } from '../vehicles/fleet.ts';
import { vehicleMaterial } from '../vehicles/material.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { inFrame, onTrack, TRACK } from './depot.ts';
import { FLOOR_CELL, floorAt, JUMPS, tyres, WRECK, WRECKS, type Jump } from './track.ts';

/** Made within this distance of the track's middle (m), let go beyond the second. */
const MAKE = 320, DROP = 420;
const EARTH = '#7a5a3c', RAMP = '#8a6a48', TYRE = '#1d1d1f';
/** How willingly snow lies on a wreck (as on a parked car), and how much of its paint is left. */
const SNOW = 0.9;
/** What is left of their paint: dull, some of it rust. */
const WRECK_PAINT = ['#7d4a32', '#56707d', '#8c8a7a', '#3f5a46', '#9a3b2f'];

/** The wrecks' shapes, by WRECKS' order: the traffic's cars but the taxi. */
const shapes = () => {
    const n = carModels().length, pick = (seed: number) => { const k = seed % n; return k === TAXI_MODEL ? (k + 1) % n : k; };
    return WRECKS.map((w) => pick(w.seed));
};
/** Their fleet, made once: it shares the traffic's car shapes and material, which are never let go. */
let fleet: Fleet | null = null;
const wreckFleet = () => fleet ??= new Fleet('skrotbilar', carModels().map((m) => m.geo), vehicleMaterial, { near: WRECKS.length, far: WRECKS.length });

/** Where each wreck is: its matrix (pressed down to WRECK.high), and its box. */
function wreckPlaces(ground: (x: number, z: number) => number) {
    const models = carModels(), kinds = shapes(), q = new Quaternion(), e = new Euler();
    return WRECKS.map((w, i) => {
        const p = onTrack(w.a, w.b), model = models[kinds[i]!]!, yaw = TRACK.yaw + w.yaw, y = ground(p.x, p.z);
        // (a little askew, as they were dropped there)
        q.setFromEuler(e.set(0, yaw, ((i * 3) % 5 - 2) * 0.03, 'YXZ'));
        const m = new Matrix4().compose(new Vector3(p.x, y - 0.02, p.z), q, new Vector3(1, WRECK.high / model.height, 1));
        return { m, model: kinds[i]!, x: p.x, y, z: p.z, q: { x: q.x, y: q.y, z: q.z, w: q.w }, hx: model.width / 2, hz: model.len / 2, paint: new Color(WRECK_PAINT[i % WRECK_PAINT.length]!), seed: (w.seed % 97) / 97 };
    });
}

function painted(g: BufferGeometry, c: string): BufferGeometry {
    const n = g.toNonIndexed(), col = new Color(c), k = n.getAttribute('position').count, a = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    n.setAttribute('color', new Float32BufferAttribute(a, 3));
    if (n.getAttribute('uv')) n.deleteAttribute('uv');
    if (g !== n) g.dispose();
    return n;
}

/** A jump's wedge: the corners in the world, its foot 0.3 m into the ground so no edge shows. */
function wedge(j: Jump, ground: number): number[] {
    const back = j.a - (j.way * j.len) / 2, lip = j.a + (j.way * j.len) / 2, pts: number[] = [];
    for (const b of [j.b - j.wide / 2, j.b + j.wide / 2]) {
        const p0 = onTrack(back, b), p1 = onTrack(lip, b);
        pts.push(p0.x, ground - 0.3, p0.z, p1.x, ground - 0.3, p1.z, p1.x, ground + j.high, p1.z);
    }
    return pts;
}
/** Triangles of a wedge from its 6 corners (two side triangles, the slope, the back and the bottom). */
const WEDGE_FACES = [0, 1, 2, 3, 5, 4, 0, 2, 5, 0, 5, 3, 1, 4, 5, 1, 5, 2, 0, 3, 4, 0, 4, 1];

function sign(): { geo: BufferGeometry; mat: MeshStandardMaterial; tex: CanvasTexture } {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 160;
    const g = c.getContext('2d')!;
    g.fillStyle = '#1c2b4a'; g.fillRect(0, 0, 1024, 160);
    g.fillStyle = '#f2c14e'; g.fillRect(0, 0, 1024, 12); g.fillRect(0, 148, 1024, 12);
    g.fillStyle = '#ffffff'; g.font = 'bold 92px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('MONSTERTRUCKBANAN', 512, 84);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    return { geo: new PlaneGeometry(9, 1.4), mat: new MeshStandardMaterial({ map: tex, roughness: 0.7 }), tex };
}

export const Track = component((ctx) => {
    const rapier = useRapier();
    const root = new Group();
    let made: { group: Group; colliders: RAPIER.Collider[]; dispose: () => void } | null = null;
    let tick = 0, since = 0;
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
        const parts: BufferGeometry[] = [], colliders: RAPIER.Collider[] = [];
        // the floor: packed earth over the ground, in squares that follow it (track.ts)
        const nA = Math.ceil(TRACK.half / FLOOR_CELL), nB = Math.ceil(TRACK.wide / FLOOR_CELL), pos: number[] = [];
        const at = (i: number, k: number) => {
            const a = (i / nA) * TRACK.half, b = (k / nB) * TRACK.wide, p = onTrack(a, b);
            return [p.x, floorAt((x, z) => ground(x, z)!, a, b), p.z];
        };
        for (let i = -nA; i < nA; i++) for (let k = -nB; k < nB; k++) {
            const a = at(i, k), b = at(i + 1, k), c = at(i + 1, k + 1), d = at(i, k + 1);
            pos.push(...a, ...d, ...c, ...a, ...c, ...b);
        }
        const floor = new BufferGeometry();
        floor.setAttribute('position', new Float32BufferAttribute(pos, 3));
        floor.computeVertexNormals();
        parts.push(painted(floor, EARTH));
        // the jumps
        for (const j of JUMPS) {
            const mid = onTrack(j.a, j.b), g0 = ground(mid.x, mid.z)!, w = wedge(j, g0), tri: number[] = [];
            for (const f of WEDGE_FACES) tri.push(w[f * 3]!, w[f * 3 + 1]!, w[f * 3 + 2]!);
            const geo = new BufferGeometry();
            geo.setAttribute('position', new Float32BufferAttribute(tri, 3));
            geo.computeVertexNormals();
            parts.push(painted(geo, RAMP));
            const hull = R.ColliderDesc.convexHull(new Float32Array(w));
            if (hull) colliders.push(world.createCollider(hull.setFriction(0.9)));
        }
        // the crushed cars (drawn by their fleet, below)
        const wrecks = wreckPlaces((x, z) => ground(x, z)!);
        for (const w of wrecks) colliders.push(world.createCollider(R.ColliderDesc.cuboid(w.hx, WRECK.high / 2, w.hz).setTranslation(w.x, w.y + WRECK.high / 2, w.z).setRotation(w.q).setFriction(0.8)));
        // the tyres round the edge: two high, half buried
        for (const t of tyres()) {
            const g0 = ground(t.x, t.z)!;
            for (const up of [0.2, 0.55]) parts.push(painted(new TorusGeometry(0.42, 0.17, 6, 12).rotateX(Math.PI / 2).translate(t.x, g0 + up, t.z), TYRE));
            colliders.push(world.createCollider(R.ColliderDesc.cylinder(0.4, 0.58).setTranslation(t.x, g0 + 0.4, t.z)));
        }
        // the sign over the way in, at the trucks' end
        const posts = [-5, 5].map((b) => onTrack(-TRACK.half, b));
        for (const p of posts) {
            const g0 = ground(p.x, p.z)!;
            parts.push(painted(new CylinderGeometry(0.15, 0.15, 6, 8).translate(p.x, g0 + 3, p.z), '#c9ccd2'));
            colliders.push(world.createCollider(R.ColliderDesc.cylinder(3, 0.18).setTranslation(p.x, g0 + 3, p.z)));
        }
        const geo = mergeGeometries(parts)!;
        for (const p of parts) p.dispose();
        const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: DoubleSide });
        const mesh = new Mesh(geo, mat);
        mesh.receiveShadow = true; mesh.castShadow = true;
        const group = new Group();
        group.add(mesh);
        const s = sign(), board = new Mesh(s.geo, s.mat), mid = onTrack(-TRACK.half, 0), g1 = ground(mid.x, mid.z)!;
        board.position.set(mid.x, g1 + 5.2, mid.z);
        board.rotation.y = TRACK.yaw + Math.PI;   // (read by who drives in: it faces out of the track)
        const back = board.clone();
        back.rotation.y = TRACK.yaw;
        group.add(board, back, wreckFleet().root);
        root.add(group);
        lay = () => wreckFleet().park(() => { for (const w of wrecks) wreckFleet().push(w.model, true, w.m, w.paint, w.seed * 6, 0, 0, SNOW, 0, 0, 0, w.seed); });
        made = { group, colliders, dispose: () => { geo.dispose(); mat.dispose(); s.geo.dispose(); s.mat.dispose(); s.tex.dispose(); } };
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
    useTimedFrame('monsterbana', (_, dt) => {
        if (!lay || (since -= dt) > 0) return;
        since = 1;
        lay(); wreckFleet().flush();
    });
    ctx.onUnmounted(() => {
        off();
        if (lay) { wreckFleet().park(() => {}); wreckFleet().flush(); }
        if (made) { const w = rapier.world; if (w) for (const c of made.colliders) w.removeCollider(c, false); made.dispose(); }
    });
    return () => <primitive object={root} />;
});

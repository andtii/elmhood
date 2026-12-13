// Birds in the trees: flocks from birds.ts, drawn with two InstancedMeshes (body, wing) rewritten
// every frame. Perched birds sit in the crown with their wings folded and turn now and then; a
// flock flies to another tree with beating wings (jackdaws glide between beats). Walk under the
// tree a flock sits in and it flies off to its next tree at once (local to this client).
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { Color, Euler, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { me } from '../state.ts';
import { tileData } from '../world/tileIndex.ts';
import { serverNow } from '../trains/timetable.ts';
import { birdPose, KINDS, makeFlocks, type BirdPose } from './birds.ts';
import { liveFlocks, scaredFlocks } from './liveFlocks.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { birdBody, birdMaterial, birdWing, SIZE, TINT, WING_ROOT } from './birdModel.ts';

const VIEW = 220;      // draw birds within this distance of the player
const SCARE = 7;       // metres (along the ground) under a perched flock that flush it
const CALM = ['calm', 'off'].includes(new URLSearchParams(location.search).get('deer') ?? '');

class Pool {
    mesh: InstancedMesh;
    n = 0;
    constructor(private root: Group, private geo: InstancedMesh['geometry'], cap: number) { this.mesh = this.make(cap); }
    private make(cap: number) {
        const m = new InstancedMesh(this.geo, birdMaterial, cap);
        m.count = 0; m.frustumCulled = false; m.castShadow = false;     // up in a crown's shadow
        m.setColorAt(0, new Color(1, 1, 1));
        this.root.add(m);
        return m;
    }
    push(mat: Matrix4, c: Color) {
        if (this.n >= this.mesh.instanceMatrix.count) {
            const old = this.mesh, tmp = new Matrix4(), oc = new Color();
            this.mesh = this.make(old.instanceMatrix.count * 2);
            for (let i = 0; i < this.n; i++) { old.getMatrixAt(i, tmp); this.mesh.setMatrixAt(i, tmp); old.getColorAt(i, oc); this.mesh.setColorAt(i, oc); }
            this.root.remove(old); old.dispose();
        }
        this.mesh.setColorAt(this.n, c);
        this.mesh.setMatrixAt(this.n++, mat);
    }
    flush() {
        this.mesh.count = this.n; this.n = 0;
        this.mesh.instanceMatrix.needsUpdate = true;
        if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
    dispose() { this.root.remove(this.mesh); this.mesh.dispose(); }
}

export const Birds = component((ctx) => {
    const root = new Group();
    root.name = 'birds';
    const bodyGeo = birdBody(), wingGeo = birdWing();
    const bodies = new Pool(root, bodyGeo, 128), wings = new Pool(root, wingGeo, 256);
    const flocks = liveFlocks, scared = scaredFlocks;
    let sync = 1;
    const pose: BirdPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, flying: false, k: 0 };
    const m = new Matrix4(), part = new Matrix4(), tmp = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ');
    const p = new Vector3(), sc = new Vector3(), mirror = new Matrix4().makeScale(-1, 1, 1);

    useTimedFrame('djur', (_, rawDt) => {
        sync += Math.min(rawDt, 0.1);
        if (sync > 1) {
            sync = 0;
            for (const id of tileData.keys()) if (!flocks.has(id)) flocks.set(id, makeFlocks(tileData.get(id)!));
            for (const id of flocks.keys()) if (!tileData.has(id)) {
                for (const f of flocks.get(id)!) scared.delete(f.id);
                flocks.delete(id);
            }
        }
        const t = serverNow() / 1000;
        const px = me.position.x, py = me.position.y, pz = me.position.z;
        for (const list of flocks.values()) for (const f of list) {
            const tree0 = f.trees[0];
            if (Math.hypot(tree0.x - px, tree0.z - pz) > VIEW + 120) continue;
            const K = KINDS[f.kind], tint = TINT[f.kind], s = SIZE[f.kind];
            let sc0 = scared.get(f.id);
            for (let i = 0; i < f.birds.length; i++) {
                birdPose(f, i, t, pose, sc0);
                if (sc0 && pose.k !== sc0.k) { scared.delete(f.id); sc0 = undefined; }
                // someone walks right under the tree: the whole flock takes off
                if (!CALM && !sc0 && !pose.flying && me.anim !== RIDE_ANIM && Math.hypot(pose.x - px, pose.z - pz) < SCARE && pose.y - py < 18) {
                    sc0 = { k: pose.k, at: t };
                    scared.set(f.id, sc0);
                    birdPose(f, i, t, pose, sc0);
                }
                if (Math.hypot(pose.x - px, pose.z - pz) > VIEW) continue;
                const b = f.birds[i];
                e.set(pose.pitch, pose.yaw, 0);
                q.setFromEuler(e);
                m.compose(p.set(pose.x, pose.y, pose.z), q, sc.set(s, s, s));
                bodies.push(m, tint);
                // wings: beating in flight (a jackdaw glides now and then), folded back when perched
                let lift: number, sweep: number;
                if (pose.flying) {
                    const glide = f.kind === 'jackdaw' && Math.sin(t * 0.9 + b.phase) > 0.55;
                    lift = glide ? 0.08 : 0.95 * Math.sin((t + b.phase) * K.flap * Math.PI * 2);
                    sweep = 0;
                } else { lift = -0.25; sweep = 1.25; }
                e.set(0, sweep, lift, 'YXZ');
                part.makeRotationFromEuler(e).setPosition(WING_ROOT[0], WING_ROOT[1], WING_ROOT[2]);
                wings.push(tmp.multiplyMatrices(m, part), tint);
                wings.push(tmp.multiplyMatrices(m, mirror).multiply(part), tint);
            }
        }
        bodies.flush(); wings.flush();
    });

    ctx.onUnmounted(() => { flocks.clear(); scared.clear(); bodies.dispose(); wings.dispose(); bodyGeo.dispose(); wingGeo.dispose(); });
    return () => <primitive object={root} />;
});

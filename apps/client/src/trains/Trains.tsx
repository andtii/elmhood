// Trains moving through Älmhult. Every client computes the same positions from the shared
// timetable and the server clock (see plan.ts): no per-frame network traffic. Cars, bogies,
// wheelsets, lamps and door leaves are InstancedMeshes (one per car type), rewritten every frame.
// Car bodies use the figures' two-tone toon material (Kuller style). At the platform the doors
// slide open a few seconds after the stop and close, after the door signal, before leaving.
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Vector3, type BufferGeometry } from 'three';
import { TILE_SIZE } from '@elmhood/protocol';
import { at } from '../world/rail/railData.ts';
import { me } from '../state.ts';
import { followLine } from './lineGraph.ts';
import { serverNow, startTimetable } from './timetable.ts';
import { poseAt, type Pose } from './plan.ts';
import { basis, carFrame, currentPlans } from './carPose.ts';
import { renderTime } from '../physics/loop.ts';
import { carModels, bogieGeometry, wheelsetGeometry, lampGeometry, doorLeafGeometry, AXLE_HALF, WHEEL_R, LEAF, LIVERY, type CarType } from './models.ts';
import { figureMaterial } from '../kuller/material.ts';
import { doorSignal } from './doorSignal.ts';
import type { MeshToonMaterial } from 'three';
import grid from '../../../../town/grid.json';
import { railTownOf } from '../world/rail/towns.ts';

const AREA = {
    minX: grid.area.txMin * TILE_SIZE, maxX: (grid.area.txMax + 1) * TILE_SIZE,
    minZ: -(grid.area.tyMax + 1) * TILE_SIZE, maxZ: -grid.area.tyMin * TILE_SIZE,
};
const VIEW = 2000;      // draw trains within this distance of the player

/** Instanced mesh that grows when needed. */
class Pool {
    mesh: InstancedMesh;
    n = 0;
    constructor(private geo: BufferGeometry, private mat: MeshStandardMaterial | MeshBasicMaterial | MeshToonMaterial, private root: Group, cap: number, private shadow: boolean) {
        this.mesh = this.make(cap);
    }
    private make(cap: number) {
        const m = new InstancedMesh(this.geo, this.mat, cap);
        m.count = 0;
        m.frustumCulled = false;
        m.castShadow = this.shadow;
        m.receiveShadow = this.shadow;
        this.root.add(m);
        return m;
    }
    push(m: Matrix4) {
        if (this.n >= this.mesh.instanceMatrix.count) {
            const old = this.mesh;
            this.mesh = this.make(old.instanceMatrix.count * 2);
            for (let i = 0; i < this.n; i++) { old.getMatrixAt(i, tmp); this.mesh.setMatrixAt(i, tmp); }
            this.root.remove(old); old.dispose();
        }
        this.mesh.setMatrixAt(this.n++, m);
    }
    flush() { this.mesh.count = this.n; this.mesh.instanceMatrix.needsUpdate = true; this.n = 0; }
    dispose() { this.root.remove(this.mesh); this.mesh.dispose(); }
}
const tmp = new Matrix4();

export const Trains = component((ctx) => {
    startTimetable();
    const root = new Group();
    root.name = 'trains';
    const bodyMat = figureMaterial;
    const runMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.3 });
    const headMat = new MeshBasicMaterial({ color: '#fffbe8', toneMapped: false });
    const tailMat = new MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false });
    const models = carModels();
    const pools = new Map<CarType, Pool>();
    for (const [t, m] of models) pools.set(t, new Pool(m.geo, bodyMat, root, 8, true));
    const leafGeos = new Map(Object.keys(LIVERY).map((k) => [k, doorLeafGeometry(k as keyof typeof LIVERY)]));
    const leaves = new Map([...leafGeos].map(([k, g]) => [k, new Pool(g, bodyMat, root, 32, false)]));
    const signalled = new Set<string>();
    const tr = new Matrix4(), ml = new Matrix4();
    const bogieGeo = bogieGeometry(), wheelGeo = wheelsetGeometry(), lampGeo = lampGeometry();
    const bogies = new Pool(bogieGeo, runMat, root, 64, false);
    const wheels = new Pool(wheelGeo, runMat, root, 128, false);
    const heads = new Pool(lampGeo, headMat, root, 16, false);
    const tails = new Pool(lampGeo, tailMat, root, 16, false);

    const pose: Pose = { line: null!, head: 0, v: 0, flipped: false };
    const A = { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 }, B = { ...A }, Cq = { ...A };
    const m4 = new Matrix4(), mb = new Matrix4(), rot = new Matrix4();
    const p = new Vector3(), lp = new Vector3();

    let looked = 0;
    useTimedFrame('tåg', () => {
        // beyond Älmhult's tracks the line comes, and trains on it (lineGraph.ts)
        if (++looked % 60 === 0) followLine(me.position.x, me.position.z);
        const plans = currentPlans();
        // the physics sim time of this frame (train colliders are there), else the server clock
        const t = renderTime() ?? serverNow();
        const mx = me.position.x, mz = me.position.z;
        for (const pl of plans) {
            if (!poseAt(pl, t, pose)) continue;
            const l = pose.line;
            at(l, Math.max(0, Math.min(l.len, pose.head - pl.length / 2)), A);
            const far = Math.hypot(A.x - mx, A.z - mz);
            if (far > VIEW + pl.length) continue;
            // doors: open 4 s after stopping, signal and close 8 s before leaving
            let open = 0;
            if (pose.stand && pose.since != null && pose.until != null) {
                const ease = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
                open = ease((pose.since - 4000) / 1500) * ease((pose.until - 6500) / 1500);
                if (pose.until < 8000 && pose.since > 6000 && !signalled.has(pl.call.id)) { signalled.add(pl.call.id); doorSignal(far); }
                if (pose.until > 9000) signalled.delete(pl.call.id);
            }
            const last = pl.cars.length - 1;
            pl.cars.forEach((car, ci) => {
                const f = carFrame(l, pose.head, car, m4, A, B);
                if (!f) return;
                const { s1, s2 } = f;
                const cx = (A.x + B.x) / 2, cz = (A.z + B.z) / 2;
                // drawn where there are tiles with tracks: Älmhult's, and the line's towns' (not the country between)
                if ((cx < AREA.minX || cx > AREA.maxX || cz < AREA.minZ || cz > AREA.maxZ) && !railTownOf(Math.floor(cx / TILE_SIZE), Math.floor(-cz / TILE_SIZE))) return;
                pools.get(car.type)!.push(m4);
                // door leaves, both sides; open ones slide over the body
                const di = models.get(car.type)!.info;
                if (di.doors && di.leaf && far < 400) {
                    const pool = leaves.get(di.leaf)!, zz = (di.w ?? 1.6) + 0.035;
                    for (const d of di.doors) for (const side of [-1, 1]) for (const k of [-1, 1]) {
                        tr.makeTranslation(d + k * (LEAF.w / 2 + open * LEAF.w * 0.95), 0, side * zz);
                        pool.push(ml.copy(m4).multiply(tr));
                    }
                }
                // bogies and wheelsets
                for (const [S, s] of [[A, s1], [B, s2]] as const) {
                    basis(mb, S.tx, 0, S.tz, S.x, S.y, S.z, false);
                    bogies.push(mb);
                    for (const k of [-1, 1]) {
                        at(l, s + k * AXLE_HALF, Cq, 0);
                        rot.makeRotationZ(-(s + k * AXLE_HALF) / WHEEL_R);
                        basis(tmp, S.tx, 0, S.tz, Cq.x, Cq.y + WHEEL_R, Cq.z, false).multiply(rot);
                        wheels.push(tmp);
                    }
                }
                // lamps: white at the front of the leading cab, red at the rear
                const info = models.get(car.type)!.info;
                if (ci === 0 && info.cabFront && !car.flip) {
                    for (const L of info.lamps) heads.push(lampAt(m4, L.x + 0.05, L.y, L.z));
                }
                if (ci === last) {
                    if (info.cabFront && car.flip) { for (const L of info.lamps.slice(0, 2)) tails.push(lampAt(m4, L.x + 0.05, L.y, L.z)); }
                    else tails.push(lampAt(m4, (car.flip ? 1 : -1) * (car.len / 2 + 0.02), 1.4, 1.0));
                }
            });
        }
        for (const pool of pools.values()) pool.flush();
        for (const pool of leaves.values()) pool.flush();
        bogies.flush(); wheels.flush(); heads.flush(); tails.flush();
    });

    const lampAt = (car: Matrix4, x: number, y: number, z: number) => {
        lp.set(x, y, z).applyMatrix4(car);
        p.setFromMatrixPosition(car);
        return tmp.copy(car).setPosition(lp);
    };

    ctx.onUnmounted(() => {
        for (const pool of pools.values()) pool.dispose();
        for (const x of [bogies, wheels, heads, tails, ...leaves.values()]) x.dispose();
        for (const g of leafGeos.values()) g.dispose();
        bogieGeo.dispose(); wheelGeo.dispose(); lampGeo.dispose();
        runMat.dispose(); headMat.dispose(); tailMat.dispose();
    });
    return () => <primitive object={root} />;
});

// Trains moving through Älmhult. Every client computes the same positions from the shared
// timetable and the server clock (see plan.ts): no per-frame network traffic. Cars, bogies,
// wheelsets and lamps are InstancedMeshes (one per car type), rewritten every frame.
import { component } from 'sigx';
import { useFrame } from '@sigx/three';
import { Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Vector3, type BufferGeometry } from 'three';
import { TILE_SIZE } from '@elmhood/protocol';
import { at } from '../world/rail/railData.ts';
import { me } from '../state.ts';
import { timetable, serverNow, startTimetable } from './timetable.ts';
import { makePlans, poseAt, type Plan, type Pose } from './plan.ts';
import { carModels, bogieGeometry, wheelsetGeometry, lampGeometry, AXLE_HALF, WHEEL_R, type CarType } from './models.ts';
import grid from '../../../../town/grid.json';

const AREA = {
    minX: grid.area.txMin * TILE_SIZE, maxX: (grid.area.txMax + 1) * TILE_SIZE,
    minZ: -(grid.area.tyMax + 1) * TILE_SIZE, maxZ: -grid.area.tyMin * TILE_SIZE,
};
const VIEW = 2000;      // draw trains within this distance of the player

/** Instanced mesh that grows when needed. */
class Pool {
    mesh: InstancedMesh;
    n = 0;
    constructor(private geo: BufferGeometry, private mat: MeshStandardMaterial | MeshBasicMaterial, private root: Group, cap: number, private shadow: boolean) {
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
    const bodyMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 });
    const runMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.3 });
    const headMat = new MeshBasicMaterial({ color: '#fffbe8', toneMapped: false });
    const tailMat = new MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false });
    const models = carModels();
    const pools = new Map<CarType, Pool>();
    for (const [t, m] of models) pools.set(t, new Pool(m.geo, bodyMat, root, 8, true));
    const bogieGeo = bogieGeometry(), wheelGeo = wheelsetGeometry(), lampGeo = lampGeometry();
    const bogies = new Pool(bogieGeo, runMat, root, 64, false);
    const wheels = new Pool(wheelGeo, runMat, root, 128, false);
    const heads = new Pool(lampGeo, headMat, root, 16, false);
    const tails = new Pool(lampGeo, tailMat, root, 16, false);

    let plans: Plan[] = [];
    let version = -1;
    const pose: Pose = { line: null!, head: 0, v: 0, flipped: false };
    const A = { x: 0, y: 0, z: 0, tx: 0, tz: 0, i: 0 }, B = { ...A }, Cq = { ...A };
    const m4 = new Matrix4(), mb = new Matrix4(), rot = new Matrix4();
    const vx = new Vector3(), vy = new Vector3(), vz = new Vector3(), p = new Vector3(), lp = new Vector3();
    const up = new Vector3(0, 1, 0);

    const basis = (out: Matrix4, fx: number, fy: number, fz: number, px: number, py: number, pz: number, flip: boolean) => {
        vx.set(fx, fy, fz).normalize();
        if (flip) vx.negate();
        vz.crossVectors(vx, up).normalize();
        vy.crossVectors(vz, vx).normalize();
        out.makeBasis(vx, vy, vz).setPosition(px, py, pz);
        return out;
    };

    useFrame(() => {
        if (version !== timetable.version) {
            version = timetable.version; plans = makePlans(timetable.trains);
            console.log(`[trains] ${timetable.source} timetable: ${timetable.trains.length} calls, ${plans.length} with a route`);
        }
        const t = serverNow();
        const mx = me.position.x, mz = me.position.z;
        for (const pl of plans) {
            if (!poseAt(pl, t, pose)) continue;
            const l = pose.line;
            at(l, Math.max(0, Math.min(l.len, pose.head - pl.length / 2)), A);
            if (Math.hypot(A.x - mx, A.z - mz) > VIEW + pl.length) continue;
            const last = pl.cars.length - 1;
            pl.cars.forEach((car, ci) => {
                const sc = pose.head - car.offset - car.len / 2;
                if (sc + car.len / 2 < 0 || sc - car.len / 2 > l.len) return;
                const s1 = sc + car.bogie, s2 = sc - car.bogie;
                at(l, s1, A, A.i); at(l, s2, B, 0);
                const cx = (A.x + B.x) / 2, cz = (A.z + B.z) / 2;
                if (cx < AREA.minX || cx > AREA.maxX || cz < AREA.minZ || cz > AREA.maxZ) return;
                const cy = (A.y + B.y) / 2;
                basis(m4, A.x - B.x, A.y - B.y, A.z - B.z, cx, cy, cz, car.flip);
                pools.get(car.type)!.push(m4);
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
        bogies.flush(); wheels.flush(); heads.flush(); tails.flush();
    });

    const lampAt = (car: Matrix4, x: number, y: number, z: number) => {
        lp.set(x, y, z).applyMatrix4(car);
        p.setFromMatrixPosition(car);
        return tmp.copy(car).setPosition(lp);
    };

    ctx.onUnmounted(() => {
        for (const pool of pools.values()) pool.dispose();
        for (const x of [bogies, wheels, heads, tails]) x.dispose();
        bogieGeo.dispose(); wheelGeo.dispose(); lampGeo.dispose();
        bodyMat.dispose(); runMat.dispose(); headMat.dispose(); tailMat.dispose();
    });
    return () => <primitive object={root} />;
});

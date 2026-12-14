// Draws vehicles: three InstancedMeshes per model (near, middle and far), one draw call each however
// many vehicles there are, none for a level nobody is drawn at. Parked ones and moving ones share them: the parked come first and stay as
// they are, the moving ones are written anew each frame after them. Nothing is allocated.
import { BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, type BufferAttribute, type Color, type Material } from 'three';
import { TOUCH } from '../device.ts';

/** Drawn in full within this distance of the player (m). */
export const NEAR = TOUCH ? 28 : 40;
/** Within this distance (m) the wheels are drawn in full, out to NEAR plainer (the middle model). */
export const MID = TOUCH ? 12 : 18;
/** How far (m) past a switch a vehicle must go before its level changes back, so it never flickers. */
const STICK = 1;
/** The levels a vehicle is drawn at. */
export const IN_FULL = 0, MIDDLE = 1, FAR = 2;

/**
 * The level for a vehicle `d2` (squared metres) from the player, which was drawn at `was` last
 * (-1: not drawn): the nearer level it was at holds out to STICK past the switch, a farther
 * one in to STICK short of it.
 */
export function levelAt(d2: number, was = -1, mid = MID, near = NEAR): number {
    const d = Math.sqrt(d2), now = d < mid ? IN_FULL : d < near ? MIDDLE : FAR;
    if (was < 0 || was === now) return now;
    const edge = Math.min(was, now) === IN_FULL ? mid : near;
    // still within STICK of the switch between them (or of the one it would skip to)
    if (Math.abs(was - now) === 1 && Math.abs(d - edge) < STICK) return was;
    return now;
}

const dynamic = (n: number, size: number) => new InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(35048); // DynamicDrawUsage

class Pool {
    readonly mesh: InstancedMesh;
    private geo = new BufferGeometry();
    private car: InstancedBufferAttribute;
    private body: InstancedBufferAttribute;
    private paint: InstancedBufferAttribute;
    private attrs: BufferAttribute[];
    private ranges = [0, 1, 2, 3].map(() => ({ start: 0, count: 0 }));
    private parked = 0;
    private n = 0;
    private all = true;

    constructor(model: BufferGeometry, material: Material, private cap: number, level: number, shadows: boolean) {
        for (const [k, a] of Object.entries(model.attributes)) this.geo.setAttribute(k, a);
        this.geo.setIndex(model.index);
        this.geo.setAttribute('iCar', (this.car = dynamic(cap, 4)));
        this.geo.setAttribute('iBody', (this.body = dynamic(cap, 4)));
        this.geo.setAttribute('iPaint', (this.paint = dynamic(cap, 4)));
        const key = level === FAR ? 'far' : level === MIDDLE && model.userData.mid ? 'mid' : 'near';
        const [from, count] = model.userData[key] as [number, number], far = model.userData.far as [number, number];
        this.geo.setDrawRange(from, count);
        const m = (this.mesh = new InstancedMesh(this.geo, material, cap));
        m.instanceMatrix.setUsage(35048);
        this.attrs = [m.instanceMatrix, this.car, this.body, this.paint];
        m.count = 0;
        m.visible = false;
        m.frustumCulled = false;
        m.castShadow = shadows;
        m.receiveShadow = true;
        if (level !== FAR) {
            // the far model's shadow is the same at a shadow map's texel
            m.onBeforeShadow = () => this.geo.setDrawRange(far[0], far[1]);
            m.onAfterShadow = () => this.geo.setDrawRange(from, count);
        }
    }

    restart() { this.n = 0; this.all = true; }
    push(m: Matrix4, paint: Color, spin: number, steer: number, lamps: number, snow: number, up: number, pitch: number, roll: number, seed: number, doors = 0) {
        const i = this.n;
        if (i === this.cap) return;
        this.n++;
        this.mesh.setMatrixAt(i, m);
        this.car.setXYZW(i, spin, steer, lamps, snow);
        this.body.setXYZW(i, up, pitch, roll, seed);
        this.paint.setXYZW(i, paint.r, paint.g, paint.b, doors);
    }
    /** What has been pushed since `restart` is parked. */
    park() { this.parked = this.n; }
    flush() {
        const from = this.all ? 0 : this.parked;
        this.mesh.count = this.n;
        this.mesh.visible = this.n > 0;
        if (this.n > from) this.attrs.forEach(this.send, this);
        this.all = false;
        this.n = this.parked;
    }
    /** What has been written goes to the graphics card at the next draw, along with what still waits to. */
    private send(a: BufferAttribute, k: number) {
        const r = this.ranges[k]!, waits = a.updateRanges.includes(r);
        const from = (this.all ? 0 : this.parked) * a.itemSize, to = this.n * a.itemSize;
        const start = waits ? Math.min(from, r.start) : from, end = waits ? Math.max(to, r.start + r.count) : to;
        r.start = start; r.count = end - start;
        if (!waits) a.updateRanges.push(r);
        a.needsUpdate = true;
    }
    dispose() { this.mesh.dispose(); this.geo.dispose(); }
}

export class Fleet {
    readonly root = new Group();
    /** by level (IN_FULL, MIDDLE, FAR), then model */
    private pools: Pool[][];
    /** each pool once */
    private list: Pool[];

    /** `cap.mid` 0: no middle level, those vehicles are drawn in full (buses). */
    constructor(name: string, models: BufferGeometry[], material: Material, cap: { near: number; mid?: number; far: number }) {
        this.root.name = name;
        const near = models.map((m) => new Pool(m, material, cap.near, IN_FULL, true));
        const mid = cap.mid ? models.map((m) => new Pool(m, material, cap.mid!, MIDDLE, true)) : near;
        this.pools = [near, mid, models.map((m) => new Pool(m, material, cap.far, FAR, !TOUCH))];
        this.list = [...new Set(this.pools.flat())];
        for (const p of this.list) this.root.add(p.mesh);
    }

    /** One vehicle this frame at `level` (IN_FULL, MIDDLE, FAR; or near: true for in full, false for far): its place, paint, wheels' turn and steering (radians), lamps, snow on it, how its body hangs, and a number of its own, 0..1 (its plate); how far its doors are open. */
    push(model: number, level: number | boolean, m: Matrix4, paint: Color, spin: number, steer: number, lamps: number, snow: number, up: number, pitch: number, roll: number, seed: number, doors = 0) {
        const l = level === true ? IN_FULL : level === false ? FAR : level;
        this.pools[l]![model]!.push(m, paint, spin, steer, lamps, snow, up, pitch, roll, seed, doors);
    }
    /** The parked ones anew: `write` pushes them all. */
    park(write: () => void) {
        for (const p of this.list) p.restart();
        write();
        for (const p of this.list) p.park();
    }
    flush() { for (const p of this.list) p.flush(); }
    dispose() { for (const p of this.list) p.dispose(); }
}

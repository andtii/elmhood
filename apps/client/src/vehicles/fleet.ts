// Draws vehicles: two InstancedMeshes per model (near and far), one draw call each however many
// vehicles there are. Parked ones and moving ones share them: the parked come first and stay as
// they are, the moving ones are written anew each frame after them. Nothing is allocated.
import { BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, type BufferAttribute, type Color, type Material } from 'three';
import { TOUCH } from '../device.ts';

/** Drawn in full within this distance of the player (m). */
export const NEAR = TOUCH ? 28 : 40;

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

    constructor(model: BufferGeometry, material: Material, private cap: number, near: boolean, shadows: boolean) {
        for (const [k, a] of Object.entries(model.attributes)) this.geo.setAttribute(k, a);
        this.geo.setIndex(model.index);
        this.geo.setAttribute('iCar', (this.car = dynamic(cap, 4)));
        this.geo.setAttribute('iBody', (this.body = dynamic(cap, 4)));
        this.geo.setAttribute('iPaint', (this.paint = dynamic(cap, 4)));
        const [from, count] = model.userData[near ? 'near' : 'far'] as [number, number], far = model.userData.far as [number, number];
        this.geo.setDrawRange(from, count);
        const m = (this.mesh = new InstancedMesh(this.geo, material, cap));
        m.instanceMatrix.setUsage(35048);
        this.attrs = [m.instanceMatrix, this.car, this.body, this.paint];
        m.count = 0;
        m.visible = false;
        m.frustumCulled = false;
        m.castShadow = shadows;
        m.receiveShadow = true;
        if (near) {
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
    private near: Pool[];
    private far: Pool[];

    constructor(name: string, models: BufferGeometry[], material: Material, cap: { near: number; far: number }) {
        this.root.name = name;
        this.near = models.map((m) => new Pool(m, material, cap.near, true, true));
        this.far = models.map((m) => new Pool(m, material, cap.far, false, !TOUCH));
        for (const p of [...this.near, ...this.far]) this.root.add(p.mesh);
    }

    /** One vehicle this frame: its place, paint, wheels' turn and steering (radians), lamps, snow on it, how its body hangs, and a number of its own, 0..1 (its plate); how far its doors are open. */
    push(model: number, near: boolean, m: Matrix4, paint: Color, spin: number, steer: number, lamps: number, snow: number, up: number, pitch: number, roll: number, seed: number, doors = 0) {
        (near ? this.near : this.far)[model]!.push(m, paint, spin, steer, lamps, snow, up, pitch, roll, seed, doors);
    }
    /** The parked ones anew: `write` pushes them all. */
    park(write: () => void) {
        for (const p of this.near) p.restart();
        for (const p of this.far) p.restart();
        write();
        for (const p of this.near) p.park();
        for (const p of this.far) p.park();
    }
    flush() {
        for (const p of this.near) p.flush();
        for (const p of this.far) p.flush();
    }
    dispose() { for (const p of [...this.near, ...this.far]) p.dispose(); }
}

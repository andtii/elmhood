// Draws vehicles: three InstancedMeshes per model (near, middle and far), one draw call each however
// many vehicles there are, none for a level nobody is drawn at. Parked ones and moving ones share them: the parked come first and stay as
// they are, the moving ones are written anew each frame after them. Of both only those in view are drawn, or whose shadow is seen. Nothing is allocated.
import { BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, type BufferAttribute, type Color, type Material } from 'three';
import { LITE } from '../device.ts';
import { inView, mayBeInView, mayThrow } from '../world/asSeen.ts';
import { underCar } from '../world/contact.ts';
import { shadersFor } from '../world/shadersAhead.ts';

/** Drawn in full within this distance of the player (m). */
export const NEAR = LITE ? 28 : 40;
/** Within this distance (m) the wheels are drawn in full, out to NEAR plainer (the middle model). */
export const MID = LITE ? 12 : 18;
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
    /** all that have been pushed, attribute by attribute: those needed go on from here to `attrs` */
    private pushed: Float32Array[];
    private ranges = [0, 1, 2, 3].map(() => ({ start: 0, count: 0 }));
    private parked = 0;
    private n = 0;
    /** how many there are since the last flush, and how many of the parked are drawn */
    private there = 0;
    private standing = 0;
    private all = true;
    /** no part of a vehicle is farther from its place than this (m), its body on its springs too */
    private reach: number;
    private stop: () => void;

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
        this.pushed = this.attrs.map((q) => new Float32Array(q.array.length));
        if (!model.boundingSphere) model.computeBoundingSphere();
        this.reach = model.boundingSphere!.center.length() + model.boundingSphere!.radius + 0.5;
        // (the camera has turned or jumped since the vehicles were put there: right before the picture)
        this.stop = inView(() => this.fit(true));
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
        const [place, car, body, colour] = this.pushed as [Float32Array, Float32Array, Float32Array, Float32Array], o = i * 4;
        for (let k = 0; k < 16; k++) place[i * 16 + k] = m.elements[k]!;
        car[o] = spin; car[o + 1] = steer; car[o + 2] = lamps; car[o + 3] = snow;
        body[o] = up; body[o + 1] = pitch; body[o + 2] = roll; body[o + 3] = seed;
        colour[o] = paint.r; colour[o + 1] = paint.g; colour[o + 2] = paint.b; colour[o + 3] = doors;
    }
    /** What has been pushed since `restart` is parked. */
    park() { this.parked = this.n; }
    flush() {
        this.there = this.n;
        this.fit(this.all);
        this.all = false;
        this.n = this.parked;
    }
    /** Has those drawn that are in view or throw a shadow into the map: `all` of them gone through, or only the moving ones, the parked left as they are. */
    private fit(all: boolean) {
        const place = this.pushed[0]!, first = all ? 0 : this.standing;
        let to = first;
        for (let i = all ? 0 : this.parked; i < this.there; i++) {
            if (i === this.parked) this.standing = to;
            const x = place[i * 16 + 12]!, y = place[i * 16 + 13]!, z = place[i * 16 + 14]!;
            if (!mayBeInView(x, y, z, this.reach) && !(this.mesh.castShadow && mayThrow(x, y, z, this.reach))) continue;
            for (let a = 0; a < 4; a++) {
                const { array, itemSize: size } = this.attrs[a]!, from = this.pushed[a]!;
                for (let k = 0; k < size; k++) array[to * size + k] = from[i * size + k]!;
            }
            to++;
        }
        if (all && this.there <= this.parked) this.standing = to;
        this.mesh.count = to;
        this.mesh.visible = to > 0;
        if (to > first) for (let k = 0; k < 4; k++) this.send(this.attrs[k]!, k, first, to);
    }
    /** What has been written goes to the graphics card at the next draw, along with what still waits to. */
    private send(a: BufferAttribute, k: number, first: number, last: number) {
        const r = this.ranges[k]!, waits = a.updateRanges.includes(r);
        const from = first * a.itemSize, to = last * a.itemSize;
        const start = waits ? Math.min(from, r.start) : from, end = waits ? Math.max(to, r.start + r.count) : to;
        r.start = start; r.count = end - start;
        if (!waits) a.updateRanges.push(r);
        a.needsUpdate = true;
    }
    dispose() { this.stop(); this.mesh.dispose(); this.geo.dispose(); }
}

export class Fleet {
    readonly root = new Group();
    /** by level (IN_FULL, MIDDLE, FAR), then model */
    private pools: Pool[][];
    /** each pool once */
    private list: Pool[];
    /** its shader is made, so what is pushed is drawn (world/shadersAhead.ts) */
    private ready = false;

    /** `cap.mid` 0: no middle level, those vehicles are drawn in full (buses). */
    constructor(name: string, models: BufferGeometry[], material: Material, cap: { near: number; mid?: number; far: number }) {
        this.root.name = name;
        const near = models.map((m) => new Pool(m, material, cap.near, IN_FULL, true));
        const mid = cap.mid ? models.map((m) => new Pool(m, material, cap.mid!, MIDDLE, true)) : near;
        this.pools = [near, mid, models.map((m) => new Pool(m, material, cap.far, FAR, !LITE))];
        this.list = [...new Set(this.pools.flat())];
        for (const p of this.list) this.root.add(p.mesh);
        void shadersFor(this.root).then(() => { this.ready = true; });
    }

    /** One vehicle this frame at `level` (IN_FULL, MIDDLE, FAR; or near: true for in full, false for far): its place, paint, wheels' turn and steering (radians), lamps, snow on it, how its body hangs, and a number of its own, 0..1 (its plate); how far its doors are open. */
    push(model: number, level: number | boolean, m: Matrix4, paint: Color, spin: number, steer: number, lamps: number, snow: number, up: number, pitch: number, roll: number, seed: number, doors = 0) {
        const l = level === true ? IN_FULL : level === false ? FAR : level;
        this.pools[l]![model]!.push(m, paint, spin, steer, lamps, snow, up, pitch, roll, seed, doors);
    }
    /** The dark patch under a vehicle, every frame, `d` metres from the player (world/contact.ts): none until the vehicles themselves are drawn. A patch is drawn at once,
     *  they wait for their shader, and the parked cars' fleet for the traffic, which has it in the scene: their patches lay in empty bays. */
    under(m: Matrix4, size: { width: number; len: number }, d: number) { if (this.ready) underCar(m, size, d, this.root); }
    /** The parked ones anew: `write` pushes them all. */
    park(write: () => void) {
        for (const p of this.list) p.restart();
        write();
        for (const p of this.list) p.park();
    }
    flush() { for (const p of this.list) p.flush(); }
    dispose() { for (const p of this.list) p.dispose(); }
}

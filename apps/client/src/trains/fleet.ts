// Draws railway cars: for each type one InstancedMesh near and one far, made when the first such car
// comes, one draw call each however many there are. What a car's doors, bogies, wheels, lamps and
// display do is in its instance attributes (cars/material.ts); nothing is allocated per frame.
import { BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, type BufferAttribute, type Matrix4 } from 'three';
import { TOUCH } from '../device.ts';
import { trainMaterial } from './cars/material.ts';
import { CAR_TYPES, carModel, type CarType } from './models.ts';

/** Drawn in full within this distance of the camera (m). */
export const NEAR = TOUCH ? 55 : 90;
/** How many of a type there can be: a long freight train, or a couple of them. */
const CAP = { near: 24, far: 72 };

/** What moves and shines on a car this frame. */
export type Motion = {
    /** the wheels' turn and the bogies' against the car (radians) */
    spin: number; front: number; rear: number;
    /** doors open, 0..1, on the car's right (+z) and left */
    right: number; left: number;
    /** WHITE, RED, LIT (cars/material.ts) */
    lamps: number;
    /** its row in the atlas (cars/atlas.ts), and a number of its own, 0..1 */
    row: number; seed: number;
};

const dynamic = (n: number) => new InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(35048); // DynamicDrawUsage

class Pool {
    readonly mesh: InstancedMesh;
    private geo = new BufferGeometry();
    private move: InstancedBufferAttribute;
    private train: InstancedBufferAttribute;
    private attrs: BufferAttribute[];
    private n = 0;

    constructor(type: CarType, near: boolean, private cap: number) {
        const model = carModel(type).geo;
        for (const [k, a] of Object.entries(model.attributes)) this.geo.setAttribute(k, a);
        this.geo.setIndex(model.index);
        this.geo.setAttribute('iMove', (this.move = dynamic(cap)));
        this.geo.setAttribute('iTrain', (this.train = dynamic(cap)));
        const [from, count] = model.userData[near ? 'near' : 'far'] as [number, number], far = model.userData.far as [number, number];
        this.geo.setDrawRange(from, count);
        const m = (this.mesh = new InstancedMesh(this.geo, trainMaterial(), cap));
        m.name = `${type} ${near ? 'near' : 'far'}`;
        m.instanceMatrix.setUsage(35048);
        this.attrs = [m.instanceMatrix, this.move, this.train];
        for (const a of this.attrs) a.updateRanges.push({ start: 0, count: 0 });
        m.count = 0;
        m.visible = false;
        m.frustumCulled = false;
        m.castShadow = near || !TOUCH;
        m.receiveShadow = true;
        if (near) {
            // the far model's shadow is the same at a shadow map's texel
            m.onBeforeShadow = () => this.geo.setDrawRange(far[0], far[1]);
            m.onAfterShadow = () => this.geo.setDrawRange(from, count);
        }
    }
    push(m: Matrix4, o: Motion) {
        const i = this.n;
        if (i === this.cap) return;
        this.n++;
        this.mesh.setMatrixAt(i, m);
        this.move.setXYZW(i, o.spin, o.right, o.left, o.lamps);
        this.train.setXYZW(i, o.front, o.rear, o.row, o.seed);
    }
    flush() {
        this.mesh.count = this.n;
        this.mesh.visible = this.n > 0;
        if (this.n) for (const a of this.attrs) {
            // (three empties the list when it has sent them; everything is written anew each frame)
            a.clearUpdateRanges();
            a.addUpdateRange(0, this.n * a.itemSize);
            a.needsUpdate = true;
        }
        this.n = 0;
    }
    dispose() { this.mesh.dispose(); this.geo.dispose(); }
}

export class TrainFleet {
    readonly root = new Group();
    private near: (Pool | null)[] = CAR_TYPES.map(() => null);
    private far: (Pool | null)[] = CAR_TYPES.map(() => null);

    constructor() { this.root.name = 'trains'; }

    push(type: CarType, near: boolean, m: Matrix4, o: Motion) {
        const list = near ? this.near : this.far, i = CAR_TYPES.indexOf(type);
        let p = list[i];
        if (!p) { p = list[i] = new Pool(type, near, near ? CAP.near : CAP.far); this.root.add(p.mesh); }
        p.push(m, o);
    }
    flush() {
        for (const p of this.near) p?.flush();
        for (const p of this.far) p?.flush();
    }
    dispose() { for (const p of [...this.near, ...this.far]) p?.dispose(); }
}

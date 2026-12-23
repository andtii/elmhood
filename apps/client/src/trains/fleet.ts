// Draws railway cars: for each type one InstancedMesh near and one far, made when the first such car
// comes, one draw call each however many there are. What a car's doors, bogies, wheels, lamps and
// display do is in its instance attributes (cars/material.ts); nothing is allocated per frame.
import { BufferGeometry, Group, InstancedBufferAttribute, InstancedMesh, type BufferAttribute, type Material, type Matrix4 } from 'three';
import { LITE } from '../device.ts';
import { marksPainted } from './cars/atlas.ts';
import { paneGlass, panesOf } from './cars/glass.ts';
import { trainMaterial } from './cars/material.ts';
import { INSIDES, type Room } from './inside/rooms.ts';
import { CAR_TYPES, type CarType } from './models.ts';
import { carModel, roomModel } from './modelWorker.ts';

/** Drawn in full within this distance of the camera (m). */
export const NEAR = LITE ? 55 : 90;
/** How many of a type there can be: a long freight train, or a couple of them. */
const CAP = { near: 24, far: 72 };
/** How many cars of a kind one looks into at a time. */
const ROOMS = 8;

/** What moves and shines on a car this frame. */
export type Motion = {
    /** the wheels' turn and the bogies' against the car (radians) */
    spin: number; front: number; rear: number;
    /** doors open, 0..1, on the car's right (+z) and left */
    right: number; left: number;
    /** WHITE, RED, LIT, HOLLOW (cars/material.ts) */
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

    constructor(model: BufferGeometry, near: boolean, private cap: number, shadow = true, material: Material = trainMaterial()) {
        for (const [k, a] of Object.entries(model.attributes)) this.geo.setAttribute(k, a);
        this.geo.setIndex(model.index);
        this.geo.setAttribute('iMove', (this.move = dynamic(cap)));
        this.geo.setAttribute('iTrain', (this.train = dynamic(cap)));
        const [from, count] = model.userData[near ? 'near' : 'far'] as [number, number], far = model.userData.far as [number, number];
        this.geo.setDrawRange(from, count);
        const m = (this.mesh = new InstancedMesh(this.geo, material, cap));
        m.instanceMatrix.setUsage(35048);
        this.attrs = [m.instanceMatrix, this.move, this.train];
        for (const a of this.attrs) a.updateRanges.push({ start: 0, count: 0 });
        m.count = 0;
        m.visible = false;
        m.frustumCulled = false;
        m.castShadow = shadow && (near || !LITE);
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

    private rooms = new Map<Room, Pool>();
    private panes = new Map<CarType, Pool>();

    constructor() { this.root.name = 'trains'; }

    push(type: CarType, near: boolean, m: Matrix4, o: Motion) {
        const list = near ? this.near : this.far, i = CAR_TYPES.indexOf(type);
        let p = list[i];
        if (!p) {
            const model = carModel(type);
            if (!marksPainted() || !model) return;   // (it is being made: the train is far off yet, but for one that stands here when the game starts)
            p = list[i] = new Pool(model.geo, near, near ? CAP.near : CAP.far); this.root.add(p.mesh);
        }
        p.push(m, o);
    }
    /** What is inside such a car, if there is a model of it. The first time one asks it is begun (in a worker): ask a little before anybody looks in. */
    room(type: CarType): Pool | null {
        const r = INSIDES[type];
        if (!r) return null;
        const had = this.rooms.get(r.room);
        if (had) return had;
        const geo = roomModel(r.room);
        if (!geo || !marksPainted()) return null;
        const p = new Pool(geo, true, ROOMS, false);
        p.mesh.name = 'insides';
        this.rooms.set(r.room, p); this.root.add(p.mesh);
        return p;
    }
    /** The glass in the windows of a car one looks into (HOLLOW: its own panes are left open). */
    glass(type: CarType, m: Matrix4, o: Motion) {
        let p = this.panes.get(type);
        if (!p) {
            const model = carModel(type);
            if (!model) return;
            p = new Pool(panesOf(model.geo), true, ROOMS, false, paneGlass());
            p.mesh.name = 'train-glass'; p.mesh.receiveShadow = false; p.mesh.renderOrder = 2;
            this.panes.set(type, p); this.root.add(p.mesh);
        }
        p.push(m, o);
    }
    flush() {
        for (const p of this.near) p?.flush();
        for (const p of this.far) p?.flush();
        for (const p of this.rooms.values()) p.flush();
        for (const p of this.panes.values()) p.flush();
    }
    dispose() { for (const p of [...this.near, ...this.far, ...this.rooms.values(), ...this.panes.values()]) p?.dispose(); }
}

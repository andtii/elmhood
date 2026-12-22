// Draws the shop doors near the player opening and closing: the leaves swing out over the street
// (as shop doors in Sweden do) and the shop shows in the doorway. A shut door draws nothing here:
// the shop front (Shops.tsx) or the hand-made building has it. Two or three draw calls, only while
// some door isn't shut. A door into a room one can walk into (`way`) is drawn shut too, and has the
// room itself behind it. The rules are in doors.ts.
import {
    BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
    MeshStandardMaterial, Vector3, type Group, type Texture,
} from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { poseAt, remotes } from '../net/net.ts';
import { feeds } from '../physics/feeds.ts';
import { me } from '../state.ts';
import { AT_DOOR, angleOf, opensFor, swing, type Swing } from './doors.ts';
import type { Uv } from './atlas.ts';

/** A shop's door: the middle of its threshold, the way out, its size, what shows behind it. */
export type Doorway = {
    id: string;
    x: number; y: number; z: number; nx: number; nz: number; w: number; h: number;
    double: boolean;
    colour: number;
    /** the place's own door point, where townsfolk go in */
    px: number; pz: number;
    uv: Uv; light: number;
    /** the shop is open */
    open: boolean;
    /** leads into a hall (hall/): no leaf of its own in the building, nothing drawn behind it */
    way: boolean;
};

/** Doors farther than this from the player stay as they are (m): the people's feeds end there. */
const FAR = 30;
const MAX = 8, WAYS = 4, LOOK = 0.15;    // doors open at once, and into rooms; seconds between looks for people

/** The feeds that are people (the others are animals). */
const PEOPLE = ['townsfolk', 'commuters'];

const pose = { x: 0, y: 0, z: 0, yaw: 0, anim: '' };

/** Is anyone at this door that it opens for? */
function someone(d: Doorway): boolean {
    const lets = opensFor(d);
    if (!lets.players) return false;
    const ax = d.x + d.nx * 0.5, az = d.z + d.nz * 0.5, bx = d.px + d.nx * 0.5, bz = d.pz + d.nz * 0.5;
    const at = (x: number, y: number, z: number) => Math.abs(y - d.y) < 2.5
        && ((x - ax) ** 2 + (z - az) ** 2 < AT_DOOR * AT_DOOR || (x - bx) ** 2 + (z - bz) ** 2 < AT_DOOR * AT_DOOR);
    if (at(me.position.x, me.position.y, me.position.z)) return true;
    for (const r of remotes.values()) {
        if (!r.samples.length) continue;
        poseAt(r, performance.now(), pose);
        if (at(pose.x, pose.y, pose.z)) return true;
    }
    for (const name of lets.people ? PEOPLE : []) {
        const f = feeds.get(name);
        if (f) for (let i = 0; i < f.n; i++) { const p = f.items[i]; if (at(p.x, p.y, p.z)) return true; }
    }
    return false;
}

/** A door leaf 1 m wide and 1 m high, its hinge at x = 0: the frame, or the glass in it. */
function leaf(glass: boolean): BufferGeometry {
    const m = new MeshBuilder(), white = new Color(1, 1, 1), T = 0.02;
    const box = (x0: number, x1: number, y0: number, y1: number) => {
        const P = (x: number, y: number, z: number): V3 => [x, y, z];
        for (const s of [-1, 1]) {
            m.quad(P(x0, y0, s * T), P(x1, y0, s * T), P(x1, y1, s * T), P(x0, y1, s * T), white, [0, 0, s]);
            m.quad(P(s < 0 ? x0 : x1, y0, -T), P(s < 0 ? x0 : x1, y0, T), P(s < 0 ? x0 : x1, y1, T), P(s < 0 ? x0 : x1, y1, -T), white, [s, 0, 0]);
        }
    };
    if (glass) {
        m.quad([0.1, 0.12, 0], [0.9, 0.12, 0], [0.9, 0.95, 0], [0.1, 0.95, 0], white, [0, 0, 1]);
    } else {
        box(0, 0.1, 0, 1); box(0.9, 1, 0, 1); box(0.1, 0.9, 0, 0.12); box(0.1, 0.9, 0.95, 1);
        box(0.1, 0.9, 0.46, 0.485);
    }
    return m.geometry();
}

export class DoorSet {
    private swings = new Map<string, Swing & { at: boolean }>();
    private since = 0;
    private frameMat = new MeshStandardMaterial({ roughness: 0.6, side: DoubleSide });
    private glassMat = new MeshStandardMaterial({ color: '#9fb4bd', roughness: 0.1, transparent: true, opacity: 0.3, side: DoubleSide, forceSinglePass: true, depthWrite: false });
    private frames = new InstancedMesh(leaf(false), this.frameMat, (MAX + WAYS) * 2);
    private panes = new InstancedMesh(leaf(true), this.glassMat, (MAX + WAYS) * 2);
    private roomGeo = new BufferGeometry();
    private roomMat: MeshBasicMaterial;
    private rooms: Mesh;

    constructor(root: Group, atlas: Texture) {
        const index = new Uint16Array(MAX * 6);
        for (let i = 0; i < MAX; i++) index.set([0, 1, 2, 0, 2, 3].map((k) => i * 4 + k), i * 6);
        for (const [name, size] of [['position', 3], ['uv', 2], ['color', 3]] as const) this.roomGeo.setAttribute(name, new BufferAttribute(new Float32Array(MAX * 4 * size), size).setUsage(DynamicDrawUsage));
        this.roomGeo.setIndex(new BufferAttribute(index, 1));
        this.roomMat = new MeshBasicMaterial({ map: atlas, vertexColors: true });
        this.rooms = new Mesh(this.roomGeo, this.roomMat);
        this.frames.castShadow = true;
        for (const m of [this.frames, this.panes, this.rooms]) { m.frustumCulled = false; m.visible = false; m.name = 'shop-doors'; root.add(m); }
    }

    /** How far open a shop's door is, 0..1. */
    openOf(id: string): number { return this.swings.get(id)?.open ?? 0; }

    /** Once a frame. `fresh`: the doorways have changed since the last frame. */
    update(dt: number, doors: readonly Doorway[], fresh: boolean) {
        this.since += dt;
        const look = this.since > LOOK;
        if (look) this.since = 0;
        let moved = fresh;
        for (const d of doors) {
            let s = this.swings.get(d.id);
            if (look) {
                const here = Math.abs(d.x - me.position.x) < FAR && Math.abs(d.z - me.position.z) < FAR && someone(d);
                if (here && !s) this.swings.set(d.id, s = { open: 0, stay: 0, at: true });
                if (s) s.at = here;
            }
            if (s && swing(s, dt, s.at)) moved = true;
        }
        if (moved) this.draw(doors);
    }

    private m = new Matrix4();
    private ax = new Vector3();
    private ay = new Vector3(0, 1, 0);
    private az = new Vector3();
    private c = new Color();

    private draw(doors: readonly Doorway[]) {
        let n = 0, k = 0, ways = 0;
        for (const d of doors) {
            const open = this.openOf(d.id);
            if (d.way ? ways >= WAYS : open <= 0 || n >= MAX) continue;
            const a = angleOf(open), cos = Math.cos(a), sin = Math.sin(a), rx = d.nz, rz = -d.nx;      // right, seen from the street
            const lw = d.double ? d.w / 2 : d.w;
            for (const side of d.double ? [-1, 1] : [-1]) {
                // from its hinge at the jamb, across the doorway, swung out
                this.ax.set(-side * rx * cos + d.nx * sin, 0, -side * rz * cos + d.nz * sin);
                this.az.crossVectors(this.ax, this.ay);
                this.m.makeBasis(this.ax, this.ay, this.az).setPosition(d.x + side * rx * d.w / 2 + d.nx * 0.03, d.y, d.z + side * rz * d.w / 2 + d.nz * 0.03);
                this.m.scale(SCALE.set(lw, d.h, 1));
                this.frames.setMatrixAt(k, this.m);
                this.frames.setColorAt(k, this.c.setHex(d.colour));
                this.panes.setMatrixAt(k, this.m);
                k++;
            }
            if (d.way) { ways++; continue; }
            const pos = this.roomGeo.attributes.position, uv = this.roomGeo.attributes.uv, col = this.roomGeo.attributes.color;
            for (let i = 0; i < 4; i++) {
                const r = (i === 0 || i === 3 ? -1 : 1) * d.w / 2, up = i < 2 ? 0 : d.h;
                pos.setXYZ(n * 4 + i, d.x + rx * r, d.y + up, d.z + rz * r);
                uv.setXY(n * 4 + i, r < 0 ? d.uv[0] : d.uv[2], i < 2 ? d.uv[1] : d.uv[3]);
                col.setXYZ(n * 4 + i, d.light, d.light, d.light);
            }
            n++;
        }
        this.frames.count = this.panes.count = k;
        this.frames.instanceMatrix.needsUpdate = this.panes.instanceMatrix.needsUpdate = true;
        if (this.frames.instanceColor) this.frames.instanceColor.needsUpdate = true;
        this.roomGeo.setDrawRange(0, n * 6);
        for (const a of ['position', 'uv', 'color']) this.roomGeo.attributes[a].needsUpdate = true;
        this.frames.visible = this.panes.visible = k > 0;
        this.rooms.visible = n > 0;
    }

    dispose() {
        for (const m of [this.frames, this.panes]) { m.geometry.dispose(); m.dispose(); }
        this.roomGeo.dispose(); this.frameMat.dispose(); this.glassMat.dispose(); this.roomMat.dispose();
    }
}

const SCALE = new Vector3();

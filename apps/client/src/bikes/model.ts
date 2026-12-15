// A bicycle somebody rides: its wheels, handlebars and pedals turn, and the rider sits on it,
// hands on the bars and feet going round. The ones standing are townsfolk/company.ts's `bicycle`.
import { wrapAngle } from '@elmhood/protocol';
import { Bone, BoxGeometry, CylinderGeometry, Group, Mesh, Object3D, SkinnedMesh, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FB } from '../kuller/figure.ts';
import { figureMaterial } from '../kuller/material.ts';
import type { Avatar } from '../player/avatar.ts';
import { SADDLE, figureOf, part, rod } from '../townsfolk/company.ts';
import { FRONT, REAR, stance, type Stance } from './pose.ts';
import { leanOf } from './ride.ts';
import { paintOf } from './store.ts';
import { underOnPath } from './wheelGround.ts';

const R = 0.325, DARK = '#26304A', STEEL = '#9aa0a6';
/** Where the handlebars turn (z), and the cranks (y, z). */
const HEAD = -0.4, CRANK_Y = 0.3, CRANK_Z = 0.05;
const p = (x: number, y: number, z: number) => new Vector3(x, y, z);
const merge = (parts: BufferGeometry[]) => {
    const g = mergeGeometries(parts.map((x) => x.toNonIndexed()))!;
    for (const x of parts) x.dispose();
    return g;
};

let wheel: BufferGeometry | null = null, cranks: BufferGeometry | null = null;
const painted = new Map<string, { frame: BufferGeometry; front: BufferGeometry }>();

function wheelGeo() {
    return wheel ??= merge([
        part(new TorusGeometry(0.3, 0.025, 6, 22).rotateY(Math.PI / 2), DARK),
        part(new CylinderGeometry(0.03, 0.03, 0.1, 8).rotateZ(Math.PI / 2), STEEL),
        ...[0, 1, 2, 3].map((i) => { const a = (i / 4) * Math.PI; return part(rod(p(0, Math.cos(a) * 0.29, Math.sin(a) * 0.29), p(0, -Math.cos(a) * 0.29, -Math.sin(a) * 0.29), 0.004), STEEL); }),
    ]);
}
/** The right pedal up, the left one down. */
function crankGeo() {
    return cranks ??= merge([1, -1].flatMap((s) => [
        part(rod(p(s * 0.06, 0, 0), p(s * 0.06, s * 0.15, 0), 0.012), STEEL),
        part(new BoxGeometry(0.1, 0.02, 0.08).translate(s * 0.12, s * 0.15, 0), DARK),
    ]));
}
function frameGeo(paint: string) {
    let g = painted.get(paint);
    if (!g) {
        const bar = (a: Vector3, b: Vector3, r: number, c = paint) => part(rod(a, b, r), c);
        const frame = merge([
            bar(p(0, 0.3, 0.05), p(0, 0.72, 0.2), 0.02), bar(p(0, 0.3, 0.05), p(0, 0.72, -0.36), 0.022), bar(p(0, 0.58, 0.15), p(0, 0.74, -0.36), 0.02),
            bar(p(0, 0.3, 0.05), p(0, R, REAR), 0.016), bar(p(0, 0.6, 0.16), p(0, R, REAR), 0.014),
            part(new BoxGeometry(0.16, 0.06, 0.24).translate(0, 0.75, 0.22), DARK),
            part(new BoxGeometry(0.06, 0.03, 0.22).translate(0, 0.69, 0.46), DARK),
            ...[-1, 1].map((s) => bar(p(s * 0.02, 0.69, 0.3), p(s * 0.08, R, REAR), 0.01, DARK)),
        ]);
        const front = merge([
            bar(p(0, 0.96, -0.3 - HEAD), p(0, R, FRONT - HEAD), 0.018),
            bar(p(-0.27, 0.98, -0.28 - HEAD), p(0.27, 0.98, -0.28 - HEAD), 0.018, DARK),
        ]);
        painted.set(paint, g = { frame, front });
    }
    return g;
}

export class RiddenBike {
    readonly group = new Group();
    /** how it fits the ground where it is drawn */
    readonly fit: Stance = { y: 0, pitch: 0 };
    private readonly bars = new Group();
    private readonly wheels: Object3D[];
    private readonly pedals: Mesh;
    private rider: Avatar | null = null;
    private figure: SkinnedMesh | null = null;
    private bones: Bone[] = [];
    private turn = 0; private roll = 0; private rate = 0; private rest = 1; private lean = 0;
    private yaw = NaN; private y = 0; private pitch = 0;

    constructor(readonly id: number) {
        const { frame, front } = frameGeo(paintOf(id));
        const solid = (g: BufferGeometry) => { const m = new Mesh(g, figureMaterial); m.castShadow = true; return m; };
        this.pedals = solid(crankGeo());
        this.pedals.position.set(0, CRANK_Y, CRANK_Z);
        const fore = solid(wheelGeo()), hind = solid(wheelGeo());
        fore.position.set(0, R, FRONT - HEAD); hind.position.set(0, R, REAR);
        this.wheels = [fore, hind];
        this.bars.position.z = HEAD;
        this.bars.add(solid(front), fore);
        this.group.add(solid(frame), hind, this.pedals, this.bars);
    }

    /** `rider` gets on. */
    seat(rider: Avatar) {
        this.rider = rider;
        rider.group.add(this.group);
        rider.group.rotation.order = 'YXZ';
        this.figure = figureOf(rider);
        this.bones = this.figure?.skeleton.bones ?? [];
        this.figure?.position.set(0, SADDLE, 0.16);
    }

    /** ...and off. */
    unseat() {
        this.group.removeFromParent();
        this.figure?.position.set(0, 0, 0);
        if (this.rider) { this.rider.group.rotation.x = 0; this.rider.group.rotation.z = 0; }
        this.rider = this.figure = null;
        this.bones = [];
    }

    /** A frame, after the rider's own: feet at (x, y, z), `v` m/s forward. Puts the rider there. */
    update(dt: number, x: number, y: number, z: number, yaw: number, v: number) {
        const g = this.rider?.group;
        if (!g) return;
        const fresh = Number.isNaN(this.yaw), f = this.fit;
        stance(underOnPath, x, y, z, yaw, f);
        if (Math.abs(f.y - y) > 0.5) { f.y = y; f.pitch = 0; } // on something else: a train, in the air
        const k = fresh ? 1 : Math.min(1, dt * 18), s = Math.min(1, dt * 8);
        if (!fresh && dt > 0) this.rate += (wrapAngle(yaw - this.yaw) / dt - this.rate) * s;
        this.yaw = yaw;
        this.y = Math.abs(f.y - this.y) > 0.6 ? f.y : this.y + (f.y - this.y) * k;
        this.pitch += (f.pitch - this.pitch) * k;
        // standing still: a foot on the ground
        this.rest += ((Math.abs(v) < 0.4 ? 1 : 0) - this.rest) * s;
        this.lean += (leanOf(v, this.rate) + 0.09 * this.rest - this.lean) * s;
        g.position.set(x, this.y, z);
        g.rotation.set(this.pitch, yaw, this.lean);

        const steer = Math.max(-0.5, Math.min(0.5, Math.atan(this.rate / Math.max(1, Math.abs(v)))));
        this.bars.rotation.y = steer;
        this.roll -= (v * dt) / R;
        for (const w of this.wheels) w.rotation.x = this.roll;
        this.turn += dt * Math.max(0, v) * 1.6;
        this.pedals.rotation.x = -this.turn;
        const b = this.bones;
        for (const [i, leg] of [[0, FB.legR], [1, FB.legL]] as const) if (b[leg]) {
            const down = i * this.rest;
            b[leg].rotation.x = (0.55 + 0.5 * Math.sin(this.turn + i * Math.PI)) * (1 - down);
            b[leg].rotation.z = -0.4 * down;
            b[leg].position.y += 0.05 * Math.cos(this.turn + i * Math.PI) * (1 - down) - 0.14 * down;
        }
        const sn = Math.sin(steer), cs = Math.cos(steer), dz = -0.28 - HEAD;
        for (const [e, hand] of [[1, FB.handR], [-1, FB.handL]] as const)
            b[hand]?.position.set(e * 0.24 * cs + dz * sn, 1 - SADDLE, HEAD + dz * cs - e * 0.24 * sn - 0.16);
        if (b[FB.body]) b[FB.body].rotation.x = -0.12;
    }
}

// A bicycle somebody rides: its wheels, handlebars and pedals turn, and the rider sits on it,
// hands on the bars and feet going round. The ones standing are townsfolk/company.ts's `bicycle`.
import { wrapAngle } from '@elmhood/protocol';
import { Bone, BoxGeometry, Group, Mesh, Object3D, SkinnedMesh, Vector3, type BufferGeometry } from 'three';
import { pedals, spokedWheel } from '../world/cycle.ts';
import { FB } from '../kuller/figure.ts';
import { Limbs } from '../kuller/limbs.ts';
import { figureMaterial } from '../kuller/material.ts';
import { joined, painted, rod } from '../world/painted.ts';
import type { Avatar } from '../player/avatar.ts';
import { figureOf } from '../townsfolk/company.ts';
import { BACK, CRANK, CRANK_Y, CRANK_Z, onPedals, SADDLE } from './pedal.ts';
import { FRONT, REAR, stance, type Stance } from './pose.ts';
import { leanOf } from './ride.ts';
import { paintOf } from './store.ts';
import { underOnPath } from './wheelGround.ts';

const R = 0.325, DARK = '#26304A';
/** Where the handlebars turn (z). */
const HEAD = -0.4;
const p = (x: number, y: number, z: number) => new Vector3(x, y, z);

let wheel: BufferGeometry | null = null, cranks: BufferGeometry | null = null;
const frames = new Map<string, { frame: BufferGeometry; front: BufferGeometry }>();

function wheelGeo() { return wheel ??= spokedWheel(R, .025); }
function crankGeo() { return cranks ??= pedals(CRANK); }
function frameGeo(paint: string) {
    let g = frames.get(paint);
    if (!g) {
        const bar = (a: Vector3, b: Vector3, r: number, c = paint) => painted(rod(a, b, r), c);
        const frame = joined([
            bar(p(0, 0.3, 0.05), p(0, 0.72, 0.2), 0.02), bar(p(0, 0.3, 0.05), p(0, 0.72, -0.36), 0.022), bar(p(0, 0.58, 0.15), p(0, 0.74, -0.36), 0.02),
            bar(p(0, 0.3, 0.05), p(0, R, REAR), 0.016), bar(p(0, 0.6, 0.16), p(0, R, REAR), 0.014),
            painted(new BoxGeometry(0.16, 0.06, 0.24).translate(0, 0.75, 0.22), DARK),
            painted(new BoxGeometry(0.06, 0.03, 0.22).translate(0, 0.69, 0.46), DARK),
            ...[-1, 1].map((s) => bar(p(s * 0.02, 0.69, 0.3), p(s * 0.08, R, REAR), 0.01, DARK)),
        ]);
        const front = joined([
            bar(p(0, 0.96, -0.3 - HEAD), p(0, R, FRONT - HEAD), 0.018),
            bar(p(-0.27, 0.98, -0.28 - HEAD), p(0.27, 0.98, -0.28 - HEAD), 0.018, DARK),
        ]);
        frames.set(paint, g = { frame, front });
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
    /** the thighs, from the saddle to the knees over the pedals */
    private limbs?: Limbs;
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
        this.figure?.position.set(0, SADDLE, BACK);
        this.limbs?.dispose();
        this.limbs = this.figure ? new Limbs(this.figure, false) : undefined;
    }

    /** ...and off. */
    unseat() {
        this.limbs?.dispose();
        this.limbs = undefined;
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
        if (b[FB.body]) b[FB.body].rotation.x = -0.12;
        if (this.limbs) onPedals(b, this.limbs, this.turn, this.rest);
        const sn = Math.sin(steer), cs = Math.cos(steer), dz = -0.28 - HEAD;
        for (const [e, hand] of [[1, FB.handR], [-1, FB.handL]] as const)
            b[hand]?.position.set(e * 0.24 * cs + dz * sn, 1 - SADDLE, HEAD + dz * cs - e * 0.24 * sn - 0.16);
    }
}

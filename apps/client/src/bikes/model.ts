// A bicycle somebody rides: its wheels, handlebars and pedals turn, and the rider sits on it,
// hands on the bars and feet going round. The ones standing are townsfolk/company.ts's `bicycle`.
import { wrapAngle } from '@elmhood/protocol';
import { Bone, Group, Mesh, Object3D, SkinnedMesh, type BufferGeometry } from 'three';
import { bikeParts, carrier, spokedWheel, TYRE, WHEEL } from '../world/cycle.ts';
import { FB } from '../kuller/figure.ts';
import { Limbs } from '../kuller/limbs.ts';
import { bikePaint } from './paint.ts';
import { joined } from '../world/painted.ts';
import type { Avatar } from '../player/avatar.ts';
import { figureOf } from '../townsfolk/company.ts';
import { BACK, crankGeo, CRANK_Y, CRANK_Z, onPedals, SADDLE } from './pedal.ts';
import { FRONT, REAR, stance, type Stance } from './pose.ts';
import { leanOf } from './ride.ts';
import { paintOf } from './store.ts';
import { underOnPath } from './wheelGround.ts';

const R = WHEEL;
/** Where the handlebars turn (z). */
const HEAD = -0.4;

let wheel: BufferGeometry | null = null;
const frames = new Map<string, { frame: BufferGeometry; front: BufferGeometry }>();

function wheelGeo() { return wheel ??= spokedWheel(R, TYRE, undefined, '#9aa0a6', 9); }
function frameGeo(paint: string) {
    let g = frames.get(paint);
    if (!g) {
        const { frame: fixed, fore } = bikeParts(paint, FRONT, REAR, 10), frame = joined([...fixed, ...carrier(REAR)]), front = joined(fore).translate(0, 0, -HEAD);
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
    /** in the air (off a kicker), and how high it was last */
    air = false; private last = NaN;
    private yaw = NaN; private y = 0; private pitch = 0;

    constructor(readonly id: number) {
        const { frame, front } = frameGeo(paintOf(id));
        const solid = (g: BufferGeometry) => { const m = new Mesh(g, bikePaint); m.castShadow = true; return m; };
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
        const body = this.bones[FB.body];
        if (body) body.rotation.z = 0;
        this.rider = this.figure = null;
        this.bones = [];
    }

    /** A frame, after the rider's own: feet at (x, y, z), `v` m/s forward. Puts the rider there. */
    update(dt: number, x: number, y: number, z: number, yaw: number, v: number) {
        const g = this.rider?.group;
        if (!g) return;
        const fresh = Number.isNaN(this.yaw), f = this.fit;
        stance(underOnPath, x, y, z, yaw, f);
        if (Math.abs(f.y - y) > 0.5) { f.y = y; f.pitch = 0; } // on something else: a train
        // off a kicker's lip: up with its rider, its nose coming down slowly
        const air = y - f.y > 0.2 || (Number.isFinite(this.last) && y - f.y > 0.06 && this.air);
        this.air = air;
        if (air) { f.y = y; f.pitch = this.pitch * 0.97; }
        this.last = y;
        const k = fresh ? 1 : Math.min(1, dt * 18), s = Math.min(1, dt * 8);
        if (!fresh && dt > 0) this.rate += (wrapAngle(yaw - this.yaw) / dt - this.rate) * s;
        this.yaw = yaw;
        this.y = Math.abs(f.y - this.y) > 0.6 ? f.y : this.y + (f.y - this.y) * (air ? 1 : k);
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
        // down over the bars the faster it goes, and a sway with each stroke of the pedals
        const low = Math.min(1, Math.max(0, v - 5) / 9);
        if (b[FB.body]) { b[FB.body].rotation.x = -0.12 - 0.2 * low; b[FB.body].rotation.z = Math.sin(this.turn) * 0.045 * (1 - this.rest) * Math.min(1, v / 4); }
        if (this.limbs) onPedals(b, this.limbs, this.turn, this.rest);
        const sn = Math.sin(steer), cs = Math.cos(steer), dz = -0.28 - HEAD;
        for (const [e, hand] of [[1, FB.handR], [-1, FB.handL]] as const)
            b[hand]?.position.set(e * 0.24 * cs + dz * sn, 1 - SADDLE, HEAD + dz * cs - e * 0.24 * sn - 0.16);
    }
}

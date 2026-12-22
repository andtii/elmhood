// The boards: a skateboard, a longboard, a kick scooter and a BMX, built from a few boxes and
// cylinders in the figures' material (vertex colours), standing at the origin on their wheels, nose
// to -z. And a board somebody rides, with the rider on it: sideways on a board, facing ahead with
// the hands on the bars on the scooter and the BMX, crouching, pushing or pedalling, flipping the
// board under the feet, grinding.
import { wrapAngle } from '@elmhood/protocol';
import { Bone, BoxGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, Float32BufferAttribute, SkinnedMesh, Vector3, type BufferGeometry } from 'three';
import { Limbs } from '../kuller/limbs.ts';
import { FB } from '../kuller/figure.ts';
import { figureMaterial } from '../kuller/material.ts';
import { joined, painted, rod } from '../world/painted.ts';
import type { Avatar } from '../player/avatar.ts';
import { figureOf } from '../townsfolk/company.ts';
import { BOARDS, type BoardKind } from './kinds.ts';
import { boardTurn, TRICK_TIME, type TrickId } from './tricks.ts';
import { PRINTS } from './finishes.ts';
import { deckMaterial, laminate, wheels } from './deck.ts';
import { leanOf } from './ride.ts';

const GRIP = '#1d1e22', WHEEL = '#f1ead2', STEEL = '#9aa0a6', DARK = '#26304A';
import { DECK, HALF, riding, designOf, type BoardPose } from './model.ts';
/** Where the bars' grips are on a board with bars: height over the ground, and how far ahead (z). */
const BARS: Partial<Record<BoardKind, { y: number; z: number; stand: number }>> = { kick: { y: 0.86, z: -0.44, stand: 0.1 }, bmx: { y: 1.0, z: -0.46, stand: 0.02 } };

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const wheel = (x: number, y: number, z: number, r: number, w: number, c = WHEEL) => painted(new CylinderGeometry(r, r, w, 10).rotateZ(Math.PI / 2).translate(x, y, z), c);

/** A board of `kind` painted `paint` (its underside, the scooter's frame). */
function frame(kind: 'bmx' | 'kick', paint: string): BufferGeometry {
    const parts: BufferGeometry[] = [];
    if (kind === 'bmx') {
        // 20" wheels with fat tyres, a low frame, high bars, pegs on the axles; the pedals level at DECK
        const r = 0.25, fz = -0.48, bz = 0.47, tyre = '#1b1c1f';
        for (const z of [fz, bz]) {
            parts.push(painted(new CylinderGeometry(r, r, 0.06, 18).rotateZ(Math.PI / 2).translate(0, r, z), tyre));
            parts.push(painted(new CylinderGeometry(r * 0.72, r * 0.72, 0.065, 14).rotateZ(Math.PI / 2).translate(0, r, z), STEEL));
            parts.push(painted(new CylinderGeometry(0.035, 0.035, 0.24, 8).rotateZ(Math.PI / 2).translate(0, r, z), STEEL));   // pegs
        }
        const head = v(0, 0.62, -0.36), seat = v(0, 0.66, 0.2), crank = v(0, 0.28, 0.02);
        parts.push(painted(rod(head, crank, 0.022), paint), painted(rod(seat, crank, 0.022), paint), painted(rod(head, seat, 0.02), paint));
        parts.push(painted(rod(crank, v(0, r, bz), 0.016), paint), painted(rod(seat, v(0, r, bz), 0.016), paint));
        parts.push(painted(rod(head, v(0, r, fz), 0.02), STEEL));
        parts.push(painted(new BoxGeometry(0.1, 0.04, 0.24).translate(0, 0.7, 0.24), DARK));                      // the saddle
        parts.push(painted(rod(head, v(0, 1.0, -0.4), 0.018), STEEL));
        parts.push(painted(rod(v(-0.3, 1.0, -0.46), v(0.3, 1.0, -0.46), 0.016), STEEL));
        parts.push(painted(rod(v(-0.1, 0.86, -0.42), v(0.1, 0.86, -0.42), 0.014), STEEL));
        for (const s of [-1, 1]) parts.push(painted(rod(v(s * 0.2, 1.0, -0.46), v(s * 0.31, 1.0, -0.46), 0.024), DARK));
        for (const s of [-1, 1]) parts.push(painted(new BoxGeometry(0.1, 0.025, 0.09).translate(s * 0.16, DECK.bmx, crank.z), DARK));
        return joined(parts);
    }
    if (kind === 'kick') {
        const y = DECK.kick;
        parts.push(painted(new BoxGeometry(0.12, 0.03, 0.5).translate(0, y - 0.015, 0.02), paint));
        parts.push(painted(new BoxGeometry(0.11, 0.004, 0.46).translate(0, y + 0.002, 0.02), GRIP));
        parts.push(wheel(0, 0.06, -0.3, 0.06, 0.025), wheel(0, 0.06, 0.32, 0.06, 0.025));
        parts.push(painted(rod(v(0, y, -0.23), v(0, 0.06, -0.3), 0.015), paint));
        parts.push(painted(rod(v(0, 0.06, 0.32), v(0, y - 0.01, 0.26), 0.012), STEEL));
        // the stem and the bars, with grips
        parts.push(painted(rod(v(0, 0.08, -0.3), v(0, 0.86, -0.34), 0.016), STEEL));
        parts.push(painted(rod(v(-0.24, 0.86, -0.34), v(0.24, 0.86, -0.34), 0.014), STEEL));
        for (const s of [-1, 1]) parts.push(painted(rod(v(s * 0.16, 0.86, -0.34), v(s * 0.25, 0.86, -0.34), 0.02), DARK));
        return joined(parts);
    }
    throw new Error('Missing frame');
}

const designs = new Map<string, ReturnType<typeof makeBoard>>();
function makeBoard(kind: BoardKind, design: number) {
    if (kind === 'bmx' || kind === 'kick') {
        const deck = frame(kind, PRINTS[design].paint);
        return { deck, parked: deck, material: figureMaterial, axle: 0, radius: 0, pair: null };
    }
    const long = kind === 'long';
    const { deck, axle, radius } = laminate(long, HALF[kind], DECK[kind], design);
    const pair = wheels(long, radius, design);
    const uv = new Float32Array(pair.attributes.position.count * 2);
    for (let i = 0; i < uv.length; i += 2) { uv[i] = .5; uv[i + 1] = .03; }
    pair.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    const parked = joined([deck.clone(), pair.clone().translate(0, radius, axle), pair.clone().translate(0, radius, -axle)]);
    return { deck, axle, radius, pair, parked, material: deckMaterial() };
}

/** Each finish is built once, the first time someone sees it. */
export function boardOf(kind: BoardKind, design: number) {
    const key = kind + design;
    let board = designs.get(key);
    if (!board) designs.set(key, board = makeBoard(kind, design));
    return board;
}

const smooth = (a: number, b: number, k: number) => a + (b - a) * k;

/** A board somebody rides or carries, hung on their figure. */
export class Rig {
    readonly group = new Group();
    private readonly deck = new Group();
    private limbs?: Limbs;
    private rider: Avatar | null = null;
    private figure: SkinnedMesh | null = null;
    private bones: Bone[] = [];
    private yaw = NaN; private rate = 0; private lean = 0; private tip = 0;
    private readonly pivot = new Vector3();
    private impact = 0;
    private airborne = false;
    private grab = 0;
    private anim = ''; private animT = 0; private stride = 0; private crouch = 0; private air = 0;

    private rolling: InstancedMesh | null = null;
    private readonly hub = new Matrix4();
    private angle = 0;
    private radius = 0;
    private axle = 0;
    constructor(readonly id: number, readonly kind: BoardKind) {
        const { deck, material, pair, radius, axle } = boardOf(kind, designOf(id));
        const m = new Mesh(deck, material);
        if (pair) {
            this.radius = radius; this.axle = axle;
            this.rolling = new InstancedMesh(pair, figureMaterial, 2);
            this.deck.add(this.rolling);
            this.rollWheels(0);
        }
        m.castShadow = true;
        this.deck.add(m);
        this.group.add(this.deck);
    }

    private rollWheels(distance: number) {
        if (!this.rolling) return;
        this.angle = (this.angle - distance / this.radius) % (2 * Math.PI);
        this.hub.makeRotationX(this.angle);
        this.rolling.setMatrixAt(0, this.hub.setPosition(0, this.radius, this.axle));
        this.rolling.setMatrixAt(1, this.hub.setPosition(0, this.radius, -this.axle));
        this.rolling.instanceMatrix.needsUpdate = true;
    }

    /** `rider` steps on (or picks it up). */
    seat(rider: Avatar) {
        this.limbs?.dispose();
        this.rider = rider;
        rider.group.add(this.group);
        rider.group.rotation.order = 'YXZ';
        this.figure = figureOf(rider);
        this.bones = this.figure?.skeleton.bones ?? [];
        this.limbs = this.figure ? new Limbs(this.figure) : undefined;
    }

    private resetPose() {
        for (const i of [FB.legL, FB.legR]) {
            const leg = this.bones[i];
            if (leg) { leg.rotation.y = 0; leg.rotation.reorder('XYZ'); }
        }
        this.bones[FB.body]?.rotation.reorder('XYZ');
    }

    unseat() {
        this.resetPose();
        this.limbs?.dispose();
        this.limbs = undefined;
        this.group.removeFromParent();
        this.figure?.position.set(0, 0, 0);
        if (this.figure) this.figure.rotation.set(0, this.figure.rotation.y, 0);
        if (this.rider) { this.rider.group.rotation.x = 0; this.rider.group.rotation.z = 0; }
        this.rider = this.figure = null;
        this.bones = [];
    }



    /**
     * A frame, after the rider's own update: feet at (x, y, z) facing `yaw`, `p` what they do.
     * Riding, this places the rider (group position and turn); carrying, only the board.
     */
    update(dt: number, x: number, y: number, z: number, yaw: number, p: BoardPose) {
        const g = this.rider?.group, fig = this.figure, b = this.bones;
        if (!g || !fig) return;
        if (this.limbs) this.limbs.mesh.visible = riding(p.anim);
        if (p.anim !== this.anim) {
            if (riding(this.anim) && !riding(p.anim)) this.resetPose();
            this.anim = p.anim; this.animT = 0;
        }
        this.animT += dt;
        const k = Math.min(1, dt * 10);
        if (!riding(p.anim)) return this.carry(dt);
        const fresh = Number.isNaN(this.yaw);
        if (!fresh && dt > 0) this.rate += (wrapAngle(yaw - this.yaw) / dt - this.rate) * Math.min(1, dt * 8);
        this.yaw = yaw;
        const kick = BOARDS[this.kind].bars, a = p.anim, bars = BARS[this.kind];
        const inAir = a === 'sb-air' || a === 'sb-flip' || a === 'sb-heel' || a === 'sb-shove' || a === 'sb-grab';
        if (!inAir && p.v && a !== 'sb-grind' && a !== 'sb-slide') this.rollWheels(p.v * dt);
        this.impact = this.airborne && !inAir ? 1 : Math.max(0, this.impact - dt * 3.8);
        this.airborne = inAir;
        this.grab = smooth(this.grab, a === 'sb-grab' ? 1 : 0, Math.min(1, dt * 17));
        this.air = inAir ? smooth(this.air, 1, k) : 0;
        this.crouch = smooth(this.crouch, a === 'sb-crouch' ? 1 : a === 'sb-grind' || a === 'sb-slide' ? 0.5 : a === 'sb-power' ? 0.7 : 0.15, k);
        this.tip = fresh ? p.tip : smooth(this.tip, p.tip, Math.min(1, dt * 14));
        this.lean = smooth(this.lean, a === 'sb-bail' ? 0 : leanOf(p.v, this.rate) * (kick ? 0.6 : 0.8) + (a === 'sb-grind' || a === 'sb-slide' ? p.balance * 0.35 : 0), Math.min(1, dt * 8));
        g.position.set(x, y, z);
        g.rotation.set(this.tip, yaw, this.lean);

        // the board under the feet: lifted with them in the air, turned by a trick
        const trick: TrickId = a === 'sb-flip' ? 'flip' : a === 'sb-heel' ? 'heel' : a === 'sb-shove' ? 'shove' : '';
        const tp = trick ? Math.min(1, this.animT / TRICK_TIME[trick]) : 0;
        // Give the print two or three readable frames even on a short ollie.
        const flip = !kick && (trick === 'flip' || trick === 'heel');
        const phase = flip ? tp + .148 * Math.sin(tp * 2 * Math.PI) : tp;
        const t = boardTurn(this.kind, trick, phase);
        const tuck = this.air * (kick ? .12 : .12 + this.grab * .18);
        const flick = Math.sin(tp * Math.PI);
        const reveal = flip ? flick * flick : 0;
        // Roll about the middle ply, not the ground. The deck pitches towards
        // the trailing camera as the nose rises and the back foot tucks up.
        const slide = a === 'sb-slide' ? Math.PI / 2 : a === 'sb-power' ? .9 : kick ? 0 : -.68 * this.grab;
        const centre = DECK[this.kind] - .008;
        this.deck.position.set(0, tuck + t.lift + centre, 0);
        this.deck.rotation.set(reveal * 1.01, t.spin + slide, t.roll, 'YXZ');
        this.deck.position.sub(this.pivot.set(0, centre, 0).applyQuaternion(this.deck.quaternion));
        if (a === 'sb-bail') {
            const skip = Math.sin(Math.PI * Math.min(1, this.animT / .78));
            this.deck.position.set(.56 * skip, .19 * skip, -.84 * skip);
            this.deck.rotation.set(0, .66 * skip, 2.8 * skip, 'YZX');
        }

        // the rider
        const deckTop = DECK[this.kind] + tuck + t.lift * 0.6;
        const pushing = a === 'sb-push';
        this.stride += dt * (pushing ? (kick ? 7 : 5.5) : 0);
        const ph = Math.sin(this.stride);
        if (a === 'sb-bail') {
            const roll = Math.min(1, this.animT / .78) * Math.PI * 2;
            fig.rotation.set(-roll, 0, .25 * Math.sin(roll));
            fig.position.set(-.2 * Math.sin(roll / 2), .1 + .83 * (1 - Math.cos(roll)), .83 * Math.sin(roll));
            if (b[FB.body]) b[FB.body].rotation.x = -0.4;
            this.limbs?.update();
            return;
        }
        if (kick && this.kind === 'bmx') {
            // standing on the pedals: pedalling turns the legs round, the body forward over the bars
            fig.rotation.set(0, 0, 0);
            fig.position.set(0, deckTop - this.crouch * 0.12, bars!.stand);
            const pedal = pushing ? ph : 0;
            if (b[FB.legL]) b[FB.legL].rotation.x = 0.1 + 0.45 * pedal - this.air * 0.35;
            if (b[FB.legR]) b[FB.legR].rotation.x = 0.1 - 0.45 * pedal - this.air * 0.35;
            const spin = trick === 'heel' || trick === 'shove' ? 2 * Math.PI * tp : 0;
            for (const [s, hand] of [[1, FB.handR], [-1, FB.handL]] as const) {
                if (a === 'sb-grab' && s === 1) { b[hand]?.position.set(0.45, 0.9 - deckTop, 0.1); continue; }   // a no-hander
                const hx = 0.28 * Math.cos(spin) * s, hz = bars!.z - bars!.stand + 0.28 * Math.sin(spin) * s * 0.3;
                b[hand]?.position.set(hx, bars!.y - deckTop + tuck * 0.5, hz);
            }
            if (b[FB.body]) b[FB.body].rotation.x = -0.35 - this.crouch * 0.25;
            this.limbs?.update();
            return;
        }
        if (kick) {
            fig.rotation.set(0, 0, 0);
            fig.position.set(0, deckTop - this.crouch * 0.05, 0.1);
            // one foot on the deck, the other kicks back along the ground
            if (b[FB.legL]) { b[FB.legL].rotation.x = 0.05 - this.air * 0.4; }
            if (b[FB.legR]) {
                const back = pushing ? Math.max(0, ph) : 0;
                b[FB.legR].rotation.x = -0.15 - 0.55 * back - this.air * 0.4;
                b[FB.legR].position.z += 0.06 + 0.1 * back;
                b[FB.legR].position.y -= pushing ? 0.06 * Math.max(0, -ph) : 0;
            }
            const spin = trick === 'heel' || trick === 'shove' ? 2 * Math.PI * tp : 0;
            for (const [s, hand] of [[1, FB.handR], [-1, FB.handL]] as const) {
                const hx = 0.22 * Math.cos(spin) * s, hz = -0.34 - 0.1 + 0.22 * Math.sin(spin) * s * 0.3;
                b[hand]?.position.set(hx, 0.86 - deckTop + this.air * 0.1, hz);
            }
            if (b[FB.body]) b[FB.body].rotation.x = -0.18 - this.crouch * 0.2;
            this.limbs?.update();
            return;
        }
        // Feet are targets at the bolts. Rotate each short leg about its shoe,
        // then draw the hip in towards the jacket as the rider sinks down.
        const rail = a === 'sb-grind' || a === 'sb-slide';
        const reach = this.grab;
        const load = Math.min(1, this.crouch + this.air * .34 + this.impact * .85 + reach * .35);
        const compression = .145 * load - reveal * .12;
        const footY = DECK[this.kind] + tuck + t.lift;
        fig.rotation.set(0, -Math.PI / 2 + slide, 0, 'YXZ');
        fig.position.set(0, footY - compression, 0);
        const chest = b[FB.body];
        // Turn towards the nose. Wind into the rotation before the board comes round.
        chest.rotation.set(-.11 - load * .22 - .28 * reach, .35 + .21 * flick + .15 * this.lean + .57 * reach, -.08 - .04 * this.impact - .41 * reach, 'YXZ');
        chest.position.x -= .012;
        chest.position.z += load * .12;
        const spread = this.kind === 'long' ? .35 : .265;
        for (const sign of [-1, 1]) {
            const front = sign === -1;
            const leg = b[front ? FB.legL : FB.legR];
            const kickBack = pushing && !front ? Math.max(0, ph) : 0;
            const ankle = leg.position.y;
            const out = front ? Math.sin(tp * Math.PI * 2) * (trick === 'heel' ? .09 : -.09) : (pushing ? -.22 : 0);
            const lift = flick * (front ? .27 : .11) + this.air * .01 - kickBack * DECK[this.kind];
            const toe = front ? .34 + .32 * flick : -.06;
            leg.rotation.set(-.35 - .46 * load - kickBack * .32, toe, sign * (.19 + .18 * load), 'YXZ');
            this.pivot.set(0, ankle, 0).applyQuaternion(leg.quaternion);
            leg.position.set(sign * (spread + (front ? 0 : .036) - reveal * .106) + kickBack * .2, compression + lift, out).add(this.pivot);
            const hand = b[front ? FB.handL : FB.handR];
            const wide = .48 + .17 * this.air + (rail ? .18 : 0);
            const high = .68 - sign * reach * .21 + this.air * .28 + sign * (this.lean * .48 + p.balance * .21) - .18 * this.impact;
            hand.position.set(sign * wide, high, sign * (.24 + .18 * this.air) - .08);
            if (!front && reach > 0) hand.position.lerp(this.pivot.set(.067, compression + .012, this.kind === 'long' ? -.125 : -.109), reach);
        }
        this.limbs?.update();
    }

    /** Carried: under the arm, on the right side (a BMX is pushed beside one by its bars). */
    private carry(_dt: number) {
        const fig = this.figure, b = this.bones;
        if (this.kind === 'bmx') {
            this.deck.position.set(0.5, 0, -0.1);
            this.deck.rotation.set(0, 0, 0);
            if (fig) fig.position.set(0, 0, 0);
            if (this.rider) { this.rider.group.rotation.x = 0; this.rider.group.rotation.z = 0; }
            b[FB.handR]?.position.set(0.3, 0.92, -0.5);
            this.yaw = NaN;
            return;
        }
        this.deck.position.set(0.3, this.kind === 'kick' ? 0.2 : 0.62, 0.05);
        this.deck.rotation.set(Math.PI / 2 - 0.15, 0, this.kind === 'kick' ? 0 : Math.PI / 2, 'YZX');
        if (this.kind === 'kick') this.deck.rotation.set(0, 0, 0);
        if (fig) { fig.position.set(0, 0, 0); }
        if (this.rider) { this.rider.group.rotation.x = 0; this.rider.group.rotation.z = 0; }
        // (the deck turns with the figure's turn: it hangs from the group, which faces the way one walks)
        b[FB.handR]?.position.set(0.27, 0.62, 0.02);
        this.yaw = NaN;
    }

    dispose() { this.rolling?.dispose(); this.unseat(); }
}

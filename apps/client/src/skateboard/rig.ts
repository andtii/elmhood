// Shared rack meshes and rider animation, facing -Z. Loaded on approach.
import { wrapAngle } from '@elmhood/protocol';
import { Bone, Euler, Group, InstancedMesh, Matrix4, Mesh, Float32BufferAttribute, Quaternion, SkinnedMesh, Vector3 } from 'three';
import { Contact } from './contact.ts';
import { Limbs, underPivot } from '../kuller/limbs.ts';
import { FB } from '../kuller/figure.ts';
import { figureMaterial } from '../kuller/material.ts';
import { bikePaint } from '../bikes/paint.ts';
import { joined } from '../world/painted.ts';
import type { Avatar } from '../player/avatar.ts';
import { figureOf } from '../townsfolk/company.ts';
import { BOARDS, type BoardKind } from './kinds.ts';
import { basePose, readTurn } from './rotation.ts';
import { onSteel } from './grind.ts';
import { ANIM, isGrab, boardTurn, TRICK_TIME, type TrickId } from './tricks.ts';
import { BARS, frame } from './bars.ts';
import { deckMaterial, laminate, wheels } from './deck.ts';
export { deckMaterial };
import { DECK, HALF, riding, designOf, type BoardPose } from './model.ts';
import { BAIL_TIME, leanOf } from './ride.ts';
import { kickAt, type Kick } from './kick.ts';
import { standing } from '../kuller/stride.ts';

const moves = new Map((Object.keys(ANIM) as TrickId[]).map(id => [ANIM[id], id]));
const designs = new Map<string, ReturnType<typeof makeBoard>>();
function makeBoard(kind: BoardKind, design: number) {
    if (kind === 'bmx' || kind === 'kick') {
        return { ...frame(kind, design), material: kind === 'bmx' ? bikePaint : figureMaterial };
    }
    const long = kind === 'long';
    const { deck, axle, radius } = laminate(long, HALF[kind], DECK[kind], design);
    const pair = wheels(long, radius, design);
    const uv = new Float32Array(pair.attributes.position.count * 2);
    for (let i = 0; i < uv.length; i += 2) { uv[i] = .5; uv[i + 1] = .03; }
    pair.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    const parked = joined([deck.clone(), pair.clone().translate(0, radius, axle), pair.clone().translate(0, radius, -axle)]);
    return { deck, axle, radius, pair, parked, material: deckMaterial(), steering: null, crank: null };
}

/** Whether that finish is built already: then `boardOf` costs nothing. */
export const boardMade = (kind: BoardKind, design: number) => designs.has(kind + design);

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
    private contact?: Contact;
    private limbs?: Limbs;
    private rider: Avatar | null = null;
    private figure: SkinnedMesh | null = null;
    private bones: Bone[] = [];
    private yaw = NaN; private rate = 0; private lean = 0; private tip = 0;
    private readonly pivot = new Vector3();
    private impact = 0;
    private landing = false;
    private airborne = false;
    private grab = 0;
    /** 0..1: how far into pushing (its foot off the deck), eased in and out; where the foot is then */
    private push = 0;
    private readonly foot: Kick = { back: 0, lift: 0 };
    private readonly down = new Quaternion();
    private readonly euler = new Euler(0, 0, 0, 'YXZ');
    private readonly at = new Vector3();
    private facing = 0;
    private tilt = 0;
    private anim = ''; private animT = 0; private stride = 0; private crouch = 0; private air = 0;

    private steer?: Mesh;
    private crank?: Mesh;
    private readonly rolling: InstancedMesh;
    private readonly hub = new Matrix4();
    private angle = 0;
    private readonly radius: number;
    private readonly axle: number;
    constructor(readonly id: number, readonly kind: BoardKind) {
        const { deck, material, pair, radius, axle, steering, crank } = boardOf(kind, designOf(id));
        const m = new Mesh(deck, material);
        if (steering && (kind === 'bmx' || kind === 'kick')) {
            this.steer = new Mesh(steering, material);
            this.steer.position.z = BARS[kind].z;
            this.deck.add(this.steer);
        }
        if (crank) {
            this.crank = new Mesh(crank, material);
            this.crank.position.set(0, DECK.bmx, .02);
            this.deck.add(this.crank);
        }
        this.radius = radius; this.axle = axle;
        this.rolling = new InstancedMesh(pair, figureMaterial, 2);
        this.deck.add(this.rolling);
        this.rollWheels(0);
        m.castShadow = true;
        this.deck.add(m);
        this.group.add(this.deck);
    }

    private rollWheels(distance: number) {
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
        const a = basePose(p.anim);
        if (p.contact && g.parent) (this.contact ??= new Contact()).step(g.parent, dt, x, y, z, yaw, p.v, p.contact.surface, a, p.contact.ledge);
        if (this.limbs) this.limbs.mesh.visible = riding(a);
        if (a !== this.anim) {
            if (riding(this.anim) && !riding(a)) this.resetPose();
            this.anim = a; this.animT = 0;
        }
        this.animT += dt;
        const k = Math.min(1, dt * 10);
        if (!riding(a)) return this.carry(dt);
        const fresh = Number.isNaN(this.yaw);
        // The capsule reverses at the apex. It isn't a turn on the ground.
        if (moves.has(a)) this.rate = 0;
        else if (!fresh && dt > 0) this.rate += (wrapAngle(yaw - this.yaw) / dt - this.rate) * Math.min(1, dt * 8);
        this.yaw = yaw;
        const kick = BOARDS[this.kind].bars;
        const bars = this.kind === 'kick' || this.kind === 'bmx' ? BARS[this.kind] : null;
        const trick = moves.get(a) ?? '';
        const inAir = moves.has(a), grab = isGrab(trick);
        const rail = onSteel(a), manual = a === 'sb-manual' || a === 'sb-nmanual';
        if (!inAir && p.v && !rail) this.rollWheels(p.v * dt);
        // down again: the knees give over a few frames, and come up slowly
        if (this.airborne && !inAir) this.landing = true;
        if (inAir) this.landing = false;
        this.impact = this.landing ? Math.min(1, this.impact + dt * 9) : Math.max(0, this.impact - dt * 3.25);
        if (this.impact >= 1) this.landing = false;
        this.airborne = inAir;
        this.grab = smooth(this.grab, grab ? 1 : 0, Math.min(1, dt * 17));
        this.air = smooth(this.air, inAir ? 1 : 0, inAir ? k : Math.min(1, dt * 15));
        this.crouch = smooth(this.crouch, a === 'sb-crouch' ? 1 : rail || manual ? .5 : a === 'sb-power' ? .7 : .15, k);
        this.tip = fresh ? p.tip : smooth(this.tip, p.tip, Math.min(1, dt * 14));
        this.lean = smooth(this.lean, a === 'sb-bail' ? 0 : leanOf(p.v, this.rate) * (kick ? .6 : .8) + (rail || manual ? p.balance * .35 : 0), Math.min(1, dt * 8));
        const turn = readTurn(p.anim);
        this.facing = fresh ? turn : wrapAngle(this.facing + wrapAngle(turn - this.facing) * Math.min(1, dt * 23));
        const pitch = manual ? (a === 'sb-manual' ? 1 : -1) * (kick ? .34 : .49) :
            a === 'sb-five' ? .23 : a === 'sb-crook' ? -.23 : 0;
        this.tilt = smooth(this.tilt, pitch, k);
        g.position.set(x, y + this.axle * Math.abs(Math.sin(this.tilt)), z);
        g.rotation.set(this.tip * Math.cos(this.facing) + this.tilt, yaw + this.facing, this.lean);

        // the board under the feet: lifted with them in the air, turned by a trick
        const tp = trick && !grab ? Math.min(1, this.animT / TRICK_TIME[trick]) : 0;
        // Give the print two or three readable frames even on a short ollie.
        const flip = !kick && (trick === 'flip' || trick === 'heel');
        const phase = flip ? tp + .148 * Math.sin(tp * 2 * Math.PI) : tp;
        const t = boardTurn(this.kind, trick, phase);
        const tuck = this.air * (kick ? .12 : .12 + this.grab * .18);
        const flick = Math.sin(tp * Math.PI);
        const reveal = flip ? flick * flick : 0;
        // Roll about the middle ply, not the ground. The deck pitches towards
        // the trailing camera as the nose rises and the back foot tucks up.
        const tweak = grab ? Math.min(1, Math.max(0, this.animT - .3) * 2.7) : 0;
        const slide = a === 'sb-slide' || a === 'sb-tail' || a === 'sb-nose' ? Math.PI / 2 : a === 'sb-crook' ? .41 :
            a === 'sb-power' ? .9 : kick ? 0 : (trick === 'melon' ? 1 : -1) * (.68 * this.grab + .44 * tweak);
        const offset = a === 'sb-tail' ? -this.axle : a === 'sb-nose' ? this.axle : 0;
        g.position.x += offset * Math.cos(yaw + this.facing);
        g.position.z -= offset * Math.sin(yaw + this.facing);
        const centre = DECK[this.kind] - .008;
        this.deck.position.set(0, tuck + t.lift + centre, 0);
        this.deck.rotation.set(reveal * 1.01, t.spin + slide, t.roll, 'YXZ');
        this.deck.position.sub(this.pivot.set(0, centre, 0).applyQuaternion(this.deck.quaternion));
        if (a === 'sb-bail') {
            const skip = Math.sin(Math.PI * Math.min(1, this.animT / BAIL_TIME));
            this.deck.position.set(.56 * skip, .19 * skip, -.84 * skip);
            this.deck.rotation.set(0, .66 * skip, 2.8 * skip, 'YZX');
        }

        // the rider
        const deckTop = DECK[this.kind] + tuck + t.lift;
        const pushing = a === 'sb-push';
        // (each push begins with the foot beside the front one)
        if (pushing && this.push < 0.05) this.stride = 0;
        this.push = inAir ? 0 : smooth(this.push, pushing ? 1 : 0, Math.min(1, dt * 11));
        if (pushing || this.push > 0.05) this.stride += dt * (kick ? 7 : 6.9);   // (a skateboard's as ride.ts has its kicks)
        const ph = Math.sin(this.stride), push = this.push;
        kickAt(this.stride, this.foot);
        if (a === 'sb-bail') {
            const roll = Math.min(1, this.animT / BAIL_TIME) * Math.PI * 2;
            fig.rotation.set(-roll, 0, .25 * Math.sin(roll));
            fig.position.set(-.2 * Math.sin(roll / 2), .1 + .83 * (1 - Math.cos(roll)), .83 * Math.sin(roll));
            if (b[FB.body]) b[FB.body].rotation.x = -0.4;
            this.limbs?.update();
            return;
        }
        if (bars && this.steer) {
            const bike = this.kind === 'bmx';
            const spin = trick === 'heel' || trick === 'shove' ? 2 * Math.PI * tp : 0;
            // Keep the grips fixed on a tailwhip, steering around the stem.
            this.deck.position.add(this.pivot.set(0, 0, -bars.z).applyQuaternion(this.deck.quaternion));
            this.deck.position.z += bars.z;
            this.steer.rotation.y = spin - t.spin;
            const load = this.crouch * .11 + this.impact * .14;
            fig.rotation.set(0, 0, 0);
            fig.position.set(0, deckTop - load, bars.stand);
            if (this.crank) this.crank.rotation.x = this.stride;
            for (const sign of [-1, 1]) {
                const right = sign > 0;
                const hand = b[right ? FB.handR : FB.handL];
                if (a === 'sb-grab') hand.position.set(.56 * sign, .96, .08);
                else hand.position.set(sign * bars.width * Math.cos(spin), bars.y - DECK[this.kind] + load, bars.z - bars.stand - sign * bars.width * Math.sin(spin));
                const leg = b[right ? FB.legR : FB.legL], ankle = leg.position.y;
                const back = right && !bike ? push : 0;
                const pedal = bike ? .12 * sign : 0;
                leg.rotation.x = -.35 - load * 2 + back * (.35 - .62 * this.foot.back);
                this.pivot.set(0, ankle, 0).applyQuaternion(leg.quaternion);
                leg.position.set(bike ? sign * .12 : .02 * sign + back * .17,
                    load + pedal * Math.cos(this.stride) + .015 + .16 * flick + back * (this.foot.lift - DECK.kick + standing(leg.rotation.x)),
                    bike ? pedal * ph : sign * .105 + back * (.36 * this.foot.back - .15)).add(this.pivot);
            }
            b[FB.body].rotation.x = (bike ? -.4 : -.22) - load * 1.4;
            this.limbs?.update();
            return;
        }
        // Feet are targets at the bolts. Rotate each short leg about its shoe,
        // then draw the hip in towards the jacket as the rider sinks down.
        const reach = this.grab;
        const drive = push * (.55 + .45 * this.foot.back);
        const load = Math.min(1, this.crouch + .43 * drive + this.air * .34 + this.impact * .85 + reach * .35);
        const sink = this.impact * this.impact * (3 - 2 * this.impact);
        const compression = .145 * load - reveal * .09 + .078 * sink;
        const footY = DECK[this.kind] + tuck + t.lift;
        fig.rotation.set(0, -Math.PI / 2 + slide, 0, 'YXZ');
        fig.position.set(0, footY - compression, 0);
        const chest = b[FB.body];
        // Turn towards the nose. Wind into the rotation before the board comes round.
        chest.rotation.set(-.11 - load * .22 - .28 * reach - .22 * sink - .17 * drive, .35 + .21 * flick + .15 * this.lean + .57 * reach, -.08 + .27 * sink + .19 * drive - .41 * reach, 'YXZ');
        // Weight over the supporting truck, free arm forward over the lifted nose.
        const weight = manual ? this.tilt : 0;
        chest.position.x += .048 * sink - .012 + weight * .16;
        chest.position.z += load * .12 + .085 * sink;
        const spread = this.kind === 'long' ? .35 : .265;
        for (const sign of [-1, 1]) {
            const front = sign === -1;
            const leg = b[front ? FB.legL : FB.legR];
            const ankle = leg.position.y;
            const out = front ? Math.sin(tp * Math.PI * 2) * (trick === 'heel' ? .09 : -.09) : 0;
            const walk = trick === 'airwalk' ? reach : 0;
            const lift = .19 * walk + flick * (front ? .27 : .18) + this.air * .01;
            const toe = front ? .34 + .32 * flick : -.06;
            leg.rotation.set(-.31 - .44 * load - .26 * sink - .56 * reveal, toe, sign * (.19 + .18 * load + .13 * sink), 'YXZ');
            this.pivot.set(0, ankle, 0).applyQuaternion(leg.quaternion);
            leg.position.set(sign * (spread + .22 * walk + (front ? 0 : .036) - reveal * .106), compression + lift, out).add(this.pivot);
            // the shoe on the deck however the leg leans, not through it
            const size = ankle / .36;
            leg.position.y = compression + lift + underPivot(leg.quaternion, size);
            if (!front && push > .001) {
                // the pushing foot: beside the board on the toe side, pointing the way one goes, the knee over it
                // and the leg trailing as the board rolls on; over the deck's edge on its way there and back
                const over = push * (1 - push) * .36;
                this.euler.set(.12 - .62 * this.foot.back, 1.25, .16, 'YXZ');
                this.down.setFromEuler(this.euler);
                this.at.set(0, ankle, 0).applyQuaternion(this.down);
                this.at.x += .3 * this.foot.back - .02; this.at.z -= .2;
                this.at.y = compression - footY + underPivot(this.down, size) + this.foot.lift;
                leg.quaternion.slerp(this.down, push);
                leg.position.lerp(this.at, push);
                leg.position.y += over;
            }
            const hand = b[front ? FB.handL : FB.handR];
            const wide = .48 + .17 * this.air + .1 * sink + (rail || manual ? .18 : 0);
            const high = .68 + Math.abs(weight) * .48 - sign * weight * .34 - sign * reach * .21 + this.air * .28 + sign * (this.lean * .48 + p.balance * .21) - .16 * sink + sign * .16 * drive;
            hand.position.set(sign * wide, high, sign * (.24 + .18 * this.air) - .08);
            if (front === (trick === 'nosegrab' || trick === 'melon') && reach > 0) {
                const end = trick === 'nosegrab' || trick === 'tailgrab';
                const edge = this.kind === 'long' ? .125 : .109;
                hand.position.lerp(this.pivot.set(end ? sign * HALF[this.kind] * .92 : .067 * sign,
                    compression + (end ? .055 : .012), end ? 0 : front ? edge : -edge), reach);
            }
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

    dispose() { this.contact?.dispose(); this.rolling.dispose(); this.unseat(); }
}

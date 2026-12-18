// The boards: a skateboard, a longboard, a kick scooter and a BMX, built from a few boxes and
// cylinders in the figures' material (vertex colours), standing at the origin on their wheels, nose
// to -z. And a board somebody rides, with the rider on it: sideways on a board, facing ahead with
// the hands on the bars on the scooter and the BMX, crouching, pushing or pedalling, flipping the
// board under the feet, grinding.
import { hashString, wrapAngle } from '@elmhood/protocol';
import { Bone, BoxGeometry, CylinderGeometry, Group, Mesh, SkinnedMesh, Vector3, type BufferGeometry } from 'three';
import { FB } from '../kuller/figure.ts';
import { figureMaterial } from '../kuller/material.ts';
import { joined, painted, rod } from '../world/painted.ts';
import type { Avatar } from '../player/avatar.ts';
import { figureOf } from '../townsfolk/company.ts';
import { BOARDS, type BoardKind } from './kinds.ts';
import { boardTurn, TRICK_TIME, type TrickId } from './tricks.ts';
import { leanOf } from './ride.ts';

const GRIP = '#1d1e22', TRUCK = '#b9bec4', WHEEL = '#f1ead2', STEEL = '#9aa0a6', DARK = '#26304A';
/** Each board's paint, by its id. */
export const BOARD_PAINTS = ['#d9472b', '#2E6FB0', '#f2c230', '#31a36b', '#8a4fc2', '#ef7fa8', '#1fb5b0'];
export const boardPaint = (id: number) => BOARD_PAINTS[hashString(`board ${id}`) % BOARD_PAINTS.length];

/** How high the deck's top is above the ground (m). */
export const DECK: Record<BoardKind, number> = { skate: 0.1, long: 0.11, kick: 0.09, bmx: 0.3 };
/** Half the board's length (m): its wheels or its nose and tail. */
export const HALF: Record<BoardKind, number> = { skate: 0.4, long: 0.5, kick: 0.34, bmx: 0.6 };
/** Where the bars' grips are on a board with bars: height over the ground, and how far ahead (z). */
const BARS: Partial<Record<BoardKind, { y: number; z: number; stand: number }>> = { kick: { y: 0.86, z: -0.44, stand: 0.1 }, bmx: { y: 1.0, z: -0.46, stand: 0.02 } };

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const wheel = (x: number, y: number, z: number, r: number, w: number, c = WHEEL) => painted(new CylinderGeometry(r, r, w, 10).rotateZ(Math.PI / 2).translate(x, y, z), c);

/** A board of `kind` painted `paint` (its underside, the scooter's frame). */
export function boardGeometry(kind: BoardKind, paint: string): BufferGeometry {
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
    const long = kind === 'long', L = HALF[kind], W = long ? 0.24 : 0.2, y = DECK[kind], r = long ? 0.036 : 0.027;
    const axle = long ? 0.36 : 0.27, flat = long ? L : L - 0.12;
    // the deck: flat in the middle, its kicktails turned up (a longboard is flat)
    parts.push(painted(new BoxGeometry(W, 0.014, flat * 2).translate(0, y - 0.007, 0), paint));
    parts.push(painted(new BoxGeometry(W - 0.01, 0.003, flat * 2).translate(0, y + 0.0015, 0), GRIP));
    if (!long) for (const s of [-1, 1]) {
        const tail = new BoxGeometry(W * 0.94, 0.014, 0.14).translate(0, 0, s * 0.07).rotateX(-s * 0.3).translate(0, y - 0.007, s * flat);
        parts.push(painted(tail, paint));
        parts.push(painted(new BoxGeometry(W * 0.9, 0.003, 0.13).translate(0, 0.009, s * 0.065).rotateX(-s * 0.3).translate(0, y - 0.007, s * flat), GRIP));
    }
    for (const s of [-1, 1]) {
        parts.push(painted(new BoxGeometry(0.05, y - r - 0.01, 0.05).translate(0, (y + r) / 2 - 0.006, s * axle), TRUCK));
        parts.push(painted(new CylinderGeometry(0.007, 0.007, W * 0.85, 5).rotateZ(Math.PI / 2).translate(0, r, s * axle), TRUCK));
        for (const t of [-1, 1]) parts.push(wheel(t * W * 0.42, r, s * axle, r, long ? 0.045 : 0.03));
    }
    return joined(parts);
}

const shared = new Map<string, BufferGeometry>();
function geometryFor(kind: BoardKind, paint: string) {
    const k = `${kind} ${paint}`;
    let g = shared.get(k);
    if (!g) shared.set(k, g = boardGeometry(kind, paint));
    return g;
}

/** What the rider does, as others see it: from the anim (`sb…`) or, carrying it, the walk. */
export type BoardPose = { anim: string; tip: number; v: number; balance: number };

const smooth = (a: number, b: number, k: number) => a + (b - a) * k;

/** A board somebody rides or carries, hung on their figure. */
export class RiddenBoard {
    readonly group = new Group();
    private readonly deck = new Group();
    private rider: Avatar | null = null;
    private figure: SkinnedMesh | null = null;
    private bones: Bone[] = [];
    private yaw = NaN; private rate = 0; private lean = 0; private tip = 0;
    private anim = ''; private animT = 0; private stride = 0; private crouch = 0; private air = 0;

    constructor(readonly id: number, readonly kind: BoardKind) {
        const m = new Mesh(geometryFor(kind, boardPaint(id)), figureMaterial);
        m.castShadow = true;
        this.deck.add(m);
        this.group.add(this.deck);
    }

    /** `rider` steps on (or picks it up). */
    seat(rider: Avatar) {
        this.rider = rider;
        rider.group.add(this.group);
        rider.group.rotation.order = 'YXZ';
        this.figure = figureOf(rider);
        this.bones = this.figure?.skeleton.bones ?? [];
    }

    unseat() {
        this.group.removeFromParent();
        this.figure?.position.set(0, 0, 0);
        if (this.figure) this.figure.rotation.set(0, this.figure.rotation.y, 0);
        if (this.rider) { this.rider.group.rotation.x = 0; this.rider.group.rotation.z = 0; }
        this.rider = this.figure = null;
        this.bones = [];
    }

    /** Is the figure riding it (else carrying it)? */
    static riding(anim: string) { return anim.startsWith('sb'); }

    /**
     * A frame, after the rider's own update: feet at (x, y, z) facing `yaw`, `p` what they do.
     * Riding, this places the rider (group position and turn); carrying, only the board.
     */
    update(dt: number, x: number, y: number, z: number, yaw: number, p: BoardPose) {
        const g = this.rider?.group, fig = this.figure, b = this.bones;
        if (!g || !fig) return;
        if (p.anim !== this.anim) { this.anim = p.anim; this.animT = 0; }
        this.animT += dt;
        const k = Math.min(1, dt * 10);
        if (!RiddenBoard.riding(p.anim)) return this.carry(dt);
        const fresh = Number.isNaN(this.yaw);
        if (!fresh && dt > 0) this.rate += (wrapAngle(yaw - this.yaw) / dt - this.rate) * Math.min(1, dt * 8);
        this.yaw = yaw;
        const kick = BOARDS[this.kind].bars, a = p.anim, bars = BARS[this.kind];
        const inAir = a === 'sb-air' || a === 'sb-flip' || a === 'sb-heel' || a === 'sb-shove' || a === 'sb-grab';
        this.air = smooth(this.air, inAir ? 1 : 0, k);
        this.crouch = smooth(this.crouch, a === 'sb-crouch' ? 1 : a === 'sb-grind' || a === 'sb-slide' ? 0.5 : a === 'sb-power' ? 0.7 : 0.15, k);
        this.tip = fresh ? p.tip : smooth(this.tip, p.tip, Math.min(1, dt * 14));
        this.lean = smooth(this.lean, a === 'sb-bail' ? 0 : leanOf(p.v, this.rate) * (kick ? 0.6 : 0.8) + (a === 'sb-grind' || a === 'sb-slide' ? p.balance * 0.35 : 0), Math.min(1, dt * 8));
        g.position.set(x, y, z);
        g.rotation.set(this.tip, yaw, this.lean);

        // the board under the feet: lifted with them in the air, turned by a trick
        const trick: TrickId = a === 'sb-flip' ? 'flip' : a === 'sb-heel' ? 'heel' : a === 'sb-shove' ? 'shove' : '';
        const tp = trick ? Math.min(1, this.animT / TRICK_TIME[trick]) : 0;
        const t = boardTurn(this.kind, trick, tp);
        const tuck = this.air * (kick ? 0.12 : 0.2);
        this.deck.position.set(0, tuck + t.lift, 0);
        this.deck.rotation.set(0, t.spin + (a === 'sb-slide' ? Math.PI / 2 : 0) + (a === 'sb-power' ? 0.9 : 0), t.roll, 'YZX');
        if (a === 'sb-bail') { this.deck.position.set(0.45, 0, -0.5 - Math.min(1, this.animT) * 0.8); this.deck.rotation.set(0, 0.6, Math.PI, 'YZX'); }

        // the rider
        const deckTop = DECK[this.kind] + tuck + t.lift * 0.6;
        const pushing = a === 'sb-push';
        this.stride += dt * (pushing ? (kick ? 7 : 5.5) : 0);
        const ph = Math.sin(this.stride);
        if (a === 'sb-bail') {
            fig.rotation.set(-0.35 * Math.min(1, this.animT * 3), 0, 0.25);
            fig.position.set(0.2, 0, 0.1);
            if (b[FB.body]) b[FB.body].rotation.x = -0.4;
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
            return;
        }
        // sideways on a board: the left foot ahead (to -z), facing the board's right
        const slideTurn = a === 'sb-slide' ? Math.PI / 2 : 0;
        fig.rotation.set(0, -Math.PI / 2 + slideTurn + (a === 'sb-power' ? 0.9 : 0), 0, 'YXZ');
        fig.position.set(0, deckTop - this.crouch * 0.03, 0);
        if (pushing) {
            // the back foot (the right, behind) pushes off the ground in strokes
            fig.position.y = DECK[this.kind] - 0.02;
            if (b[FB.legR]) { b[FB.legR].rotation.z = -0.25 - 0.35 * Math.max(0, ph); b[FB.legR].position.y -= DECK[this.kind] * Math.max(0, ph); }
            if (b[FB.legL]) b[FB.legL].rotation.z = 0.05;
            if (b[FB.body]) b[FB.body].rotation.set(-0.15, 0, 0);
        } else {
            // feet apart along the board, knees (the body) low
            const spread = 1.8 + this.crouch * 0.3;
            for (const leg of [FB.legR, FB.legL]) if (b[leg]) { b[leg].position.x *= spread; b[leg].rotation.x = -this.air * 0.5; b[leg].rotation.z = 0; }
            if (b[FB.body]) b[FB.body].rotation.set(-0.12 - this.crouch * 0.3, 0.1, 0.05 * Math.sin(this.animT * 1.3));
        }
        // the arms out for balance, wider on a rail; a grab reaches down to the board
        for (const [s, hand] of [[1, FB.handR], [-1, FB.handL]] as const) {
            const h = b[hand];
            if (!h) continue;
            const grind = a === 'sb-grind' || a === 'sb-slide';
            h.position.set(s * (0.3 + (grind ? 0.16 : 0.04) + this.air * 0.06), 0.62 + (grind ? 0.12 : 0) + this.air * 0.1 + (grind ? s * p.balance * 0.15 : 0), 0.02);
            if (a === 'sb-grab' && s === 1) h.position.set(0.05, 0.18, -0.02);
        }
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

    dispose() { this.unseat(); }
}

// People too far away for a figure of their own: all of them in seven draw calls at most, in the colours of their
// look: a body, a head with its hands, hair or a hat, and legs that walk as the figures' do (kuller/stride.ts), so
// that nobody glides, and nobody changes shape when they come near; the bicycles and the umbrellas.
import { Color, Group, InstancedMesh, LatheGeometry, Matrix4, SphereGeometry, Vector2, type BufferGeometry } from 'three';
import { downAt, legAt, strideAt, type Leg } from '../kuller/stride.ts';
import { figureMaterial } from '../kuller/material.ts';
import { joined, painted } from '../world/painted.ts';
import { SADDLE } from '../bikes/pedal.ts';
import { bicycle } from './company.ts';
import { BROLLY, umbrellaShape } from './umbrella.ts';
import { lookOf } from './looks.ts';

const WHITE = new Color('#ffffff');
/** Vertex colour: white takes the instance's colour as it is, dark stays dark in any. */
const shaded = (g: BufferGeometry, v: number) => painted(g, new Color(v, v, v));

/** The Kuller figure's measures (kuller/figure.ts), a grown one's: every pawn is that, a child's made smaller. */
const R = 0.24, TOP = 1.75, BASE = 0.27, NECK = TOP - 0.53, FLAT = 0.88, LEG_X = 0.1, LEG_TOP = 0.36, HIP = 0.33;
/** A profile, listed from below, turned round. */
const turned = (pts: readonly (readonly [number, number])[], n: number) => new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), n);
/** Points round a dome of radius `r` about height `y`, from `from` to `to` (radians over the level). */
const dome = (r: number, y: number, from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [r * Math.cos(a) + 1e-4, y + r * Math.sin(a)] as const; });
const Q = Math.PI / 2;

/** The parts, standing on the origin (a leg: hanging from it). */
export const PARTS = {
    body: () => shaded(turned([...dome(R + 0.014, BASE + R, -Q, 0, 3), [R + 0.014, NECK], [R - 0.02, NECK + 0.02]], 8).scale(1, 1, FLAT), 1),
    head: () => joined([
        shaded(turned([[R, NECK - 0.03], ...dome(R, TOP - R, 0, Q, 3)], 8).scale(1, 1, FLAT), 1),
        ...[1, -1].map((s) => shaded(new SphereGeometry(0.062, 5, 3).translate(s * (R + 0.1), BASE + 0.45 * (NECK - BASE), -0.01), 1)),
    ]),
    hair: () => shaded(turned(dome(R + 0.02, 0, 0.08, Q, 3), 8).rotateX(0.42).scale(1, 1, FLAT).translate(0, TOP - R, 0), 1),
    leg: () => joined([
        shaded(turned([[0.074, 0.08 - LEG_TOP], [0.074, -0.02], [1e-4, 0]], 6), 1),
        shaded(new SphereGeometry(1, 6, 4).scale(0.082, 0.058, 0.12).translate(0, 0.056 - LEG_TOP, -0.035), 0.16),
    ]),
};

/** How somebody goes: how far into their stride (0..1), how fast (m/s), how far down on a bench (0..1). */
export type Gait = { phase: number; speed: number; sat: number };
/** Below this one stands, from the other on one walks in full (m/s). */
const STILL = 0.08, WALKS = 0.7;
const leg: Leg = { turn: 0, up: 0, back: 0 };

/** How far into the next stride somebody `tall` (1: grown) is after `dt` s at `speed`. */
export const stepOn = (phase: number, speed: number, tall: number, dt: number) => (phase + (dt * speed) / tall / strideAt(speed / tall)) % 1;

/** A pawn's leg (`side` 1: the right one), in its own measures: written into `out`. */
export function pawnLeg({ phase, speed, sat }: Gait, side: number, rides: boolean, out: Leg): Leg {
    if (rides) { out.turn = 0.8 + side * 0.32 * Math.sin(phase * Math.PI * 2); out.up = out.back = 0; return out; }
    const pace = strideAt(speed), much = Math.max(0, Math.min(1, (speed - STILL) / (WALKS - STILL))), run = Math.max(0, Math.min(1, (speed - 3.4) / 2.1));
    legAt(phase + (side > 0 ? 0 : 0.5), pace, downAt(pace), 0.045 + 0.05 * run, 0.75 * run, much, out);
    if (sat > 0) { out.turn += (Q - 0.1 - out.turn) * sat; out.up *= 1 - sat; out.back *= 1 - sat; }
    return out;
}

export class Pawns {
    private n = 0;
    private readonly parts: { body: InstancedMesh; head: InstancedMesh; hair: InstancedMesh; legs: InstancedMesh };
    private readonly bike: InstancedMesh;
    private bikes = 0;
    private readonly brolly: InstancedMesh;
    private brollies = 0;
    private readonly all: InstancedMesh[];
    private readonly part = new Matrix4();
    private readonly tmp = new Matrix4();
    private readonly colours = new Map<number, { jacket: Color; skin: Color; hair: Color; legs: Color }>();

    constructor(root: Group, private readonly cap: number) {
        const make = (g: BufferGeometry, each = 1) => {
            const m = new InstancedMesh(g, figureMaterial, cap * each);
            m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
            m.setColorAt(0, new Color());
            root.add(m);
            return m;
        };
        this.parts = { body: make(PARTS.body()), head: make(PARTS.head()), hair: make(PARTS.hair()), legs: make(PARTS.leg(), 2) };
        this.bike = make(bicycle('#3a4a52', false));
        this.brolly = make(umbrellaShape(WHITE));
        this.all = [...Object.values(this.parts), this.bike, this.brolly];
    }
    private look(i: number) {
        let c = this.colours.get(i);
        if (!c) {
            const l = lookOf(i);
            this.colours.set(i, c = { jacket: new Color(l.jacket), skin: new Color(l.skin), hair: new Color(l.hat === 'none' ? l.hair : l.knit), legs: new Color(l.bottom === 'trousers' ? l.trousers : l.skin) });
        }
        return c;
    }
    /** One of them, standing at `m` (used up); `gait.speed` in its own measures. */
    push(m: Matrix4, look: number, rides: boolean, gait: Gait) {
        if (this.n >= this.cap) return;
        const c = this.look(look), { body, head, hair, legs } = this.parts, { part, tmp, n } = this;
        if (rides) {
            this.bike.setMatrixAt(this.bikes, m);
            this.bike.setColorAt(this.bikes++, WHITE);
            m.multiply(part.makeTranslation(0, SADDLE, 0.1));
        }
        for (let i = 0; i < 2; i++) {
            const side = i ? -1 : 1;
            pawnLeg(gait, side, rides, leg);
            legs.setMatrixAt(n * 2 + i, tmp.multiplyMatrices(m, part.makeRotationX(leg.turn).setPosition(side * LEG_X, LEG_TOP + leg.up, leg.back)));
            legs.setColorAt(n * 2 + i, c.legs);
        }
        // the body: highest over the foot that is down, and leaning a little into its way
        const goes = rides ? 0 : Math.min(1, gait.speed / WALKS) * (1 - gait.sat), run = gait.speed > 3.4 ? 1 : 0;
        const mid = (gait.phase - downAt(strideAt(gait.speed)) / 2) * Math.PI * 4;
        const lean = rides ? -0.12 : -(0.05 + 0.24 * run) * goes;
        m.multiply(part.makeRotationX(lean).setPosition(0, HIP - HIP * Math.cos(lean) + (run ? -0.042 : 0.02) * Math.cos(mid) * goes, -HIP * Math.sin(lean)));
        body.setMatrixAt(n, m); head.setMatrixAt(n, m); hair.setMatrixAt(n, m);
        body.setColorAt(n, c.jacket); head.setColorAt(n, c.skin); hair.setColorAt(n, c.hair);
        this.n++;
    }
    /** An umbrella over somebody pushed at `m`. */
    umbrella(m: Matrix4, seed: number) {
        if (this.brollies >= this.cap) return;
        this.brolly.setMatrixAt(this.brollies, m);
        this.brolly.setColorAt(this.brollies++, BROLLY[seed % BROLLY.length]);
    }
    flush() {
        for (const m of this.all) {
            m.count = m === this.bike ? this.bikes : m === this.brolly ? this.brollies : m === this.parts.legs ? this.n * 2 : this.n;
            m.instanceMatrix.needsUpdate = true;
            m.instanceColor!.needsUpdate = true;
        }
        this.n = this.bikes = this.brollies = 0;
    }
    dispose() { for (const m of this.all) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); } }
}

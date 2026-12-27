// The figure at the outdoor gym: what it does for each 'gym-…' (anims.ts), laid over the figure's own motion
// (kuller/animate.ts) once that has moved it, with arms and thighs of its own meanwhile (kuller/limbs.ts), since the
// hands hold the bar and stand on the ground. Everything is worked out from the word and the time since it came.
import { Euler, Quaternion, Vector3, type Bone, type SkinnedMesh } from 'three';
import { FB, type FigureDims } from '../kuller/figure.ts';
import { Limbs } from '../kuller/limbs.ts';
import { isGym, leanOf } from './anims.ts';
import { BAR_Y, TURF_Y } from './place.ts';

/** The bar over the feet of whoever stands under it (m). */
const BAR = BAR_Y - TURF_Y;
/** How high a burpee's jump goes (m), and how long it is in the air (s), by its anim. */
const JUMPS: Record<string, readonly [number, number]> = { 'gym-leap': [0.62, 0.62], 'gym-jump': [0.34, 0.5], 'gym-hop': [0.13, 0.36] };
/** Up from the ground before the jump (s). */
const RISE = 0.1;

/** A pose: the root's turn; the body's drop and lean; hands and feet (right, left), in figure space; how the legs turn forward and out. */
class Pose {
    turn = new Vector3(); at = new Vector3();
    drop = 0; lean = 0;
    hand = [new Vector3(), new Vector3()];
    foot = [new Vector3(), new Vector3()];
    swing = [0, 0]; out = [0, 0];
    towards(o: Pose, k: number) {
        this.turn.lerp(o.turn, k); this.at.lerp(o.at, k);
        this.drop += (o.drop - this.drop) * k; this.lean += (o.lean - this.lean) * k;
        for (let i = 0; i < 2; i++) {
            this.hand[i]!.lerp(o.hand[i]!, k); this.foot[i]!.lerp(o.foot[i]!, k);
            this.swing[i]! += (o.swing[i]! - this.swing[i]!) * k; this.out[i]! += (o.out[i]! - this.out[i]!) * k;
        }
    }
}

const e = new Euler(), q = new Quaternion(), p = new Vector3();

export class GymPose {
    private readonly limbs: Limbs;
    private readonly goal = new Pose();
    private readonly now = new Pose();
    /** 0..1: how much of the figure is ours */
    private w = 0;
    private t = 0;
    private since = 0;
    private last = '';

    constructor(mesh: SkinnedMesh, private readonly bones: Bone[], private readonly dims: FigureDims) {
        this.limbs = new Limbs(mesh);
        this.limbs.mesh.visible = false;
    }

    /** Everything as when it stands, hands at its sides. */
    private stand() {
        const { goal: g, dims: d } = this;
        g.turn.set(0, 0, 0); g.at.set(0, 0, 0); g.drop = g.lean = 0;
        for (let i = 0; i < 2; i++) {
            const s = i ? -1 : 1;
            g.hand[i]!.set(s * d.hand.x, d.hand.y, d.hand.z);
            g.foot[i]!.set(s * d.legX, d.leg, 0);
            g.swing[i] = g.out[i] = 0;
        }
    }
    /** The hand's place so that it is at (x, y, z) on the ground plane's axes, however the figure lies. */
    private plant(i: number, x: number, y: number, z: number) {
        const g = this.goal;
        q.setFromEuler(e.set(g.turn.x, g.turn.y, g.turn.z)).invert();
        g.hand[i]!.set(x, y, z).sub(g.at).applyQuaternion(q);
    }
    /** Hangs the figure so that the point `h` of it is at the bar. */
    private hangBy(h: Vector3, x = 0) {
        const g = this.goal;
        q.setFromEuler(e.set(g.turn.x, g.turn.y, g.turn.z));
        g.at.set(x, BAR, 0).sub(p.copy(h).applyQuaternion(q));
    }

    /** What it aims for, and how fast it gets there (1/s). */
    private aim(a: string): number {
        const { goal: g, dims: d, t, since } = this, { k } = d;
        this.stand();
        if (a.startsWith('gym-hang') || a.startsWith('gym-slip')) {
            const loose = a === 'gym-slip-l' ? 0 : a === 'gym-slip-r' ? 1 : -1;   // (it faces the camera: its right hand is the left one on the screen)
            const y = d.top + 0.2 * k, sway = 0.05 * Math.sin(t * 2.1);
            g.turn.set(sway, 0, loose < 0 ? 0 : (loose ? 1 : -1) * (0.15 + 0.03 * Math.sin(t * 9)));
            for (let i = 0; i < 2; i++) {
                g.hand[i]!.set((i ? -1 : 1) * 0.36 * k, y, -0.03);
                g.swing[i] = -0.12 + 0.16 * Math.sin(t * 2.1 - 0.7 + i * 0.5);
            }
            if (loose < 0) this.hangBy(p.set(0, y, -0.03));
            else {
                const grip = g.hand[1 - loose]!;
                this.hangBy(grip, grip.x);
                // the other hand is off the bar, reaching for it
                const s = loose ? -1 : 1;
                g.hand[loose]!.set(s * (0.52 + 0.04 * Math.sin(t * 17)) * k, d.top - (0.12 + 0.07 * Math.sin(t * 13)) * k, -0.12 * k);
                g.swing[0]! += 0.3 * Math.sin(t * 7); g.swing[1]! -= 0.3 * Math.sin(t * 7);
            }
            return 13;
        }
        if (a === 'gym-pull') {
            // the chin over the bar, which is before the chest
            const y = d.top - 0.52 * k;
            g.turn.x = 0.1;
            for (let i = 0; i < 2; i++) { g.hand[i]!.set((i ? -1 : 1) * 0.36 * k, y, -0.32 * k); g.swing[i] = 0.45; }
            this.hangBy(p.set(0, y, -0.32 * k));
            return 15;
        }
        if (a.startsWith('gym-planka') || a === 'gym-floor' || a === 'gym-flop') {
            const flat = a === 'gym-flop', low = a === 'gym-floor', lean = -leanOf(a);   // (told as on the screen, which the figure faces)
            const lay = flat ? 1.5 : low ? 1.4 : 1.2, over = lean * 0.62 + (flat ? 0 : 0.012 * Math.sin(t * 23));
            g.turn.set(-lay, over, 0);
            g.at.set(0.12 * lean * k, (flat ? 0.2 : low ? 0.17 : 0.12) * k, 0);
            const z = -Math.sin(lay) * (d.base + 0.62 * k);
            for (let i = 0; i < 2; i++) {
                const s = i ? -1 : 1;
                // tipping over, the hand on the high side comes off the ground
                const up = Math.max(0, -s * lean - 0.55) * 0.9;
                this.plant(i, s * (flat ? 0.52 : low ? 0.42 : 0.34) * k, 0.06 * k + up * k, flat ? z * 1.12 : z - 0.05 * k);
                g.swing[i] = low || flat ? -0.05 : -0.1 - 0.5 * Math.max(0, -s * lean - 0.4);
                g.out[i] = s * (flat ? 0.22 : 0.06);
            }
            return low ? 17 : 14;
        }
        const jump = JUMPS[a];
        if (jump) {
            const [high, air] = jump, x = (since - RISE) / air, up = x > 0 && x < 1 ? 4 * x * (1 - x) : 0, squat = x <= 0 || x >= 1 ? 1 - Math.min(1, Math.max(0, x - 1) * 4) : 0;
            g.at.y = high * up;
            g.drop = -0.12 * k * squat; g.lean = -0.2 * squat;
            for (let i = 0; i < 2; i++) {
                const s = i ? -1 : 1;
                g.hand[i]!.set(s * (d.R + 0.2 * k), d.hand.y + (d.top - d.hand.y) * up, -0.08 * k);
                g.out[i] = s * 0.5 * up * Math.min(1, high * 2);
            }
            return 24;
        }
        if (a === 'gym-drop') {
            g.drop = -0.09 * k; g.lean = -0.3 - 0.03 * Math.sin(t * 7);
            for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; g.hand[i]!.set(s * 0.2 * k, d.leg + 0.16 * k, -0.3 * k); g.out[i] = s * 0.12; }
            return 10;
        }
        if (a === 'gym-cheer') {
            const b = Math.abs(Math.sin(t * 7));
            g.at.y = 0.09 * b;
            for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; g.hand[i]!.set(s * (d.R + 0.17 * k), d.top + (0.02 + 0.09 * Math.sin(t * 14 + i * 2)) * k, -0.05 * k); g.swing[i] = 0.12 * b; }
            return 12;
        }
        // 'gym-ready': on its toes, the fists before it
        const b = Math.sin(t * 6.4);
        g.at.y = 0.018 * Math.abs(b); g.turn.z = 0.03 * Math.sin(t * 3.2);
        for (let i = 0; i < 2; i++) { const s = i ? -1 : 1; g.hand[i]!.set(s * (d.R - 0.02 * k), d.hand.y + (0.2 + 0.035 * s * b) * k, -(0.27 + 0.03 * s * b) * k); g.out[i] = s * 0.1; }
        return 11;
    }

    update(dt: number, a: string) {
        const on = isGym(a);
        dt = Math.min(Math.max(dt, 0), 0.1);
        this.t += dt;
        const key = a.startsWith('gym-planka') ? 'gym-planka' : a;
        if (key !== this.last) { this.last = key; this.since = 0; } else this.since += dt;
        if (on) {
            const rate = this.aim(a);
            // the first moment it is just there; then it goes to it, and up and down in a jump exactly as the jump goes
            this.now.towards(this.goal, this.w === 0 ? 1 : 1 - Math.exp(-dt * rate));
            if (JUMPS[a]) this.now.at.y = Math.max(this.goal.at.y, this.now.at.y * Math.exp(-dt * 20));
        }
        this.w = on ? Math.min(1, this.w + dt * 6) : Math.max(0, this.w - dt * 6);
        this.limbs.mesh.visible = this.w > 0.02;
        if (this.w <= 0) return;
        const w = this.w * this.w * (3 - 2 * this.w), n = this.now, b = this.bones, root = b[FB.root]!, body = b[FB.body]!;
        const mix = (x: number, y: number) => x + (y - x) * w;
        root.position.lerp(n.at, w);
        root.rotation.set(mix(root.rotation.x, n.turn.x), mix(root.rotation.y, n.turn.y), mix(root.rotation.z, n.turn.z));
        body.position.y += n.drop * w;
        body.rotation.x = mix(body.rotation.x, n.lean);
        body.rotation.y *= 1 - w;
        for (let i = 0; i < 2; i++) {
            const leg = b[i ? FB.legL : FB.legR]!;
            b[i ? FB.handL : FB.handR]!.position.lerp(n.hand[i]!, w);
            leg.position.lerp(n.foot[i]!, w);
            leg.rotation.x = mix(leg.rotation.x, n.swing[i]!);
            leg.rotation.z = mix(leg.rotation.z, n.out[i]!);
        }
        this.limbs.update();
    }

    dispose() { this.limbs.dispose(); }
}

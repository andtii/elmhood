// Procedural gait: idle (breathing, weight shift, glances), walk, run and a fly pose, blended
// continuously from the (smoothed) speed. Legs are driven by foot targets + two-bone IK: the
// stance foot's ground contact (heel, then sole, then toe) moves backwards at exactly the body
// speed, so feet stay planted; stride length and cadence follow speed. Writes bone rotations.
import { Euler, Quaternion, Vector3, type Bone, type Object3D } from 'three';
import { B } from './body.ts';

const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (e0: number, e1: number, x: number) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const softMin = (a: number, b: number, k = 0.015) => { const m = Math.min(a, b); return m - k * Math.log(Math.exp((m - a) / k) + Math.exp((m - b) / k)); };

// pose channels
const HIP_Y = 0, HIP_X = 1, HIP_RX = 2, HIP_RY = 3, HIP_RZ = 4, SPINE_RX = 5, CHEST_RX = 6, CHEST_RY = 7, NECK_RX = 8, HEAD_RX = 9, HEAD_RY = 10;
const SIDE = 11; // then per side (R, L): shoulder x/z, elbow x, wrist x, thigh x/z, knee x, foot x
const SH_X = 0, SH_Z = 1, EL_X = 2, HA_X = 3, TH_X = 4, TH_Z = 5, KN_X = 6, FT_X = 7, PER = 8;
const N = SIDE + PER * 2;

const runAmount = (v: number) => smooth(3.0, 4.6, v);
/** Stride: body units travelled per full gait cycle (two steps) at v body-units/s. */
const cycleLen = (v: number) => lerp(1.12 + 0.17 * v, 0.9 + 0.45 * v, runAmount(v));

// foot geometry relative to the ankle joint, in the (forward, up) plane (see body.ts shoes)
const HEEL_F = -0.085, TOE_F = 0.185, ANKLE_UP = 0.085;

/**
 * @param bones skeleton bones (indices in B), @param rest rest-pose joint positions,
 * @param seed 0..1 per-person offset, @param scale avatar height scale (stride is in body units),
 * @param turn object yawed towards the direction of travel (strafing / walking backwards).
 */
export function makeAnimator(bones: Bone[], rest: Vector3[], seed: number, scale: number, turn: Object3D) {
    let speed = 0, u = 0, flyW = 0, offset = 0, t = seed * 17.3; // seed offsets idle timing between people
    const idle = new Float32Array(N), gait = new Float32Array(N), ground = new Float32Array(N), fly = new Float32Array(N), out = new Float32Array(N);

    // leg measurements from the rest pose
    const L1 = rest[B.knR].distanceTo(rest[B.thR]), L2 = rest[B.ftR].distanceTo(rest[B.knR]);
    const ang = (a: Vector3, b: Vector3) => Math.atan2(-(b.z - a.z), a.y - b.y); // bone a->b angle from "down" towards forward
    const e1 = ang(rest[B.thR], rest[B.knR]), e2 = ang(rest[B.knR], rest[B.ftR]);
    const hipOff = [rest[B.thR].clone().sub(rest[B.hips]), rest[B.thL].clone().sub(rest[B.hips])];
    const reach = L1 + L2 - 0.002;
    const ankleX = [rest[B.ftR].x, rest[B.ftL].x];

    // scratch
    const eul = new Euler(0, 0, 0, 'YXZ'), q = new Quaternion(), v3 = new Vector3();
    const tgt = [{ f: 0, u: 0, th: 0, st: false }, { f: 0, u: 0, th: 0, st: false }];

    /** Ankle (forward, up) and foot pitch for the stance phase s in [0,1] with the heel contact at hg. */
    function stanceFoot(hg: number, th: number, o: { f: number; u: number; th: number }) {
        // pivot about the heel (toe up, th>0) or the toe (heel up, th<0); continuous at th=0
        const c = Math.cos(th), s = Math.sin(th);
        const pf = th >= 0 ? HEEL_F : TOE_F, gf = hg + (th >= 0 ? 0 : TOE_F - HEEL_F);
        o.f = gf - (pf * c + ANKLE_UP * s);
        o.u = -(pf * s - ANKLE_UP * c);
        o.th = th;
    }

    function idlePose(p: Float32Array) {
        const br = Math.sin(t * 1.7), sway = Math.sin(t * 0.37);
        p[HIP_Y] = 0.004 * br - 0.012;
        p[HIP_X] = 0.018 * sway;
        p[HIP_RX] = 0; p[HIP_RY] = 0.03 * Math.sin(t * 0.29);
        p[HIP_RZ] = 0.035 * sway;
        p[SPINE_RX] = 0; p[CHEST_RX] = 0.025 * br; p[CHEST_RY] = -p[HIP_RY];
        p[NECK_RX] = 0; p[HEAD_RX] = 0.03 * Math.sin(t * 0.21);
        p[HEAD_RY] = 0.3 * Math.sin(t * 0.23) * Math.sin(t * 0.071) ** 2;
        for (let side = 0; side < 2; side++) {
            const o = SIDE + side * PER, sg = side === 0 ? 1 : -1;
            const load = Math.max(0, sg * sway);                         // the unloaded leg relaxes
            p[o + TH_X] = 0.03 + 0.04 * (1 - load);
            p[o + TH_Z] = sg * (0.02 - 0.035 * sway * sg);
            p[o + KN_X] = -(0.05 + 0.1 * (1 - load));
            p[o + FT_X] = -(p[o + TH_X] + p[o + KN_X]);
            p[o + SH_X] = -0.02 + 0.01 * Math.sin(t * 0.5 + side);
            p[o + SH_Z] = sg * (0.075 + 0.012 * br);
            p[o + EL_X] = 0.2 + 0.03 * Math.sin(t * 1.7 + 1 + side);
            p[o + HA_X] = 0.06;
        }
    }

    /** Walk/run at v body-units/s (>= 0). */
    function gaitPose(p: Float32Array, v: number) {
        const run = runAmount(v), C = cycleLen(v);
        const duty = lerp(lerp(0.62, 0.57, smooth(1, 3, v)), 0.24, run);      // stance fraction
        const travel = duty * C;
        const th0 = lerp(0.36, 0.12, run), thOff = -lerp(0.85, 1.0, run);
        const heelEnd = lerp(0.22, 0.15, run), toeStart = lerp(0.5, 0.42, run);
        const a = (travel - 0.22) / 2 + lerp(0.02, -0.03, run);            // heel contact: stance centred under the hip
        const lift = lerp(0.06 + 0.02 * v, 0.12 + 0.04 * v, run);
        const c = Math.cos(TAU * u);
        const mid = Math.cos(TAU * (u - duty / 2));                          // +1 at right mid-stance, -1 at left

        // torso
        const twist = lerp(0.1, 0.13, run);
        p[HIP_RY] = twist * c;                                               // right hip forward at right heel strike
        p[HIP_RZ] = lerp(0.045, 0.02, run) * mid;
        p[HIP_X] = lerp(0.022, 0.008, run) * mid;
        p[HIP_RX] = 0;
        p[SPINE_RX] = -lerp(0.03 + 0.01 * v, 0.17, run);
        p[CHEST_RX] = -run * 0.04;
        p[CHEST_RY] = -(lerp(0.12, 0.2, run) + twist) * c;
        p[NECK_RX] = lerp(0.02, 0.1, run);
        p[HEAD_RX] = -p[SPINE_RX] - p[CHEST_RX] - p[NECK_RX] + 0.04;
        p[HEAD_RY] = -(p[HIP_RY] + p[CHEST_RY]);

        // foot targets
        for (let side = 0; side < 2; side++) {
            const ul = (u + side * 0.5) % 1, T = tgt[side];
            if (ul < duty) {
                const s = ul / duty;
                const th = th0 * (1 - smooth(0, heelEnd, s)) + thOff * smooth(toeStart, 1, s);
                stanceFoot(a - travel * s, th, T); T.st = true;
            } else {
                const s = (ul - duty) / (1 - duty);
                stanceFoot(a - travel, thOff, T); const f0 = T.f, u0 = T.u;
                stanceFoot(a, th0, T);
                const e = lerp((1 - Math.cos(Math.PI * s)) / 2, smooth(0.15, 1, s), run * 0.7);
                T.f = lerp(f0, T.f, e);
                T.u = lerp(u0, T.u, e) + lift * Math.sin(Math.PI * Math.pow(Math.min(1, s / lerp(1, 0.85, run)), lerp(0.8, 0.55, run)));
                T.th = lerp(thOff, th0, smooth(0.15, 0.85, s)) - run * 0.25 * Math.sin(Math.PI * s);
                T.st = false;
            }
        }

        // hips height: baseline, lowered as needed so planted feet stay reachable
        let hy = rest[B.hips].y - 0.004 - 0.002 * v;
        if (run > 0) hy = lerp(hy, rest[B.hips].y - 0.035 - 0.025 * Math.cos(2 * TAU * (u - duty / 2)), run);
        for (let side = 0; side < 2; side++) {
            const T = tgt[side];
            if (!T.st) continue;
            const r2 = reach * reach - T.f * T.f;
            hy = softMin(hy, T.u + Math.sqrt(Math.max(r2, 0.01)) - hipOff[side].y);
        }
        p[HIP_Y] = hy - rest[B.hips].y;

        // two-bone IK in the hips' frame
        eul.set(p[HIP_RX], p[HIP_RY], p[HIP_RZ], 'YXZ'); q.setFromEuler(eul).invert();
        const hipPitch = p[HIP_RX];
        for (let side = 0; side < 2; side++) {
            const o = SIDE + side * PER, T = tgt[side], sg = side === 0 ? 1 : -1;
            // ankle target (body space: x right, y up, z back) relative to the hips bone, into hips space
            v3.set(ankleX[side] - sg * 0.012 - p[HIP_X], T.u - hy, -T.f).applyQuaternion(q).sub(hipOff[side]);
            const df = -v3.z, du = -v3.y;                                    // forward / down from the hip joint
            const D = Math.min(Math.hypot(df, du), L1 + L2 - 1e-4);
            const delta = Math.atan2(df, du);
            const beta = Math.acos(Math.min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)));
            const gamma = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2))));
            const phi1 = delta + beta, phi2 = phi1 - (Math.PI - gamma);
            p[o + TH_X] = phi1 - e1;
            p[o + KN_X] = (phi2 - e2) - (phi1 - e1);
            p[o + FT_X] = T.th - hipPitch - (phi2 - e2);
            p[o + TH_Z] = Math.asin(Math.max(-0.5, Math.min(0.5, (v3.x - (ankleX[side] - hipOff[side].x)) / Math.max(du, 0.3))));

            // arms swing against the legs; elbows bend more when running
            const ua = (u + side * 0.5 - 0.03) % 1, ca = Math.cos(TAU * ua);
            const armAmp = lerp(0.12 + 0.07 * v, 0.62, run);
            const sh = -armAmp * ca + lerp(0.02, 0.18, run);
            p[o + SH_X] = sh;
            p[o + SH_Z] = sg * lerp(0.08, 0.14, run);
            p[o + EL_X] = lerp(0.22, 1.45, run) + lerp(0.3, 0.25, run) * Math.max(0, -ca) * armAmp * 2;
            p[o + HA_X] = lerp(0.06, 0.2, run);
        }
    }

    function flyPose(p: Float32Array, sp: number) {
        const go = smooth(2, 25, sp), hover = 1 - go;
        const bob = Math.sin(t * 1.6);
        p[HIP_Y] = hover * 0.04 * bob;
        p[HIP_X] = 0; p[HIP_RY] = 0; p[HIP_RZ] = hover * 0.03 * Math.sin(t * 0.8);
        p[HIP_RX] = -lerp(0.12, 1.25, go);
        p[SPINE_RX] = -go * 0.1; p[CHEST_RX] = hover * 0.03 * bob; p[CHEST_RY] = 0;
        p[NECK_RX] = go * 0.45; p[HEAD_RX] = lerp(0.1, 0.55, go); p[HEAD_RY] = 0;
        for (let side = 0; side < 2; side++) {
            const o = SIDE + side * PER, sg = side === 0 ? 1 : -1;
            const kick = hover * 0.12 * Math.sin(t * 2.2 + side * Math.PI);
            p[o + TH_X] = lerp(0.18, 0.02, go) + kick + (side === 0 ? 0.08 : -0.04) * hover;
            p[o + TH_Z] = sg * lerp(0.05, 0.03, go);
            p[o + KN_X] = -lerp(0.45, 0.15, go) - kick + (side === 0 ? -0.15 : 0) * hover;
            p[o + FT_X] = -lerp(0.25, 0.6, go);
            p[o + SH_X] = lerp(0.15, -0.35, go);
            p[o + SH_Z] = sg * lerp(0.45, 0.2, go) + hover * 0.05 * bob * sg;
            p[o + EL_X] = lerp(0.45, 0.1, go);
            p[o + HA_X] = 0.1;
        }
    }

    const sets = [[B.shR, B.elR, B.haR, B.thR, B.knR, B.ftR], [B.shL, B.elL, B.haL, B.thL, B.knL, B.ftL]];
    function apply(p: Float32Array) {
        const hips = bones[B.hips];
        hips.position.set(rest[B.hips].x + p[HIP_X], rest[B.hips].y + p[HIP_Y], rest[B.hips].z);
        hips.rotation.set(p[HIP_RX], p[HIP_RY], p[HIP_RZ], 'YXZ');
        bones[B.spine].rotation.set(p[SPINE_RX], 0, -p[HIP_RZ] * 0.6);
        bones[B.chest].rotation.set(p[CHEST_RX], p[CHEST_RY], -p[HIP_RZ] * 0.4);
        bones[B.neck].rotation.set(p[NECK_RX], p[HEAD_RY] * 0.4, 0);
        bones[B.head].rotation.set(p[HEAD_RX], p[HEAD_RY] * 0.6, 0);
        for (let side = 0; side < 2; side++) {
            const o = SIDE + side * PER, [sh, el, ha, th, kn, ft] = sets[side];
            bones[sh].rotation.set(p[o + SH_X], 0, p[o + SH_Z], 'ZXY');
            bones[el].rotation.set(p[o + EL_X], 0, 0);
            bones[ha].rotation.set(p[o + HA_X], 0, 0);
            bones[th].rotation.set(p[o + TH_X], 0, p[o + TH_Z], 'ZXY');
            bones[kn].rotation.set(p[o + KN_X], 0, 0);
            bones[ft].rotation.set(p[o + FT_X], 0, 0);
        }
    }

    /**
     * Advance by dt seconds at horizontal speed (m/s) in animation state `anim`. `dir` is the
     * direction of travel relative to facing (0 = forwards, +pi/2 = towards the avatar's left, the
     * same sense as rotation.y): the body turns into a strafe and walks backwards when backing up.
     */
    return function update(dt: number, rawSpeed: number, anim: string, dir = 0) {
        dt = Math.min(Math.max(dt, 0), 0.1);
        t += dt;
        if (!Number.isFinite(rawSpeed) || rawSpeed < 0) rawSpeed = 0;
        if (!Number.isFinite(dir)) dir = 0;
        const flying = anim === 'fly';
        // which way to face and which way to step
        let want = 0, sign = 1;
        if (rawSpeed > 0.4) {
            dir = wrap(dir);
            if (Math.abs(dir) <= 1.75) want = dir;
            else if (flying) rawSpeed = 0;                                   // flying backwards: just hover
            else { want = wrap(dir - Math.PI); sign = -1; }
            if (flying) want *= 0.5;
        }
        offset += wrap(want - offset) * clamp01(dt * 8);
        turn.rotation.y = offset;
        speed += (sign * rawSpeed - speed) * clamp01(dt * 8);
        flyW += ((flying ? 1 : 0) - flyW) * clamp01(dt * 5);

        const v = Math.abs(speed) / scale;
        const mov = smooth(0.06, 0.6, v);
        if (!flying && v > 1e-3) u = (((u + (Math.sign(speed) * v * dt) / cycleLen(Math.max(v, 0.6))) % 1) + 1) % 1;
        if (flyW < 0.995) {
            if (mov < 0.999) idlePose(idle);
            if (mov > 0.001) gaitPose(gait, Math.max(v, 0.6));
            for (let i = 0; i < N; i++) ground[i] = mov <= 0.001 ? idle[i] : mov >= 0.999 ? gait[i] : lerp(idle[i], gait[i], mov);
        }
        if (flyW > 0.005) flyPose(fly, Math.abs(speed));
        for (let i = 0; i < N; i++) out[i] = flyW <= 0.005 ? ground[i] : flyW >= 0.995 ? fly[i] : lerp(ground[i], fly[i], flyW);
        apply(out);
    };
}

// Procedural motion for a Kuller figure (no skeletal clips): a light bouncy walk with swinging
// hands, a forward lean when running, idle breathing and blinking, waving, blowing into the
// hands when cold, sitting, flying, and facial expressions (mouth, brows, eyelids, bounce).
import { Vector3, type Bone, type Object3D } from 'three';
import { FB, type FigureDims } from './figure.ts';

export type Expression = 'glad' | 'forvanad' | 'frusen' | 'trott';
/** Animation states: the movement ones come from the speed; the rest are gestures. */
export type FigureAnim = 'idle' | 'walk' | 'run' | 'fly' | 'wave' | 'blow' | 'sit';

const TAU = Math.PI * 2;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (e0: number, e1: number, x: number) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const approach = (cur: number, want: number, rate: number, dt: number) => cur + (want - cur) * clamp01(dt * rate);

/**
 * @param turn object yawed towards the direction of travel (strafes, walking backwards)
 * @param seed 0..1, offsets idle timing between people
 */
export function makeFigureAnimator(bones: Bone[], dims: FigureDims, turn: Object3D, seed = 0) {
    const { k } = dims;
    const restBody = bones[FB.body].position.clone();
    const restHand = [bones[FB.handR].position.clone(), bones[FB.handL].position.clone()];
    const restLeg = [bones[FB.legR].position.clone(), bones[FB.legL].position.clone()];
    const restBrow = [bones[FB.browR].position.clone(), bones[FB.browL].position.clone()];
    // where the hands go for gestures, relative to their rest place
    const mouthY = dims.top - 0.39 * k, front = -dims.R * 0.88;

    let t = seed * 13.7, u = 0, speed = 0, offset = 0, blinkIn = 2 + seed * 3, blink = 0;
    let wW = 0, bW = 0, sW = 0, fW = 0;           // gesture blend weights: wave, blow, sit, fly
    let expr: Expression = 'glad';
    const ex = { smile: 1, oh: 0, flat: 0, lids: 0, brow: 0, browTilt: 0, eyes: 1, bounce: 1, shiver: 0 };
    const v3 = new Vector3();

    function setExpression(e: Expression) { expr = e; }

    function update(dt: number, rawSpeed: number, anim: string, dir = 0) {
        dt = Math.min(Math.max(dt, 0), 0.1);
        t += dt;
        if (!Number.isFinite(rawSpeed) || rawSpeed < 0) rawSpeed = 0;
        const flying = anim === 'fly';
        // face the way we move (strafing turns the body, backing up walks backwards)
        let want = 0, sign = 1;
        if (rawSpeed > 0.4 && Number.isFinite(dir)) {
            dir = wrap(dir);
            if (Math.abs(dir) <= 1.75) want = dir;
            else if (flying) rawSpeed = 0;
            else { want = wrap(dir - Math.PI); sign = -1; }
            if (flying) want *= 0.5;
        }
        offset += wrap(want - offset) * clamp01(dt * 8);
        turn.rotation.y = offset;
        speed = approach(speed, sign * rawSpeed, 8, dt);

        wW = approach(wW, anim === 'wave' ? 1 : 0, 7, dt);
        bW = approach(bW, anim === 'blow' ? 1 : 0, 5, dt);
        sW = approach(sW, anim === 'sit' ? 1 : 0, 6, dt);
        fW = approach(fW, flying ? 1 : 0, 5, dt);

        // expression targets
        const tg = expr === 'glad' ? { smile: 1, oh: 0, flat: 0, lids: 0, brow: 0, browTilt: 0, eyes: 1, bounce: 1, shiver: 0 }
            : expr === 'forvanad' ? { smile: 0, oh: 1, flat: 0, lids: 0, brow: 0.018, browTilt: 0, eyes: 1.18, bounce: 1.1, shiver: 0 }
            : expr === 'frusen' ? { smile: 0, oh: 0, flat: 1, lids: 0, brow: 0.004, browTilt: -0.35, eyes: 1, bounce: 0.8, shiver: 1 }
            : { smile: 0, oh: 0, flat: 1, lids: 1, brow: -0.008, browTilt: 0.25, eyes: 1, bounce: 0.55, shiver: 0 };
        for (const key of Object.keys(ex) as (keyof typeof ex)[]) ex[key] = approach(ex[key], tg[key], 10, dt);

        const v = Math.abs(speed) / k;
        const mov = smooth(0.08, 0.7, v) * (1 - sW);
        const run = smooth(3.4, 5.5, v);
        const stride = 0.8 + 0.12 * v;                       // body units per two steps
        if (v > 1e-3 && !flying) u = (u + (Math.sign(speed) * v * dt) / stride + 1) % 1;
        const s = Math.sin(TAU * u), c = Math.cos(TAU * u);

        // --- body: breathing when still, a bounce per step when moving, lean when running
        const breath = Math.sin(t * 1.9 + seed * 5);
        const bounce = (0.028 + 0.03 * run) * k * Math.abs(s) * mov * ex.bounce;
        const shiver = ex.shiver * 0.006 * k * Math.sin(t * 38) * (1 - mov);
        const body = bones[FB.body];
        body.position.set(restBody.x + shiver, restBody.y + bounce + 0.004 * k * breath * (1 - mov), restBody.z);
        const lean = -(0.05 + 0.24 * run) * mov - 0.5 * fW;
        body.rotation.set(lean - 0.04 * wW + 0.06 * bW, 0.05 * Math.sin(t * 0.31 + seed * 4) * (1 - mov) + 0.08 * c * mov * (1 - run), 0.04 * c * mov * (1 - run * 0.5));
        const squash = 1 + 0.012 * breath * (1 - mov) - 0.025 * Math.abs(c) * mov * ex.bounce;
        body.scale.set(2 - squash, squash, 2 - squash);

        // --- legs: short swings, the swinging foot lifts a little
        for (let i = 0; i < 2; i++) {
            const sg = i === 0 ? 1 : -1, leg = bones[i === 0 ? FB.legR : FB.legL];
            const swing = (0.5 + 0.35 * run) * mov * sg * s;
            const lift = Math.max(0, sg * c) * (0.025 + 0.04 * run) * k * mov;
            leg.position.set(restLeg[i].x, restLeg[i].y + lift + bounce * 0.5, restLeg[i].z);
            // sitting: legs point forwards; flying: trail behind and kick slowly
            leg.rotation.x = lerp(lerp(swing, Math.PI / 2 - 0.1, sW), -0.5 + 0.15 * Math.sin(t * 2 + i * Math.PI), fW);
        }

        // --- hands: float beside the body, swing opposite the legs, gestures on top
        for (let i = 0; i < 2; i++) {
            const sg = i === 0 ? 1 : -1, h = bones[i === 0 ? FB.handR : FB.handL], r = restHand[i];
            const sw = (0.09 + 0.08 * run) * k * mov;
            v3.set(r.x + 0.01 * k * Math.sin(t * 1.3 + i), r.y + 0.01 * k * breath * (1 - mov) + bounce * 0.7 + 0.08 * k * run * mov, r.z + sw * sg * s);
            // run: hands pumped higher and closer
            v3.x -= sg * 0.03 * k * run * mov;
            // wave: the right hand high beside the face, waving to and fro
            if (i === 0 && wW > 0.001) {
                const wx = sg * (dims.R + 0.13 * k) + 0.05 * k * Math.sin(t * 13), wy = dims.top - 0.12 * k + 0.015 * k * Math.cos(t * 13);
                v3.lerp(new Vector3(wx, wy, -0.04 * k), wW);
            }
            // blow: both hands cupped in front of the mouth, puffing
            if (bW > 0.001) v3.lerp(new Vector3(sg * 0.045 * k, mouthY - 0.03 * k + 0.008 * k * Math.sin(t * 6), front - 0.07 * k - 0.01 * k * Math.sin(t * 3)), bW);
            // sitting: hands rest on the lap
            if (sW > 0.001) v3.lerp(new Vector3(sg * (dims.R - 0.02 * k), dims.leg + 0.08 * k, -0.2 * k), sW);
            // flying: hands out to the sides
            if (fW > 0.001) v3.lerp(new Vector3(sg * (dims.R + 0.25 * k), dims.top * 0.62, 0.05 * k), fW);
            h.position.copy(v3);
        }

        // --- face: blink, expression parts, brows
        blinkIn -= dt;
        if (blinkIn <= 0) { blink = 0.14; blinkIn = 2.5 + ((t * 7.31 + seed * 3) % 1) * 3; }
        blink = Math.max(0, blink - dt);
        const closed = blink > 0 ? Math.sin((blink / 0.14) * Math.PI) : 0;
        bones[FB.eyes].scale.set(ex.eyes, ex.eyes * (1 - 0.9 * closed), ex.eyes);
        bones[FB.lids].scale.setScalar(ex.lids);
        // waving and talking look glad
        const glad = Math.max(ex.smile, wW);
        bones[FB.smile].scale.setScalar(glad);
        bones[FB.oh].scale.setScalar(ex.oh * (1 - wW));
        bones[FB.flat].scale.setScalar(ex.flat * (1 - wW));
        for (let i = 0; i < 2; i++) {
            const sg = i === 0 ? 1 : -1, b = bones[i === 0 ? FB.browR : FB.browL];
            b.position.set(restBrow[i].x, restBrow[i].y + ex.brow * k + 0.008 * k * wW, restBrow[i].z);
            b.rotation.z = sg * ex.browTilt;
        }

        // sitting lowers the whole figure so the capsule rests on the seat (the caller places it)
        bones[FB.root].position.y = -sW * (dims.leg - 0.06 * k) * 0.35;
    }

    return { update, setExpression, get expression() { return expr; } };
}

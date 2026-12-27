// Procedural motion for a Kuller figure (no skeletal clips): a walk and a run on feet that stay where
// they are put (stride.ts), the weight over the one that is down, leaning into a start, a stop and a
// bend; standing still it breathes, blinks, shifts its weight and looks round; waving, blowing into the
// hands when cold, sitting, flying, the emotes (dancing, farting, drinking a beer), jogging and
// skiing on a lit track (elljus/), skating on a rink (skating/), sitting on a pulka (sledding/),
// bouncing on a trampoline with its somersaults and spins (trampoline/), swimming (swim/), and
// facial expressions (mouth, brows, eyelids, bounce).
import { wrapAngle } from '@elmhood/protocol';
import { Vector3, type Bone, type Object3D } from 'three';
import { Turning, isBounce } from '../trampoline/tricks.ts';
import { serverNow } from '../net/clock.ts';
import { crawl, isSwim, strokePhase } from '../swim/rules.ts';
import { isWaterski, SKI_WAIT } from '../waterski/anim.ts';
import type { Mouth } from '../voice/mouth.ts';
import { FB, type FigureDims } from './figure.ts';
import { downAt, legAt, standing, strideAt, type Leg } from './stride.ts';

export type Expression = 'glad' | 'forvanad' | 'frusen' | 'trott';
/** Animation states: the movement ones come from the speed; the rest are gestures. 'still': stands for
 *  something else to pose it (a bicycle, a board, a guitar), so it neither shifts its weight nor looks round. */
export type FigureAnim = 'idle' | 'still' | 'walk' | 'run' | 'fly' | 'wave' | 'blow' | 'sit' | 'dance' | 'fart' | 'beer' | 'iron' | 'chute' | 'wings' | 'fall' | 'jog' | 'ski' | 'skate' | 'sled' | 'selfie';

/** How far open the mouth of somebody who speaks is at `t` s (0..1): syllables, some four or five a second and never quite alike; −1: shut, for breath, now and then. */
export const mouthOpen = (t: number) => (Math.sin(t * 1.9 + Math.sin(t * 0.7)) < -0.8 ? -1 : smooth(-0.5, 0.9, Math.sin(t * 27 + 2.2 * Math.sin(t * 4.7))) * (0.6 + 0.4 * Math.sin(t * 7.9)));

/** Seconds into one sip of beer: the mug goes up at RAISE, is tipped until LOWER, down by CYCLE. */
export const SIP = { RAISE: 0.6, TIP: 1.0, LOWER: 1.8, CYCLE: 2.4 };

const TAU = Math.PI * 2;
/** How high (m) skis lift the figure: their thickness and the groomed snow under them. */
export const SKI_STAND = 0.09;
/** How high (m) skates' blades lift the figure. */
export const SKATE_STAND = 0.07;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (e0: number, e1: number, x: number) => { const t = clamp01((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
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
    let glass = false, glassW = 0;                // a glass in the right hand (strand/sunGear.ts)
    let dW = 0, pW = 0, mW = 0;                   // emotes: dance, fart (puff), beer (mug)
    let cW = 0, gW = 0;                           // under a parachute, on wings or falling free, belly down (glide/)
    let jW = 0, kW = 0, puff = 0;                 // jogging, skiing (elljus/); out of breath 0..1
    let tW = 0;                                   // skating (skating/)
    let lW = 0;                                   // on a pulka (sledding/): sitting low, legs out
    let aW = 0;                                   // on a trampoline (trampoline/): the arms up on the way up, out on the way down
    let zW = 0, oW = 0, nW = 0, lay = 0;          // in the water (swim/): stretched out, upright and floating, curled up; how far forward it lies (rad)
    let rW = 0, qW = 0, roll = 0;                 // on water skis (waterski/): holding on, knees up in the water; how far over it leans (rad)
    const turning = new Turning();                // the somersault or spin it is in
    const goal = new Vector3(), goal2 = new Vector3();   // where a gesture takes a hand (kept, not made each frame)
    let iW = 0;                                   // 'iron' (hjältedagen) and 'give' (a twig for a moose, wildlife/tame.ts): the right palm held out in front
    let hW = 0;                                   // a selfie: the right hand holds the phone out in front, a bit to the side
    let pT = 0, mT = 0, lastAnim = '';            // seconds into the fart, into the beer
    let sip = 0;                                  // 0..1: the mug from the chest up to the mouth
    const leg3: Leg = { turn: 0, up: 0, back: 0 };
    let faced = NaN, bank = 0, push = 0;          // which way it stood last; leaning into a bend; into a start or a stop
    let still = 0;                                // 0..1: stands with nothing else to do
    let weight = 0, onto = 0, shiftIn = 2 + seed * 5;     // on which foot (−1 left .. 1 right), towards which, seconds until the next
    let look = 0, gaze = 0, lookTo = 0, lookIn = 1 + seed * 6;   // how far the body and the eyes are turned (rad), where to, seconds until the next
    let dice = Math.floor(seed * 9973) + 1;
    /** 0..1, its own row of them */
    const chance = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
    let talks = false, vW = 0;                    // speaking, and how much
    let theirs: Mouth | null = null, toward = NaN, stressed = false;   // the mouth of their real voice; whom they talk with; in a word said hard
    let expr: Expression = 'glad';
    const ex = { smile: 1, oh: 0, flat: 0, lids: 0, brow: 0, browTilt: 0, eyes: 1, bounce: 1, shiver: 0 };
    const v3 = new Vector3();

    function setExpression(e: Expression) { expr = e; }
    /** `own`: the mouth their voice makes; `to`: which way whom they talk with is (Avatar.talk). */
    function talk(on: boolean, own?: Mouth | null, to = NaN) { talks = on; theirs = own ?? null; toward = to; }

    /** `rise`: how fast the figure goes up (m/s), for the arms on a trampoline. */
    function update(dt: number, rawSpeed: number, anim: string, dir = 0, rise = 0, playerId = 0) {
        dt = Math.min(Math.max(dt, 0), 0.1);
        t += dt;
        if (!Number.isFinite(rawSpeed) || rawSpeed < 0) rawSpeed = 0;
        const flying = anim === 'fly' || anim === 'wings' || anim === 'fall';
        // face the way we move (strafing turns the body, backing up walks backwards)
        let want = 0, sign = 1;
        if (rawSpeed > 0.4 && Number.isFinite(dir)) {
            dir = wrapAngle(dir);
            if (Math.abs(dir) <= 1.75) want = dir;
            else if (flying) rawSpeed = 0;
            else { want = wrapAngle(dir - Math.PI); sign = -1; }
            if (flying) want *= 0.5;
            else if (isWaterski(anim)) want *= 0.45;   // (it looks at the boat, more than the way it swings)
        }
        offset += wrapAngle(want - offset) * clamp01(dt * 8);
        turn.rotation.y = offset;
        // (how far it is behind the speed it is getting to: off with a lean, and back against a stop)
        push = approach(push, Math.max(-1.6, Math.min(2.4, (sign * rawSpeed - speed) * (rawSpeed < 9 ? 1 : 0))), 9, dt);
        speed = approach(speed, sign * rawSpeed, 8, dt);
        const facing = turn.parent?.rotation.y ?? 0, bend = dt > 0 && !Number.isNaN(faced) ? wrapAngle(facing - faced) / dt : 0;
        faced = facing;
        bank = approach(bank, Math.abs(bend) < 12 ? Math.max(-0.16, Math.min(0.16, bend * speed * 0.022)) : 0, 6, dt);

        wW = approach(wW, anim === 'wave' ? 1 : 0, 7, dt);
        iW = approach(iW, anim === 'iron' || anim === 'give' ? 1 : 0, 6, dt);
        hW = approach(hW, anim === 'selfie' ? 1 : 0, 6, dt);
        bW = approach(bW, anim === 'blow' ? 1 : 0, 5, dt);
        // (under water nobody opens their mouth, whatever they say in the mic)
        const under = anim === 'swim-under' || anim === 'swim-dive', says = talks && !under, voice = under ? null : theirs;
        vW = approach(vW, says ? 1 : 0, says ? 9 : 14, dt);
        // (a voice that is heard has its own mouth: further down)
        const said = vW > 0.4 && !theirs ? mouthOpen(t + seed * 9) : -1;
        sW = approach(sW, anim === 'sit' || anim === 'sled' ? 1 : 0, 6, dt);
        lW = approach(lW, anim === 'sled' ? 1 : 0, 6, dt);
        rW = approach(rW, isWaterski(anim) ? 1 : 0, 7, dt);
        qW = approach(qW, anim === SKI_WAIT ? 1 : 0, 5, dt);
        roll = approach(roll, isWaterski(anim) && rawSpeed > 3 && Math.abs(dir) < 1.75 ? 0.75 * Math.sin(dir) : 0, 5, dt);
        aW = approach(aW, isBounce(anim) ? 1 : 0, 9, dt);
        const over = turning.update(dt, anim), rising = smooth(-3, 4, rise);
        const swimming = isSwim(anim), curled = anim === 'swim-bomb', afloat = anim === 'swim-float';
        // Stay stretched out through the glide, then tread water as drag slows us.
        const coast = afloat ? smooth(0.25, 1.15, Math.abs(speed)) : 0;
        zW = approach(zW, swimming && !curled && !afloat ? 1 : coast, 6, dt);
        oW = approach(oW, afloat ? 1 - coast : 0, 6, dt);
        nW = approach(nW, curled ? 1 : 0, 10, dt);
        lay = approach(lay, !swimming || curled ? 0 : afloat ? 1.2 * coast : anim === 'swim-dive' ? 2.3 : anim === 'swim-under' ? 1.75 : 1.2, 5, dt);
        const wet = Math.max(zW, oW), tuck = Math.max(over.tuck, nW);
        fW = approach(fW, flying ? 1 : 0, 5, dt);
        dW = approach(dW, anim === 'dance' ? 1 : 0, 6, dt);
        pW = approach(pW, anim === 'fart' ? 1 : 0, 8, dt);
        glassW = approach(glassW, glass ? 1 : 0, 6, dt);
        mW = approach(mW, anim === 'beer' ? 1 : 0, 6, dt);
        cW = approach(cW, anim === 'chute' ? 1 : 0, 5, dt);
        gW = approach(gW, anim === 'wings' || anim === 'fall' ? 1 : 0, 5, dt);
        jW = approach(jW, anim === 'jog' ? 1 : 0, 5, dt);
        kW = approach(kW, anim === 'ski' ? 1 : 0, 5, dt);
        tW = approach(tW, anim === 'skate' ? 1 : 0, 5, dt);
        if (anim !== lastAnim) { if (anim === 'fart') pT = 0; if (anim === 'beer') mT = 0; lastAnim = anim; }
        pT += dt; mT += dt;
        // a sip: raise, tip, lower, rest (smoothed at both ends)
        const ph = mT % SIP.CYCLE;
        sip = mW * (ph < SIP.RAISE ? 0 : ph < SIP.TIP ? smooth(SIP.RAISE, SIP.TIP, ph) : ph < SIP.LOWER ? 1 : 1 - smooth(SIP.LOWER, SIP.CYCLE, ph));
        // the fart: squeeze (eyes shut, lean forward) until 0.45 s, then fan the air behind
        const squeeze = pW * (1 - smooth(0.35, 0.6, pT));
        const fan = pW * smooth(0.5, 0.8, pT);
        // dancing: two beats a second
        const beat = t * Math.PI * 4;

        // expression targets
        const tg = expr === 'glad' ? { smile: 1, oh: 0, flat: 0, lids: 0, brow: 0, browTilt: 0, eyes: 1, bounce: 1, shiver: 0 }
            : expr === 'forvanad' ? { smile: 0, oh: 1, flat: 0, lids: 0, brow: 0.018, browTilt: 0, eyes: 1.18, bounce: 1.1, shiver: 0 }
            : expr === 'frusen' ? { smile: 0, oh: 0, flat: 1, lids: 0, brow: 0.004, browTilt: -0.35, eyes: 1, bounce: 0.8, shiver: 1 }
            : { smile: 0, oh: 0, flat: 1, lids: 1, brow: -0.008, browTilt: 0.25, eyes: 1, bounce: 0.55, shiver: 0 };
        for (const key of Object.keys(ex) as (keyof typeof ex)[]) ex[key] = approach(ex[key], tg[key], 10, dt);

        const v = Math.abs(speed) / k;
        const mov = smooth(0.08, 0.7, v) * (1 - sW) * (1 - wet) * (1 - rW);
        // jogging looks like running at any pace; skis take long gliding strides
        // (skates glide: no running lean however fast)
        const run = Math.max(smooth(3.4, 5.5, v) * (1 - tW), 0.7 * jW * smooth(0.5, 1.5, v));
        const pace = strideAt(v), glide = Math.max(kW, tW);
        const stride = lerp(lerp(pace, 2.6 + 0.15 * v, kW), 3.4 + 0.2 * v, tW);  // body units per two steps
        // out of breath: builds up while jogging or skiing and dies away slowly after
        puff = approach(puff, (jW + kW) > 0.5 ? Math.max(0.55, smooth(1, 4, v)) : 0.5 * tW * smooth(4, 8, v), (jW + kW) > 0.5 ? 0.4 : 0.15, dt);
        const pant = puff * (0.5 + 0.5 * Math.sin(t * TAU * (1.4 + 0.5 * puff)));
        if (v > 1e-3 && !flying) u = (u + (Math.sign(speed) * v * dt) / stride + 1) % 1;
        const s = Math.sin(TAU * u), c = Math.cos(TAU * u);
        // each foot's own way through the stride: put down before the body, lifted behind it (the right one's at u = 0.25)
        const down = downAt(pace), step = u - 0.25, feet = mov * (1 - glide), midst = TAU * (step - down / 2);

        // --- standing with nothing to do: the weight goes from foot to foot, and now and then something is looked at, the eyes first
        still = approach(still, anim === 'idle' && rawSpeed < 0.1 ? 1 : 0, still > 0 && anim !== 'idle' ? 9 : 4, dt);
        if ((shiftIn -= dt) <= 0) { onto = onto ? (chance() < 0.7 ? -onto : 0) : chance() < 0.5 ? 1 : -1; shiftIn = 3.5 + 6 * chance(); }
        if (talks && !Number.isNaN(toward)) { lookTo = Math.max(-0.65, Math.min(0.65, toward)); lookIn = 0.8; }
        else if ((lookIn -= dt) <= 0) {
            lookTo = lookTo && chance() < 0.55 ? 0 : (chance() - 0.5) * 1.3;
            lookIn = lookTo ? 1.2 + 2.5 * chance() : 2.5 + 6 * chance();
            if (chance() < 0.5) blinkIn = Math.min(blinkIn, 0.05);
        }
        weight = approach(weight, onto * still, 2.6, dt);
        look = approach(look, lookTo * still, 3.2, dt);
        gaze = approach(gaze, (lookTo - look) * still, 14, dt);

        // --- body: breathing when still, a bounce per step when moving, lean when running
        const breath = Math.sin(t * 1.9 + seed * 5);
        // walking the body is highest over the foot that is down, running lowest, and up between the steps
        const bounce = ((0.028 + 0.03 * run) * Math.abs(s) * 0.2 * glide + (lerp(0.02, -0.042, run) * Math.cos(2 * midst) + 0.004 + 0.02 * run) * (1 - glide)) * k * mov * ex.bounce;
        const over1 = Math.cos(midst) * feet * (1 - 0.6 * run);   // 1: over the right foot, -1: over the left
        const shiver = ex.shiver * 0.006 * k * Math.sin(t * 38) * (1 - mov);
        const body = bones[FB.body];
        // a word said hard: a nod, the brows up, and a blink after it now and then
        const hard = voice?.stress ?? 0;
        if (stressed && hard < 0.3 && chance() < 0.4) blinkIn = 0;
        stressed = hard > (stressed ? 0.3 : 0.6);
        const hop = dW * 0.045 * k * Math.abs(Math.sin(beat));
        body.position.set(restBody.x + shiver + dW * 0.03 * k * Math.sin(beat / 2) + (0.02 * over1 + 0.034 * weight) * k, restBody.y + bounce + hop + 0.004 * k * breath * (1 - mov) - squeeze * 0.03 * k - 0.006 * k * Math.abs(weight), restBody.z);
        // (on wings the whole figure lies flat: glide/gear.ts turns it, so the body stays straight)
        const lean = -(0.05 + 0.24 * run * (1 - kW)) * mov - 0.3 * kW * (0.4 + 0.6 * mov) - 0.34 * tW * (0.3 + 0.7 * mov) - 0.5 * (fW - gW) - 0.32 * squeeze - 0.12 * fan + 0.14 * sip + 0.08 * cW + 0.2 * rW * (1 - tuck)
            - 0.085 * push * (1 - glide) * (1 - sW) * (1 - wet) * (1 - rW) * (1 - fW) * (1 - aW);
        body.rotation.set(
            lean - 0.04 * wW + 0.06 * bW - (voice ? 0.02 * vW + 0.06 * hard : vW * 0.022 * (1 + Math.sin(t * 5.1))),
            look - 0.07 * Math.cos(TAU * step) * feet * (1 - 0.4 * run) + 0.08 * c * mov * glide + dW * 0.3 * Math.sin(beat / 2),
            0.04 * c * mov * glide - 0.03 * over1 + 0.05 * weight + bank * mov + dW * 0.14 * Math.sin(beat / 2 + 0.6),
        );
        // The face belongs to the body on a Kuller. Roll it to breathe on the right recovery.
        const stroking = anim === 'swim' || anim === 'swim-under';
        const phase = stroking ? strokePhase(serverNow() / 1000, playerId) : 0;
        const fast = stroking ? crawl(Math.abs(speed)) : 0;
        const reach = stroking ? Math.min(1, 0.18 + Math.abs(speed)) : 0;
        const draw = reach * (0.5 - 0.5 * Math.cos(phase));
        if (anim === 'swim') {
            body.rotation.y += zW * fast * 0.78 * Math.max(0, -Math.sin(phase));
            body.rotation.x += zW * (1 - fast) * draw * 0.32;
        }
        const squash = 1 + 0.012 * breath * (1 - mov) + 0.014 * pant - 0.02 * Math.abs(c) * mov * ex.bounce * lerp(1, 0.4, run);
        body.scale.set(2 - squash, squash, 2 - squash);

        // --- legs: a planted foot and one on its way (stride.ts); gliding, short swings
        for (let i = 0; i < 2; i++) {
            const sg = i === 0 ? 1 : -1, leg = bones[i === 0 ? FB.legR : FB.legL];
            // on skis the feet slide to and fro without lifting, under the body
            // on skates each leg pushes out to its side in turn, the knees bent
            // (standing, the foot without the weight rests on its toes, a little back)
            const free = still * Math.max(0, -sg * weight);
            legAt(step + i * 0.5, pace, down, 0.045 + 0.05 * run, 0.75 * run, feet, leg3);
            const skis = (0.42 * mov * sg * s - 0.05) * kW * (1 - tW);
            const swing = leg3.turn - 0.16 * free + skis + (0.12 * mov * sg * s - 0.12) * tW;
            const out = tW * mov * Math.max(0, sg * s);
            const lift = (leg3.up + standing(skis)) * k + 0.004 * k * free + dW * 0.05 * k * Math.max(0, Math.sin(beat / 2 + i * Math.PI));
            leg.position.set(restLeg[i].x + 0.012 * k * sg * free, restLeg[i].y + lift + bounce * 0.5 * glide, restLeg[i].z + leg3.back * k - kW * 0.12 * k * mov * sg * s);
            // sitting: legs point forwards; flying: trail behind and kick slowly
            leg.rotation.x = lerp(lerp(lerp(swing, Math.PI / 2 - 0.1, sW), -0.5 + 0.15 * Math.sin(t * 2 + i * Math.PI), fW), 0.35 + 0.12 * Math.sin(t * 1.4 + i * 2), cW)
                + zW * lerp(0.55 * draw, sg * 0.36 * Math.sin(3 * phase), fast) + oW * 0.45 * Math.sin(t * 3.2 + i * Math.PI)
                + gW * 0.35 + aW * (0.12 + 0.25 * (1 - rising)) * (1 - tuck) + 1.5 * tuck + (0.32 + 0.75 * qW) * rW * (1 - tuck)
                + dW * 0.3 * Math.sin(beat / 2 + i * Math.PI);
            leg.rotation.z = sg * zW * (1 - fast) * 0.46 * draw + dW * sg * 0.12 * Math.max(0, Math.sin(beat / 2 + i * Math.PI)) + sg * 0.32 * out;
        }

        // --- hands: float beside the body, swing opposite the legs, gestures on top
        for (let i = 0; i < 2; i++) {
            const sg = i === 0 ? 1 : -1, h = bones[i === 0 ? FB.handR : FB.handL], r = restHand[i];
            const sw = (lerp(0.12, 0.09, glide) + 0.07 * run) * k * mov;
            // (a little after the legs, and up at both ends of the swing)
            const far = sg * lerp(Math.cos(TAU * (step - 0.03)), s, glide);
            v3.set(r.x + 0.01 * k * Math.sin(t * 1.3 + i) + (0.02 * over1 + 0.03 * weight) * k, r.y + 0.01 * k * breath * (1 - mov) + bounce * 0.7 + 0.08 * k * run * mov + 0.035 * k * far * far * feet * (far > 0 ? 0.6 : 1), r.z + sw * far);
            // they go round with the body when it looks round
            if (look) { const cl = Math.cos(look * 0.85), sl = Math.sin(look * 0.85), x = v3.x; v3.x = x * cl + v3.z * sl; v3.z = v3.z * cl - x * sl; }
            // run: hands pumped higher and closer
            v3.x -= sg * 0.03 * k * run * mov;
            // skiing: the hands reach forward to plant the poles and push back past the hip
            if (kW > 0.001) v3.lerp(goal.set(sg * (dims.R + 0.05 * k), r.y + 0.07 * k, -0.05 * k + 0.3 * k * mov * sg * s), kW);
            // skating: the arms swing wide across the stride, and rest behind the back when gliding slowly
            if (tW > 0.001) v3.lerp(goal.set(sg * (dims.R + 0.04 * k + 0.1 * k * mov * Math.max(0, -sg * s)), r.y + 0.03 * k, lerp(0.16 * k, -0.22 * k * sg * s, mov)), tW);
            // speaking: one hand after the other comes up and says it too, less the faster it goes
            if (vW > 0.001) {
                const up = vW * smooth(0.15, 0.75, Math.sin(t * 1.5 + seed * 20 + i * Math.PI)) * (1 - 0.8 * run) * (1 - sW);
                if (up > 0.001) v3.lerp(goal.set(sg * (dims.R + 0.03 * k), r.y + (0.2 + 0.035 * Math.sin(t * 7.3)) * k, front - (0.1 + 0.05 * Math.sin(t * 4.1 + i)) * k), up);
            }
            // a glass: held up beside the body, and level whatever the legs do
            if (i === 0 && glassW > 0.001) v3.lerp(goal.set(dims.R + 0.07 * k, r.y + (0.17 + 0.008 * Math.sin(t * 1.3)) * k + bounce * 0.7, front + 0.06 * k), glassW);
            // wave: the right hand high beside the face, waving to and fro
            if (i === 0 && wW > 0.001) {
                const wx = sg * (dims.R + 0.13 * k) + 0.05 * k * Math.sin(t * 13), wy = dims.top - 0.12 * k + 0.015 * k * Math.cos(t * 13);
                v3.lerp(goal.set(wx, wy, -0.04 * k), wW);
            }
            // iron: the right arm straight out in front at face height, palm forward
            if (i === 0 && iW > 0.001) v3.lerp(goal.set(sg * 0.1 * k, mouthY - 0.02 * k + 0.004 * k * Math.sin(t * 9), front - 0.24 * k), iW);
            if (i === 0 && hW > 0.001) v3.lerp(goal.set(sg * 0.38 * k, mouthY - 0.36 * k, front - 0.5 * k), hW);
            // blow: both hands cupped in front of the mouth, puffing
            if (bW > 0.001) v3.lerp(goal.set(sg * 0.045 * k, mouthY - 0.03 * k + 0.008 * k * Math.sin(t * 6), front - 0.07 * k - 0.01 * k * Math.sin(t * 3)), bW);
            // dance: hands up high, pumping in turn
            if (dW > 0.001) {
                const up = Math.max(0, Math.sin(beat / 2 + i * Math.PI));
                v3.lerp(goal.set(sg * (dims.R + 0.14 * k), dims.top - 0.1 * k + 0.16 * k * up, -0.06 * k + 0.05 * k * Math.sin(beat)), dW);
            }
            // fart: hands pressed to the sides while squeezing, then the right hand fans behind
            if (squeeze > 0.001) v3.lerp(goal.set(sg * (dims.R + 0.02 * k), r.y - 0.02 * k, 0.04 * k), squeeze);
            if (i === 0 && fan > 0.001) v3.lerp(goal.set(0.1 * k * Math.sin(t * 16), dims.base + 0.12 * k, dims.R + 0.14 * k), fan);
            // beer: the right hand holds the mug before the chest and lifts it to the mouth
            if (i === 0 && mW > 0.001) {
                const chest = goal.set(dims.R * 0.55, r.y + 0.12 * k, front - 0.1 * k);
                const mouth = goal2.set(0.03 * k, mouthY - 0.02 * k, front - 0.16 * k);
                v3.lerp(chest.lerp(mouth, sip), mW);
            }
            // sitting: hands rest on the lap
            if (sW > 0.001) v3.lerp(goal.set(sg * (dims.R - 0.02 * k), dims.leg + 0.08 * k, -0.2 * k), sW);
            // flying: hands out to the sides
            if (fW > 0.001) v3.lerp(goal.set(sg * (dims.R + 0.25 * k), dims.top * 0.62, 0.05 * k), fW);
            // under a parachute: both hands up on the steering lines
            if (cW > 0.001) v3.lerp(goal.set(sg * (dims.R + 0.06 * k), dims.top + 0.05 * k, 0.02 * k), cW);
            // on a trampoline: the arms swing up on the way up and out on the way down; round a somersault they hold the legs
            if (aW > 0.001) v3.lerp(goal.set(sg * (dims.R + (0.2 - 0.1 * rising) * k), lerp(r.y + 0.12 * k, dims.top - 0.02 * k, rising), -0.05 * k).lerp(goal2.set(sg * dims.R * 0.7, dims.leg + 0.2 * k, front - 0.06 * k), tuck), aW);
            // on water skis: both hands on the bar in front
            if (rW > 0.001) v3.lerp(goal.set(sg * 0.1 * k, r.y + 0.12 * k, front - 0.2 * k).lerp(goal2.set(sg * dims.R * 0.7, dims.leg + 0.2 * k, front - 0.06 * k), tuck), rW);
            // Sweep out together, tuck in and reach forward. At speed the hands alternate.
            if (zW > 0.001) {
                const wide = reach * Math.max(0, Math.sin(phase));
                goal.set(sg * (0.1 + 0.55 * wide) * k, dims.top + (0.12 - 0.78 * draw) * k, (-0.04 - 0.2 * wide) * k);
                if (fast > 0) goal.lerp(goal2.set(sg * (dims.R + 0.1 * k), dims.top * 0.7 + sg * 0.48 * k * Math.cos(phase), -sg * 0.4 * k * Math.sin(phase)), fast);
                v3.lerp(goal, zW);
            }
            if (oW > 0.001) v3.lerp(goal.set(sg * (dims.R + (0.2 + 0.06 * Math.sin(t * 2.6)) * k), dims.top * 0.62, -0.08 * k * Math.cos(t * 2.6)), oW);
            // curled up: round the knees
            if (nW > 0.001) v3.lerp(goal.set(sg * dims.R * 0.7, dims.leg + 0.2 * k, front - 0.06 * k), nW);
            h.position.copy(v3);
        }

        // --- face: blink, expression parts, brows
        blinkIn -= dt;
        if (blinkIn <= 0) { blink = 0.14; blinkIn = 2.5 + ((t * 7.31 + seed * 3) % 1) * 3; }
        blink = Math.max(0, blink - dt);
        const closed = blink > 0 ? Math.sin((blink / 0.14) * Math.PI) : 0;
        bones[FB.eyes].scale.set(ex.eyes, ex.eyes * (1 - 0.9 * closed), ex.eyes);
        bones[FB.eyes].rotation.y = Math.max(-0.085, Math.min(0.085, gaze * 0.3));
        // eyes shut tight while squeezing, and while the beer goes down
        bones[FB.lids].scale.setScalar(Math.max(ex.lids, squeeze, sip > 0.9 ? 1 : 0));
        // waving, dancing and beer look glad; just after the fart: oh!
        const oh = Math.max(ex.oh, pW * smooth(0.4, 0.5, pT) * (1 - smooth(1.2, 1.4, pT)), pant);
        const happy = Math.max(wW, dW, aW, hW, mW * (1 - sip), pW * smooth(1.2, 1.4, pT));
        const glad = Math.max(ex.smile, happy) * (1 - oh);
        bones[FB.smile].scale.setScalar(glad);
        bones[FB.oh].scale.setScalar(oh * (1 - wW));
        bones[FB.flat].scale.setScalar(ex.flat * (1 - Math.max(happy, oh)));
        // speaking: one mouth, wide when it is nearly shut and rounder the more it opens
        if (said >= 0) {
            bones[FB.oh].scale.set(1.5 - 0.35 * said, 0.35 + 0.95 * said, 1);
            bones[FB.smile].scale.setScalar(0);
            bones[FB.flat].scale.setScalar(0);
        }
        // their real voice: wide, round or open as it sounds, and a line while the lips meet between two sounds
        if (voice?.says) {
            const { open, wide } = voice, parted = open > 0.06, x = wide > 0 ? lerp(1.2, 1.7, wide) : lerp(1.2, 0.72, -wide);
            bones[FB.oh].scale.set(parted ? x + 0.4 * open * (1 - Math.abs(wide)) : 0, parted ? 0.3 + 1.25 * open : 0, parted ? 1 : 0);
            bones[FB.flat].scale.set(parted ? 0 : 0.62 * x, parted ? 0 : 1, parted ? 0 : 1);
            bones[FB.smile].scale.setScalar(0);
        }
        for (let i = 0; i < 2; i++) {
            const sg = i === 0 ? 1 : -1, b = bones[i === 0 ? FB.browR : FB.browL];
            b.position.set(restBrow[i].x, restBrow[i].y + ex.brow * k + 0.008 * k * wW + 0.016 * k * hard, restBrow[i].z);
            b.rotation.z = sg * ex.browTilt;
        }

        // sitting lowers the whole figure so the capsule rests on the seat (the caller places it)
        // (on a pulka down on the snow, the legs straight out in it)
        bones[FB.root].position.y = -(sW - lW) * (dims.leg - 0.06 * k) * 0.35 - lW * (dims.leg - 0.17 * k)
            // on skis the figure stands on them, on top of the groomed snow (elljus/Elljus.tsx)
            + kW * SKI_STAND + tW * SKATE_STAND + rW * 0.04;
        // a somersault goes round the figure's middle, a spin round its own axis; so does lying down in the water (−x: head first)
        const root = bones[FB.root], mid = dims.top * 0.5;
        const tip = over.x - lay;
        root.rotation.set(tip, over.y, roll);
        root.position.y += mid * (1 - Math.cos(tip)) + 0.2 * k * (anim === 'swim' || afloat ? zW : 0);
        root.position.z = -mid * Math.sin(tip);
    }

    return {
        update, setExpression, talk,
        get expression() { return expr; },
        /** A glass is in the right hand, or no longer. */
        glass: (on: boolean) => { glass = on; },
        /** The mug: how much it is out (0..1) and how far it is lifted to the mouth (0..1). */
        get beer() { return { out: mW, sip }; },
        /** How much the figure wears its jogging and ski gear (0..1 each), how out of breath it is, and
         *  where it is in its stride (0..1): for the gear on it (elljus/gear.ts) and the panting. */
        get track() { return { jog: jW, ski: kW, skate: tW, sled: lW, water: rW, puff, stride: u }; },
    };
}

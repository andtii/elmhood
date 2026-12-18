// Draws the snowmen the townsfolk hand over (state.ts) and flies their snowballs: one instanced mesh
// each for the snow, the knitted things, the throwing arm, the balls and the puffs of snow. A throw
// winds up, lets go of a ball in a soft arc at the player, and the ball bursts into a puff where it
// lands; a hit splats the screen a moment, and that is all (no harm, no push).
import { component } from 'sigx';
import { Color, Euler, Group, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { figureMaterial } from '../kuller/material.ts';
import { environment } from '../sky/environment.ts';
import { me } from '../state.ts';
import { FOOT } from '../physics/playerBody.ts';
import { heightAt } from '../world/terrain.ts';
import { busy } from '../games/state.ts';
import { bikeUi } from '../bikes/ui.ts';
import { ride as busRide } from '../buses/riding.ts';
import { knownHalls } from '../hall/Halls.tsx';
import { inHall } from '../hall/geom.ts';
import { aimable, aimAt, AFTER_HIT, ballAt, flight, launch, MISS, snowSeason, touches, type V3 } from './rules.ts';
import { snowmen, TURNED } from './state.ts';
import { HAND, KNITS, puffBit, SHOULDER, snowball, snowmanArm, snowmanBody, snowmanClothes } from './model.ts';
import { hitSound, landSound, throwSound } from './sound.ts';
import { splat } from './splat.ts';

/** Snowmen drawn at most, and how far (m). */
const MOST = 16, VIEW = 140;
/** Within this a snowman throws a shadow (m). */
const SHADOW = 35;
/** When in a throw the ball leaves the hand (ms), and when it is in the hand (ms). */
const LET_GO = 850, IN_HAND = 250;
/** Balls and puff bits at most. */
const BALLS = 8, BITS = 72;
/** How long a puff lasts (s). */
const PUFF = 0.7;

type Ball = { a: V3; v: V3; t0: number; from: V3 };
type Bit = { x: number; y: number; z: number; vx: number; vy: number; vz: number; t0: number; r: number };

const WHITE = new Color('#ffffff');

export const Snowmen = component((ctx) => {
    const root = new Group();
    root.name = 'snowmen';
    const make = (g: BufferGeometry, cap: number, shadow: boolean) => {
        const m = new InstancedMesh(g, figureMaterial, cap);
        m.count = 0; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = false;
        m.setColorAt(0, WHITE);
        root.add(m);
        return m;
    };
    const body = make(snowmanBody(), MOST, true), clothes = make(snowmanClothes(), MOST, true), arm = make(snowmanArm(), MOST, true);
    const balls = make(snowball(), BALLS + MOST, false), bits = make(puffBit(), BITS, false);
    const flying: Ball[] = [], puff: Bit[] = [];
    const m = new Matrix4(), armM = new Matrix4(), tmp = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, 'YXZ');
    const pos = new Vector3(), scl = new Vector3(), hand = new Vector3(), at = { x: 0, y: 0, z: 0 }, feet = { x: 0, y: 0, z: 0 };
    const qy = new Quaternion(), qz = new Quaternion(), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), one = new Vector3(1, 1, 1);
    let nBalls = 0;

    function pushBall(x: number, y: number, z: number) {
        if (nBalls >= BALLS + MOST) return;
        balls.setMatrixAt(nBalls++, m.makeTranslation(x, y, z));
    }
    function poof(x: number, y: number, z: number, now: number, big: number) {
        for (let i = 0; i < 7; i++) {
            if (puff.length >= BITS) puff.shift();
            const a = Math.random() * Math.PI * 2, up = 0.6 + Math.random() * 1.2, out = (0.6 + Math.random() * 0.9) * big;
            puff.push({ x, y, z, vx: Math.cos(a) * out, vy: up * big, vz: Math.sin(a) * out, t0: now, r: (0.06 + Math.random() * 0.05) * big });
        }
    }
    /** Where the player stands now, and whether a ball may be thrown at them. */
    function playerNow() {
        feet.x = me.position.x; feet.y = me.position.y - FOOT; feet.z = me.position.z;
        snowmen.aim = aimable({
            anim: me.anim, bike: bikeUi.riding, bus: busRide.key !== '', game: busy(),
            indoors: knownHalls.some((h) => inHall(h, me.position.x, me.position.y, me.position.z)),
        });
    }
    /** The arm's turn: `raise` up from hanging out to the side, `swing` back (+) or ahead (−). */
    function armTurn(raise: number, swing: number) {
        qz.setFromAxisAngle(Z, -raise);
        qy.setFromAxisAngle(Y, swing);
        return q.multiplyQuaternions(qy, qz);
    }

    useTimedFrame('snowmen', () => {
        snowmen.on = snowSeason(environment.date, snowmen.force);
        const now = performance.now(), t = now / 1000;
        playerNow();
        nBalls = 0;
        let n = 0;
        const shadow = { near: false };
        for (let i = 0; i < snowmen.n && n < MOST; i++) {
            const s = snowmen.items[i];
            if (s.d > VIEW) continue;
            const size = s.size * (s.child ? 0.72 : 1);
            const moving = s.speed > 0.05, phase = t * 9 + (s.pid % 7);
            const bob = moving ? 0.05 * Math.abs(Math.sin(phase)) : 0, roll = moving ? 0.07 * Math.sin(phase) : 0;
            e.set(0, s.yaw, roll, 'YXZ');
            m.compose(pos.set(s.x, s.y + bob * size, s.z), q.setFromEuler(e), scl.set(size, size, size));
            body.setMatrixAt(n, m); clothes.setMatrixAt(n, m);
            clothes.setColorAt(n, KNITS[s.pid % KNITS.length]);
            if (s.d < SHADOW) shadow.near = true;
            // the right arm: swinging as it goes, waving back, or throwing
            const begun = snowmen.begun.get(s.key), u = begun === undefined ? -1 : now - begun;
            let raise = 0.1, swing = moving ? 0.3 * Math.sin(phase) : 0;
            if (u >= 0) {
                const k = (a: number, b: number) => Math.max(0, Math.min(1, (u - a) / (b - a)));
                const up = k(0, LET_GO), out = k(LET_GO, LET_GO + 200), back = k(LET_GO + 300, TURNED);
                raise = 0.1 + 1.9 * up - 0.7 * out - 1.3 * back;
                swing = 1.1 * up - 2.4 * out + 1.3 * back;
            } else if (now > s.wave && now < s.wave + TURNED) {
                raise = 1.7 + 0.25 * Math.sin(t * 13);
                swing = -0.4;
            }
            armM.compose(SHOULDER, armTurn(raise, swing), one);
            tmp.multiplyMatrices(m, armM);
            arm.setMatrixAt(n, tmp);
            if (u >= IN_HAND && u < LET_GO + 30) {
                hand.copy(HAND).applyMatrix4(tmp);
                pushBall(hand.x, hand.y, hand.z);
                if (u >= LET_GO) {
                    // let go: a soft arc at where the player will be, or now and then beside them
                    snowmen.begun.delete(s.key);
                    const dx = feet.x - hand.x, dz = feet.z - hand.z, d = Math.hypot(dx, dz), ft = flight(d);
                    const a = { x: hand.x, y: hand.y, z: hand.z };
                    const to = aimAt(a, feet, { x: me.velocity.x, y: 0, z: me.velocity.z }, ft, Math.random() < MISS, Math.random() * 2 - 1);
                    if (flying.length < BALLS) {
                        flying.push({ a, v: launch(a, to, ft), t0: now, from: { x: s.x, y: s.y, z: s.z } });
                        snowmen.thrown++;
                        throwSound(s.d);
                    }
                }
            }
            n++;
        }
        // a throw begun by one no longer drawn
        for (const [key, b] of snowmen.begun) if (now - b > TURNED) snowmen.begun.delete(key);
        if (snowmen.own.size > 300) snowmen.own.clear();
        body.count = clothes.count = arm.count = n;
        body.castShadow = clothes.castShadow = arm.castShadow = shadow.near;

        // the balls in the air
        for (let i = flying.length - 1; i >= 0; i--) {
            const b = flying[i], ft = (now - b.t0) / 1000;
            ballAt(b.a, b.v, ft, at);
            if (snowmen.aim && touches(at, feet)) {
                flying.splice(i, 1);
                snowmen.hits++;
                snowmen.throws.next = Math.max(snowmen.throws.next, now + AFTER_HIT);
                poof(at.x, at.y, at.z, now, 1);
                hitSound();
                // from the side it came, as the camera looks
                const rx = Math.cos(me.yaw), rz = -Math.sin(me.yaw), dx = b.from.x - feet.x, dz = b.from.z - feet.z;
                splat(Math.max(-1, Math.min(1, (dx * rx + dz * rz) / (Math.hypot(dx, dz) || 1))));
                continue;
            }
            const g = heightAt(at.x, at.z);
            if ((g !== null && at.y <= g + 0.05) || ft > 4) {
                flying.splice(i, 1);
                if (g !== null) { poof(at.x, g + 0.05, at.z, now, 0.8); landSound(Math.hypot(at.x - feet.x, at.z - feet.z)); }
                continue;
            }
            pushBall(at.x, at.y, at.z);
        }
        snowmen.throws.flying = flying.length > 0;
        balls.count = nBalls;

        // the puffs
        let nb = 0;
        for (let i = puff.length - 1; i >= 0; i--) {
            const p = puff[i], u = (now - p.t0) / 1000;
            if (u > PUFF) { puff.splice(i, 1); continue; }
            const r = p.r * (1 - u / PUFF) * (0.6 + u * 2);
            m.compose(pos.set(p.x + p.vx * u, p.y + p.vy * u - 3 * u * u, p.z + p.vz * u), q.identity(), scl.set(r, r, r));
            bits.setMatrixAt(nb++, m);
        }
        bits.count = nb;
        for (const x of [body, clothes, arm, balls, bits]) {
            x.instanceMatrix.needsUpdate = true;
            if (x.instanceColor) x.instanceColor.needsUpdate = true;
        }
    });

    ctx.onUnmounted(() => {
        snowmen.on = false; snowmen.begun.clear(); snowmen.throws.flying = false;
        for (const x of [body, clothes, arm, balls, bits]) { x.removeFromParent(); x.geometry.dispose(); x.dispose(); }
    });
    return () => <primitive object={root} />;
});

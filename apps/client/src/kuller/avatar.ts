// A Kuller figure behind the same Avatar interface as the old procedural person, so Player and
// RemotePlayers keep their movement, network and camera code. The face follows what the figure
// does: blowing into the hands looks cold, a long run looks tired, taking off looks surprised.
// Emotes add props: a mug of beer in the right hand, a little cloud (and a sound) after a fart.
// On a lit track (elljus/) the figure puts on a headband, or skis and poles; on a rink's ice
// (skating/) skates, a helmet and a scarf; sledding (sledding/) it sits on a pulka.
import { Group, Sprite, Vector3 } from 'three';
import { me } from '../state.ts';
import { makeMug, makePuff } from '../emotes/props.ts';
import { ahhSound, fartSound } from '../emotes/sound.ts';
import { ironSound } from '../heroes/ironSound.ts';
import type { Avatar } from '../player/avatar.ts';
import { nameTag } from '../player/avatar.ts';
import { buildFigure, FB } from './figure.ts';
import { makeFigureAnimator, type Expression } from './animate.ts';
import type { CharacterLook } from './look.ts';
import type { Costume } from './costume.ts';
import { TrackGear } from '../elljus/gear.ts';
import { Phone } from '../selfie/gear.ts';
import { SkateGear } from '../skating/gear.ts';
import { SledGear } from '../sledding/gear.ts';
import { isSwim } from '../swim/rules.ts';
import { lake } from '../swim/state.ts';
import { breath, BREATH_SEEN, newLungs } from '../world/breath.ts';
import { contactAt, contacts, SMALL_FAR, UNDER_FEET } from '../world/contact.ts';
import { Twig } from '../wildlife/twig.ts';
import { SunGear } from '../strand/sunGear.ts';
import { onStrand } from '../strand/place.ts';
import { Torch } from '../flashlight/gear.ts';
import { UPRIGHT } from './upright.ts';
import { GymPose } from '../gym/pose.ts';
import { isGym } from '../gym/anims.ts';

/** And does it breathe so that one sees it (not under water, nor at the wheel). */
const BREATHES = (a: string) => UPRIGHT.has(a) || a === 'sit' || a === 'sled' || a.startsWith('sb');

/** `costume`: a suit over the figure for a day's event (costume.ts). */
export function makeKullerAvatar(look: CharacterLook, name?: string, seed = 0, child = false, costume?: Costume, hockeySide?: number): Avatar & { bones: ReturnType<typeof buildFigure>['bones'] } {
    const g = new Group();
    const fig = buildFigure(look, child, costume);
    g.add(fig.mesh);
    const anim = makeFigureAnimator(fig.bones, fig.dims, fig.mesh, seed);
    anim.update(0, 0, 'idle');
    // the mug rides on the right hand bone; hidden until a beer
    const mug = makeMug();
    mug.visible = false;
    fig.bones[FB.handR].add(mug);
    let puff: ReturnType<typeof makePuff> | null = null;
    let fartT = -1, sipped = false;
    /** How far from the player, in the world: a child in somebody's hand is hung on them. */
    const near = () => { g.updateWorldMatrix(true, false); const e = g.matrixWorld.elements; return Math.hypot(e[12]! - me.position.x, e[14]! - me.position.z); };
    if (name) { const tag = nameTag(name); tag.position.y = fig.dims.top + 0.35; g.add(tag); }

    const lungs = newLungs(seed * 7.7), mouth = new Vector3();
    let ran = 0, rest = 0, surprised = 0, last = 'idle';
    let gear: TrackGear | null = null;          // made the first time the figure is on a lit track
    let skates: SkateGear | null = null;        // made the first time the figure skates
    let pulka: SledGear | null = null;          // made the first time the figure sleds
    let lastY = NaN, rise = 0;                  // how fast it goes up, smoothed (its arms on a trampoline)
    let held: Phone | null = null;              // made the first time the figure takes a selfie
    let torch: Torch | null = null;             // made the first time the figure lights one
    let twig: Twig | null = null;               // made the first time the figure holds one out to a moose
    let trains: GymPose | null = null;          // made the first time the figure trains at the outdoor gym
    let sun: SunGear | null = null;             // made the first time the figure is on the beach behind the secret portal
    let lit = false;                            // its torch
    const update = (dt: number, speed: number, a: string, dir?: number, playerId = 0) => {
        if (a === 'give' || twig) (twig ??= new Twig(fig.bones[FB.handR], fig.dims.k)).show(a === 'give');
        if (dt > 0) { const v = (g.position.y - lastY) / dt; rise += ((Math.abs(v) < 20 ? v : 0) - rise) * Math.min(1, dt * 15); lastY = g.position.y; }
        if (a === 'fly' && last !== 'fly') surprised = 1.2;
        if (a === 'fart' && last !== 'fart') fartT = 0;
        if (a === 'iron' && last !== 'iron') ironSound(near());
        last = a;
        // the fart lets go 0.45 s in: a puff behind and the sound
        if (fartT >= 0) {
            fartT += dt;
            if (fartT >= 0.45) {
                fartT = -1;
                puff?.dispose();
                puff = makePuff(seed);
                puff.group.position.set(0, fig.dims.base + 0.25, fig.dims.R + 0.25);
                g.add(puff.group);
                fartSound(near(), (seed * 7.3) % 1);
            }
        }
        if (puff && !puff.update(dt)) { g.remove(puff.group); puff.dispose(); puff = null; }
        surprised = Math.max(0, surprised - dt);
        if (a === 'run') { ran += dt; rest = 0; } else if (a === 'idle' || a === 'blow') { rest += dt; if (rest > 4) ran = 0; }
        const e: Expression = surprised > 0 ? 'forvanad' : a === 'blow' || (isSwim(a) && lake.cold(g.position.x, g.position.z, g.position.y)) ? 'frusen' : ran > 8 ? 'trott' : 'glad';
        if (anim.expression !== e) anim.setExpression(e);
        anim.update(dt, speed, a, dir, rise, playerId);
        if (trains || isGym(a)) (trains ??= new GymPose(fig.mesh, fig.bones, fig.dims)).update(dt, a);
        // on its feet: a dark patch under them, fainter while it is off the ground (jumping, falling)
        if (UPRIGHT.has(a)) {
            const d = near(), dark = UNDER_FEET * contactAt(d, SMALL_FAR) * Math.min(1, Math.max(0, 2 - Math.abs(rise)));
            if (dark > 0.01) { contacts.push(g.matrixWorld, 0.1 * fig.dims.k, a === 'still' ? 0.5 : 0.08 * fig.dims.k, dark, g); }
        }
        if (breath.now > 0 && dt > 0 && BREATHES(a) && near() < BREATH_SEEN) {
            const head = fig.bones[FB.body]!, e = head.matrixWorld.elements;
            head.updateWorldMatrix(true, false);
            mouth.set(0, fig.dims.top - 0.4 * fig.dims.k - fig.dims.hip, -fig.dims.R - 0.02).applyMatrix4(head.matrixWorld);
            const s = -1 / (Math.hypot(e[8]!, e[10]!) || 1);
            breath.breathe(lungs, dt, speed, mouth.x, mouth.y, mouth.z, e[8]! * s, e[10]! * s, fig.dims.k, g);
        }
        const tp = anim.track;
        // (our own, without a name over it, is seen from the phone itself)
        const selfie = a === 'selfie' && !!name;
        if (held || selfie) (held ??= new Phone(fig.bones[FB.handR], fig.dims.k)).show(selfie);
        if (gear || tp.jog > 0.01 || tp.ski > 0.01 || tp.water > 0.01) (gear ??= new TrackGear(fig.bones, fig.dims)).update(tp);
        if (skates || tp.skate > 0.01) (skates ??= new SkateGear(fig.bones, fig.dims, seed, hockeySide)).update(tp, dt, speed);
        if (pulka || tp.sled > 0.01) (pulka ??= new SledGear(fig.bones, fig.dims)).update(tp.sled);
        // the mug: out while drinking, tipped towards the face at the top of a sip; "ahh" after
        const beer = anim.beer;
        const beach = onStrand(g.position.x, g.position.z);
        if (sun || beach) {
            const glass = beach && !lit && beer.out < 0.05 && a !== 'selfie' && a !== 'give' && !isSwim(a);
            (sun ??= new SunGear(fig.bones, fig.dims)).show(beach, glass);
            anim.glass(glass);
        }
        mug.visible = beer.out > 0.25;
        mug.rotation.x = 1.3 * Math.max(0, beer.sip - 0.6) / 0.4;
        if (beer.sip > 0.95) sipped = true;
        else if (sipped && beer.sip < 0.5) { sipped = false; ahhSound(near()); }
    };
    return {
        group: g, bones: fig.bones,
        update,
        talk: anim.talk,
        torch: (on) => { lit = on; if (on || torch) (torch ??= new Torch(fig.bones[FB.handR], fig.dims.k)).show(on); },
        dispose: () => {
            puff?.dispose();
            gear?.dispose();
            skates?.dispose();
            pulka?.dispose();
            torch?.dispose();
            twig?.dispose();
            trains?.dispose();
            sun?.dispose();
            mug.geometry.dispose();
            fig.mesh.geometry.dispose();
            fig.mesh.skeleton.dispose();
            g.traverse((o) => { if (o instanceof Sprite) { o.material.map?.dispose(); o.material.dispose(); } });
        },
    };
}

/** 0..1 from a string, so each person's idle timing differs a little. */
export { seedOf } from '@elmhood/protocol';

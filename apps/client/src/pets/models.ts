// The animals that follow a player, each in four kinds of parts (body, head, tail, one leg), and how
// the parts stand for what the animal does (`posePet`): for the town's one draw call a part (Pets.tsx)
// and for the wardrobe's picture (`petFigure`).
import { BufferGeometry, Color, Euler, Group, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { PetKind } from '@elmhood/protocol';
import { softMaterial } from '../kuller/material.ts';
import { joined } from '../world/painted.ts';
import { DOG_LEG, dogLeg, dogParts } from '../wildlife/dogModel.ts';
import { CAT_LEG, catLeg, catParts } from '../wildlife/catModel.ts';
import { CALF_TINT, MOOSE_RIG, mooseBody, mooseHead, mooseLeg } from '../wildlife/mooseModel.ts';
import { NAPE, RUMP, SIZE, squirrelBody, squirrelHead, squirrelLeg, squirrelTail } from '../wildlife/squirrelModel.ts';
import { coarse } from '../wildlife/coarse.ts';
import { leap, rock, stepAt, type Step } from '../wildlife/gait.ts';

export type Pet = Exclude<PetKind, 'none'>;
type V3 = readonly [number, number, number];
export type PetModel = {
    body: BufferGeometry; head: BufferGeometry; leg: BufferGeometry; tail: BufferGeometry | null;
    size: number;
    neck: V3; root: V3;
    /** where its breath comes out (world/breath.ts), once somebody has asked */
    muzzle?: { y: number; z: number; big: number };
    /** where a leg hangs from (left fore; the others mirrored) */
    at: { x: number; y: number; z: number };
    /** it lies down on folded legs instead of sitting up */
    lies: boolean;
    /** it sits up on its haunches, its fore paws at its chest: so far up it turns (rad) */
    begs?: number;
    /** m a stride, walking and bounding, and from which speed it bounds (m/s) */
    walk: number; run: number; bounds: number;
    /** how fast and how far its tail goes */
    wag: number; wide: number;
};

const grey = (v: number) => new Color(v, v, v);
/** Parts round (0, y, z) moved so that they turn there. */
const about = (parts: BufferGeometry[], [x, y, z]: V3) => joined(parts).translate(-x, -y, -z);

const MAKE: Record<Pet, () => PetModel> = {
    dog: () => {
        const p = dogParts(grey(1), grey(0.6), grey(1.5)), neck: V3 = [0, 0.42, -0.2], root: V3 = [0, 0.4, 0.32];
        return { body: joined(p.body), head: about(p.head, neck), tail: about(p.tail, root), leg: joined(dogLeg(grey(1), grey(1.5))), size: 1, neck, root, at: DOG_LEG, lies: false, walk: 0.55, run: 1.5, bounds: 3.6, wag: 13, wide: 0.45 };
    },
    cat: () => {
        const p = catParts(grey(1), grey(0.55), grey(1.8), new Color(0.05, 0.05, 0.08), new Color(1.6, 2.4, 0.8)), neck: V3 = [0, 0.29, -0.15], root: V3 = [0, 0.26, 0.17];
        return { body: joined(p.body), head: about(p.head, neck), tail: about(p.tail, root), leg: joined(catLeg(grey(1), grey(1.8))), size: 1.15, neck, root, at: CAT_LEG, lies: false, walk: 0.42, run: 1.3, bounds: 3.2, wag: 1.7, wide: 0.22 };
    },
    moose: () => {
        const [x, y, z] = MOOSE_RIG.legs[1]!;
        return {
            body: coarse(mooseBody(), 0.18), head: coarse(mooseHead(), 0.07), tail: null, leg: coarse(mooseLeg(), 0.07), size: 0.41,
            neck: [0, MOOSE_RIG.neck.y, MOOSE_RIG.neck.z], root: [0, 0, 0], at: { x, y, z: Math.abs(z) }, lies: true, walk: 1.1, run: 2.6, bounds: 4.2, wag: 0, wide: 0,
        };
    },
    // one somebody has been given (look.ts, GIVEN_PETS): twice as large as those in the trees
    squirrel: () => ({
        body: squirrelBody(false), head: squirrelHead(), tail: squirrelTail(), leg: squirrelLeg(), size: 2 * SIZE,
        neck: [0, NAPE.y, NAPE.z], root: [0, RUMP.y, RUMP.z], at: { x: 0.022, y: 0.05, z: 0.054 }, lies: false, begs: 0.85, walk: 0.3, run: 1.15, bounds: 1.4, wag: 2.2, wide: 0.14,
    }),
};

const made = new Map<Pet, PetModel>();
/** A kind's model, made the first time somebody has one. */
export function petModel(kind: Pet): PetModel {
    let m = made.get(kind);
    if (!m) made.set(kind, m = MAKE[kind]());
    return m;
}

const furs = new Map<string, Color>(), WHITE = grey(1);
/** Its colour: a dog and a cat have their owner's hair's (never quite black: the eyes must show). */
export function petTint(kind: Pet, hair: string): Color {
    if (kind === 'moose') return CALF_TINT;
    if (kind === 'squirrel') return WHITE;
    let c = furs.get(hair);
    if (!c) {
        furs.set(hair, c = new Color(hair));
        if (c.r + c.g + c.b < 0.12) c.lerp(grey(1), 0.05);
    }
    return c;
}

/** What an animal does now (follow.ts has all of it). */
export type Doing = { v: number; gait: number; sit: number; glad: number; no: boolean; look: number; /** how far its nose is down to the ground (0..1; none: up) */ low?: number; /** its left fore paw lifted to its mouth (0..1) */ paw?: number; /** its tail going for joy, more than it does (0..1) */ wags?: number };
export type Parts = { body: Matrix4; head: Matrix4; tail: Matrix4; legs: [Matrix4, Matrix4, Matrix4, Matrix4] };
export const newParts = (): Parts => ({ body: new Matrix4(), head: new Matrix4(), tail: new Matrix4(), legs: [new Matrix4(), new Matrix4(), new Matrix4(), new Matrix4()] });

const e = new Euler(0, 0, 0, 'YXZ'), q = new Quaternion(), at = new Vector3(), one = new Vector3(1, 1, 1), part = new Matrix4(), leg: Step = { turn: 0, up: 0 };

/** Puts the parts of a `m` standing at `base` (its feet, its heading and its size) where they are at `t` seconds. */
export function posePet(m: PetModel, d: Doing, base: Matrix4, t: number, out: Parts) {
    const { x, y, z } = m.at, k = m.size;
    const bounding = d.v > m.bounds, ph = (d.gait / (bounding ? m.run : m.walk)) * Math.PI * 2;
    const phase = ph / (Math.PI * 2), much = Math.min(1, d.v / 0.2) * (1 - d.sit), stride = (bounding ? m.run : m.walk) / k;
    // (a small one trots as soon as it is in a hurry)
    const gait = bounding ? 'bound' : d.v > m.walk * 2.2 ? 'trot' : 'walk';
    const hops = d.glad >= 0 && !d.no ? Math.abs(Math.sin(d.glad * 8)) : 0;
    const bob = (bounding ? 0.1 * leap(phase) : 0.012 * Math.abs(Math.sin(ph)) * Math.min(1, d.v)) / k + (hops * 0.16) / k;
    // sitting: the haunches down on the ground, the fore legs straight; lying: all of it down
    const drop = m.begs ? 0 : y * (m.lies ? 0.83 : 0.62) * d.sit;
    const up = (m.begs ? m.begs * d.sit : m.lies ? 0 : Math.asin(Math.min(0.9, drop / (2 * z)))) + (bounding ? 0.12 * rock(phase) : 0) + hops * 0.18;
    // turned round its hind legs' hips
    e.set(up, 0, 0);
    part.compose(at.set(0, y - drop + bob, z), q.setFromEuler(e), one);
    out.body.multiplyMatrices(base, part).multiply(part.makeTranslation(0, -y, -z));

    const shakes = d.no && d.glad >= 0 && d.glad < 1.4 ? Math.sin(d.glad * 16) * 0.5 : 0;
    const low = d.low ?? 0;
    e.set(-up * 0.7 + (d.sit > 0.5 ? 0.12 : 0) - 1.3 * low, d.look + shakes, 0);
    part.compose(at.set(m.neck[0], m.neck[1] - 0.07 * low, m.neck[2] - 0.03 * low), q.setFromEuler(e), one);
    out.head.multiplyMatrices(out.body, part);
    if (m.tail) {
        e.set(m.begs ? -0.8 * up : 0, 0, Math.sin(t * m.wag) * m.wide * (d.glad >= 0 && !d.no ? 1.5 : 1 + 0.8 * (d.wags ?? 0)));
        part.compose(at.set(...(m.root as [number, number, number])), q.setFromEuler(e), one);
        out.tail.multiplyMatrices(out.body, part);
    }
    for (let i = 0; i < 4; i++) {
        const fore = i < 2, down = m.lies ? 1.43 * d.sit : m.begs ? (fore ? 0.35 * d.sit : -up) : fore ? -up : 1.32 * d.sit - up;
        stepAt(gait, i, phase, y, stride, much, leg);
        part.makeRotationX(leg.turn + down + (i ? 0 : 1.9 * (d.paw ?? 0))).setPosition(i % 2 ? x : -x, y + leg.up, fore ? -z : z);
        out.legs[i]!.multiplyMatrices(out.body, part);
    }
}

/** One of its own beside the figure in the wardrobe: sitting, looking about, glad at first. */
export function petFigure(kind: Pet, hair: string): { group: Group; update(dt: number): void; dispose(): void } {
    const m = petModel(kind), parts = newParts(), group = new Group(), material = softMaterial.clone();
    material.onBeforeCompile = softMaterial.onBeforeCompile; material.customProgramCacheKey = softMaterial.customProgramCacheKey;
    material.color.copy(petTint(kind, hair));
    const meshes: Mesh[] = [];
    const add = (g: BufferGeometry, to: Matrix4) => {
        const mesh = new Mesh(g.clone(), material);   // (its own: it goes with the wardrobe's renderer)
        mesh.matrixAutoUpdate = false; mesh.matrix = to; mesh.castShadow = true;
        meshes.push(mesh); group.add(mesh);
    };
    add(m.body, parts.body); add(m.head, parts.head);
    if (m.tail) add(m.tail, parts.tail);
    for (const l of parts.legs) add(m.leg, l);
    const base = new Matrix4().makeScale(m.size, m.size, m.size), d: Doing = { v: 0, gait: 0, sit: 0, glad: 0, no: false, look: 0 };
    let t = 0;
    const update = (dt: number) => {
        t += dt;
        if (d.glad >= 0 && (d.glad += dt) > 1.2) d.glad = -1;
        d.sit += ((t > 1.6 ? 1 : 0) - d.sit) * Math.min(1, dt * 6);
        d.look = Math.sin(t * 0.7) * 0.4;
        posePet(m, d, base, t, parts);
        for (const c of meshes) c.matrixWorldNeedsUpdate = true;
    };
    update(0);
    return { group, update, dispose: () => { for (const c of meshes) c.geometry.dispose(); material.dispose(); } };
}

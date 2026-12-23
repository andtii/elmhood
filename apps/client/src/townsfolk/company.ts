// What somebody has along: a dog on a lead, a pram, a small child. Built round the walker's own
// origin, facing -z, and hung on their figure; on their left or in front, so it stays on the pavement.
import { Bone, BoxGeometry, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, SkinnedMesh, SphereGeometry, TorusGeometry, Vector3, type Object3D } from 'three';
import { figureMaterial } from '../kuller/material.ts';
import { joined, painted, rod } from '../world/painted.ts';
import { DOG_LEG, dogLeg, dogParts } from '../wildlife/dogModel.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { BACK, CRANK_Y, CRANK_Z, crankGeo, onPedals, SADDLE } from '../bikes/pedal.ts';
import { FB } from '../kuller/figure.ts';
import { Limbs } from '../kuller/limbs.ts';
import type { Avatar } from '../player/avatar.ts';
import { childLook } from './looks.ts';
import { stepAt } from '../wildlife/gait.ts';
import type { Along } from './plan.ts';

export type Company = {
    group: Object3D;
    /** where it stands beside or before the walker, and half its width and length: dark under it (world/contact.ts) */
    under?: { x: number; z: number; wide: number; long: number };
    update(dt: number, speed: number): void; dispose(): void };

function mesh(parts: BufferGeometry[]): Mesh {
    const m = new Mesh(joined(parts), figureMaterial);
    m.castShadow = true;
    return m;
}

const COATS = ['#8a5a3b', '#e2c9a0', '#3a322e', '#c98b4a', '#d9d4cc'];

function makeDog(seed: number): Company {
    const fur = new Color(COATS[seed % COATS.length]), dark = fur.clone().multiplyScalar(0.65), size = 0.75 + ((seed >> 3) % 5) * 0.12;
    const { body: trunk, head, tail } = dogParts(fur, dark, fur.clone().lerp(new Color('#F6EFE4'), 0.4));
    const body = mesh([...trunk, ...head, ...tail]);
    const legs = new InstancedMesh(joined([dogLeg(dark)]), figureMaterial, 4), at = new Matrix4(), leg = { turn: 0, up: 0 };
    legs.castShadow = true;
    legs.frustumCulled = false;
    const dog = new Group();
    dog.add(body, legs);
    dog.scale.setScalar(size);
    dog.position.set(-0.45, 0, -0.75);
    // the lead: from the left hand to the collar
    const lead = mesh([painted(rod(new Vector3(-0.34, 0.72, -0.03), new Vector3(-0.45, 0.42 * size, -0.75 - 0.2 * size), 0.008), '#7a2f2a')]);
    const group = new Group();
    group.add(dog, lead);
    const stride = 0.52 * size;
    let t = seed % 7, v = 0, gone = (seed % 10) / 10;
    return {
        group,
        under: { x: dog.position.x, z: dog.position.z, wide: 0.08 * size, long: 0.24 * size },
        update(dt, speed) {
            v += (speed - v) * Math.min(1, dt * 6);
            t += dt * 3;
            gone += (v * dt) / stride;
            const much = Math.min(1, v / 0.2), bob = 0.012 * Math.abs(Math.sin(gone * 2 * Math.PI)) * much;
            for (let i = 0; i < 4; i++) {
                stepAt('trot', i, gone, DOG_LEG.y, 0.52, much, leg);
                legs.setMatrixAt(i, at.makeRotationX(leg.turn).setPosition(i % 2 ? DOG_LEG.x : -DOG_LEG.x, DOG_LEG.y + leg.up, i < 2 ? -DOG_LEG.z : DOG_LEG.z));
            }
            legs.instanceMatrix.needsUpdate = true;
            body.position.y = bob;
            body.rotation.y = v < 0.2 ? Math.sin(t * 0.4) * 0.12 : 0;
        },
        dispose() { for (const m of [body, legs, lead]) m.geometry.dispose(); legs.dispose(); },
    };
}

const HOODS = ['#2E3A5C', '#6f7f6a', '#7c4a4a', '#4a4a4f'];

function makePram(seed: number): Company {
    const hood = new Color(HOODS[seed % HOODS.length]), steel = '#9aa0a6';
    const wheels = [-1, 1].flatMap((x) => [-1, 1].map((z) => painted(new TorusGeometry(0.11, 0.03, 5, 10).rotateY(Math.PI / 2).translate(x * 0.2, 0.14, -0.72 + z * 0.24), '#26304A')));
    const group = mesh([
        ...wheels,
        painted(new BoxGeometry(0.38, 0.26, 0.66).translate(0, 0.62, -0.72), hood),
        painted(new SphereGeometry(0.25, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.78, 0.9, 0.85).translate(0, 0.74, -0.83), hood.clone().multiplyScalar(0.8)),
        painted(new BoxGeometry(0.34, 0.06, 0.3).translate(0, 0.75, -0.57), '#F6EFE4'),
        ...[-1, 1].flatMap((s) => [
            painted(rod(new Vector3(s * 0.19, 0.95, -0.18), new Vector3(s * 0.19, 0.16, -0.94), 0.014), steel),
            painted(rod(new Vector3(s * 0.19, 0.5, -0.5), new Vector3(s * 0.19, 0.16, -0.48), 0.014), steel),
        ]),
        painted(rod(new Vector3(-0.2, 0.95, -0.18), new Vector3(0.2, 0.95, -0.18), 0.02), '#26304A'),
    ]);
    return { group, under: { x: 0, z: -0.72, wide: 0.16, long: 0.26 }, update() {}, dispose() { group.geometry.dispose(); } };
}

function makeChild(seed: number): Company {
    const a = makeKullerAvatar(childLook(seed), undefined, (seed % 100) / 100, true);
    a.group.position.set(-0.55, 0, 0.05);
    a.group.scale.setScalar(0.8);
    const group = new Group();
    group.add(a.group);
    return { group, update: (dt, speed) => a.update(dt, speed, speed > 0 ? 'walk' : 'idle', 0), dispose: () => a.dispose() };
}

const PAINT = ['#31564a', '#2E3A5C', '#7a2f2a', '#3a3a3f', '#8fa7b5', '#b98a3a'];
/** A bicycle standing at the origin, facing -z. `detail`: round wheels and all, else a few bars. */
export function bicycle(paint: Color | string, detail: boolean): BufferGeometry {
    const dark = '#26304A', p = (x: number, y: number, z: number) => new Vector3(x, y, z);
    const bar = (a: Vector3, b: Vector3, r: number, c: Color | string) => painted(rod(a, b, r), c);
    const parts = [
        ...[-0.52, 0.5].map((z) => painted(new TorusGeometry(0.3, 0.025, detail ? 6 : 3, detail ? 22 : 10).rotateY(Math.PI / 2).translate(0, 0.325, z), dark)),
        bar(p(0, 0.3, 0.05), p(0, 0.72, 0.2), 0.02, paint),          // seat tube
        bar(p(0, 0.3, 0.05), p(0, 0.72, -0.36), 0.022, paint),       // down tube
        bar(p(0, 0.58, 0.15), p(0, 0.74, -0.36), 0.02, paint),       // top tube
        bar(p(0, 0.96, -0.3), p(0, 0.325, -0.52), 0.018, paint),     // fork and stem
        bar(p(0, 0.3, 0.05), p(0, 0.325, 0.5), 0.016, paint),
        bar(p(0, 0.6, 0.16), p(0, 0.325, 0.5), 0.014, paint),
        bar(p(-0.27, 0.98, -0.28), p(0.27, 0.98, -0.28), 0.018, dark),
        painted(new BoxGeometry(0.16, 0.06, 0.24).translate(0, 0.75, 0.22), dark),
    ];
    if (detail) for (const s of [-1, 1]) parts.push(painted(rod(p(s * 0.02, 0.69, 0.3), p(s * 0.08, 0.325, 0.5), 0.01), dark), painted(new BoxGeometry(0.06, 0.03, 0.22).translate(s * 0.05, 0.69, 0.46), dark));
    return joined(parts);
}

/** The skinned figure of an avatar (its bones). */
export function figureOf(a: Avatar): SkinnedMesh | null {
    let fig: SkinnedMesh | null = null;
    a.group.traverse((o) => { if (o instanceof SkinnedMesh) fig ??= o; });
    return fig;
}

/** A bicycle, with `rider` on it: their feet go round and their hands hold on. */
function makeBike(seed: number, rider: Avatar, child: boolean): Company {
    const m = new Mesh(bicycle(PAINT[seed % PAINT.length], true), figureMaterial);
    m.castShadow = true;
    const size = child ? 0.75 : 1, up = SADDLE * size;
    m.scale.setScalar(size);
    const body = figureOf(rider), bones: Bone[] = body?.skeleton.bones ?? [];
    if (body) { body.position.y = up; body.position.z = BACK * size; }
    const limbs = body ? new Limbs(body, false) : null, cranks = new Mesh(crankGeo(), figureMaterial);
    cranks.position.set(0, CRANK_Y, CRANK_Z);
    m.add(cranks);
    let turn = seed % 6;
    return {
        group: m,
        update(dt, speed) {
            turn += dt * speed * 1.6;
            for (const [s, hand] of [[1, FB.handR], [-1, FB.handL]] as const) bones[hand]?.position.set(s * 0.24 * size, 1 * size - up, -0.44 * size);
            if (bones[FB.body]) bones[FB.body].rotation.x = -0.12;
            cranks.rotation.x = -turn;
            if (limbs) onPedals(bones, limbs, turn, 0, size);
        },
        dispose() { m.geometry.dispose(); limbs?.dispose(); },
    };
}

export function makeCompany(kind: Along | 'bike', seed: number, walker: Avatar, child: boolean): Company {
    return kind === 'bike' ? makeBike(seed, walker, child) : kind === 'dog' ? makeDog(seed) : kind === 'pram' ? makePram(seed) : makeChild(seed);
}

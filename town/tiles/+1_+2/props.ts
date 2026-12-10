// Hand-placed things of this tile, as plain vertex-coloured geometry: the terrace of Amigos
// Pizzeria, flagpoles, the bus shelter and the benches on Skolgatan. What only stands out in
// summer is built apart (summer). World coordinates, ground from heightAt.
import { Color } from 'three';
import { LocalFrame, MeshBuilder, SignSheet, frameBox, type V3 } from '@elmhood/town-kit';

import { buildStreet } from './street.ts';

type HeightAt = (x: number, z: number) => number;

const POLE = new Color('#ecebe6'), STONE = new Color('#8b8984'), STEEL = new Color('#5f6467'), WOOD = new Color('#8f6a45'), RED = new Color('#a3262a'), DARK = new Color('#2a2c2e'), ORANGE = new Color('#b5672e'), WHITE = new Color('#e6e4dc');

/** A white flagpole, bare. */
function pole(m: MeshBuilder, heightAt: HeightAt, x: number, z: number, h = 9) {
    const f = new LocalFrame(x, z, 0, heightAt(x, z));
    frameBox(m, f, -0.2, 0.2, -0.2, 0.2, -0.2, 0.12, STONE);
    frameBox(m, f, -0.05, 0.05, -0.05, 0.05, 0, h, POLE);
    frameBox(m, f, -0.1, 0.1, -0.1, 0.1, h, h + 0.12, POLE);
}

/** A slatted bench at (x, z), its back along `angle`, facing the frame's +v. */
function bench(m: MeshBuilder, heightAt: HeightAt, x: number, z: number, angle: number, colour = WOOD) {
    const f = new LocalFrame(x, z, angle, heightAt(x, z));
    for (const u of [-0.75, 0.7]) { frameBox(m, f, u, u + 0.06, -0.25, 0.22, 0, 0.42, DARK); frameBox(m, f, u, u + 0.06, -0.28, -0.22, 0.42, 0.85, DARK); }
    for (const v of [-0.2, -0.03, 0.14]) frameBox(m, f, -0.9, 0.9, v, v + 0.13, 0.42, 0.46, colour);
    for (const y of [0.55, 0.72]) frameBox(m, f, -0.9, 0.9, -0.22, -0.18, y, y + 0.12, colour);
}

/** A table with two benches, as on a terrace. */
function picnic(m: MeshBuilder, f: LocalFrame, u: number, v: number, y: number) {
    frameBox(m, f, u - 0.75, u + 0.75, v - 0.35, v + 0.35, y + 0.7, y + 0.74, WOOD);
    for (const s of [-1, 1]) {
        frameBox(m, f, u + s * 0.55 - 0.04, u + s * 0.55 + 0.04, v - 0.3, v + 0.3, y, y + 0.7, DARK);
        frameBox(m, f, u - 0.75, u + 0.75, v + s * 0.65 - 0.13, v + s * 0.65 + 0.13, y + 0.43, y + 0.46, WOOD);
        for (const e of [-0.6, 0.6]) frameBox(m, f, u + e - 0.03, u + e + 0.03, v + s * 0.65 - 0.1, v + s * 0.65 + 0.1, y, y + 0.43, DARK);
    }
}

/** A square parasol. */
function parasol(m: MeshBuilder, f: LocalFrame, u: number, v: number, y: number, colour: Color) {
    frameBox(m, f, u - 0.025, u + 0.025, v - 0.025, v + 0.025, y, y + 2.5, POLE);
    frameBox(m, f, u - 0.25, u + 0.25, v - 0.25, v + 0.25, y, y + 0.08, STONE);
    const r = 1.25, top: V3 = f.P(u, v, y + 2.6);
    const c = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => f.P(u + a, v + b, y + 2.15));
    for (let i = 0; i < 4; i++) {
        const a = c[i], b = c[(i + 1) % 4], n = [(a[0] + b[0]) / 2 - top[0], 1, (a[2] + b[2]) / 2 - top[2]] as V3;
        m.tri(a, b, top, colour, n);
        m.tri(b, a, top, colour.clone().multiplyScalar(0.7), [-n[0], -1, -n[2]]);
    }
}

// Amigos Pizzeria (w555563730): its frame, and the notch with the terrace
const AMIGOS = { cx: 365.34, cz: -538.44, angle: 0.1708, base: 142.9 };

export function buildProps(heightAt: HeightAt) {
    const m = new MeshBuilder(), glass = new MeshBuilder(), summer = new MeshBuilder();
    const solid = new MeshBuilder();

    // Amigos: two bare poles and a low stone wall towards the street
    pole(m, heightAt, 350.6, -536.5, 8);
    pole(m, heightAt, 352.2, -548.5, 8);
    for (let z = -541.5; z > -556; z -= 1.5) {
        const x = 349.9 - (z + 541.5) * 0.18, f = new LocalFrame(x, z, 1.75, heightAt(x, z));
        for (const t of [m, solid]) frameBox(t, f, -0.74, 0.74, -0.2, 0.2, -0.3, 0.42, STONE.clone().multiplyScalar(0.9 + 0.15 * Math.abs(Math.sin(z))));
    }
    const a = new LocalFrame(AMIGOS.cx, AMIGOS.cz, AMIGOS.angle, AMIGOS.base);
    const [tx, , tz] = a.P(-9.1, -4, 0);
    const deck = Math.max(heightAt(tx, tz) - a.base, -0.5) + 0.06;
    for (const [u, v] of [[-10.6, -5.6], [-10.6, -2.2], [-9.0, -4.0]] as const) picnic(summer, a, u, v, deck);
    parasol(summer, a, -10.6, -4.0, deck, WHITE);
    parasol(summer, a, -10.2, -1.2, deck, RED);

    // the car dealer's: four bare poles where Brogatan meets Skolgatan
    for (const [x, z] of [[361.5, -580.5], [364.4, -578], [367.4, -575.8], [370.6, -573.6]] as const) pole(m, heightAt, x, z, 9);

    // Folkets Hus: its two poles, and the orange benches in front
    pole(m, heightAt, 422.15, -740.64, 9);
    pole(m, heightAt, 420.41, -736.72, 9);

    // the bus shelter at the Folkets Hus stop, on the east side
    {
        const ang = 1.165, f = new LocalFrame(394.2, -681.6, ang, heightAt(394.2, -681.6));  // u down the street, v towards it
        for (const u of [-1.8, 1.8]) for (const v of [-0.6, 0.6]) frameBox(m, f, u - 0.04, u + 0.04, v - 0.04, v + 0.04, 0, 2.3, STEEL);
        frameBox(m, f, -2.0, 2.0, -0.8, 1.0, 2.3, 2.42, STEEL);
        frameBox(m, f, -1.4, 1.2, -0.5, -0.15, 0.42, 0.47, WOOD);
        for (const u of [-1.2, 1.0]) frameBox(m, f, u, u + 0.06, -0.45, -0.2, 0, 0.42, STEEL);
        frameBox(m, f, 1.45, 1.7, -0.35, -0.1, 0.5, 1.0, DARK);                       // the bin
        frameBox(glass, f, -1.8, 1.8, -0.62, -0.6, 0.2, 2.2, DARK);
        for (const u of [-1.8, 1.79]) frameBox(glass, f, u, u + 0.02, -0.6, 0.3, 0.2, 2.2, DARK);
        frameBox(solid, f, -1.85, 1.85, -0.66, -0.56, -0.2, 2.4, DARK);
        for (const u of [-1.85, 1.75]) frameBox(solid, f, u, u + 0.1, -0.6, 0.3, -0.2, 2.4, DARK);
    }
    bench(m, heightAt, 417.6, -726.4, 1.96, ORANGE);
    bench(m, heightAt, 421, -729.4, 1.96, ORANGE);

    const signs = new SignSheet();
    buildStreet(m, solid, signs, heightAt);

    return { signs, props: m.geometry(), glass: glass.geometry(), summer: summer.geometry(), collider: solid.trimesh() };
}

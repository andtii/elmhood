// The fittings of the passenger launch. Everything except the glowing lenses
// goes into the hull batch. -z is forward, y is measured up from still water.
import { Color } from 'three';
import { bar, lathe, LocalFrame, plainBox, type MeshBuilder, type V3 } from '@elmhood/town-kit';
import { DECK, HALF_W, RAIL } from './plan.ts';

const deck = DECK.floor, frame = new LocalFrame(0, 0, 0, 0);
const hemp = new Color('#caa776'), chalk = new Color('#faf7eb'), dark = new Color('#263b46');
const brass = new Color('#b28445'), orange = new Color('#ea5524'), steel = new Color('#aebbc0');

function line(m: MeshBuilder, a: V3, b: V3, sag: number, colour = hemp) {
    let last = a;
    for (let i = 1; i <= 6; i++) {
        const t = i / 6;
        const p: V3 = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]) - 4 * sag * t * (1 - t), a[2] + t * (b[2] - a[2])];
        bar(m, last, p, 0.016, colour, 4);
        last = p;
    }
}

export function fittings(m: MeshBuilder) {
    // Orange lifebuoy on the stern rail, with four white canvas straps.
    const point = (angle: number): V3 => [0.92 + 0.33 * Math.sin(angle), deck + 0.61 + 0.33 * Math.cos(angle), DECK.rear + 0.18];
    for (let i = 0; i < 32; i++) bar(m, point(i * Math.PI / 16), point((i + 1) * Math.PI / 16), 0.074, i % 8 < 2 ? chalk : orange, 8);
    for (const s of [-1, 1]) {
        // The narrow rubbing strip and rope-hung fenders, keeping the gate clear.
        const x = s * (HALF_W + 0.075);
        for (const z of [-1.4, 2.6, 4.65]) {
            lathe(m, frame, x, z, [[0, 0.045], [0.09, 0.09], [0.092, 0.45], [0.045, 0.52], [0, 0.54]], chalk);
            for (const y of [0.1, 0.39]) lathe(m, frame, x, z, [[0.095, y], [0.095, y + 0.045]], dark);
            line(m, [x, 0.5, z], [s * 1.7, deck + 0.68, z + 0.12], 0.08);
        }
        // A cleat at the stern and a pair on the foredeck.
        for (const z of [-4.84, 5.67]) {
            const u = s * (z < 0 ? 0.73 : 1.36);
            plainBox(m, u - 0.065, u + 0.065, deck, deck + 0.09, z - 0.08, z + 0.08, dark);
            bar(m, [u, deck + 0.09, z - 0.19], [u, deck + 0.09, z + 0.19], 0.038, brass, 6);
        }
        // Bow pulpit picking up the curved sheer.
        let prev: V3 = [s * 1.58, deck + RAIL, DECK.front];
        for (const [u, z] of [[1.45, -3.4], [1.1, -4.55], [0.55, -5.48], [0, -5.87]] as const) {
            const p: V3 = [u * s, deck + 0.77, z];
            if (s > 0 || u > 0) bar(m, [u * s, deck, z], p, 0.023, steel, 5);
            bar(m, prev, p, 0.033, steel, 6); prev = p;
        }
    }

    // A coil of mooring line on the foredeck.
    for (let k = 0; k < 4; k++) {
        const r = 0.18 + 0.035 * k;
        lathe(m, frame, -0.02, -5.04, [[r-0.017, deck+0.01], [r, deck+0.04], [r+0.017, deck+0.01]], hemp, 18);
    }
    // Rear wheelhouse door with a varnished sill, handle and vent slats.
    const teak = new Color('#945936'), light = new Color('#c78b51'), back = DECK.front - 0.05;
    plainBox(m, -0.4, 0.4, deck, deck + 1.88, back, back + 0.035, teak);
    plainBox(m, -0.32, 0.32, deck + 0.96, deck + 1.77, back + 0.036, back + 0.052, dark);
    for (let i = 0; i < 5; i++) {
        const y = deck + 0.14 + 0.073 * i;
        plainBox(m, -0.29, 0.29, y, y + 0.047, back + 0.04, back + 0.07, light);
    }
    bar(m, [0.31, deck + 0.75, back + 0.075], [0.31, deck + 0.99, back + 0.075], 0.025, brass, 6);
    // Mast with stays and an aerial. The three coloured lenses sit in metal housings.
    bar(m, [0, 2.56, -3.1], [0, 3.62, -3.1], 0.026, dark, 6);
    for (const s of [-1, 1]) {
        line(m, [s * 0.95, 2.59, -3.65], [0, 3.26, -3.1], 0.03, dark);
        plainBox(m, s * 1.02 - 0.085, s * 1.02 + 0.085, 2.57, 2.66, -4.29, -4.11, dark);
    }
    plainBox(m, -0.1, 0.1, 3.12, 3.18, -3.2, -3.0, dark);
}

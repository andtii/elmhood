// A Swedish police car of no make in particular: a large estate in the style of the Volvo V90s the
// Swedish police drive, white, with the blue-and-yellow chequered (battenburg) band along its sides,
// POLIS on the sides and the tailgate, a blue light bar on the roof and blue flashers in the grille.
// Built by the cars' own carBody (vehicles/carBody.ts), so it drives, sways and lights like them;
// the livery and the lights go on top.
// Car frame: -z forward, x to the right, y up from the road; `d` is metres back from the nose.
import type { V3 } from '@elmhood/town-kit';
import { VehicleBuilder, surface, type Surface } from '../../../apps/client/src/vehicles/builder.ts';
import { carBody, type CarSpec } from '../../../apps/client/src/vehicles/carBody.ts';
import { endWord, sideWord } from './letters.ts';

const LEN = 4.94;
const axles = (len: number): [number, number] => [len * 0.17, len * 0.17 + 2.94];

/** A big estate: long bonnet, a long roof sloping a little to the tailgate, rails. */
export const ESTATE: CarSpec = {
    len: LEN, width: 1.88, sill: 0.18, axles: axles(LEN), wheel: { r: 0.345, w: 0.24, rim: 0.25, spokes: 5 }, rails: true, tallLamps: true,
    deck: [[0, 0.64], [0.08, 0.77], [0.32, 0.85], [1.35, 0.95], [4.45, 1.0], [4.9, 0.98]],
    cabin: { foot: 1.42, front: [2.12, 1.42], top: [2.9, 1.48], rear: [4.4, 1.42], end: 4.82, inset: 0.22 },
    panes: [[1.72, 2.72], [2.8, 3.72], [3.8, 4.38]], doors: [1.5, 2.76, 3.76], handles: [2.5, 3.46],
};

const BLUE = surface('#1d3f93', 0.4), YELLOW = surface('#f2dd16', 0.4);
const LENS = surface('#2a62ff', 0.12, 0.1), BASE = surface('#16171a', 0.5), WHITE_LENS = surface('#eef1f2', 0.2);

/** carBody's half width at d, and the lower body's heights (they follow its own rules). */
function widthAt(s: CarSpec, d: number) {
    const L = s.len, hw = s.width / 2;
    const nose = Math.max(0, 1 - d / 0.6), tail = Math.max(0, 1 - (L - d) / 0.5);
    return hw * (1 - 0.2 * nose ** 2.2 - 0.12 * tail ** 2);
}
function deckAt(s: CarSpec, d: number) {
    const l = s.deck;
    let i = 0;
    while (i < l.length - 2 && l[i + 1]![0] <= d) i++;
    const [a, p] = l[i]!, [b, q] = l[i + 1]!;
    return p + (q - p) * Math.min(1, Math.max(0, (d - a) / (b - a)));
}
const endsAt = (s: CarSpec, d: number) => s.sill + 0.06 * Math.max(0, 1 - d / 0.4) + 0.1 * Math.max(0, 1 - (s.len - d) / 0.4);

export type PoliceModel = { len: number; width: number; height: number; axles: [number, number]; wheelR: number; headlamp: V3 };

export function policeCar(b: VehicleBuilder, s: CarSpec = ESTATE): PoliceModel {
    carBody(b, s);
    const L = s.len, z = (d: number) => d - L / 2;
    const R = s.wheel.r + 0.055;
    b.into = 'both';
    // the check along each side: two rows, blue and yellow, on the flat of the doors and wings
    for (const sx of [1, -1] as const) {
        const out: V3 = [sx, 0, 0], cell = 0.21;
        for (let d = 0.62; d + cell <= L - 0.45; d += cell) {
            const k = Math.round((d - 0.62) / cell);
            for (let row = 0; row < 2; row++) {
                const dm = d + cell / 2, y0 = endsAt(s, dm), h = deckAt(s, dm) - y0;
                const ya = y0 + h * (0.31 + row * 0.155), yb = ya + h * 0.155;
                if (s.axles.some((a) => Math.abs(dm - a) < R + cell / 2 + 0.02) && ya < s.wheel.r + R + 0.03) continue;
                const xa = sx * (widthAt(s, d) + 0.005), xb = sx * (widthAt(s, d + cell) + 0.005);
                b.quad([xa, ya, z(d)], [xb, ya, z(d + cell)], [xb, yb, z(d + cell)], [xa, yb, z(d)], (k + row) % 2 ? YELLOW : BLUE, out);
            }
        }
        // POLIS on the rear doors, over the check
        const dw = (s.doors[1]! + s.doors[2]!) / 2, yw = deckAt(s, dw) - 0.2;
        sideWord(b, BLUE, 'POLIS', sx, widthAt(s, dw) + 0.007, z(dw), yw, 0.13);
    }
    // POLIS across the tailgate, under the window; a yellow-and-blue strip over the bumper
    {
        const zt = z(L) + 0.014, yt = deckAt(s, L) - 0.3;
        endWord(b, BLUE, 'POLIS', true, zt + 0.002, yt + 0.02, 0.1);
        const hw = widthAt(s, L) * 0.86, n = 10, w = (2 * hw) / n;
        for (let i = 0; i < n; i++) b.quad([-hw + i * w, yt - 0.2, zt], [-hw + (i + 1) * w, yt - 0.2, zt], [-hw + (i + 1) * w, yt - 0.1, zt], [-hw + i * w, yt - 0.1, zt], i % 2 ? YELLOW : BLUE, [0, 0, 1]);
    }
    // blue flashers in the grille, and the light bar on the roof over the front seats
    {
        const y = endsAt(s, 0) + (deckAt(s, 0) - endsAt(s, 0)) * 0.45;
        for (const sx of [1, -1]) b.box(Math.min(sx * 0.32, sx * 0.5), Math.max(sx * 0.32, sx * 0.5), y, y + 0.05, z(0) - 0.012, z(0) + 0.02, LENS);
        const top = s.cabin.top[1] + 0.03, zb = z(s.cabin.top[0] - 0.15), hw = s.width / 2 - s.cabin.inset - 0.05;
        // feet on the roof rails, the black base, blue lenses with white ends (the alley lights)
        for (const sx of [1, -1]) b.box(sx * (hw - 0.04) - 0.03, sx * (hw - 0.04) + 0.03, top - 0.03, top + 0.03, zb - 0.1, zb + 0.1, BASE);
        b.box(-hw, hw, top + 0.03, top + 0.07, zb - 0.16, zb + 0.16, BASE);
        b.box(-hw + 0.12, hw - 0.12, top + 0.07, top + 0.17, zb - 0.14, zb + 0.14, LENS);
        for (const sx of [1, -1]) b.box(Math.min(sx * (hw - 0.12), sx * hw), Math.max(sx * (hw - 0.12), sx * hw), top + 0.07, top + 0.17, zb - 0.14, zb + 0.14, WHITE_LENS);
        b.box(-0.08, 0.08, top + 0.07, top + 0.175, zb - 0.145, zb + 0.145, BASE as Surface);
    }
    b.into = 'both';
    return { len: L, width: s.width, height: s.cabin.top[1] + 0.2, axles: [z(s.axles[0]), z(s.axles[1])], wheelR: s.wheel.r, headlamp: [s.width * 0.34, s.deck[1]![1] - 0.12, -L / 2] };
}

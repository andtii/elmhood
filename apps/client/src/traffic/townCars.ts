// The town's own cars, one of each: Hajen, Andtii and Bob, that drive in the middle of Älmhult and nowhere else
// (packages/traffic townCars.ts has their ids and where they drive). Among the rare cars (rare.ts). All three have the title screen's
// town painted on them (livery.ts), so one tells them apart by their shapes and plates.
import { Color } from 'three';
import { TOWN_KIND, carLength } from '@elmhood/traffic';
import { HEAD, LEFT_LAMP, PAINT, RIGHT_LAMP, TAIL, surface, type VehicleBuilder } from '../vehicles/builder.ts';
import type { CarSpec } from '../vehicles/carBody.ts';
import { band } from '../vehicles/trim.ts';
import { axles } from './models.ts';
import { on, plateCut } from './livery.ts';
import type { RareCar } from './rare.ts';

const LEN = carLength(TOWN_KIND);
/** Their paint is the picture. */
const WHITE = new Color('#ffffff');
const LIGHT = surface('#e6f2fb', 0.1, 0.1, HEAD), RED = surface('#a01512', 0.12, 0, TAIL), DARK = surface('#121417', 0.35, 0.1), PLASTIC = surface('#25272a', 0.75), BRIGHT = surface('#b9bec2', 0.25, 0.8);
const BODY = surface('#ffffff', 0.3, 0.2, PAINT);
const AMBER = (side: 1 | -1) => surface('#d07a26', 0.2, 0, side < 0 ? LEFT_LAMP : RIGHT_LAMP);

/** Where in the picture a point of such a car is, on a face that looks towards `out`; `hangs`: of a mirror. */
function drawnOn(s: CarSpec): NonNullable<RareCar['livery']> {
    const foot = s.sill, top = Math.max(...s.deck.map(([, y]) => y));
    return ([x, y, z], out, hangs) => {
        const d = z + s.len / 2;
        if (hangs) return on('red', 0.5, 0.5);
        if (Math.abs(out[0]) > 0.9) return on(out[0] > 0 ? 'right' : 'left', out[0] > 0 ? 1 - d / s.len : d / s.len, (y - foot) / (top - foot));
        if (out[2] < -0.9) return on('nose', 0.5 - x / s.width, (y - 0.25) / 0.45);
        if (out[2] > 0.9) return on('tail', 0.5 + x / s.width, (y - 0.32) / 0.82);
        if (d < s.cabin.foot + 0.2) return on('bonnet', 0.5 - x / 1.75, (d - 0.02) / s.cabin.foot);
        return on('sky', 0.5, 0.5);
    };
}

const hajen: CarSpec = { // an electric family car, round over the back, a dark glass roof
    len: LEN, width: 1.92, sill: 0.2, axles: axles(LEN), wheel: { r: 0.36, w: 0.25, rim: 0.28, spokes: 5 }, darkRoof: true, plate: plateCut(0),
    deck: [[0, 0.62], [0.08, 0.75], [0.35, 0.86], [1.05, 1.0], [3.5, 1.09], [4.25, 1.15], [4.6, 1.12], [4.7, 1.02]],
    cabin: { foot: 0.95, front: [1.8, 1.52], top: [2.4, 1.61], rear: [3.45, 1.5], end: 4.42, inset: 0.25 },
    panes: [[1.38, 2.38], [2.45, 3.3], [3.36, 3.9]], doors: [1.18, 2.41, 3.38], handles: [2.18, 3.12], face: { lamp: [0.68, 0.66], back: 0.285 },
};
const andtii: CarSpec = { // a low, wide coupé on high wheels, and no rear window at all
    len: LEN, width: 1.98, sill: 0.22, axles: axles(LEN), wheel: { r: 0.375, w: 0.26, rim: 0.3, spokes: 5 }, darkRoof: true, blind: true, plate: plateCut(1),
    deck: [[0, 0.6], [0.07, 0.74], [0.3, 0.85], [1.2, 0.97], [3.4, 1.05], [4.2, 1.15], [4.6, 1.17], [4.7, 1.06]],
    cabin: { foot: 1.1, front: [2.0, 1.43], top: [2.6, 1.51], rear: [3.7, 1.42], end: 4.52, inset: 0.27 },
    panes: [[1.55, 2.5], [2.57, 3.45], [3.51, 3.95]], doors: [1.35, 2.53, 3.45], handles: [2.3, 3.2], face: { lamp: [0.7, 0.66], plate: 0.36, back: 0.335 },
};
const bob: CarSpec = { // a long, square estate with rails and lamps all the way up its corners
    len: LEN, width: 1.84, sill: 0.19, axles: axles(LEN), wheel: { r: 0.33, w: 0.21, rim: 0.225, spokes: 7 }, rails: true, tallLamps: true, plate: plateCut(2),
    deck: [[0, 0.68], [0.06, 0.8], [0.25, 0.87], [1.3, 0.96], [4.3, 1.0], [4.7, 0.99]],
    cabin: { foot: 1.25, front: [2.0, 1.4], top: [2.6, 1.47], rear: [4.42, 1.43], end: 4.65, inset: 0.19 },
    panes: [[1.65, 2.52], [2.6, 3.42], [3.5, 4.34]], doors: [1.45, 2.56, 3.46], handles: [2.32, 3.22], face: { lamp: [0.62, 0.66], plate: 0.34, back: 0.38 },
};

/** Each with its number in the order of their ids. */
export const TOWN: readonly RareCar[] = [
    {
        id: 'hajen', name: 'Hajen', kind: TOWN_KIND, sound: 'whine', paint: WHITE, exhaust: false, livery: drawnOn(hajen),
        spec: hajen,
        more(b, s) {
            // a line of light from side to side at both ends, the lamps low in the corners
            band(b, s, false, { y: [0.6, 0.622], out: 0.012, to: 0.3 }, LIGHT);
            band(b, s, false, { y: [0.42, 0.52], out: 0.008, x: [0.5, 0.74] }, DARK);
            band(b, s, false, { y: [0.45, 0.495], out: 0.014, x: [0.54, 0.7] }, LIGHT);
            band(b, s, false, { y: [0.425, 0.442], out: 0.014, x: [0.54, 0.72] }, AMBER);
            band(b, s, false, { y: [0.25, 0.31], out: 0.02, to: 0.3 }, PLASTIC);
            band(b, s, true, { y: [0.945, 0.98], out: 0.014, to: 0.3 }, RED);
            band(b, s, true, { y: [0.918, 0.934], out: 0.012, x: [0.6, 0.8] }, AMBER);
            band(b, s, true, { y: [0.27, 0.4], out: 0.02, to: 0.3 }, PLASTIC);
        },
    },
    {
        id: 'andtii', name: 'Andtii', kind: TOWN_KIND, sound: 'whine', paint: WHITE, exhaust: false, livery: drawnOn(andtii),
        spec: andtii,
        more(b, s, z) {
            // two thin blades of light on either side in front, one line right across behind
            for (const y of [0.635, 0.575]) band(b, s, false, { y: [y, y + 0.024], out: 0.014, x: [0.42, 0.78] }, LIGHT);
            band(b, s, false, { y: [0.54, 0.556], out: 0.012, x: [0.5, 0.78] }, AMBER);
            band(b, s, false, { y: [0.25, 0.34], out: 0.02, to: 0.36 }, PLASTIC);
            band(b, s, false, { y: [0.36, 0.5], out: 0.006, x: [0, 0.42] }, DARK);
            band(b, s, true, { y: [0.965, 1.0], out: 0.016, to: 0.42 }, RED);
            band(b, s, true, { y: [0.935, 0.952], out: 0.012, x: [0.56, 0.82] }, AMBER);
            band(b, s, true, { y: [0.3, 0.48], out: 0.02, to: 0.34 }, PLASTIC);
            // the black sills
            for (const sx of [1, -1]) b.box(Math.min(sx * 0.95, sx * 1.0), Math.max(sx * 0.95, sx * 1.0), 0.2, 0.29, z(1.35), z(3.4), PLASTIC, true);
        },
    },
    {
        id: 'bob', name: 'Bob', kind: TOWN_KIND, sound: 'putter', paint: WHITE, exhaust: true, livery: drawnOn(bob),
        spec: bob,
        more(b, s, z) {
            // square lamps on either side of a square grille; no badge on it
            band(b, s, false, { y: [0.605, 0.71], out: 0.012, x: [0.45, 0.73] }, LIGHT);
            band(b, s, false, { y: [0.605, 0.71], out: 0.01, x: [0.735, 0.79] }, AMBER);
            band(b, s, false, { y: [0.565, 0.74], out: 0.012, x: [0, 0.33] }, BRIGHT);
            band(b, s, false, { y: [0.58, 0.725], out: 0.018, x: [0, 0.31] }, DARK);
            for (const y of [0.61, 0.645, 0.68]) band(b, s, false, { y: [y, y + 0.008], out: 0.022, x: [0, 0.31] }, BRIGHT);
            // dark bumpers, a strip along the doors, the shoulder under the windows
            for (const t of [false, true]) band(b, s, t, { y: [0.4, 0.47], out: 0.03, to: 0.36 }, PLASTIC);
            band(b, s, true, { y: [0.66, 0.92], out: 0.012, x: [0.68, 0.8] }, RED);
            band(b, s, true, { y: [0.58, 0.65], out: 0.012, x: [0.68, 0.8] }, AMBER);
            for (const sx of [1, -1]) {
                b.box(Math.min(sx * 0.9, sx * 0.935), Math.max(sx * 0.9, sx * 0.935), 0.3, 0.35, z(1.3), z(3.45), PLASTIC, true);
                b.quad([sx * 0.922, 0.8, z(1.0)], [sx * 0.922, 0.83, z(4.45)], [sx * 0.94, 0.865, z(4.45)], [sx * 0.94, 0.835, z(1.0)], BODY, [sx, -0.3, 0]);
                b.quad([sx * 0.94, 0.835, z(1.0)], [sx * 0.94, 0.865, z(4.45)], [sx * 0.9, 0.9, z(4.45)], [sx * 0.9, 0.87, z(1.0)], BODY, [sx, 1, 0]);
            }
        },
    },
];

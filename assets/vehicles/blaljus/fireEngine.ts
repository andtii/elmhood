// Swedish fire engines of no make in particular: a lorry with a flat-fronted crew cab in the style of
// the Scania fire trucks Swedish rescue services drive, red, with a yellow-and-red chequered
// (battenburg) band along the sides, red-and-yellow chevrons at the back, blue lights, aluminium
// roller shutters over the lockers, and on the roof a ladder and the hose reel at the back. Two kinds:
// the släckbil (water tender, crew cab) and the höjdfordon (turntable ladder, a day cab).
// Vehicle frame: -z forward (front at z = -len/2), x to the right, y up from the road.
import type { V3 } from '@elmhood/town-kit';
import {
    GLASS, HEAD, LEFT_LAMP, PAINT, PLATE, RIGHT_LAMP, TAIL, VehicleBuilder, surface, type Surface,
} from '../../../apps/client/src/vehicles/builder.ts';
import { endWord, sideWord } from './letters.ts';

export type EngineSpec = {
    len: number;
    /** the cab: a crew cab for six, or a short one for two */
    crew: boolean;
    /** front and rear axle z */
    axles: [number, number];
    /** a turntable ladder on the roof instead of lockers to the roof */
    ladder: boolean;
};

export const TENDER: EngineSpec = { len: 8.6, crew: true, axles: [-2.85, 1.65], ladder: false };
export const LADDER: EngineSpec = { len: 10.2, crew: false, axles: [-3.75, 1.55], ladder: true };

/** The paint (PAINT: the colour comes with each vehicle, fleet.push) and everything else. */
const RED = surface('#ffffff', 0.32, 0.15, PAINT);
const WINDSCREEN = surface('#10171b', 0.06, 0, GLASS);
const DARK = surface('#1c1e20', 0.7), UNDER = surface('#0f1011', 0.95), BLACK = surface('#141516', 0.5);
const GRILLE = surface('#16181a', 0.45, 0.4), SLAT = surface('#4a4f53', 0.4, 0.6);
const ALU = surface('#c3c7ca', 0.35, 0.75), ALU_DARK = surface('#8d9296', 0.45, 0.6), CHROME = surface('#d3d8db', 0.15, 0.9);
const WHITE = surface('#f1f1ec', 0.5), YELLOW = surface('#f6d10a', 0.45), REFLECT_RED = surface('#c4161c', 0.45);
const BLUE = surface('#2a62ff', 0.12, 0.1), BLUE_DIM = surface('#0d2a8a', 0.3);
const HEADLAMP = surface('#e8ecec', 0.15, 0.2, HEAD), TAILLAMP = surface('#7d1512', 0.2, 0, TAIL);
const AMBER = [surface('#d07a26', 0.2, 0, LEFT_LAMP), surface('#d07a26', 0.2, 0, RIGHT_LAMP)] as const;
const WHITE_PLATE = surface('#eef0ee', 0.5, 0, PLATE);
const HOSE = surface('#c8352b', 0.7), REEL = surface('#3a3d40', 0.5, 0.4);

export type EngineModel = { len: number; width: number; height: number; axles: [number, number]; wheelR: number; headlamp: V3 };

const both = (f: (sx: 1 | -1) => void) => { f(1); f(-1); };

/** Builds one fire engine into b. */
export function fireEngine(b: VehicleBuilder, s: EngineSpec): EngineModel {
    const L = s.len, W = 2.55, hx = W / 2, f = -L / 2, back = L / 2;
    const [af, ar] = s.axles, r = 0.52, R = r + 0.07;
    const cabLen = s.crew ? 2.95 : 2.15, cabEnd = f + cabLen;
    const cabLow = 0.62, roof = s.crew ? 3.08 : 2.98;
    const bodyLow = 0.78, bodyTop = s.ladder ? 2.35 : 3.12;

    // ---- the chassis: frame rails, fuel tank, the cab's steps, mudguards
    b.into = 'both';
    b.box(-0.45, 0.45, 0.55, 0.85, f + 0.3, back - 0.2, UNDER, true);
    both((sx) => {
        const x = sx * (hx - 0.15);
        // the fuel tank and the battery box between the axles, and the bar along the side under the lockers
        b.box(Math.min(x, sx * 0.55), Math.max(x, sx * 0.55), 0.45, 0.78, af + R + 0.25, af + R + 1.0, sx > 0 ? ALU : DARK, true);
    });
    // the bumper, and the step up into the cab
    b.box(-hx + 0.02, hx - 0.02, 0.38, 0.72, f - 0.08, f + 0.15, DARK, true);
    b.box(-hx + 0.25, hx - 0.25, 0.38, 0.45, f - 0.1, f - 0.07, ALU_DARK);
    for (const x of [-0.95, 0.95]) b.box(x - 0.12, x + 0.12, 0.5, 0.62, f - 0.1, f - 0.075, BLUE);

    // ---- the cab
    // the lower part with the arch over the front wheel
    b.hull(hx, cabLow, 1.95, f + 0.12, cabEnd, RED, [af], r, R, 0.3, UNDER);
    // the front face: grille, lamps, a slight lean back up to the windscreen
    const fz = (y: number) => f + 0.12 + (y - cabLow) * 0.04;
    b.quad([-hx, cabLow, fz(cabLow)], [hx, cabLow, fz(cabLow)], [hx, 1.95, fz(1.95)], [-hx, 1.95, fz(1.95)], RED, [0, 0.04, -1]);
    b.quad([-hx, cabLow, f + 0.12], [hx, cabLow, f + 0.12], [hx, cabLow, f + 0.15], [-hx, cabLow, f + 0.15], UNDER, [0, -1, 0]);
    const front = (x0: number, x1: number, y0: number, y1: number, sf: Surface, out = 0.012) =>
        b.quad([x0, y0, fz(y0) - out], [x1, y0, fz(y0) - out], [x1, y1, fz(y1) - out], [x0, y1, fz(y1) - out], sf, [0, 0.04, -1]);
    front(-0.92, 0.92, 1.0, 1.72, GRILLE);
    for (let y = 1.08; y < 1.7; y += 0.11) front(-0.88, 0.88, y, y + 0.035, SLAT, 0.02);
    front(-0.2, 0.2, 1.76, 1.86, CHROME, 0.02);
    both((sx) => {
        front(Math.min(sx * 0.98, sx * 1.22), Math.max(sx * 0.98, sx * 1.22), 0.82, 1.02, HEADLAMP, 0.02);
        front(Math.min(sx * 0.98, sx * 1.22), Math.max(sx * 0.98, sx * 1.22), 1.04, 1.1, AMBER[sx < 0 ? 0 : 1], 0.02);
        // blue flashers in the grille's corners
        front(Math.min(sx * 0.7, sx * 0.88), Math.max(sx * 0.7, sx * 0.88), 1.0, 1.08, BLUE, 0.03);
    });
    // the windscreen, raked, its frame, the visor and the sign over it
    const ws = (y: number) => fz(1.95) + (y - 1.95) * 0.17;
    b.quad([-hx, 1.95, fz(1.95)], [hx, 1.95, fz(1.95)], [hx, 2.02, ws(2.02)], [-hx, 2.02, ws(2.02)], DARK, [0, 0.2, -1]);
    b.glazed(f + 0.9, 2.35, 0.62, () => b.quad([-hx + 0.08, 2.02, ws(2.02)], [hx - 0.08, 2.02, ws(2.02)], [hx - 0.08, 2.75, ws(2.75)], [-hx + 0.08, 2.75, ws(2.75)], WINDSCREEN, [0, 0.17, -1]));
    both((sx) => b.quad([sx * (hx - 0.08), 2.02, ws(2.02)], [sx * hx, 2.02, ws(2.02)], [sx * hx, 2.75, ws(2.75)], [sx * (hx - 0.08), 2.75, ws(2.75)], RED, [0, 0.17, -1]));
    b.quad([-hx, 2.75, ws(2.75)], [hx, 2.75, ws(2.75)], [hx, roof, ws(roof)], [-hx, roof, ws(roof)], RED, [0, 0.17, -1]);
    endWord(b, WHITE, 'RÄDDNINGSTJÄNST', false, ws(2.84) - 0.012, 2.83, 0.14);
    // the roof, the cab's sides above the waist with the windows, its back
    b.quad([-hx, roof, ws(roof)], [hx, roof, ws(roof)], [hx, roof, cabEnd], [-hx, roof, cabEnd], RED, [0, 1, 0]);
    b.quad([-hx, 1.95, cabEnd], [hx, 1.95, cabEnd], [hx, roof, cabEnd], [-hx, roof, cabEnd], RED, [0, 0, 1]);
    const panes: [number, number][] = s.crew ? [[f + 0.35, f + 1.2], [f + 1.45, f + 2.3], [f + 2.42, f + 2.78]] : [[f + 0.35, f + 1.3], [f + 1.5, f + 1.95]];
    both((sx) => {
        const x = sx * hx, out: V3 = [sx, 0, 0];
        const side = (z0: number, z1: number, y0: number, y1: number, sf: Surface, o = 0) =>
            b.quad([x + sx * o, y0, z0], [x + sx * o, y0, z1], [x + sx * o, y1, z1], [x + sx * o, y1, z0], sf, out);
        const zs = [ws(1.95), ...panes.flat(), cabEnd];
        // the wall round the windows: below them, above them, and the pillars between
        side(ws(1.95), cabEnd, 1.95, 2.05, RED);
        side(ws(roof), cabEnd, 2.72, roof, RED);
        for (let i = 0; i + 1 < zs.length; i += 2) side(zs[i]!, zs[i + 1]!, 2.05, 2.72, RED);
        b.glazed(f + 0.9, 2.35, 0.62, () => { for (const [z0, z1] of panes) side(z0, z1, 2.05, 2.72, WINDSCREEN, 0.004); });
        // the slanted strip where the side meets the windscreen
        b.quad([x, 1.95, fz(1.95)], [x, 1.95, ws(1.95)], [x, roof, ws(roof)], [x, roof, ws(roof)], RED, out);
        // door seams and handles; the steps below the doors
        const doors = s.crew ? [f + 0.25, f + 1.33, f + 1.38, f + 2.85] : [f + 0.25, f + 1.4];
        for (const z of doors) side(z, z + 0.012, 0.75, 2.72, DARK, 0.004);
        for (const z of s.crew ? [f + 1.2, f + 2.7] : [f + 1.28]) side(z - 0.18, z, 1.72, 1.77, BLACK, 0.01);
        for (const [y, zz] of [[0.25, f + 0.55], [0.5, f + 0.6]] as const) b.box(Math.min(x, x - sx * 0.35), Math.max(x, x - sx * 0.35), y, y + 0.05, zz - 0.25, zz + 0.25, ALU_DARK);
        if (s.crew) b.box(Math.min(x, x - sx * 0.3), Math.max(x, x - sx * 0.3), 0.42, 0.47, f + 1.6, f + 2.3, ALU_DARK);
        // the yellow-and-red check on the doors, and the word over it
        battenburg(b, sx, x, f + 0.3, cabEnd - 0.1, 1.05, [af], R);
        sideWord(b, WHITE, '112', sx, hx + 0.008, f + 0.82, 1.52, 0.2);
        // the mirrors: arms forward from the door pillar, tall glasses
        const zm = f + 0.32, xm = x + sx * 0.32;
        b.box(Math.min(x, xm), Math.max(x, xm), 2.55, 2.58, zm - 0.02, zm + 0.02, BLACK);
        b.box(Math.min(x, xm), Math.max(x, xm), 1.98, 2.01, zm - 0.02, zm + 0.02, BLACK);
        b.box(Math.min(xm, xm + sx * 0.06), Math.max(xm, xm + sx * 0.06), 1.88, 2.62, zm - 0.03, zm + 0.12, BLACK);
        b.quad([xm, 1.9, zm + 0.121], [xm + sx * 0.06, 1.9, zm + 0.121], [xm + sx * 0.06, 2.6, zm + 0.121], [xm, 2.6, zm + 0.121], CHROME, [0, 0, 1]);
    });
    // the light bar across the front of the roof: blue lenses, a black base, the horns' grille
    b.box(-1.05, 1.05, roof, roof + 0.06, ws(roof) + 0.1, ws(roof) + 0.42, BLACK);
    b.box(-1.0, 1.0, roof + 0.06, roof + 0.2, ws(roof) + 0.12, ws(roof) + 0.4, BLUE);
    b.box(-0.22, 0.22, roof + 0.06, roof + 0.21, ws(roof) + 0.11, ws(roof) + 0.41, BLACK);
    // and blue lamps at the back of the cab roof, the work lights
    both((sx) => b.box(Math.min(sx * 1.0, sx * 1.2), Math.max(sx * 1.0, sx * 1.2), roof, roof + 0.14, cabEnd - 0.3, cabEnd - 0.08, BLUE));
    // a plate, front
    b.sheet([[0.26, 0.48, f - 0.105], [-0.26, 0.48, f - 0.105], [-0.26, 0.59, f - 0.105], [0.26, 0.59, f - 0.105]], WHITE_PLATE, [0, 0, -1]);

    // ---- the body
    const z0 = cabEnd + 0.12;
    b.hull(hx - 0.02, bodyLow, bodyTop, z0, back, RED, [ar], r, R, 0.32, UNDER);
    b.quad([-hx, bodyLow, z0], [hx, bodyLow, z0], [hx, bodyLow, back], [-hx, bodyLow, back], UNDER, [0, -1, 0]);
    // the lockers: roller shutters between red pillars, the check along the bottom
    const lockLow = 1.22, lockTop = bodyTop - 0.14;
    const bays: [number, number, number][] = [];   // z0, z1, bottom
    const archFront = ar - R - 0.06, archBack = ar + R + 0.06;
    {
        const n = Math.max(1, Math.round((archFront - z0 - 0.15) / 1.4)), w = (archFront - z0 - 0.15) / n;
        for (let i = 0; i < n; i++) bays.push([z0 + 0.1 + i * w + 0.05, z0 + 0.1 + (i + 1) * w - 0.05, lockLow]);
        bays.push([archFront + 0.05, archBack - 0.05, r + R + 0.12]);
        const m = Math.max(1, Math.round((back - archBack - 0.15) / 1.4)), v = (back - archBack - 0.15) / m;
        for (let i = 0; i < m; i++) bays.push([archBack + 0.05 + i * v, archBack + (i + 1) * v - 0.05, lockLow]);
    }
    both((sx) => {
        const x = sx * (hx - 0.02);
        for (const [a, e, lo] of bays) shutter(b, sx, x, a, e, lo, lockTop);
        battenburg(b, sx, x, z0 + 0.05, back - 0.05, bodyLow + 0.05, [ar], R);
        // the rubbing strip and the top's aluminium edge
        b.box(Math.min(x, x + sx * 0.04), Math.max(x, x + sx * 0.04), bodyTop - 0.06, bodyTop, z0, back, ALU);
        // marker lamps along the top edge
        for (let z = z0 + 0.5; z < back - 0.2; z += 1.6) b.box(Math.min(x, x + sx * 0.03), Math.max(x, x + sx * 0.03), bodyTop - 0.1, bodyTop - 0.06, z, z + 0.08, AMBER[sx < 0 ? 0 : 1]);
        if (!s.ladder) sideWord(b, WHITE, 'RÄDDNINGSTJÄNST', sx, hx - 0.0, (z0 + back) / 2, lockTop + 0.015, 0.1);
    });
    // the back: a shutter in the middle, the chevrons under it, lamps, a ladder up the right side
    {
        const z = back, out: V3 = [0, 0, 1];
        shutterBack(b, z, -0.75, 0.75, lockLow, lockTop);
        chevrons(b, z + 0.006, -hx + 0.02, hx - 0.02, bodyLow + 0.04, lockLow - 0.06);
        both((sx) => {
            const xa = sx * (hx - 0.32), xb = sx * (hx - 0.06);
            b.quad([Math.min(xa, xb), 1.3, z + 0.01], [Math.max(xa, xb), 1.3, z + 0.01], [Math.max(xa, xb), 1.62, z + 0.01], [Math.min(xa, xb), 1.62, z + 0.01], TAILLAMP, out);
            b.quad([Math.min(xa, xb), 1.64, z + 0.01], [Math.max(xa, xb), 1.64, z + 0.01], [Math.max(xa, xb), 1.74, z + 0.01], [Math.min(xa, xb), 1.74, z + 0.01], AMBER[sx < 0 ? 0 : 1], out);
            b.box(Math.min(xa, xb), Math.max(xa, xb), bodyTop - 0.3, bodyTop - 0.08, z, z + 0.1, BLUE);
        });
        b.sheet([[-0.26, bodyLow + 0.3, z + 0.012], [0.26, bodyLow + 0.3, z + 0.012], [0.26, bodyLow + 0.41, z + 0.012], [-0.26, bodyLow + 0.41, z + 0.012]], WHITE_PLATE, out);
        if (!s.ladder) {
            // the ladder up to the roof, on the right
            for (const x of [0.88, 1.18]) b.box(x - 0.025, x + 0.025, lockLow, bodyTop + 0.5, z + 0.04, z + 0.09, ALU);
            for (let y = lockLow + 0.25; y < bodyTop + 0.4; y += 0.3) b.box(0.88, 1.18, y, y + 0.03, z + 0.05, z + 0.08, ALU);
        }
    }

    if (!s.ladder) {
        // on the roof: rails round the edge, the ladder in its rack, the hose reel at the back
        b.quad([-hx, bodyTop, z0], [hx, bodyTop, z0], [hx, bodyTop, back], [-hx, bodyTop, back], ALU_DARK, [0, 1, 0]);
        both((sx) => {
            for (const z of [z0 + 0.1, (z0 + back) / 2, back - 0.1]) b.box(sx * (hx - 0.06) - 0.02, sx * (hx - 0.06) + 0.02, bodyTop, bodyTop + 0.3, z - 0.02, z + 0.02, ALU);
            b.box(sx * (hx - 0.06) - 0.025, sx * (hx - 0.06) + 0.025, bodyTop + 0.28, bodyTop + 0.32, z0 + 0.1, back - 0.1, ALU);
        });
        roofLadder(b, -0.55, bodyTop + 0.1, z0 - 0.4, back - 0.6, 0.5);
        // the hose reel lying across the back, red hose round a dark drum
        const zc = back - 0.55, yc = bodyTop + 0.42, rr = 0.36;
        for (let i = 0; i < 12; i++) {
            const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
            const P = (x: number, a: number, q: number): V3 => [x, yc + Math.sin(a) * q, zc + Math.cos(a) * q];
            b.quad(P(-0.7, a0, rr), P(0.7, a0, rr), P(0.7, a1, rr), P(-0.7, a1, rr), HOSE, [0, Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2)]);
            for (const x of [-0.72, 0.72]) b.tri([x, yc, zc], P(x, a0, rr + 0.06), P(x, a1, rr + 0.06), REEL, [Math.sign(x), 0, 0]);
        }
        both((sx) => b.box(sx * 0.72 - 0.03, sx * 0.72 + 0.03, bodyTop, yc, zc - 0.05, zc + 0.05, REEL));
    } else {
        turntableLadder(b, hx, bodyTop, z0, back, f, roof);
    }

    // ---- the wheels: single in front (steered), twins behind
    both((sx) => {
        b.wheel(sx * (hx - 0.035 - 0.16), af, { r, w: 0.32, rim: r * 0.6, spokes: 0, lorry: 'out' }, true);
        b.wheel(sx * (hx - 0.035 - 0.31), ar, { r, w: 0.62, rim: r * 0.6, spokes: 0, lorry: 'in' }, false);
    });
    b.into = 'both';
    return { len: L, width: W, height: s.ladder ? roof + 0.3 : bodyTop + 0.8, axles: s.axles, wheelR: r, headlamp: [1.1, 0.92, f] };
}

/** A roller shutter on a side: aluminium slats, a dark bar at the bottom with its handle. */
function shutter(b: VehicleBuilder, sx: number, x: number, z0: number, z1: number, y0: number, y1: number) {
    const out: V3 = [sx, 0, 0], xo = x + sx * 0.012;
    const face = (za: number, zb: number, ya: number, yb: number, s: Surface, o = 0) =>
        b.quad([xo + sx * o, ya, za], [xo + sx * o, ya, zb], [xo + sx * o, yb, zb], [xo + sx * o, yb, za], s, out);
    face(z0, z1, y0, y1, ALU);
    const was = b.into;
    b.into = 'near';
    for (let y = y0 + 0.2; y < y1 - 0.02; y += 0.065) face(z0, z1, y, y + 0.012, ALU_DARK, 0.003);
    b.into = was;
    face(z0, z1, y0, y0 + 0.12, ALU_DARK, 0.006);
    face((z0 + z1) / 2 - 0.2, (z0 + z1) / 2 + 0.2, y0 + 0.03, y0 + 0.08, BLACK, 0.012);
}

function shutterBack(b: VehicleBuilder, z: number, x0: number, x1: number, y0: number, y1: number) {
    const out: V3 = [0, 0, 1], zo = z + 0.012;
    const face = (xa: number, xb: number, ya: number, yb: number, s: Surface, o = 0) =>
        b.quad([xa, ya, zo + o], [xb, ya, zo + o], [xb, yb, zo + o], [xa, yb, zo + o], s, out);
    face(x0, x1, y0, y1, ALU);
    const was = b.into;
    b.into = 'near';
    for (let y = y0 + 0.2; y < y1 - 0.02; y += 0.065) face(x0, x1, y, y + 0.012, ALU_DARK, 0.003);
    b.into = was;
    face(x0, x1, y0, y0 + 0.12, ALU_DARK, 0.006);
}

/** Two rows of yellow and red squares along a side from z0 to z1, its foot at y, broken over the arches. */
function battenburg(b: VehicleBuilder, sx: number, x: number, z0: number, z1: number, y: number, axles: number[], R: number) {
    const sq = 0.2, n = Math.floor((z1 - z0) / sq), out: V3 = [sx, 0, 0], xo = x + sx * 0.008;
    for (let i = 0; i < n; i++) {
        const za = z0 + i * sq, zb = za + sq;
        for (let row = 0; row < 2; row++) {
            const ya = y + row * sq, yb = ya + sq;
            if (axles.some((a) => zb > a - R - 0.04 && za < a + R + 0.04) && ya < 0.52 + R + 0.06) continue;
            b.quad([xo, ya, za], [xo, ya, zb], [xo, yb, zb], [xo, yb, za], (i + row) % 2 ? YELLOW : REFLECT_RED, out);
        }
    }
}

/** Red and yellow stripes slanting down to the middle across the back (the Swedish rescue chevrons). */
function chevrons(b: VehicleBuilder, z: number, x0: number, x1: number, y0: number, y1: number) {
    const out: V3 = [0, 0, 1], h = y1 - y0, w = 0.16;
    let k = 0;
    for (let x = x0 - h; x < x1; x += w, k++) {
        // a stripe from (x, y0) up to (x + h, y1) on the right half, mirrored on the left
        const s = k % 2 ? YELLOW : REFLECT_RED;
        for (const m of [1, -1]) {
            const clip = (v: number) => Math.max(0, Math.min(x1, v));
            const xa0 = clip(x), xa1 = clip(x + w), xb0 = clip(x + h), xb1 = clip(x + h + w);
            if (xa1 - xa0 < 1e-3 && xb1 - xb0 < 1e-3) continue;
            b.quad([m * xa0, y0, z], [m * xa1, y0, z], [m * xb1, y1, z], [m * xb0, y1, z], s, out);
        }
    }
}

/** An aluminium ladder lying on its rack: two stiles and rungs. */
function roofLadder(b: VehicleBuilder, x: number, y: number, z0: number, z1: number, w: number) {
    for (const e of [0, w]) b.box(x + e - 0.025, x + e + 0.025, y, y + 0.07, z0, z1, ALU);
    for (let z = z0 + 0.15; z < z1; z += 0.28) b.box(x, x + w, y + 0.02, y + 0.05, z, z + 0.03, ALU);
    for (const z of [z0 + 0.6, z1 - 0.6]) b.box(x - 0.08, x + w + 0.08, y - 0.1, y, z - 0.04, z + 0.04, BLACK);
}

/** The turntable ladder: the turntable at the back, the ladder's three sections bedded forward over the cab, the cage at its tip. */
function turntableLadder(b: VehicleBuilder, hx: number, top: number, z0: number, back: number, f: number, roof: number) {
    b.quad([-hx, top, z0], [hx, top, z0], [hx, top, back], [-hx, top, back], ALU_DARK, [0, 1, 0]);
    // the turntable and the operator's stand
    const zt = back - 1.5;
    for (let i = 0; i < 16; i++) {
        const a0 = (i / 16) * Math.PI * 2, a1 = ((i + 1) / 16) * Math.PI * 2, q = 1.0;
        b.quad([Math.cos(a0) * q, top, zt + Math.sin(a0) * q], [Math.cos(a1) * q, top, zt + Math.sin(a1) * q], [Math.cos(a1) * q, top + 0.35, zt + Math.sin(a1) * q], [Math.cos(a0) * q, top + 0.35, zt + Math.sin(a0) * q], RED, [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)]);
        b.tri([0, top + 0.35, zt], [Math.cos(a0) * q, top + 0.35, zt + Math.sin(a0) * q], [Math.cos(a1) * q, top + 0.35, zt + Math.sin(a1) * q], RED, [0, 1, 0]);
    }
    b.box(0.55, 1.0, top + 0.35, top + 1.3, zt + 0.2, zt + 0.7, BLACK);
    b.box(-0.6, 0.6, top + 0.35, top + 1.05, zt - 0.35, zt + 0.35, RED);
    // the ladder: from the turntable's pivot forward and a little down onto its rest over the cab
    const ya = top + 1.1, za = zt, zb = f - 0.7, yb = roof + 0.32;
    const yAt = (z: number) => ya + ((yb - ya) * (z - za)) / (zb - za);
    for (const [k, w, h] of [[0, 0.56, 0.5], [1, 0.48, 0.42], [2, 0.4, 0.34]] as const) {
        const zs = za - k * 0.6, ze = zb + (2 - k) * 0.0 - k * 0.15;
        for (const sx of [-1, 1]) {
            const x = sx * w, xi = x - sx * 0.05;
            // the bottom chord and the handrail chord, with uprights between
            b.quad([xi, yAt(zs) + k * 0.05, zs], [xi, yAt(ze) + k * 0.05, ze], [x, yAt(ze) + k * 0.05 + 0.08, ze], [x, yAt(zs) + k * 0.05 + 0.08, zs], ALU, [sx, 0, 0]);
            b.quad([x, yAt(zs) + k * 0.05, zs], [x, yAt(ze) + k * 0.05, ze], [x, yAt(ze) + k * 0.05 + 0.08, ze], [x, yAt(zs) + k * 0.05 + 0.08, zs], ALU, [sx, 0, 0]);
            b.quad([x, yAt(zs) + h + k * 0.05, zs], [x, yAt(ze) + h + k * 0.05, ze], [x, yAt(ze) + h + k * 0.05 + 0.05, ze], [x, yAt(zs) + h + k * 0.05 + 0.05, zs], ALU, [sx, 0, 0]);
            const was = b.into;
            b.into = 'near';
            for (let z = zs - 0.45; z > ze; z -= 0.9) b.box(Math.min(x, x - sx * 0.04), Math.max(x, x - sx * 0.04), yAt(z) + k * 0.05, yAt(z) + h + k * 0.05, z - 0.02, z + 0.02, ALU);
            b.into = was;
        }
        if (k === 2) {
            const was = b.into;
            b.into = 'near';
            for (let z = zs - 0.3; z > ze; z -= 0.3) b.box(-w, w, yAt(z) + 0.1, yAt(z) + 0.13, z - 0.02, z + 0.02, ALU);
            b.into = was;
        }
    }
    // the rest it lies on, over the cab, and the rescue cage at the tip
    b.box(-0.7, 0.7, roof, yb - 0.02, f + 0.45, f + 0.6, BLACK);
    const zc = zb - 0.15, yc = yAt(zb) - 0.1;
    b.box(-0.75, 0.75, yc, yc + 0.06, zc - 0.85, zc, ALU_DARK);
    for (const sx of [-1, 1]) b.box(sx * 0.75 - 0.025, sx * 0.75 + 0.025, yc, yc + 1.0, zc - 0.85, zc, ALU);
    b.box(-0.75, 0.75, yc + 0.95, yc + 1.0, zc - 0.87, zc - 0.82, ALU);
    b.box(-0.75, 0.75, yc + 0.45, yc + 0.5, zc - 0.87, zc - 0.82, ALU);
    // blue lamps on the cab's back corners stand clear of it; a red check band low on the lockers is drawn with the body
    b.box(-0.3, 0.3, yc + 0.1, yc + 0.8, zc - 0.84, zc - 0.82, RED);
    void BLUE_DIM;
}

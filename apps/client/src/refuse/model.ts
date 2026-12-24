// The refuse truck: 9 m, two axles, a low cab in front and a rear loader behind, in plain white and
// green. Of no make, firm or municipality in particular, and with nothing written on it.
// Truck frame: -z forward (front at z = -len/2), x to the right, y up from the road.
import type { BufferGeometry } from 'three';
import type { V3 } from '@elmhood/town-kit';
import { AXLE } from '@elmhood/buses';
import { beamGeometry } from '../sky/headlights.ts';
import { TRUCK, TRUCK_WIDTH } from '@elmhood/protocol';
import { GLASS, HEAD, LEFT_LAMP, PLATE, RIGHT_LAMP, TAIL, VehicleBuilder, archEdge, surface, type Surface } from '../vehicles/builder.ts';

export type RefuseModel = { body: BufferGeometry; beam: BufferGeometry; len: number; width: number; height: number; axles: [number, number]; wheelR: number };

const WHITE = surface('#eceeea', 0.35), GREEN = surface('#4d8450', 0.45), DEEP = surface('#3c6a41', 0.5);
const FRAME = surface('#26292b', 0.75), UNDER = surface('#141516', 0.95), RUBBER = surface('#101112', 0.65), STEEL = surface('#8f959a', 0.45, 0.5);
const PANE = surface('#10171b', 0.06, 0, GLASS), HEADLAMP = surface('#e8ecec', 0.15, 0.2, HEAD), TAILLAMP = surface('#7d1512', 0.2, 0, TAIL);
const AMBER = [surface('#e08a24', 0.2, 0, LEFT_LAMP), surface('#e08a24', 0.2, 0, RIGHT_LAMP)] as const;
const RED = surface('#b3261e', 0.4), YELLOW = surface('#e6b81e', 0.4), PLATES = surface('#eef0ee', 0.5, 0, PLATE);

/** how high it is, and how much of its length is the loader (m) */
const H = 3.25, BEHIND = 1.65;
const F = -TRUCK / 2, R = TRUCK / 2, HX = TRUCK_WIDTH / 2, WHEEL = 0.5;
export const AXLES: [number, number] = [-TRUCK * AXLE, TRUCK * AXLE];
/** where the cab ends, the body begins, and the body ends and the loader begins */
const CAB = F + 1.78, BOX = CAB + 0.16, LOAD = R - BEHIND;
const SILL = 0.42, BELT = 1.32, GLASS_TOP = 2.42, CAB_TOP = 2.78;

/** The cab's outline from the middle of its front round to its back, right side: [x, z]. */
const ROUND: V3[] = [[0, 0, F], [0.62, 0, F + 0.015], [1.0, 0, F + 0.07], [1.16, 0, F + 0.17], [HX - 0.02, 0, F + 0.36], [HX, 0, F + 0.56], [HX, 0, F + 1.42], [HX, 0, CAB]];
/** ... and up it: [share of the width, how far the front leans back, height]. */
const UP: [number, number, number][] = [[0.97, 0.03, SILL], [1, 0, SILL + 0.14], [1, 0, BELT], [0.985, 0.05, GLASS_TOP], [0.97, 0.09, CAB_TOP - 0.14], [0.9, 0.2, CAB_TOP]];

function cab(b: VehicleBuilder, far: boolean) {
    const round = far ? [0, 2, 4, 7] : ROUND.map((_, i) => i), up = far ? [0, 2, 3, 5] : UP.map((_, i) => i);
    const at = (i: number, k: number): V3 => {
        const [x, , z] = ROUND[i]!, [w, lean, y] = UP[k]!;
        return [x * w, y, z + lean * Math.max(0, 1 - (z - F) / (CAB - F))];
    };
    for (const sx of [1, -1]) {
        const m = ([x, y, z]: V3): V3 => [sx * x, y, z];
        for (let i = 0; i + 1 < round.length; i++) {
            const p = round[i]!, q = round[i + 1]!, a = ROUND[p]!, e = ROUND[q]!, out: V3 = [sx * (a[2] - e[2]) * -1, 0.05, -(e[0] - a[0])];
            for (let k = 0; k + 1 < up.length; k++) {
                const lo = up[k]!, hi = up[k + 1]!, pane = UP[lo]![2] === BELT && (far || q <= 3 || q === 6);
                const s = pane ? PANE : lo === 0 && !far ? FRAME : WHITE, draw = () => b.quad(m(at(p, lo)), m(at(q, lo)), m(at(q, hi)), m(at(p, hi)), s, out);
                if (pane) b.glazed(F + 0.95, 1.95, 0.6, draw); else draw();
            }
            const t = up[up.length - 1]!;   // the roof, in strips across
            if (sx > 0) { const u = at(p, t), v = at(q, t); b.quad([-u[0], u[1], u[2]], u, v, [-v[0], v[1], v[2]], WHITE, [0, 1, 0]); }
        }
    }
    b.quad([-HX, SILL, CAB], [HX, SILL, CAB], [HX * 0.97, CAB_TOP, CAB], [-HX * 0.97, CAB_TOP, CAB], WHITE, [0, 0, 1]);
}

/** The loader's side, from the body round to its foot: [z, y]. It bulges out over the hopper, which is open behind. */
const TAIL_LINE: [number, number][] = [[LOAD, H], [LOAD + 0.55, H - 0.02], [R - 0.42, 2.62], [R - 0.12, 2.2], [R - 0.04, 1.12], [R - 0.2, 0.62], [LOAD, 0.62]];

/** The amber lamps on its roofs, those on the right: their middles. */
export const BEACONS: readonly V3[] = [[0.72, CAB_TOP + 0.075, F + 0.81], [0.98, 2.58, R - 0.35]];
/** The hopper: half its width, its floor, its roof, and from where to where along the truck. */
export const HOPPER = { half: HX - 0.19, lo: 1.12, hi: 2.2, front: LOAD + 0.35, back: R - 0.04 };

function loader(b: VehicleBuilder, far: boolean) {
    const n = TAIL_LINE.length, mid: [number, number] = [LOAD + 0.5, 1.6], w = HX - 0.02;
    const OPEN = 3;     // the stretch that is the hopper's mouth
    for (let i = 0; i < n; i++) {
        const [z0, y0] = TAIL_LINE[i]!, [z1, y1] = TAIL_LINE[(i + 1) % n]!;
        for (const sx of [1, -1]) b.tri([sx * w, mid[1], mid[0]], [sx * w, y0, z0], [sx * w, y1, z1], GREEN, [sx, 0, 0]);
        if (i === n - 1) continue;
        const out: V3 = [0, z1 - z0, y0 - y1];
        if (i !== OPEN || far) b.quad([-w, y0, z0], [w, y0, z0], [w, y1, z1], [-w, y1, z1], i === OPEN ? UNDER : i > OPEN ? FRAME : GREEN, out);
    }
    if (far) return;
    // the mouth: posts at its sides, and the hopper's floor, back and cheeks inside it
    const [[z0, y0], [z1, y1]] = [TAIL_LINE[OPEN]!, TAIL_LINE[OPEN + 1]!] as [[number, number], [number, number]], i = w - 0.17, deep = LOAD + 0.35;
    for (const sx of [1, -1]) {
        b.quad([sx * w, y0, z0], [sx * i, y0, z0], [sx * i, y1, z1], [sx * w, y1, z1], GREEN, [0, 0, 1]);
        b.quad([sx * i, y0, z0], [sx * i, y1, z1], [sx * i, y1 + 0.1, deep], [sx * i, y0, deep], DEEP, [-sx, 0, 0]);
        // red and yellow bars down the posts
        for (let k = 0; k < 6; k++) {
            const u = k / 6, v = (k + 1) / 6, at = (t: number): [number, number] => [y0 + (y1 - y0) * t, z0 + (z1 - z0) * t + 0.006];
            const [ya, za] = at(u), [yb, zb] = at(v);
            b.quad([sx * (i + 0.02), ya, za], [sx * (w - 0.02), ya, za], [sx * (w - 0.02), yb, zb], [sx * (i + 0.02), yb, zb], k % 2 ? YELLOW : RED, [0, 0, 1]);
        }
    }
    b.quad([-i, y0, z0], [i, y0, z0], [i, y0, deep], [-i, y0, deep], UNDER, [0, -1, 0]);
    b.quad([-i, y1 + 0.1, deep], [i, y1 + 0.1, deep], [i, y0, deep], [-i, y0, deep], DEEP, [0, 0, 1]);
    b.quad([-i, y1, z1], [i, y1, z1], [i, y1 + 0.1, deep], [-i, y1 + 0.1, deep], STEEL, [0, 1, 0]);
    // the press plate, half way down in there
    b.quad([-i, y0 - 0.05, deep + 0.18], [i, y0 - 0.05, deep + 0.18], [i, 1.62, deep + 0.4], [-i, 1.62, deep + 0.4], STEEL, [0, 0.3, 1]);
    // the lift the bins hang on: a bar with teeth, on two arms
    b.box(-0.95, 0.95, 0.98, 1.08, R - 0.05, R, STEEL, true);
    for (let k = 0; k < 9; k++) b.box(-0.86 + k * 0.215 - 0.035, -0.86 + k * 0.215 + 0.035, 1.08, 1.14, R - 0.04, R - 0.01, STEEL);
    for (const x of [-0.6, 0.6]) b.box(x - 0.05, x + 0.05, 0.7, 0.98, R - 0.16, R - 0.05, FRAME);
}

/** A round tank along the truck, its middle at (x, y): rounded ends, two straps and its cap. */
function tank(b: VehicleBuilder, x: number, y: number, r: number, z0: number, z1: number) {
    const N = 12, at = (i: number, q: number, z: number): V3 => [x + Math.cos((i / N) * Math.PI * 2) * q, y + Math.sin((i / N) * Math.PI * 2) * q, z];
    const band = (q0: number, za: number, q1: number, zb: number, s: Surface, along = 0) => { for (let i = 0; i < N; i++) { const t = ((i + 0.5) / N) * Math.PI * 2; b.quad(at(i, q0, za), at(i + 1, q0, za), at(i + 1, q1, zb), at(i, q1, zb), s, [Math.cos(t), Math.sin(t), along]); } };
    band(r, z0 + 0.05, r, z1 - 0.05, STEEL);
    for (const [z, d] of [[z0, -1], [z1, 1]] as const) {
        band(r * 0.78, z, r, z - d * 0.05, STEEL, d);
        for (let i = 0; i < N; i++) b.tri([x, y, z], at(i, r * 0.78, z), at(i + 1, r * 0.78, z), STEEL, [0, 0, d]);
    }
    for (const z of [z0 + 0.28, z1 - 0.28]) band(r + 0.012, z - 0.03, r + 0.012, z + 0.03, FRAME);
    const c = z0 + 0.14;
    b.box(x - r - 0.02, x - r + 0.08, y + 0.02, y + 0.12, c - 0.05, c + 0.05, RUBBER, true);
}

export function refuseModel(): RefuseModel {
    const b = new VehicleBuilder(), arch = WHEEL + 0.09;
    b.into = 'far';
    cab(b, true);
    b.box(-HX, HX, 1.12, H, BOX, LOAD, GREEN);
    b.box(-HX + 0.08, HX - 0.08, 0.6, 1.12, CAB, LOAD, FRAME);
    loader(b, true);
    for (const sx of [1, -1]) {
        b.quad([sx * 0.62, 0.66, F - 0.004], [sx * 1.0, 0.66, F + 0.05], [sx * 1.0, 0.84, F + 0.05], [sx * 0.62, 0.84, F - 0.004], HEADLAMP, [0, 0, -1]);
        b.quad([sx * 0.98, 0.72, R - 0.13], [sx * 1.2, 0.72, R - 0.13], [sx * 1.2, 1.0, R - 0.03], [sx * 0.98, 1.0, R - 0.03], TAILLAMP, [0, 0, 1]);
    }

    b.into = 'near';
    cab(b, false);
    // the joints of the doors, the grille and the bumper
    for (const sx of [1, -1]) {
        const x = sx * (HX + 0.004), out: V3 = [sx, 0, 0];
        for (const z of [F + 0.56, F + 1.5]) b.seam([x, SILL + 0.16, z], [x, BELT, z], 0.014, out);
        b.seam([x, SILL + 0.16, F + 0.56], [x, SILL + 0.16, F + 1.5], 0.014, out);
        b.box(Math.min(x, x + sx * 0.03), Math.max(x, x + sx * 0.03), BELT - 0.2, BELT - 0.15, F + 1.2, F + 1.42, RUBBER);
        // the step, low, as the driver is in and out all day
        b.box(sx > 0 ? HX - 0.2 : -HX, sx > 0 ? HX : -HX + 0.2, SILL - 0.1, SILL, F + 0.62, F + 1.42, FRAME, true);
        // the mirrors, a tall one and a wide one under it, on a stay that two arms hold out from the pillar by the door
        const mx = sx * (HX + 0.165), mz = F + 0.44, stay = sx * (HX + 0.09);
        for (const y of [1.6, 2.46]) b.box(Math.min(sx * (HX - 0.07), stay), Math.max(sx * (HX - 0.07), stay), y, y + 0.035, mz - 0.02, mz + 0.02, FRAME, true);
        b.box(stay - 0.016, stay + 0.016, 1.6, 2.495, mz - 0.016, mz + 0.016, FRAME, true);
        for (const [y0, y1] of [[1.63, 1.83], [1.87, 2.43]] as const) {
            b.box(mx - 0.08, mx + 0.08, y0, y1, mz - 0.1, mz + 0.02, FRAME, true);
            b.quad([mx - 0.065, y0 + 0.02, mz + 0.027], [mx + 0.065, y0 + 0.02, mz + 0.027], [mx + 0.065, y1 - 0.02, mz + 0.027], [mx - 0.065, y1 - 0.02, mz + 0.027], PANE, [0, 0, 1]);
        }
        // the lamps in front
        const lens: [V3, V3, V3, V3] = [[sx * 0.62, 0.64, F - 0.006], [sx * 1.0, 0.64, F + 0.048], [sx * 1.0, 0.84, F + 0.048], [sx * 0.62, 0.84, F - 0.006]];
        b.lens(lens, [0, 1], HEADLAMP, [0, 0, -1]);
        b.quad([sx * 1.02, 0.66, F + 0.056], [sx * 1.15, 0.66, F + 0.14], [sx * 1.15, 0.82, F + 0.14], [sx * 1.02, 0.82, F + 0.056], AMBER[sx < 0 ? 0 : 1], [sx * 0.5, 0, -1]);
    }
    for (let k = 0; k < 4; k++) b.quad([-0.52, 0.94 + k * 0.08, F - 0.006], [0.52, 0.94 + k * 0.08, F - 0.006], [0.52, 0.98 + k * 0.08, F - 0.006], [-0.52, 0.98 + k * 0.08, F - 0.006], RUBBER, [0, 0, -1]);
    b.sheet([[0.26, 0.6, F - 0.01], [-0.26, 0.6, F - 0.01], [-0.26, 0.71, F - 0.01], [0.26, 0.71, F - 0.01]], PLATES, [0, 0, -1]);
    for (const x of [-0.75, 0.1]) b.wiper([x, BELT + 0.03, F - 0.006], () => b.quad([x, BELT + 0.03, F + 0.0], [x + 0.62, BELT + 0.03, F + 0.0], [x + 0.62, BELT + 0.055, F + 0.0], [x, BELT + 0.055, F + 0.0], RUBBER, [0, 0, -1]));

    // the chassis: the skirts with an arch over each wheel, mudguards, the tank between the axles
    b.hull(HX - 0.09, 0.6, 1.12, CAB, LOAD, FRAME, AXLES, WHEEL, arch, 0.72, UNDER);
    const edge = archEdge(0.6, CAB, LOAD, AXLES, WHEEL, arch);
    for (const sx of [1, -1]) for (let i = 0; i + 1 < edge.length; i++) {
        const p = edge[i]!, q = edge[i + 1]!, zm = (p[0] + q[0]) / 2, a = Math.abs(zm - AXLES[0]) < Math.abs(zm - AXLES[1]) ? AXLES[0] : AXLES[1];
        if (Math.abs(zm - a) < arch && q[0] - p[0] > 1e-3) b.lip(sx * (HX - 0.084), p, q, [a, WHEEL], 0.09, RUBBER);
    }
    tank(b, -HX + 0.3, 0.64, 0.28, -0.75, 0.55);
    b.box(HX - 0.4, HX - 0.02, 0.5, 0.98, -0.9, 0.7, FRAME, true);

    // the body: bevelled along the top, upright ribs, a rail along its foot
    const top = H - 0.16, in_ = HX - 0.14;
    for (const sx of [1, -1]) {
        b.quad([sx * HX, 1.12, BOX], [sx * HX, 1.12, LOAD], [sx * HX, top, LOAD], [sx * HX, top, BOX], GREEN, [sx, 0, 0]);
        b.quad([sx * HX, top, BOX], [sx * HX, top, LOAD], [sx * in_, H, LOAD], [sx * in_, H, BOX], GREEN, [sx, 1, 0]);
        const x = sx * HX, o = sx * (HX + 0.035), box = (y0: number, y1: number, z0: number, z1: number, s: Surface) => b.box(Math.min(x, o), Math.max(x, o), y0, y1, z0, z1, s, true);
        for (let k = 0; k <= 5; k++) { const z = BOX + 0.03 + (LOAD - BOX - 0.14) * k / 5; box(1.24, top, z, z + 0.08, DEEP); }
        box(1.12, 1.24, BOX, LOAD, DEEP);
        // small amber side lamps
        for (const z of [BOX + 0.5, 1.4]) b.box(Math.min(o, o + sx * 0.012), Math.max(o, o + sx * 0.012), 1.15, 1.2, z, z + 0.1, AMBER[sx < 0 ? 0 : 1]);
    }
    b.quad([-in_, H, BOX], [in_, H, BOX], [in_, H, LOAD], [-in_, H, LOAD], GREEN, [0, 1, 0]);
    for (const [z, d] of [[BOX, -1], [LOAD, 1]] as const) {
        b.quad([-HX, 1.12, z], [HX, 1.12, z], [HX, top, z], [-HX, top, z], GREEN, [0, 0, d]);
        b.quad([-HX, top, z], [HX, top, z], [in_, H, z], [-in_, H, z], GREEN, [0, 0, d]);
    }
    loader(b, false);
    for (const sx of [1, -1]) {
        b.lens([[sx * 0.98, 0.68, R - 0.165], [sx * 1.2, 0.68, R - 0.165], [sx * 1.2, 0.92, R - 0.082], [sx * 0.98, 0.92, R - 0.082]], [0, 1], TAILLAMP, [0, -0.2, 1]);
        b.quad([sx * 0.98, 0.94, R - 0.07], [sx * 1.2, 0.94, R - 0.07], [sx * 1.2, 1.04, R - 0.03], [sx * 0.98, 1.04, R - 0.03], AMBER[sx < 0 ? 0 : 1], [0, -0.2, 1]);
    }
    b.sheet([[-0.26, 0.72, R - 0.14], [0.26, 0.72, R - 0.14], [0.26, 0.83, R - 0.1], [-0.26, 0.83, R - 0.1]], PLATES, [0, -0.2, 1]);

    // the turning lights: two on the cab's roof, one at each corner over the hopper
    b.into = 'both';
    for (const sx of [1, -1]) {
        const s = AMBER[sx < 0 ? 0 : 1];
        for (const [k, [x, y, z]] of BEACONS.entries()) { const [w, h, l] = k ? [0.09, 0.06, 0.07] : [0.11, 0.075, 0.11]; b.box(sx * x - w, sx * x + w, y - h, y + h, z - l, z + l, s); }
    }
    for (const sx of [1, -1]) {
        b.wheel(sx * (HX - 0.05 - 0.15), AXLES[0], { r: WHEEL, w: 0.3, rim: WHEEL * 0.6, spokes: 0, lorry: 'out' }, true);
        b.wheel(sx * (HX - 0.05 - 0.28), AXLES[1], { r: WHEEL, w: 0.56, rim: WHEEL * 0.6, spokes: 0, lorry: 'in' }, false);
    }
    return { body: b.geometry(), beam: beamGeometry(TRUCK / 2), len: TRUCK, width: TRUCK_WIDTH, height: H, axles: AXLES, wheelR: WHEEL };
}

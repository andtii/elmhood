// Low-poly cars in the town's cosy style, four types (small hatchback, estate, saloon, van) in a
// few plain colours, built by vehicles/builder.ts and drawn by vehicles/fleet.ts.
// Car frame: -z forward (like the players at yaw 0), x to the right, y up from the road.
import { Color, type BufferGeometry } from 'three';
import type { V3 } from '@elmhood/town-kit';
import { MODELS, COLOURS, carLength } from '@elmhood/traffic';
import { GLASS, HEAD, LEFT_LAMP, PAINT as PAINTED, RIGHT_LAMP, TAIL, VehicleBuilder, surface, type WheelSpec } from '../vehicles/builder.ts';
import { vehicleMaterial } from '../vehicles/material.ts';
import { Fleet } from '../vehicles/fleet.ts';

export type CarModel = {
    /** both models, near and far (vehicles/builder.ts) */
    geo: BufferGeometry;
    /** the right headlamp: to the side, up, and ahead of the middle */
    headlamp: V3;
    len: number; width: number; height: number;
    wheelR: number;
};

type Shape = {
    len: number; width: number;
    sill: number;       // bottom of the body above the road
    belt: number;       // top of the body (window line)
    roof: number;       // roof height
    hood: number;       // bonnet length from the front bumper to the windscreen's foot
    boot: number;       // boot length from the rear bumper to the rear window's foot (0: hatch/estate/van)
    rake: number;       // how far the windscreen leans back (m)
    rearRake: number;
    wheel: WheelSpec;
};

/** The axles are this share of the length from the middle (ground.ts goes by it too). */
export const AXLES = 0.33;

/** Hatchback, estate, saloon, van (lengths from packages/traffic carLength). */
const SHAPES: Shape[] = [
    { len: carLength(0), width: 1.72, sill: 0.32, belt: 0.95, roof: 1.48, hood: 0.85, boot: 0, rake: 0.55, rearRake: 0.25, wheel: { r: 0.31, w: 0.2, rim: 0.2, spokes: 9 } },
    { len: carLength(16), width: 1.8, sill: 0.32, belt: 0.95, roof: 1.5, hood: 1.0, boot: 0, rake: 0.6, rearRake: 0.12, wheel: { r: 0.33, w: 0.22, rim: 0.225, spokes: 5 } },
    { len: carLength(32), width: 1.8, sill: 0.3, belt: 0.92, roof: 1.44, hood: 1.15, boot: 0.95, rake: 0.65, rearRake: 0.55, wheel: { r: 0.33, w: 0.22, rim: 0.23, spokes: 7 } },
    { len: carLength(48), width: 1.95, sill: 0.38, belt: 1.15, roof: 2.25, hood: 0.7, boot: 0, rake: 0.45, rearRake: 0.02, wheel: { r: 0.35, w: 0.23, rim: 0.21, spokes: 9 } },
];

/** Paint colours: white, silver, black, dark blue, red, dark green, beige, light blue. */
export const PAINT: Color[] = ['#f2f1ec', '#b9bcbf', '#2a2b2e', '#2b3f66', '#a8322c', '#3d5a45', '#d8c9a3', '#8fb3cf']
    .map((h) => new Color(h));

const PAINT_OF = surface('#ffffff', 0.32, 0, PAINTED);
const WINDOW = surface('#1f2a33', 0.1, 0, GLASS);
const BUMPER = surface('#3a3b3d', 0.75);
const DARK = surface('#141516', 0.95);
const HEADLAMP = surface('#e8ecec', 0.15, 0, HEAD);
const TAILLAMP = surface('#7d1512', 0.2, 0, TAIL);
const AMBER = { left: surface('#c9752a', 0.2, 0, LEFT_LAMP), right: surface('#c9752a', 0.2, 0, RIGHT_LAMP) };

function build(s: Shape): CarModel {
    const b = new VehicleBuilder();
    const L = s.len, W = s.width, hx = W / 2, f = -L / 2, r = L / 2, ax = L * AXLES;
    // lower body: a box with the corners of the nose and tail cut back a little, open over the wheels
    b.into = 'far';
    b.box(-hx, hx, s.sill - 0.08, s.belt, f + 0.08, r - 0.06, PAINT_OF, true);
    b.into = 'near';
    b.hull(hx, s.sill - 0.08, s.belt, f + 0.08, r - 0.06, PAINT_OF, [-ax, ax], s.wheel.r, s.wheel.r + 0.065, 0.3, DARK);
    b.into = 'both';
    // bumpers
    b.box(-hx + 0.02, hx - 0.02, s.sill - 0.05, s.sill + 0.22, f, f + 0.12, BUMPER, true);
    b.box(-hx + 0.02, hx - 0.02, s.sill - 0.05, s.sill + 0.22, r - 0.1, r, BUMPER, true);
    // the cabin: glass sides on a frustum, painted roof
    const inset = 0.12;
    const zf = f + s.hood, zr = r - Math.max(s.boot, 0.12);
    const tf = zf + s.rake, tr = zr - s.rearRake;
    const bx = hx - 0.04, tx = hx - inset, yb = s.belt, yt = s.roof - 0.06;
    b.quad([-bx, yb, zf], [bx, yb, zf], [tx, yt, tf], [-tx, yt, tf], WINDOW, [0, s.rake, -1]);    // windscreen
    b.quad([-bx, yb, zr], [bx, yb, zr], [tx, yt, tr], [-tx, yt, tr], WINDOW, [0, s.rearRake, 1]); // rear window
    for (const sx of [-1, 1]) {
        b.quad([sx * bx, yb, zf], [sx * bx, yb, zr], [sx * tx, yt, tr], [sx * tx, yt, tf], WINDOW, [sx, inset, 0]);
        // a dark B-pillar band so the side reads as two windows
        const zm = (zf + zr) / 2 - 0.1;
        b.quad([sx * (bx + 0.005), yb, zm - 0.06], [sx * (bx + 0.005), yb, zm + 0.06], [sx * (tx + 0.005), yt, zm + 0.06], [sx * (tx + 0.005), yt, zm - 0.06], BUMPER, [sx, 0, 0]);
    }
    // roof (painted), a slab on top of the glass
    b.box(-tx, tx, yt, s.roof, tf, tr, PAINT_OF);
    // lamps: head and tail lights, and the indicators at the four corners
    for (const sx of [-1, 1]) {
        b.box(sx * hx * 0.62 - 0.17, sx * hx * 0.62 + 0.17, s.belt - 0.22, s.belt - 0.08, f + 0.05, f + 0.09, HEADLAMP);
        b.box(sx * hx * 0.7 - 0.14, sx * hx * 0.7 + 0.14, s.belt - 0.24, s.belt - 0.08, r - 0.08, r - 0.04, TAILLAMP);
        const amber = sx < 0 ? AMBER.left : AMBER.right;
        const x0 = sx < 0 ? -hx - 0.005 : hx - 0.07, x1 = sx < 0 ? -hx + 0.07 : hx + 0.005;
        b.box(x0, x1, s.belt - 0.2, s.belt - 0.1, f + 0.05, f + 0.12, amber);
        b.box(x0, x1, s.belt - 0.2, s.belt - 0.1, r - 0.12, r - 0.045, amber);
    }
    for (const sx of [-1, 1]) for (const z of [-ax, ax]) b.wheel(sx * (hx - 0.015 - s.wheel.w / 2), z, s.wheel, z < 0);
    return { geo: b.geometry(), headlamp: [hx * 0.62, s.belt - 0.15, f], len: L, width: W, height: s.roof, wheelR: s.wheel.r };
}

let models: CarModel[] | null = null;

/** The car models by type (kind >> 4). */
export function carModels(): CarModel[] {
    if (!models) models = SHAPES.slice(0, MODELS).map(build);
    return models;
}

let fleet: Fleet | null = null;
/** Every car drawn, driving and parked. */
export const carFleet = (): Fleet => fleet ??= new Fleet('cars', carModels().map((m) => m.geo), vehicleMaterial, { near: 80, far: 340 });

export function paintOf(kind: number): Color { return PAINT[kind % 16 % COLOURS]; }

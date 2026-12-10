// Low-poly cars in the town's cosy style, four types (small hatchback, estate, saloon, van) in a
// few plain colours. Each type is two geometries drawn as InstancedMeshes: the painted body
// (white vertex colours, tinted per car by its instance colour) and the trim (glass, tyres,
// bumpers, lights) that keeps its own colours. About 150 triangles a car.
// Car frame: -z forward (like the players at yaw 0), x to the right, y up from the road.
import { BufferGeometry, Color } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { MODELS, COLOURS, carLength } from '@elmhood/traffic';

/** A car type: painted body, trim (glass, tyres, lights) and the lamps that light up: brake lights and each side's indicators. */
export type CarModel = {
    body: BufferGeometry; trim: BufferGeometry;
    brake: BufferGeometry; left: BufferGeometry; right: BufferGeometry;
    /** head and tail lamps lit (at night) */
    lamps: BufferGeometry;
    /** the right headlamp: to the side, up, and ahead of the middle */
    headlamp: V3;
    len: number; width: number; height: number;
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
};

/** Hatchback, estate, saloon, van (lengths from packages/traffic carLength). */
const SHAPES: Shape[] = [
    { len: carLength(0), width: 1.72, sill: 0.32, belt: 0.95, roof: 1.48, hood: 0.85, boot: 0, rake: 0.55, rearRake: 0.25 },
    { len: carLength(16), width: 1.8, sill: 0.32, belt: 0.95, roof: 1.5, hood: 1.0, boot: 0, rake: 0.6, rearRake: 0.12 },
    { len: carLength(32), width: 1.8, sill: 0.3, belt: 0.92, roof: 1.44, hood: 1.15, boot: 0.95, rake: 0.65, rearRake: 0.55 },
    { len: carLength(48), width: 1.95, sill: 0.38, belt: 1.15, roof: 2.25, hood: 0.7, boot: 0, rake: 0.45, rearRake: 0.02 },
];

/** Paint colours: white, silver, black, dark blue, red, dark green, beige, light blue. */
export const PAINT: Color[] = ['#f2f1ec', '#b9bcbf', '#2a2b2e', '#2b3f66', '#a8322c', '#3d5a45', '#d8c9a3', '#8fb3cf']
    .map((h) => new Color(h));

const WHITE = new Color(1, 1, 1);
const GLASS = new Color('#1f2a33');
const TYRE = new Color('#1b1b1b');
const RIM = new Color('#9aa0a4');
const BUMPER = new Color('#3a3b3d');
const HEAD = new Color('#fff6d6');
const TAIL = new Color('#c0201a');
const HEAD_LIT = new Color('#fff3cf');
const TAIL_LIT = new Color('#8c120c');
const BRAKE_LIT = new Color('#ff2a1a');
const AMBER = new Color('#ffa21a');

/** An axis-aligned box. */
function box(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color, bottom = false) {
    const p = (x: number, y: number, z: number): V3 => [x, y, z];
    m.quad(p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1), c, [0, 1, 0]);
    if (bottom) m.quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1), c, [0, -1, 0]);
    m.quad(p(x0, y0, z0), p(x1, y0, z0), p(x1, y1, z0), p(x0, y1, z0), c, [0, 0, -1]);
    m.quad(p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1), c, [0, 0, 1]);
    m.quad(p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0), c, [-1, 0, 0]);
    m.quad(p(x1, y0, z0), p(x1, y0, z1), p(x1, y1, z1), p(x1, y1, z0), c, [1, 0, 0]);
}

/** A wheel: an octagonal prism across the car at (x, z), radius r, width w; its rim face outwards. */
function wheel(body: MeshBuilder, x: number, z: number, r: number, w: number) {
    const side = Math.sign(x);
    const xi = x - (side * w) / 2, xo = x + (side * w) / 2;
    const ring: [number, number][] = [];
    for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * Math.PI * 2;
        ring.push([r + Math.sin(a) * r, z + Math.cos(a) * r]);
    }
    for (let i = 0; i < 8; i++) {
        const [y0, z0] = ring[i], [y1, z1] = ring[(i + 1) % 8];
        const my = (y0 + y1) / 2 - r, mz = (z0 + z1) / 2 - z;
        body.quad([xi, y0, z0], [xo, y0, z0], [xo, y1, z1], [xi, y1, z1], TYRE, [0, my, mz]);
    }
    // the outer face: hub cap
    for (let i = 0; i < 8; i++) {
        const [y0, z0] = ring[i], [y1, z1] = ring[(i + 1) % 8];
        body.tri([xo, r, z], [xo, y0, z0], [xo, y1, z1], i % 2 ? RIM : TYRE, [side, 0, 0]);
    }
}

function build(s: Shape): CarModel {
    const body = new MeshBuilder(), trim = new MeshBuilder();
    const L = s.len, W = s.width, hx = W / 2, f = -L / 2, r = L / 2;
    // lower body: a box with the corners of the nose and tail cut back a little
    box(body, -hx, hx, s.sill, s.belt, f + 0.08, r - 0.06, WHITE);
    // bumpers
    box(trim, -hx + 0.02, hx - 0.02, s.sill - 0.05, s.sill + 0.22, f, f + 0.12, BUMPER, true);
    box(trim, -hx + 0.02, hx - 0.02, s.sill - 0.05, s.sill + 0.22, r - 0.1, r, BUMPER, true);
    // the cabin: glass sides on a frustum, painted roof
    const inset = 0.12;
    const zf = f + s.hood, zr = r - Math.max(s.boot, 0.12);
    const tf = zf + s.rake, tr = zr - s.rearRake;
    const bx = hx - 0.04, tx = hx - inset, yb = s.belt, yt = s.roof - 0.06;
    const P = (x: number, y: number, z: number): V3 => [x, y, z];
    trim.quad(P(-bx, yb, zf), P(bx, yb, zf), P(tx, yt, tf), P(-tx, yt, tf), GLASS, [0, s.rake, -1]);    // windscreen
    trim.quad(P(-bx, yb, zr), P(bx, yb, zr), P(tx, yt, tr), P(-tx, yt, tr), GLASS, [0, s.rearRake, 1]); // rear window
    for (const sx of [-1, 1]) {
        trim.quad(P(sx * bx, yb, zf), P(sx * bx, yb, zr), P(sx * tx, yt, tr), P(sx * tx, yt, tf), GLASS, [sx, inset, 0]);
    }
    // roof (painted), a slab on top of the glass
    box(body, -tx, tx, yt, s.roof, tf, tr, WHITE);
    // a dark B-pillar band so the side reads as two windows
    for (const sx of [-1, 1]) {
        const zm = (zf + zr) / 2 - 0.1;
        trim.quad(P(sx * (bx + 0.005), yb, zm - 0.06), P(sx * (bx + 0.005), yb, zm + 0.06), P(sx * (tx + 0.005), yt, zm + 0.06), P(sx * (tx + 0.005), yt, zm - 0.06), BUMPER, [sx, 0, 0]);
    }
    // lights
    for (const sx of [-1, 1]) {
        box(trim, sx * hx * 0.62 - 0.17, sx * hx * 0.62 + 0.17, s.belt - 0.22, s.belt - 0.08, f + 0.05, f + 0.09, HEAD);
        box(trim, sx * hx * 0.7 - 0.14, sx * hx * 0.7 + 0.14, s.belt - 0.24, s.belt - 0.08, r - 0.08, r - 0.04, TAIL);
    }
    // wheels
    const wr = s.sill + 0.02, ww = 0.24, ax = L * 0.33;
    for (const sx of [-1, 1]) for (const az of [-ax, ax]) wheel(trim, sx * (hx - ww / 2 + 0.03), az, wr, ww);
    // lamps, just proud of the lights they light: brake lights over the tail lights, indicators at
    // the four corners
    const brake = new MeshBuilder(), left = new MeshBuilder(), right = new MeshBuilder();
    for (const sx of [-1, 1]) {
        box(brake, sx * hx * 0.7 - 0.15, sx * hx * 0.7 + 0.15, s.belt - 0.25, s.belt - 0.07, r - 0.04, r - 0.02, BRAKE_LIT);
        const side = sx < 0 ? left : right;
        const x0 = sx < 0 ? -hx - 0.01 : hx - 0.12, x1 = sx < 0 ? -hx + 0.12 : hx + 0.01;
        box(side, x0, x1, s.belt - 0.2, s.belt - 0.1, f + 0.02, f + 0.12, AMBER);
        box(side, x0, x1, s.belt - 0.2, s.belt - 0.1, r - 0.12, r - 0.02, AMBER);
    }
    const lamps = new MeshBuilder();
    for (const sx of [-1, 1]) {
        box(lamps, sx * hx * 0.62 - 0.17, sx * hx * 0.62 + 0.17, s.belt - 0.22, s.belt - 0.08, f + 0.03, f + 0.06, HEAD_LIT);
        box(lamps, sx * hx * 0.7 - 0.14, sx * hx * 0.7 + 0.14, s.belt - 0.24, s.belt - 0.08, r - 0.05, r - 0.03, TAIL_LIT);
    }
    return { lamps: lamps.geometry(), headlamp: [hx * 0.62, s.belt - 0.15, f], body: body.geometry(), trim: trim.geometry(), brake: brake.geometry(), left: left.geometry(), right: right.geometry(), len: L, width: W, height: s.roof };
}

let models: CarModel[] | null = null;

/** The car models by type (kind >> 4). */
export function carModels(): CarModel[] {
    if (!models) models = SHAPES.slice(0, MODELS).map(build);
    return models;
}

export function paintOf(kind: number): Color { return PAINT[kind % 16 % COLOURS]; }

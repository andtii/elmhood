// Low-poly buses in the town's cosy style: Länstrafiken Kronoberg's light green city bus (12 m,
// low floor, two double doors on the right) and a regional bus (13 m, darker green, higher
// windows). Colours live in the vertices (figureMaterial). The destination signs are separate
// textured planes, one per bus (see Buses.tsx).
// Bus frame: -z forward (front at z = -len/2), x to the right, y up from the road.
import { BufferGeometry, Color } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { beamGeometry } from '../sky/headlights.ts';
import { GLASS as WINDOW, HEAD as HEADLAMP, SALOON as LIT, TAIL as TAILLAMP, VehicleBuilder, surface, type Surface } from '../vehicles/builder.ts';

export type BusModel = {
    body: BufferGeometry;           // near and far (vehicles/builder.ts)
    doors: BufferGeometry;          // dark openings over the doors, shown while it stands at a stop
    beam: BufferGeometry;           // the headlights' light on the road
    len: number; width: number; height: number;
    axles: [number, number];        // front, rear axle z
    wheelR: number;
    signFront: { y: number; z: number; w: number; h: number };
    signSide: { y: number; z: number; w: number; h: number };
};

type Spec = {
    len: number; width: number; height: number;
    floor: number;                  // bottom of the body above the road
    winLo: number; winHi: number;   // side window band
    paint: Surface; roof: Surface; skirt: Surface;
    doors: [number, number][];      // right side, [front edge z, rear edge z]
    axles: [number, number];        // front, rear axle z
    wheelR: number;
};

const GLASS = surface('#1d2a33', 0.1, 0, WINDOW);
const SALOON = surface('#1d2a33', 0.1, 0, LIT);
const DARK = surface('#26292c', 0.7);
const UNDER = surface('#141516', 0.95);
const HEAD = surface('#e8ecec', 0.15, 0, HEADLAMP);
const TAIL = surface('#7d1512', 0.2, 0, TAILLAMP);
const FRAME = surface('#3b3f42', 0.5);
const OPEN = new Color('#0e1114');

// Länstrafiken Kronoberg's city buses are light green since August 2025; the regional buses' green
// is a guess (no reference found yet).
export const TOWN: Spec = {
    len: 12.0, width: 2.55, height: 3.05, floor: 0.32, winLo: 1.12, winHi: 2.6,
    paint: surface('#8dc63f', 0.35), roof: surface('#f1f2ee', 0.35), skirt: surface('#4b5a3a', 0.6),
    doors: [[-5.55, -4.3], [-0.65, 0.6]], axles: [-3.35, 2.55], wheelR: 0.5,
};
export const REGIONAL: Spec = {
    len: 13.0, width: 2.55, height: 3.35, floor: 0.4, winLo: 1.45, winHi: 2.85,
    paint: surface('#2f7d4f', 0.35), roof: surface('#f1f2ee', 0.35), skirt: surface('#3a3d3f', 0.6),
    doors: [[-6.05, -5.05], [0.1, 1.3]], axles: [-3.55, 2.8], wheelR: 0.52,
};

/** A quad on a side of the bus (x = ±hx), from z0 to z1 and y0 to y1, facing outwards. */
function side(m: VehicleBuilder, sx: number, hx: number, z0: number, z1: number, y0: number, y1: number, c: Surface) {
    const x = sx * hx;
    m.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], c, [sx, 0, 0]);
}

function build(s: Spec): BusModel {
    const m = new VehicleBuilder(), d = new MeshBuilder();
    const L = s.len, hx = s.width / 2, f = -L / 2, r = L / 2, e = 0.012;
    // body: skirt, painted sides, roof
    const arch = s.wheelR + 0.09, top = s.wheelR + arch + 0.03;
    m.into = 'far';
    m.box(-hx, hx, s.floor, top, f + 0.05, r - 0.05, s.skirt, true);
    m.into = 'near';
    m.hull(hx, s.floor, top, f + 0.05, r - 0.05, s.skirt, s.axles, s.wheelR, arch, 0.62, UNDER);
    m.into = 'both';
    m.box(-hx, hx, top, s.height - 0.12, f + 0.05, r - 0.05, s.paint);
    m.box(-hx + 0.06, hx - 0.06, s.height - 0.12, s.height, f + 0.25, r - 0.2, s.roof);
    // roof pod (batteries / air conditioning)
    m.box(-hx + 0.35, hx - 0.35, s.height, s.height + 0.28, f + 2.2, f + 6.0, s.roof);
    // window band along both sides, with dark pillars; the right side leaves room for the doors
    for (const sx of [-1, 1]) {
        side(m, sx, hx + e, f + 0.5, r - 0.4, s.winLo, s.winHi, GLASS);
        for (let z = f + 1.6; z < r - 0.8; z += 1.55) side(m, sx, hx + 2 * e, z - 0.05, z + 0.05, s.winLo, s.winHi, DARK);
    }
    // doors (right side): glazed leaves to the floor, a frame and a seam
    for (const [z0, z1] of s.doors) {
        side(m, 1, hx + 2 * e, z0, z1, s.floor + 0.05, s.winHi, GLASS);
        side(m, 1, hx + 3 * e, z0 - 0.04, z0 + 0.04, s.floor + 0.05, s.winHi + 0.05, FRAME);
        side(m, 1, hx + 3 * e, z1 - 0.04, z1 + 0.04, s.floor + 0.05, s.winHi + 0.05, FRAME);
        side(m, 1, hx + 3 * e, (z0 + z1) / 2 - 0.02, (z0 + z1) / 2 + 0.02, s.floor + 0.05, s.winHi, FRAME);
        side(m, 1, hx + 3 * e, z0, z1, s.winHi, s.winHi + 0.05, FRAME);
        // the open door: a dark gap over it
        { const x = hx + 4 * e, za = z0 + 0.04, zb = z1 - 0.04, ya = s.floor + 0.05; d.quad([x, ya, za], [x, ya, zb], [x, s.winHi, zb], [x, s.winHi, za], OPEN, [1, 0, 0]); }
    }
    // front: big windscreen, sign box above it, lamps and bumper
    const P = (x: number, y: number, z: number): V3 => [x, y, z];
    const zf = f + 0.05 - e;
    m.quad(P(hx - 0.1, s.floor + 0.75, zf), P(-hx + 0.1, s.floor + 0.75, zf), P(-hx + 0.1, s.height - 0.45, zf), P(hx - 0.1, s.height - 0.45, zf), GLASS, [0, 0, -1]);
    m.quad(P(hx - 0.1, s.height - 0.42, zf), P(-hx + 0.1, s.height - 0.42, zf), P(-hx + 0.1, s.height - 0.14, zf), P(hx - 0.1, s.height - 0.14, zf), DARK, [0, 0, -1]);
    m.box(-hx + 0.02, hx - 0.02, s.floor - 0.04, s.floor + 0.3, f - 0.06, f + 0.1, DARK);
    for (const sx of [-1, 1]) m.box(sx * (hx - 0.42) - 0.2, sx * (hx - 0.42) + 0.2, s.floor + 0.42, s.floor + 0.6, f - 0.02, f + 0.1, HEAD);
    // rear: window, lamps, bumper
    const zr = r - 0.05 + e;
    m.quad(P(-hx + 0.25, s.winLo + 0.15, zr), P(hx - 0.25, s.winLo + 0.15, zr), P(hx - 0.25, s.winHi - 0.1, zr), P(-hx + 0.25, s.winHi - 0.1, zr), GLASS, [0, 0, 1]);
    m.box(-hx + 0.02, hx - 0.02, s.floor - 0.04, s.floor + 0.3, r - 0.1, r + 0.06, DARK);
    for (const sx of [-1, 1]) m.box(sx * (hx - 0.2) - 0.12, sx * (hx - 0.2) + 0.12, s.floor + 0.5, s.floor + 1.1, r - 0.1, r + 0.02, TAIL);
    // mirrors on arms
    for (const sx of [-1, 1]) {
        m.box(sx * hx - 0.04, sx * hx + 0.04 + sx * 0.22, s.height - 0.6, s.height - 0.55, f + 0.2, f + 0.26, DARK);
        m.box(sx * (hx + 0.24) - 0.05, sx * (hx + 0.24) + 0.05, s.height - 1.25, s.height - 0.6, f - 0.05, f + 0.2, DARK);
    }
    // wheels, the rear ones twins
    for (const sx of [-1, 1]) {
        m.wheel(sx * (hx - 0.04 - 0.15), s.axles[0], { r: s.wheelR, w: 0.3, rim: s.wheelR * 0.6, spokes: 0, lorry: 'out' }, true);
        m.wheel(sx * (hx - 0.04 - 0.3), s.axles[1], { r: s.wheelR, w: 0.6, rim: s.wheelR * 0.6, spokes: 0, lorry: 'in' }, false);
    }
    // the panes that are lit at night
    for (const sx of [-1, 1]) for (let z = f + 0.6; z < r - 1.2; z += 1.55) side(m, sx, hx + 1.5 * e, z, Math.min(z + 0.9, r - 0.5), s.winLo + 0.08, s.winHi - 0.08, SALOON);
    return {
        axles: s.axles, wheelR: s.wheelR, beam: beamGeometry(L / 2),
        body: m.geometry(), doors: d.geometry(), len: L, width: s.width, height: s.height,
        signFront: { y: s.height - 0.28, z: zf - 0.004, w: s.width - 0.3, h: 0.26 },
        signSide: { y: s.winHi + 0.2, z: s.doors[0][1] + 0.9, w: 1.6, h: 0.24 },
    };
}

let models: { town: BusModel; regional: BusModel } | null = null;

export function busModels() {
    if (!models) models = { town: build(TOWN), regional: build(REGIONAL) };
    return models;
}

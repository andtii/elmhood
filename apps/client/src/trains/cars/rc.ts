// ASEA's Rc locos: the body, cabs and roof that SJ's Rc6 (sj.ts) and Green Cargo's Rd2 (gods.ts)
// share. How one is painted and what is written on it is its `RcLook`; the ribs, round windows, doors and
// windscreens are the shader's: `sjBlack` in material.ts. Seen from either side the door to the machines is to the
// left and the driver's to the right. Sources: refs.md.
import { CarBuilder, HEAD, NUMBER, RIBS, STRIPES, surface, type Surface } from './build.ts';
import { ROW } from './atlas.ts';
import { Front, buffers, folded, type Section } from './loco.ts';
import { DARK, UNDER, bogie, endWall, hull, pantograph } from './shapes.ts';
import type { CarModel } from './car.ts';

const iron = surface('#26282c'), grating = surface('#4a4d52', RIBS), yellow = surface('#e2b32c');
const red = surface('#a82a24'), chrome = surface('#b9bcbe'), dull = surface('#8f9396'), glow = surface('#e8eaea', HEAD);
export const NUMBER_UV: [number, number, number, number] = [ROW.number[0], 0, ROW.number[1], 1];

export type RcLook = {
    /** the sides and fronts; what is under the ledge; over the windscreens, and the strip under that */
    body: Surface; sill: Surface; roof: Surface; strip: Surface;
    /** the body's colour without the shader's ribs (far off) */
    plain: Surface;
    mirror: Surface;
    /** its marks on one side (`s`: 1 right, -1 left), on an end (`e`: 1 ahead, -1 behind), and what else stands on that cab's roof */
    side: (b: CarBuilder, s: 1 | -1) => void; front: (b: CarBuilder, e: 1 | -1) => void;
};

const RC = 15.52, RC_PIVOT = 3.85, FRONT = RC / 2 - 0.62, CAB = 5.1;
/** Between the cabs: the gratings along the roof's edges are wider and higher than the cabs' roofs. */
export const ROOM: Section = [[1.5, 0.98], [1.55, 1.6], [1.55, 3.4], [1.5, 3.63], [1.28, 4.04], [0.6, 4.08], [0, 4.1]];
export const HEAD_: Section = [[1.5, 0.98], [1.55, 1.6], [1.55, 3.36], [1.49, 3.58], [1.32, 3.73], [0.92, 3.84], [0, 3.9]];
const BACK: [number, number][] = [[0.98, 0.02], [1.6, 0], [2.66, 0], [3.5, 0.15], [3.62, 0.24], [3.73, 0.4], [3.84, 0.75], [3.9, 1.3]];
const PLAN: [number, number][] = [[0, 0], [0.45, 0.025], [0.74, 0.09], [0.89, 0.19], [0.97, 0.34], [1, 0.52]];
export const HEADEND = new Front(FRONT, CAB, HEAD_, BACK, PLAN);

/** The front in rows, each in its paint: the sill, the body, the strip, the roof. */
function skin(b: CarBuilder, e: 1 | -1, k: RcLook, rows: number[], plan: typeof PLAN) {
    const cut = [[0.98, 1.6, k.sill], [1.6, 3.5, k.body], [3.5, 3.58, k.strip], [3.58, 3.9, k.roof]] as const;
    for (const [lo, hi, s] of cut) HEADEND.skin(b, e, [lo, ...rows.filter((y) => y > lo && y < hi), hi], plan, s);
}

function cab(b: CarBuilder, e: 1 | -1, k: RcLook) {
    b.into = 'near'; skin(b, e, k, [2.2, 2.66, 3.08, 3.36, 3.66, 3.73, 3.79, 3.84], PLAN);
    b.into = 'far'; skin(b, e, k, [2.66, 3.73], [PLAN[0]!, PLAN[2]!, PLAN[4]!, PLAN[5]!]);
    b.into = 'both';
    b.quad([e * (FRONT - 0.3), 0.98, -1.4], [e * (FRONT - 0.3), 0.98, 1.4], [e * CAB, 0.98, 1.5], [e * CAB, 0.98, -1.5], UNDER, [0, -1, 0]);
    buffers(b, e * (FRONT - 0.05), e * RC / 2, [0.27, 0.17]);
    // the plough: two red blades that meet in front, their edge striped
    for (const s of [1, -1]) {
        const tip = e * (FRONT + 0.12), end = e * (FRONT - 0.42);
        b.quad([tip, 0.34, 0.04 * s], [end, 0.34, 1.36 * s], [end, 0.86, 1.36 * s], [tip, 0.8, 0.04 * s], red, [e, 0, 0.5 * s]);
        b.quad([tip + e * 0.05, 0.18, 0.04 * s], [end + e * 0.05, 0.18, 1.36 * s], [end, 0.34, 1.36 * s], [tip, 0.34, 0.04 * s], surface('#e2b32c', STRIPES), [e, 0, 0.5 * s]);
    }

    b.into = 'near';
    // the ledge under the front, and the gutter over the windscreens
    HEADEND.ledge(b, e, 1.58, 1.64, [-1.54, -1.5, -1.36, -1.1, -0.7, 0, 0.7, 1.1, 1.36, 1.5, 1.54], 0.07, iron);
    // lamps: two on the roof's edge with a red one between them, two low on the front
    const lamp = (y: number, z: number, r: number, deep: number) => {
        const x = HEADEND.on(e, y, z, 0)[0];
        b.cylinder('x', x - e * deep / 2 + e * 0.06, y, z, r * 1.18, deep / 2, 12, iron, chrome);
        b.cylinder('x', x + e * 0.065, y, z, r, 0.008, 12, e > 0 ? glow : dull);
    };
    for (const z of [-1, 1]) { lamp(3.7, z * 0.27, 0.115, 0.5); lamp(1.97, z * 0.92, 0.125, 0.16); }
    // (far off a little larger: a lamp is what one sees of a train at night)
    if (e > 0) { b.into = 'far'; for (const z of [-1, 1]) for (const [y, w] of [[3.7, 0.27], [1.97, 0.92]] as const) { const x = HEADEND.on(1, y, z * w, 0)[0]; b.box(x - 0.1, x + 0.09, y - 0.13, y + 0.13, z * w - 0.13, z * w + 0.13, glow, 'r'); } b.into = 'near'; }
    b.cylinder('x', HEADEND.on(e, 3.7, 0, 0)[0] + e * 0.03, 3.7, 0, 0.07, 0.05, 10, iron, red);
    // rails, steps over the buffers and at the corners, wipers, the cables between them
    for (const z of [-1, 1]) {
        const p = (y: number, w: number, up: number) => HEADEND.on(e, y, z * w, up);
        b.beam(p(2.58, 0.72, 0.06), p(2.58, 1.22, 0.07), 0.016, yellow); b.beam(p(2.58, 1.22, 0.07), p(1.66, 1.22, 0.07), 0.016, yellow);
        b.box(Math.min(e * (FRONT + 0.02), e * (FRONT + 0.4)), Math.max(e * (FRONT + 0.02), e * (FRONT + 0.4)), 1.25, 1.31, z * 0.875 - 0.3, z * 0.875 + 0.3, yellow);
        b.box(Math.min(e * (FRONT - 0.2), e * (FRONT + 0.14)), Math.max(e * (FRONT - 0.2), e * (FRONT + 0.14)), 0.9, 0.95, z * 1.3 - 0.22, z * 1.3 + 0.18, yellow);
        b.beam(p(2.62, 0.5, 0.05), p(3.05, 0.78, 0.04), 0.014, DARK);
        b.beam(p(1.25, 0.3, 0.02), p(0.9, 0.42, 0.28), 0.03, iron); b.beam(p(0.9, 0.42, 0.28), p(1.18, 0.16, 0.05), 0.03, iron);
        // the mirror
        const m = e * (FRONT - 0.62);
        b.box(m - 0.09, m + 0.09, 2.84, 3.28, z > 0 ? 1.6 : -1.71, z > 0 ? 1.71 : -1.6, k.mirror);
    }
    b.box(Math.min(e * FRONT, e * (FRONT + 0.36)), Math.max(e * FRONT, e * (FRONT + 0.36)), 0.96, 1.14, -0.09, 0.09, iron);
    k.front(b, e);
    for (const z of [1.06, -1.06]) HEADEND.wrap(b, e, z + e * 0.26, z - e * 0.26, 1.36, 1.56, NUMBER_UV, { ...k.sill, kind: NUMBER }, 5);
}

export function rc(k: RcLook): CarModel {
    const b = new CarBuilder(), L = RC / 2;
    b.nose = FRONT;
    hull(b, { x0: -CAB, x1: CAB, section: ROOM, doors: [], wins: [], paint: (_x, y) => y > 4.03 ? iron : y > 3.63 ? grating : y < 1.6 ? k.sill : k.body, far: { door: () => k.plain, rows: [1.6, 3.63, 4.04] } });
    b.into = 'both';
    for (const e of [1, -1] as const) {
        // (the gratings end above the cab's roof)
        endWall(b, e * CAB, e, ROOM.slice(2) as Section, iron);
        cab(b, e, k);
    }
    const loco = { r: 0.645, frame: [0.52, 0.92] as [number, number] };
    bogie(b, RC_PIVOT, false, loco); bogie(b, -RC_PIVOT, true, loco);
    b.into = 'both';
    b.box(-1.7, 1.7, 0.42, 0.98, -1.28, 1.28, UNDER, 't');

    b.into = 'near';
    for (const s of [1, -1] as const) {
        // the door to the machines, between its yellow rails, and the ladder under it
        for (const u of [-2.2, -3.25]) b.beam([s * u, 1.72, s * 1.6], [s * u, 3.36, s * 1.6], 0.018, yellow);
        for (const u of [-2.48, -2.97]) b.beam([s * u, 0.46, s * 1.54], [s * u, 1.56, s * 1.57], 0.02, yellow);
        for (const y of [0.5, 0.78, 1.06, 1.34]) b.box(Math.min(s * -2.48, s * -2.97), Math.max(s * -2.48, s * -2.97), y, y + 0.04, s > 0 ? 1.42 : -1.6, s > 0 ? 1.6 : -1.42, yellow);
        // the driver's door, in the cab behind
        for (const u of [5.2, 5.96]) b.beam([s * u, 1.72, s * 1.6], [s * u, 3.3, s * 1.6], 0.018, yellow);
        k.side(b, s);
    }
    // the roof: insulators and the line between the pantographs, the one in front down, the one behind up
    pantograph(b, -3.9, 4.08, 1, '#a82a24');
    b.beam([-3, 4.46, 0.35], [3.2, 4.46, 0.35], 0.025, red);
    for (const x of [-2.2, -0.2, 1.8]) b.box(x - 0.07, x + 0.07, 4.08, 4.44, 0.28, 0.42, surface('#7a4b3a'), 'b');
    b.into = 'both';
    b.box(-1.5, 1.2, 4.06, 4.34, -0.95, 0.05, iron, 'b');
    b.into = 'near';
    folded(b, 3.95, 4.08, 1, red);
    return { geo: b.geometry(), len: RC, front: RC_PIVOT, rear: -RC_PIVOT, cab: true, doors: [], width: 1.55, box: { x0: -L, x1: L, y0: 0.2, y1: 4.1 } };
}

// The things by the football pitch off Radhusvägen that the pipeline doesn't make (see refs.md):
//   - the club's information board (Älmhult Discgolf) by the first tee of the 18-hole course: two timber
//     posts with struts under a small plank roof, the course board, a sponsor's banner below it, a black bin;
//   - the old stone walls through the wood;
//   - the fire pit south of the pitch (OSM w802866051): a gravel pad, a ring of stones with a grill
//     grate and log benches round it;
//   - at Hundleksparken (OSM w1558506102), the fenced dog park east of the pitch (its fence is
//     generated from the same way): the name board, and a bench and a bin inside.
// Plain geometry, so it can be built without a scene. Returns the vertex-coloured solid parts and
// one trimesh of everything you bump into. The text on the
// boards is in boards.ts, drawn at the places `boards` gives. (The disc golf courses that start here
// are in discgolf.ts and games.json.)
import { Color } from 'three';
import { LocalFrame, MeshBuilder, beamBetween, bench, frameBox, stoneWall, type V3 } from '@elmhood/town-kit';
import type { DrawnBoard } from '../../../apps/client/src/world/drawnBoards.ts';
import { drawBanner, drawCourse, drawDogPark } from './boards.ts';
import { angleOf, by } from './discgolf.ts';

export type XZ = [number, number];
type H = (x: number, z: number) => number;

/** The club's board, as in the photo: parallel to the first mat on its right, a little behind its middle. */
export const TEE_BOARD: XZ = by(1, -2, 2.45);
/** The fire pit (OSM w802866051), as mapped. */
export const FIREPIT: XZ[] = [[552.39, 640.04], [557.83, 641.63], [557.01, 646.31], [551.68, 645.99], [552, 643.31]];
/** Hundleksparken (OSM w1558506102), the fence line as mapped (drawn by the pipeline). */
export const DOG_PARK: XZ[] = [[581.47, 572.88], [588.24, 598.98], [627.94, 588.71], [621.16, 562.61]];

/** The stone walls: their lines and how high they still stand. */
const WALLS: [XZ[], number][] = [
    [[[546, 697.7], [592, 697.5], [632, 697.2], [672, 697]], 0.5],
    [[[543, 601.2], [590, 612.1], [627, 620.8]], 0.55],
    [[[632.5, 621.9], [661, 628.7], [693.5, 636]], 0.68],
    [[[658, 546.9], [700, 572.1], [728, 588.4]], 0.6],
];

/** Fieldstones, most of them overgrown. */
const MOSSY = ['#6f7f3c', '#7f8f45', '#5f6f38', '#7a776c', '#8b9150', '#66645b'].map((c) => new Color(c));

const TIMBER = new Color('#5a4232'), ROOF = new Color('#3f3129'), FASCIA = new Color('#2e241e');
const BOARD_BACK = new Color('#6b5240'), BLACK = new Color('#1d1e1f'), STEEL = new Color('#2b2d2f');
const GRAVEL = new Color('#7d766a'), STONE = new Color('#7d7a74'), ASH = new Color('#2f2c29');
const LOG = new Color('#6e5440'), LOG_END = new Color('#b89a72');
const BENCH = new Color('#7a5a3e');

export function buildPark(h: H) {
    const solid = new MeshBuilder(), walk = new MeshBuilder();
    const boards: DrawnBoard[] = [];
    /** A box that is both drawn and solid. */
    const box = (f: LocalFrame, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, col: Color, collide = true) => {
        frameBox(solid, f, u0, u1, v0, v1, y0, y1, col);
        if (collide) frameBox(walk, f, u0, u1, v0, v1, y0, y1, col);
    };

    const waymark = (sf: LocalFrame, draw: DrawnBoard['draw']) => {
        box(sf, -0.04, 0.04, -0.03, 0.03, -0.2, 1.75, TIMBER);
        box(sf, -0.45, 0.45, 0.03, 0.05, 1.35, 1.75, new Color('#2f5a3a'), false);
        boards.push({ draw, from: sf.P(-0.43, 0.052, 1.37), to: sf.P(0.43, 0.052, 1.37), h: 0.36 });
    };

    // The old stone walls through the wood, where the laser sees them (Laserdata skog, © Lantmäteriet,
    // processed): with openings where a path or a lane goes through.
    const yard = { m: solid, solid: walk, y: h, month: 1 };
    for (const [line, high] of WALLS) stoneWall(yard, line, high, 0.9, undefined, MOSSY);

    // ---- the club's board: u back along tee 1, v towards the mat ----------
    {
        const g = h(...TEE_BOARD);
        const f = new LocalFrame(...TEE_BOARD, angleOf(1) + Math.PI, g);
        for (const u of [-0.925, 0.925]) {
            box(f, u - 0.07, u + 0.07, -0.07, 0.07, -0.3, 2.35, TIMBER);
            // a strut from each post down to the ground behind it
            const top = f.P(u, -0.05, 1.8), foot = f.P(u, -1.5, 0), y = h(foot[0], foot[2]) - 0.1;
            for (const m of [solid, walk]) beamBetween(m, [top[0], top[2]], [foot[0], foot[2]], top[1], y, 0.1, 0.1, TIMBER);
        }
        box(f, -0.86, 0.86, -0.03, 0.02, 0.92, 2.14, BOARD_BACK);                 // the board's back
        box(f, -0.86, 0.86, -0.03, 0.05, 2.14, 2.2, TIMBER, false);               // the rail over it
        // the plank roof: two slopes over the board, ridge along it
        const ridge = 2.85, eave = 2.3, over = 0.72, L = 1.3;
        const slope = (s: number) => {
            const P = f.P;
            const a = P(-L, 0, ridge + 0.04), b = P(L, 0, ridge + 0.04), c = P(L, s * over, eave), d = P(-L, s * over, eave);
            solid.quad(a, b, c, d, ROOF, f.N(0, s * 0.6, 1));
            solid.quad(d, c, b, a, ROOF, f.N(0, -s * 0.6, -1));
            beamBetween(solid, [c[0], c[2]], [d[0], d[2]], g + eave - 0.08, g + eave - 0.08, 0.04, 0.12, FASCIA);
            // the rafters at the gables, open below as in the photo
            for (const u of [-L + 0.04, L - 0.04]) { const e = P(u, s * over, eave - 0.05), r = P(u, 0, ridge - 0.05); beamBetween(solid, [e[0], e[2]], [r[0], r[2]], e[1], r[1], 0.06, 0.12, FASCIA); }
        };
        slope(1); slope(-1);
        box(f, -L, L, -0.05, 0.05, ridge - 0.16, ridge - 0.02, TIMBER, false);    // the ridge beam, on the posts
        for (const u of [-0.925, 0.925]) box(f, u - 0.05, u + 0.05, -0.05, 0.05, 2.35, ridge - 0.1, TIMBER, false);
        boards.push({ draw: drawCourse, from: f.P(-0.85, 0.026, 0.93), to: f.P(0.85, 0.026, 0.93), h: 1.2 });
        // the sponsor's banner between the posts, below the board
        box(f, -0.86, 0.86, 0, 0.02, 0.16, 0.86, new Color('#f2f2ee'));
        boards.push({ draw: drawBanner, from: f.P(-0.85, 0.026, 0.17), to: f.P(0.85, 0.026, 0.17), h: 0.68 });
        // the black bin at the far post
        const [bx, , bz] = f.P(-1.27, 0.05, 0);
        const bin = new LocalFrame(bx, bz, f.angle, h(bx, bz));
        box(bin, -0.2, 0.2, -0.2, 0.2, 0, 0.85, BLACK);
        box(bin, -0.22, 0.22, -0.22, 0.22, 0.85, 0.9, BLACK, false);
    }

    // ---- fire pit: gravel pad, stone ring, grate and log benches ------------------------------
    {
        const c: XZ = [FIREPIT.reduce((s, p) => s + p[0], 0) / FIREPIT.length, FIREPIT.reduce((s, p) => s + p[1], 0) / FIREPIT.length];
        const g = h(...c);
        // gravel pad following the mapped outline, a hand's breadth above the turf
        for (let i = 0; i < FIREPIT.length; i++) {
            const a = FIREPIT[i], b = FIREPIT[(i + 1) % FIREPIT.length];
            solid.tri([c[0], g + 0.05, c[1]], [b[0], h(...b) + 0.04, b[1]], [a[0], h(...a) + 0.04, a[1]], GRAVEL, [0, 1, 0]);
        }
        const f = new LocalFrame(c[0], c[1], 0.3, g);
        const n = 11, R = 0.72;
        for (let i = 0; i < n; i++) {   // the ring of stones
            const a = (i / n) * Math.PI * 2;
            const s = f.sub(Math.cos(a) * R, Math.sin(a) * R, a);
            const k = 0.9 + 0.25 * Math.abs(Math.sin(i * 7.3));
            box(s, -0.16, 0.16, -0.19 * k, 0.19 * k, 0, 0.26 * k, STONE);
        }
        // ash and charcoal in the middle, a steel grate over half of it on two legs
        for (let i = 0; i < 12; i++) {
            const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
            solid.tri(f.P(0, 0, 0.08), f.P(Math.cos(a1) * 0.58, Math.sin(a1) * 0.58, 0.07), f.P(Math.cos(a0) * 0.58, Math.sin(a0) * 0.58, 0.07), ASH, [0, 1, 0]);
        }
        for (let i = -3; i <= 3; i++) box(f, -0.5, 0.15, i * 0.07 - 0.008, i * 0.07 + 0.008, 0.42, 0.44, STEEL, false);
        box(f, -0.5, -0.47, -0.24, 0.24, 0.4, 0.42, STEEL, false);
        box(f, 0.12, 0.15, -0.24, 0.24, 0.4, 0.42, STEEL, false);
        for (const v of [-0.24, 0.24]) box(f, -0.5, -0.47, v - 0.015, v + 0.015, 0, 0.42, STEEL, false);
        // log benches round it: split logs, flat side up, on two short blocks
        for (const a of [0.4, 2.5, 4.4]) {
            const s = f.sub(Math.cos(a) * 2.15, Math.sin(a) * 2.15, a + Math.PI / 2);
            box(s, -0.9, 0.9, -0.15, 0.15, 0.3, 0.46, LOG);
            box(s, -0.92, -0.9, -0.15, 0.15, 0.3, 0.46, LOG_END, false);
            box(s, 0.9, 0.92, -0.15, 0.15, 0.3, 0.46, LOG_END, false);
            for (const u of [-0.6, 0.6]) box(s, u - 0.13, u + 0.13, -0.13, 0.13, 0, 0.3, LOG);
        }
    }

    // ---- Hundleksparken: the fence itself is generated (OSM barrier=fence on the same way); here
    // its name board outside the middle of the west side, and a bench and a bin inside -----------
    {
        const ring = DOG_PARK;
        const a = ring[0], b = ring[1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const d: XZ = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], inward: XZ = [d[1], -d[0]];
        const mid: XZ = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const signAt: XZ = [mid[0] - inward[0] * 0.4, mid[1] - inward[1] * 0.4];
        const sf = new LocalFrame(signAt[0], signAt[1], Math.atan2(d[1], d[0]), h(...signAt));
        waymark(sf, drawDogPark);
        // a bench and a dog-waste bin inside, near the west side
        const inside = (s: number, t: number): XZ => [mid[0] + d[0] * s + inward[0] * t, mid[1] + d[1] * s + inward[1] * t];
        bench(yard, ...inside(4, 2.2), Math.atan2(d[1], d[0]), 1.6, BENCH);
        const wf = new LocalFrame(...inside(-2.5, 1.0), 0, h(...inside(-2.5, 1.0)));
        box(wf, -0.03, 0.03, -0.03, 0.03, 0, 0.75, STEEL);
        box(wf, -0.2, 0.2, 0.03, 0.33, 0.55, 1.0, new Color('#2f6a3a'));
    }

    return { solid: solid.geometry(), collider: walk.trimesh(), boards };
}

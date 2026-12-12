// The things by the football pitch off Radhusvägen that the pipeline doesn't make (see refs.md):
//   - the club's information board (Älmhult Discgolf), in the wood south-west of
//     the pitch, facing the path just west of it: two timber posts under a small plank roof, the course board and a
//     sponsor banner below it, and a black bin beside it;
//   - the fire pit south of the pitch (OSM w802866051): a gravel pad, a ring of stones with a grill
//     grate and log benches round it;
//   - the course map board of the 9-hole Älmhult Discgolfpark, beside its tee 1 west of the path
//     (holes in discgolf9.ts): one face on two steel posts; and the tee of hole 1 and the baskets
//     of holes 1 and 9 (course.ts);
//   - at Hundleksparken (OSM w1558506102), the fenced dog park east of the pitch (its fence is
//     generated from the same way): the name board, and a bench and a bin inside.
// Plain geometry, so it can be built without a scene. Returns the vertex-coloured solid parts and
// one trimesh of everything you bump into. The text on the
// boards is drawn by tile.tsx (signs.ts), at the places `boards` gives.
import { Color } from 'three';
import { LocalFrame, MeshBuilder, beamBetween, frameBox, type V3, type DiscBasket } from '@elmhood/town-kit';
import { NINE_BOARD } from './discgolf9.ts';
import { addCourse } from './course.ts';
import { night, pathLamps } from './night.ts';
import type { GenTile } from '@elmhood/town-kit';

export type XZ = [number, number];
type H = (x: number, z: number) => number;

/** The club's board: where the user put it (56.544995, 14.145970), east of the path. */
export const TEE_BOARD: XZ = [549.8, 667.7];
/** The fire pit (OSM w802866051), as mapped. */
export const FIREPIT: XZ[] = [[552.39, 640.04], [557.83, 641.63], [557.01, 646.31], [551.68, 645.99], [552, 643.31]];
/** Hundleksparken (OSM w1558506102), the fence line as mapped (drawn by the pipeline). */
export const DOG_PARK: XZ[] = [[581.47, 572.88], [588.24, 598.98], [627.94, 588.71], [621.16, 562.61]];

const TIMBER = new Color('#5a4232'), ROOF = new Color('#3f3129'), FASCIA = new Color('#2e241e');
const BOARD_BACK = new Color('#6b5240'), BLACK = new Color('#1d1e1f'), STEEL = new Color('#2b2d2f');
const GRAVEL = new Color('#7d766a'), STONE = new Color('#7d7a74'), ASH = new Color('#2f2c29');
const LOG = new Color('#6e5440'), LOG_END = new Color('#b89a72');
const BENCH = new Color('#7a5a3e');
const POST = new Color('#2c3a33');

/** Where a text board goes: bottom-left and bottom-right corner (as seen from the front), height,
 *  optionally its own texture resolution (pixels per metre), and which hole a hole sign is for. */
export type Board = { id: 'course' | 'banner' | 'dogpark' | 'nine' | 'hole'; from: V3; to: V3; h: number; ppm?: number; hole?: number };

export function buildPark(h: H, tile: GenTile) {
    const solid = new MeshBuilder(), walk = new MeshBuilder(), lit = night();
    const boards: Board[] = [];
    /** A box that is both drawn and solid. */
    const box = (f: LocalFrame, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, col: Color, collide = true) => {
        frameBox(solid, f, u0, u1, v0, v1, y0, y1, col);
        if (collide) frameBox(walk, f, u0, u1, v0, v1, y0, y1, col);
    };

    // ---- the club's board: u along the board (south), v towards the path (west) ----------
    {
        const g = h(...TEE_BOARD);
        const f = new LocalFrame(TEE_BOARD[0], TEE_BOARD[1], Math.PI / 2, g);
        for (const u of [-1.62, 1.62]) box(f, u - 0.075, u + 0.075, -0.075, 0.075, -0.3, 2.42, TIMBER);
        box(f, -1.55, 1.55, -0.04, 0.0, 0.8, 2.2, BOARD_BACK);                   // the board's back
        box(f, -1.55, 1.55, -0.02, 0.05, 2.14, 2.22, TIMBER, false);              // frame round it
        box(f, -1.55, 1.55, -0.02, 0.05, 0.78, 0.86, TIMBER, false);
        box(f, -1.69, 1.69, -0.09, 0.09, 2.36, 2.46, TIMBER, false);              // top beam
        // the plank roof: two shallow slopes over the board, ridge along it
        const ridge = 2.78, eave = 2.42, over = 0.72, L = 1.95;
        const slope = (s: number) => {
            const P = f.P;
            const a = P(-L, 0, ridge + 0.04), b = P(L, 0, ridge + 0.04), c = P(L, s * over, eave), d = P(-L, s * over, eave);
            solid.quad(a, b, c, d, ROOF, f.N(0, s * 0.5, 1));
            solid.quad(d, c, b, a, ROOF, f.N(0, -s * 0.5, -1));
            beamBetween(solid, [c[0], c[2]], [d[0], d[2]], eave - 0.12, eave - 0.12, 0.04, 0.14, FASCIA);
        };
        slope(1); slope(-1);
        for (const u of [-L, L]) {   // gable ends
            const P = f.P;
            solid.tri(P(u, -over, eave), P(u, over, eave), P(u, 0, ridge), FASCIA, f.N(Math.sign(u), 0, 0));
            solid.tri(P(u, over, eave), P(u, -over, eave), P(u, 0, ridge), FASCIA, f.N(-Math.sign(u), 0, 0));
        }
        boards.push({ id: 'course', from: f.P(-1.5, 0.056, 0.86), to: f.P(1.5, 0.056, 0.86), h: 1.28 });
        // the sponsor banner on two low stakes in front of the posts' feet
        for (const u of [-1.15, 1.15]) box(f, u - 0.03, u + 0.03, 0.12, 0.17, -0.2, 0.78, TIMBER);
        box(f, -1.25, 1.25, 0.17, 0.19, 0.18, 0.76, new Color('#f2f2ee'));
        boards.push({ id: 'banner', from: f.P(-1.22, 0.195, 0.2), to: f.P(1.22, 0.195, 0.2), h: 0.54 });
        // black bin to the left of the board
        const bin = f.sub(-2.15, 0.35, 0);
        box(bin, -0.27, 0.27, -0.27, 0.27, 0, 0.92, BLACK);
        box(bin, -0.3, 0.3, -0.3, 0.3, 0.92, 0.98, BLACK, false);
    }

    // ---- the 9-hole course's map board: u along the board (south), v to the front (west), where
    // you stand to read it, looking east like the map (east is up on it) -------------------------
    {
        const f = new LocalFrame(NINE_BOARD[0], NINE_BOARD[1], Math.PI / 2, h(...NINE_BOARD));
        for (const u of [-0.83, 0.83]) box(f, u - 0.04, u + 0.04, -0.1, -0.02, -0.4, 1.95, POST);
        box(f, -0.8, 0.8, -0.02, 0.0, 0.78, 1.88, POST);                         // the plate behind the print
        box(f, -0.8, 0.8, -0.02, 0.02, 1.86, 1.89, POST, false);                 // its rim
        box(f, -0.8, 0.8, -0.02, 0.02, 0.77, 0.8, POST, false);
        boards.push({ id: 'nine', from: f.P(-0.77, 0.024, 0.81), to: f.P(0.77, 0.024, 0.81), h: 1.04, ppm: 900 });
    }

    // ---- the 9-hole course's tees, signs and baskets that stand in this tile (course.ts) --------
    const baskets: DiscBasket[] = [];
    addCourse('+2_-3', h, solid, walk, boards, lit, baskets);
    pathLamps(tile, h, solid, walk, lit);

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
        box(sf, -0.04, 0.04, -0.03, 0.03, -0.2, 1.75, TIMBER);
        box(sf, -0.45, 0.45, 0.03, 0.05, 1.35, 1.75, new Color('#2f5a3a'), false);
        // the board faces out of the park (+v is away from it); seen from there, -u is on the left
        boards.push({ id: 'dogpark', from: sf.P(-0.43, 0.052, 1.37), to: sf.P(0.43, 0.052, 1.37), h: 0.36 });
        // a bench and a dog-waste bin inside, near the west side
        const inside = (s: number, t: number): XZ => [mid[0] + d[0] * s + inward[0] * t, mid[1] + d[1] * s + inward[1] * t];
        const bf = new LocalFrame(...inside(4, 2.2), Math.atan2(d[1], d[0]), h(...inside(4, 2.2)));
        box(bf, -0.8, 0.8, -0.2, 0.2, 0.42, 0.47, BENCH);
        box(bf, -0.8, 0.8, -0.24, -0.2, 0.47, 0.85, BENCH);
        for (const u of [-0.65, 0.65]) box(bf, u - 0.04, u + 0.04, -0.2, 0.2, 0, 0.42, STEEL);
        const wf = new LocalFrame(...inside(-2.5, 1.0), 0, h(...inside(-2.5, 1.0)));
        box(wf, -0.03, 0.03, -0.03, 0.03, 0, 0.75, STEEL);
        box(wf, -0.2, 0.2, 0.03, 0.33, 0.55, 1.0, new Color('#2f6a3a'));
    }

    return { solid: solid.geometry(), collider: walk.trimesh(), boards, night: lit, baskets };
}

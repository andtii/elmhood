// The post at a level crossing: the cross, and where there is one the signal under it and the bell on top.
// One model for every crossing: those with lights (model.ts), those out in the country with the cross alone,
// which the light ground's worker stands up (world/light/roads.ts), and those on foot in town (world/props/signs.ts). In its own frame, +z its front.
import { hood } from '../world/lens.ts';
import { Geo, hex, type V3 } from '../world/nature/geo.ts';

export const GREY = hex('#9aa0a3'), DARK = hex('#4c5154'), WHITE = hex('#eeeee6'), YELLOW = hex('#f5c518'), RED = hex('#c8232c');
const BLACK = hex('#17181a'), LID = hex('#6a7073');

/** The signal's lamps in a post's own frame (+z front): two red over a white one. */
const LAMP_Y = 2.1;
export const LAMP_Z = 0.15, LAMP_R = 0.1;
export const LAMPS: Record<'red1' | 'red2' | 'white', [number, number]> = { red1: [-0.2, LAMP_Y], red2: [0.2, LAMP_Y], white: [0, LAMP_Y - 0.36] };
const CROSS_Y = 3.15;
/** How high the post itself is (m). */
export const POST_TOP = CROSS_Y + 0.45;

/** A flat board in the plane z, `w` × `h`, turned `a` about its middle (cx, cy); front and back. */
export function board(g: Geo, cx: number, cy: number, z: number, w: number, h: number, a: number, front: typeof GREY, back = GREY) {
    const c = Math.cos(a), s = Math.sin(a);
    const p = (x: number, y: number, d: number): V3 => [cx + x * c - y * s, cy + x * s + y * c, z + d];
    const pts = [p(-w / 2, -h / 2, 0), p(w / 2, -h / 2, 0), p(w / 2, h / 2, 0), p(-w / 2, h / 2, 0)];
    g.fan(pts, [0, 0, 1], front);
    g.fan(pts.map(([x, y, d]) => [x, y, d - 0.015] as V3).reverse(), [0, 0, -1], back);
}

export function post(lights: boolean, tracks: number): Geo {
    const g = new Geo();
    g.tube([0, -0.3, 0], [0, POST_TOP, 0], 0.05, 0.05, 8, GREY);
    // the cross: yellow with a red edge; over more than one track a half cross below it
    const A = 0.6;
    for (const a of [A, -A]) { const z = a > 0 ? 0.07 : 0.085; board(g, 0, CROSS_Y, z, 1.24, 0.17, a, RED); board(g, 0, CROSS_Y, z + 0.006, 1.17, 0.1, a, YELLOW); }
    // the clamps that hold it to the post
    for (const y of [CROSS_Y - 0.09, CROSS_Y + 0.09]) g.box([-0.065, y - 0.018, -0.062], [0.065, y + 0.018, 0.068], DARK);
    if (tracks > 1) for (const k of [1, -1]) {
        const x = k * 0.29, y = CROSS_Y - 0.5, a = -k * A;
        board(g, x, y, 0.07, 0.68, 0.17, a, RED); board(g, x, y, 0.076, 0.61, 0.1, a, YELLOW);
    }
    if (!lights) return g;
    // the signal: a black three-cornered board with a white edge, point down
    const tri = (r: number, z: number): V3[] => [[0, LAMP_Y - 0.17 - 0.52 * r, z], [0.5 * r, LAMP_Y - 0.17 + 0.36 * r, z], [-0.5 * r, LAMP_Y - 0.17 + 0.36 * r, z]];
    g.fan(tri(1, 0.07), [0, 0, 1], WHITE);
    g.fan(tri(0.9, 0.08), [0, 0, 1], BLACK);
    g.fan(tri(1, 0.06).reverse(), [0, 0, -1], GREY);
    // behind it the box its lamps sit in, with its lid and the lid's screws, the clamps round the post, and the cable down it
    const deep = tri(0.72, -0.12), near = tri(0.78, 0.06);
    g.fan([...deep].reverse(), [0, 0, -1], DARK);
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, [a, b] = [near[i]!, near[j]!]; g.fan([a, b, deep[j]!, deep[i]!], [b[1] - a[1], a[0] - b[0], 0], DARK); }
    g.fan(tri(0.6, -0.128).reverse(), [0, 0, -1], LID);
    for (const [x, y] of tri(0.5, 0)) g.box([x - 0.012, y - 0.012, -0.136], [x + 0.012, y + 0.012, -0.127], DARK);
    g.tube([0.03, 0.35, -0.055], [0.03, LAMP_Y - 0.5, -0.055], 0.014, 0.014, 5, BLACK);
    g.box([-0.075, 0.25, -0.13], [0.075, 0.5, -0.045], DARK);
    for (const [x, y] of Object.values(LAMPS)) { g.tube([x, y, 0.08], [x, y, LAMP_Z + 0.02], LAMP_R + 0.02, LAMP_R + 0.02, 12, BLACK); hood(g, x, y, LAMP_Z + 0.02, 0.36, LAMP_R + 0.02, BLACK); }
    // the bell on top
    const t = POST_TOP;
    g.tube([0, t, 0], [0, t + 0.1, 0], 0.15, 0.13, 12, DARK);
    g.fan(Array.from({ length: 12 }, (_, i): V3 => { const q = (i / 12) * Math.PI * 2; return [Math.cos(q) * 0.15, t, Math.sin(q) * 0.15]; }), [0, -1, 0], DARK);
    g.tube([0, t + 0.1, 0], [0, t + 0.17, 0], 0.13, 0.02, 12, DARK);
    return g;
}

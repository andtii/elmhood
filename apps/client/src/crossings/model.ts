// A level crossing's things as geometry: posts with the cross and the signal, the machines that lift
// the barriers and the gantries in one mesh, the barriers in another (one model, an instance each), the
// lamps apart (they light up). Shapes after the photos and the standard named in docs/design/crossings.md.
import { BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { Geo, hex, type V3 } from '../world/nature/geo.ts';
import type { Crossing } from '@elmhood/protocol';
import { at, project, type Line } from '../world/rail/railData.ts';
import { RAIL_C } from '../world/rail/rails.ts';
import { ARM_UP, ARM_Y, type Arm, type Gantry, type Layout, type Post } from './layout.ts';

const GREY = hex('#9aa0a3'), DARK = hex('#4c5154'), BLACK = hex('#17181a'), WHITE = hex('#eeeee6'), YELLOW = hex('#f5c518'), RED = hex('#c8232c');

/** The signal's lamps in a post's own frame (+z front): two red over a white one. */
const LAMP_Y = 2.1, LAMP_Z = 0.15, LAMP_R = 0.1;
const LAMPS: Record<'red1' | 'red2' | 'white', [number, number]> = { red1: [-0.2, LAMP_Y], red2: [0.2, LAMP_Y], white: [0, LAMP_Y - 0.36] };
const CROSS_Y = 3.15;

/** A flat board in the plane z, `w` × `h`, turned `a` about its middle (cx, cy); front and back. */
function board(g: Geo, cx: number, cy: number, z: number, w: number, h: number, a: number, front: typeof GREY, back = GREY) {
    const c = Math.cos(a), s = Math.sin(a);
    const p = (x: number, y: number, d: number): V3 => [cx + x * c - y * s, cy + x * s + y * c, z + d];
    const pts = [p(-w / 2, -h / 2, 0), p(w / 2, -h / 2, 0), p(w / 2, h / 2, 0), p(-w / 2, h / 2, 0)];
    g.fan(pts, [0, 0, 1], front);
    g.fan(pts.map(([x, y, d]) => [x, y, d - 0.015] as V3).reverse(), [0, 0, -1], back);
}

function post(p: Post, tracks: number): Geo {
    const g = new Geo();
    g.tube([0, -0.3, 0], [0, CROSS_Y + 0.45, 0], 0.05, 0.05, 8, GREY);
    // the cross: yellow with a red edge; over more than one track a half cross below it
    const A = 0.6;
    for (const a of [A, -A]) { const z = a > 0 ? 0.07 : 0.085; board(g, 0, CROSS_Y, z, 1.24, 0.17, a, RED); board(g, 0, CROSS_Y, z + 0.006, 1.17, 0.1, a, YELLOW); }
    if (tracks > 1) for (const k of [1, -1]) {
        const x = k * 0.29, y = CROSS_Y - 0.5, a = -k * A;
        board(g, x, y, 0.07, 0.68, 0.17, a, RED); board(g, x, y, 0.076, 0.61, 0.1, a, YELLOW);
    }
    if (!p.lights) return g;
    // the signal: a black three-cornered board with a white edge, point down
    const tri = (r: number, z: number): V3[] => [[0, LAMP_Y - 0.17 - 0.52 * r, z], [0.5 * r, LAMP_Y - 0.17 + 0.36 * r, z], [-0.5 * r, LAMP_Y - 0.17 + 0.36 * r, z]];
    g.fan(tri(1, 0.07), [0, 0, 1], WHITE);
    g.fan(tri(0.9, 0.08), [0, 0, 1], BLACK);
    g.fan(tri(1, 0.06).reverse(), [0, 0, -1], GREY);
    for (const [x, y] of Object.values(LAMPS)) g.tube([x, y, 0.08], [x, y, LAMP_Z + 0.06], LAMP_R + 0.02, LAMP_R + 0.02, 10, BLACK);
    // the bell on top
    const t = CROSS_Y + 0.45;
    g.tube([0, t, 0], [0, t + 0.1, 0], 0.15, 0.13, 12, DARK);
    g.tube([0, t + 0.1, 0], [0, t + 0.17, 0], 0.13, 0.02, 12, DARK);
    return g;
}

function machine(): Geo {
    const g = new Geo();
    g.box([-0.22, -0.3, -0.3], [0.22, 1.15, 0.12], GREY);
    g.box([-0.25, 1.15, -0.33], [0.25, 1.2, 0.15], DARK);
    return g;
}

/** Yellow with a red edge and a red flash: the wire above is live. */
function gantry(o: Gantry, ya: number, yb: number): Geo {
    const g = new Geo(), top = Math.max(ya, yb) + 4.6, r = 0.07;
    g.tube([o.a[0], ya - 0.3, o.a[1]], [o.a[0], top + 0.1, o.a[1]], r, r, 8, GREY);
    g.tube([o.b[0], yb - 0.3, o.b[1]], [o.b[0], top + 0.1, o.b[1]], r, r, 8, GREY);
    g.tube([o.a[0], top, o.a[1]], [o.b[0], top, o.b[1]], 0.05, 0.05, 6, GREY);
    const sign = new Geo();
    board(sign, 0, 0, 0.09, 1.1, 0.5, 0, RED); board(sign, 0, 0, 0.096, 1.02, 0.42, 0, YELLOW);
    sign.fan([[0.05, 0.17, 0.1], [-0.1, -0.03, 0.1], [0, -0.03, 0.1]], [0, 0, 1], RED);
    sign.fan([[-0.05, -0.17, 0.1], [0.1, 0.03, 0.1], [0, 0.03, 0.1]], [0, 0, 1], RED);
    g.append(sign, [(o.a[0] + o.b[0]) / 2, top, (o.a[1] + o.b[1]) / 2], Math.atan2(o.nx, o.nz));
    return g;
}

export type Heights = (x: number, z: number) => number;

/** Everything that stands still, in world coordinates. */
export function standing(l: Layout, tracks: number, y: Heights): BufferGeometry {
    const g = new Geo();
    for (const p of l.posts) g.append(post(p, tracks), [p.x, y(p.x, p.z), p.z], Math.atan2(p.nx, p.nz));
    for (const a of l.arms) g.append(machine(), [a.x, y(a.x, a.z), a.z], armYaw(a));
    for (const o of l.gantries) g.append(gantry(o, y(...o.a), y(...o.b)));
    return g.geometry();
}

/** Both posts' lamps of one kind, as discs in world coordinates. */
export function lampGeo(l: Layout, kind: keyof typeof LAMPS, y: Heights): { geo: BufferGeometry; at: V3[] } {
    const g = new Geo(), at: V3[] = [], [lx, ly] = LAMPS[kind];
    for (const p of l.posts) {
        if (!p.lights) continue;
        const disc = new Geo(), pts: V3[] = [];
        for (let i = 0; i < 14; i++) { const a = (i / 14) * 2 * Math.PI; pts.push([lx + Math.cos(a) * LAMP_R, ly + Math.sin(a) * LAMP_R, LAMP_Z]); }
        disc.fan(pts, [0, 0, 1], WHITE);
        const yaw = Math.atan2(p.nx, p.nz), o: V3 = [p.x, y(p.x, p.z), p.z];
        g.append(disc, o, yaw);
        at.push([o[0] + lx * Math.cos(yaw) + 0.3 * Math.sin(yaw), o[1] + ly, o[2] - lx * Math.sin(yaw) + 0.3 * Math.cos(yaw)]);
    }
    return { geo: g.geometry(), at };
}

/** A barrier `len` m long, reaching along +x from what it turns on: red and yellow, a weight behind. */
export function armGeo(len: number): BufferGeometry {
    const g = new Geo(), n = Math.max(3, Math.round(len / 0.5)), w = len / n;
    for (let i = 0; i < n; i++) g.box([i * w, -0.06, 0.13], [(i + 1) * w, 0.07, 0.17], i % 2 ? YELLOW : RED);
    g.box([-0.55, -0.09, 0.1], [0, 0.1, 0.2], DARK);
    return g.geometry();
}

const STEEL = hex('#b9bcbd'), GAP = hex('#26282a');
/** A rail's width and the groove's beside it, how far over the street they lie, and the path's asphalt over the ground (m). */
const HEAD = 0.07, GROOVE = 0.065, LIFT = 0.025, PATH = 0.03;
/** The rails where they lie in the street, along `tracks`: each with its groove on the inner side. `paved` is the height
 *  of the street's surface, null beside it (there the rails are the track's own); the path has none of its own, so `ground` + its asphalt. */
export function railsIn(c: Crossing, tracks: Line[], paved: (x: number, z: number) => number | null, ground: Heights): BufferGeometry {
    const g = new Geo(), [dx, dz] = c.dir as [number, number], here = { x: 0, y: 0, z: 0, tx: 0, tz: 1, i: 0 };
    const inStreet = (x: number, z: number): V3 | null => {
        const side = -dz * (x - c.x) + dx * (z - c.z);
        const y = c.path && Math.abs(side - c.path.side) <= c.path.half ? ground(x, z) + PATH : paved(x, z);
        return y === null ? null : [x, y + LIFT, z];
    };
    for (const l of tracks) {
        const near = project(l, c.x, c.z);
        if (near.d > c.reach) continue;
        const from = Math.max(0, near.s - OVER), n = Math.ceil((Math.min(l.len, near.s + OVER) - from) / 0.25);
        for (const k of [1, -1]) for (const [a, b, col] of [[RAIL_C - HEAD / 2, RAIL_C + HEAD / 2, STEEL], [RAIL_C - HEAD / 2 - GROOVE, RAIL_C - HEAD / 2, GAP]] as const) {
            let last: (V3 | null)[] = [];
            for (let i = 0; i <= n; i++) {
                at(l, from + i * 0.25, here, here.i);
                const now = [a, b].map((w) => inStreet(here.x - here.tz * w * k, here.z + here.tx * w * k));
                const quad = [last[0], last[1], now[1], now[0]].filter((p): p is V3 => !!p);
                if (quad.length === 4) g.fan(k > 0 ? quad : quad.reverse(), [0, 1, 0], col);
                last = now;
            }
        }
    }
    return g.geometry();
}
/** How far along a track from the crossing's middle the street can reach (m). */
const OVER = 15;

/** Turns +x into the way the barrier reaches. */
export const armYaw = (a: Arm) => Math.atan2(-a.dz, a.dx);
const q = new Quaternion(), tilt = new Quaternion(), UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), one = new Vector3(1, 1, 1), p = new Vector3();
/** Barrier `a`, `down` 0..1 of the way, its axle over the road's height `y`. */
export function armMatrix(a: Arm, y: number, down: number, out: Matrix4): Matrix4 {
    q.setFromAxisAngle(UP, armYaw(a)).multiply(tilt.setFromAxisAngle(Z, ARM_UP * (1 - ease(down))));
    return out.compose(p.set(a.x, y + ARM_Y, a.z), q, one);
}
/** Gently off and gently to rest. */
export const ease = (u: number) => u * u * (3 - 2 * u);

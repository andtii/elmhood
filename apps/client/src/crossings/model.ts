// A level crossing's things as geometry: posts with the cross and the signal (post.ts), the machines that lift
// the barriers and the gantries in one mesh, the barriers in another (one model, an instance each), the
// lamps apart (they light up). Shapes after the photos and the standard named in docs/design/crossings.md.
import { BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { Geo, hex, type V3 } from '../world/nature/geo.ts';
import type { Crossing } from '@elmhood/protocol';
import { lens } from '../world/lens.ts';
import { at, project, type Line } from '../world/rail/railData.ts';
import { RAIL_C } from '../world/rail/rails.ts';
import { JOINT, PANEL_HALF, SLAB_GREY } from '../world/light/crossings.ts';
import { ARM_UP, ARM_Y, type Arm, type Gantry, type Layout } from './layout.ts';
import { board, DARK, GREY, LAMPS, LAMP_R, LAMP_Z, post, RED, YELLOW } from './post.ts';

const CONCRETE = hex('#8d8b85'), PANEL = hex('#a9afb1');
function machine(): Geo {
    const g = new Geo();
    g.box([-0.34, -0.3, -0.42], [0.34, 0.1, 0.24], CONCRETE);
    g.box([-0.22, 0.1, -0.3], [0.22, 1.15, 0.12], GREY);
    g.box([-0.25, 1.15, -0.33], [0.25, 1.2, 0.15], DARK);
    // the lid to its works, and the axle the barrier turns on
    g.box([-0.16, 0.3, -0.315], [0.16, 0.85, -0.3], PANEL);
    g.tube([0, ARM_Y, 0.1], [0, ARM_Y, 0.24], 0.08, 0.08, 8, DARK);
    return g;
}
/** The grey cabinet with the crossing's works, doors with a yellow mark on +z. */
function cabinet(): Geo {
    const g = new Geo();
    g.box([-0.85, -0.4, -0.42], [0.85, 0.12, 0.42], CONCRETE);
    g.box([-0.8, 0.12, -0.36], [0.8, 1.6, 0.36], PANEL);
    g.box([-0.86, 1.6, -0.42], [0.86, 1.67, 0.42], DARK);
    for (const x of [-0.78, 0.02]) g.box([x, 0.2, 0.36], [x + 0.76, 1.54, 0.375], GREY);
    g.box([-0.07, 0.8, 0.375], [-0.04, 1.0, 0.4], DARK);
    g.fan([[-0.55, 1.12, 0.38], [-0.27, 1.12, 0.38], [-0.41, 1.36, 0.38]], [0, 0, 1], YELLOW);
    for (let i = 0; i < 4; i++) g.box([0.2, 1.28 + i * 0.05, 0.375], [0.6, 1.3 + i * 0.05, 0.382], DARK);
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
    for (const p of l.posts) g.append(post(p.lights, tracks), [p.x, y(p.x, p.z), p.z], Math.atan2(p.nx, p.nz));
    for (const a of l.arms) g.append(machine(), [a.x, y(a.x, a.z), a.z], armYaw(a));
    const c = l.cabinet;
    g.append(cabinet(), [c.x, y(c.x, c.z), c.z], Math.atan2(c.nx, c.nz));
    for (const o of l.gantries) g.append(gantry(o, y(...o.a), y(...o.b)));
    return g.geometry();
}

/** Both posts' lamps of one kind, as lenses in world coordinates. */
export function lampGeo(l: Layout, kind: keyof typeof LAMPS, y: Heights): { geo: BufferGeometry; at: V3[] } {
    const g = new Geo(), at: V3[] = [], [lx, ly] = LAMPS[kind];
    for (const p of l.posts) {
        if (!p.lights) continue;
        const disc = new Geo();
        lens(disc, lx, ly, LAMP_Z, LAMP_R);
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
    // behind the axle two bars with the weights that balance it
    for (const z of [0.09, 0.19]) g.box([-0.62, -0.05, z], [0, 0.05, z + 0.02], DARK);
    g.box([-0.98, -0.2, 0.05], [-0.6, 0.2, 0.25], GREY);
    g.box([-0.86, -0.23, 0.04], [-0.82, 0.23, 0.26], DARK); g.box([-0.73, -0.23, 0.04], [-0.69, 0.23, 0.26], DARK);
    return g.geometry();
}

const STEEL = hex('#b9bcbd'), GAP = hex('#26282a'), SLAB = hex(SLAB_GREY), LINE = hex('#dcdcd4');
/** A rail's width and the groove's beside it, how far over the street they lie, and the path's asphalt over the ground (m). */
const HEAD = 0.07, GROOVE = 0.065, LIFT = 0.025, PATH = 0.03;
/** The slabs lie this much over the street (m), under the rails' heads; they butt with a gap this wide. */
const SLAB_LIFT = 0.012, SEAM = 0.035, PIECE = JOINT / 6;
/** The rails where they lie in the street, along `tracks`: each with its groove on the inner side, between slabs of concrete as out in the country (world/light/crossings.ts), and the
 *  stop lines before them. `paved` is the height
 *  of the street's surface, null beside it (there the rails are the track's own); the path has none of its own, so `ground` + its asphalt. */
export function* railsIn(c: Crossing, tracks: Line[], paved: (x: number, z: number) => number | null, ground: Heights, stops: Layout['stops'] = []): Generator<void, BufferGeometry> {
    const g = new Geo(), [dx, dz] = c.dir as [number, number], here = { x: 0, y: 0, z: 0, tx: 0, tz: 1, i: 0 };
    // (each point asked for once: neighbouring pieces share theirs, and `paved` is a ray into the ground)
    const had = new Map<string, V3 | null>();
    const inStreet = (x: number, z: number): V3 | null => {
        const key = `${x.toFixed(3)},${z.toFixed(3)}`, was = had.get(key);
        if (was !== undefined) return was;
        const side = -dz * (x - c.x) + dx * (z - c.z);
        const y = c.path && Math.abs(side - c.path.side) <= c.path.half ? ground(x, z) + PATH : paved(x, z);
        const p: V3 | null = y === null ? null : [x, y + LIFT, z];
        had.set(key, p);
        return p;
    };
    for (const l of tracks) {
        const near = project(l, c.x, c.z);
        if (near.d > c.reach) continue;
        const from = Math.max(0, near.s - OVER), n = Math.ceil((Math.min(l.len, near.s + OVER) - from) / 0.25);
        // the slabs: between the rails and on either side, a new one every JOINT m
        // (in strips, or the street's folds came up through their middles)
        const inner = RAIL_C - HEAD / 2 - GROOVE, outer = RAIL_C + HEAD / 2, mid = (outer + PANEL_HALF) / 2;
        for (const [a, b] of [[-PANEL_HALF, -mid], [-mid, -outer], [-inner, -inner / 2], [-inner / 2, 0], [0, inner / 2], [inner / 2, inner], [outer, mid], [mid, PANEL_HALF]] as const) for (let i = 0; i * PIECE < n * 0.25; i++) {
            const s = i * PIECE, row = [s + (i % 6 ? 0 : SEAM), s + PIECE].map((u) => { at(l, from + u, here); return [a, b].map((w) => inStreet(here.x - here.tz * w, here.z + here.tx * w)); });
            if (i % 12 === 11) yield;
            const quad = [row[0]![0], row[0]![1], row[1]![1], row[1]![0]].filter((p): p is V3 => !!p).map(([x, y, z]): V3 => [x, y - LIFT + SLAB_LIFT, z]);
            if (quad.length === 4) g.fan(quad, [0, 1, 0], SLAB);
        }
        for (const k of [1, -1]) for (const [a, b, col] of [[RAIL_C - HEAD / 2, RAIL_C + HEAD / 2, STEEL], [RAIL_C - HEAD / 2 - GROOVE, RAIL_C - HEAD / 2, GAP]] as const) {
            let last: (V3 | null)[] = [];
            for (let i = 0; i <= n; i++) {
                at(l, from + i * 0.25, here, here.i);
                const now = [a, b].map((w) => inStreet(here.x - here.tz * w * k, here.z + here.tx * w * k));
                const quad = [last[0], last[1], now[1], now[0]].filter((p): p is V3 => !!p);
                if (quad.length === 4) g.fan(k > 0 ? quad : quad.reverse(), [0, 1, 0], col);
                last = now;
                if (i % 24 === 23) yield;
            }
        }
    }
    // in pieces, so that they follow the road's fall
    for (const { a, b, nx, nz } of stops) for (let i = 0; i < 4; i++) {
        const on = (f: number, out: number): V3 | null => { const x = a[0] + (b[0] - a[0]) * f + nx * out, z = a[1] + (b[1] - a[1]) * f + nz * out, y = paved(x, z); return y === null ? null : [x, y + SLAB_LIFT, z]; };
        const [p, r, o, e] = [on(i / 4, 0), on((i + 1) / 4, 0), on((i + 1) / 4, STOP_W), on(i / 4, STOP_W)];
        if (!p || !r || !o || !e) continue;
        const up = (r[2] - p[2]) * (o[0] - p[0]) - (r[0] - p[0]) * (o[2] - p[2]);
        g.fan(up > 0 ? [p, r, o, e] : [e, o, r, p], [0, 1, 0], LINE);
    }
    return g.geometry();
}
/** How wide a stop line is (m). */
const STOP_W = 0.4;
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

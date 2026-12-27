// Builds a vehicle's geometry: triangles with a surface each (colour, how it shines, what lights it)
// and, for the wheels, the axle they turn round (material.ts does the turning). A vehicle has two
// models in one set of vertices, told apart by their range of the index: the near one (wheels in
// full) and the far one, which also throws the near one's shadow.
// Vehicle frame: -z forward (like the players at yaw 0), x to the right, y up from the road.
import { BufferAttribute, BufferGeometry, Color, Float32BufferAttribute } from 'three';
import type { V3 } from '@elmhood/town-kit';
import { whole } from '../world/slots.ts';
import { Rows } from './rows.ts';

/** What a surface is (material.ts). */
export const PLAIN = 0, PAINT = 1, GLASS = 2, HEAD = 3, TAIL = 4, LEFT_LAMP = 5, RIGHT_LAMP = 6, SALOON = 7, PLATE = 8, SIGN = 9, INSIDE = 10;
/** Glass this smooth or smoother is a mirror: all it shows is the sky and the street. */
export const MIRRORS = 0.02;
/** How a part moves: with the body, rolling, rolling and steering, steering only, fixed to the axle, a door's leaf, or a wiper. */
export const BODY = 0, ROLLS = 1, STEERS_ROLLING = 2, STEERS = 3, AXLE = 4, SLIDES = 5, WIPES = 6;

export type Surface = { c: Color; kind: number; rough: number; metal: number };
export const surface = (c: string, rough = 0.6, metal = 0, kind = PLAIN): Surface => ({ c: new Color(c), kind, rough, metal });

/** What is drawn on, from the car's own picture (material.ts `pictured`): a point of it, 0..1 from its lower left; a stretch, left, foot, right, top. */
export type At = [number, number];
export type Cut = readonly [x0: number, y0: number, x1: number, y1: number];
/** In a part's z: its colour is multiplied by the picture's. */
export const PICTURED = 9;

/** The dark of a joint between panels, a door's edge. */
export const SEAM = surface('#15161a', 0.7);

/** Where a part turns: the wheel's middle (x, height = radius, z), and how; a door's leaf: how far along it slides (x). */
type Part = { x: number; y: number; z: number; how: number };
const STILL: Part = { x: 0, y: 0, z: 0, how: BODY }, DRAWN_ON: Part = { x: 0, y: 0, z: PICTURED, how: BODY };
type Tri = { p: [V3, V3, V3]; s: Surface; part: Part; uv?: [V2, V2, V2] };
type V2 = [number, number];

/** Faces meeting at less than this are one smooth surface. */
const SMOOTH = Math.cos(38 * Math.PI / 180);

const normalOf = ([a, b, c]: [V3, V3, V3]): V3 => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
};

type Lists = { wheels: Tri[]; near: Tri[]; both: Tri[]; far: Tri[]; mid: Tri[] };
const lists = (): Lists => ({ wheels: [], near: [], both: [], far: [], mid: [] });

export class VehicleBuilder {
    private lists: Lists = lists();
    /** which model what comes next belongs to: the near one, both, the far one, or (wheels) the near one's in full or the middle one's */
    into: 'near' | 'both' | 'far' | 'wheels' | 'mid' = 'both';
    part: Part = STILL;
    /** a car whose paint is a picture: where in it a point of the body is, on a face that looks towards `out` (`hangs`: on what hangs on it, a mirror) */
    livery: ((p: V3, out: V3, hangs: boolean) => At) | null = null;

    /** A triangle facing `out`. */
    tri(a: V3, b: V3, c: V3, s: Surface, out: V3, uv?: [V2, V2, V2]) {
        let part = this.part;
        if (this.livery && s.kind === PAINT && !uv) { const at = this.livery, hangs = this.into === 'wheels' || this.into === 'mid'; uv = [at(a, out, hangs), at(b, out, hangs), at(c, out, hangs)]; part = DRAWN_ON; }
        const n = normalOf([a, b, c]);
        const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
        this.lists[this.into].push({ p: flip ? [a, c, b] : [a, b, c], s, part, uv: uv && flip ? [uv[0], uv[2], uv[1]] : uv });
    }
    quad(a: V3, b: V3, c: V3, d: V3, s: Surface, out: V3) { this.tri(a, b, c, s, out); this.tri(a, c, d, s, out); }

    /** What `draw` draws is a door's leaf, which opens by coming out of the side and sliding `far` metres along it; `pane`: its glass, left out of a bus with a real inside (material.ts HOLLOW). */
    slides(far: number, draw: () => void, pane = false) {
        this.part = { x: far, y: pane ? -1 : 0, z: 0, how: SLIDES };
        draw();
        this.part = STILL;
    }
    /** What `draw` draws is a wiper, which swings about `at` in the plane it faces. */
    wiper(at: V3, draw: () => void) {
        this.part = { x: at[0], y: at[1], z: at[2], how: WIPES };
        draw();
        this.part = STILL;
    }
    /** What `draw` draws are a car's windows (or a bus's windscreen): behind them, seats at `z` whose occupants' heads are `head` up and the driver's `x` left of the middle. `foot`: it is the windscreen, whose wipers turn at this height (the shader has it as a tenth beside BODY). */
    glazed(z: number, head: number, x: number, draw: () => void, foot = 0) {
        const was = this.part;
        this.part = { x: z, y: head, z: x, how: BODY + foot / 10 };
        draw();
        this.part = was;
    }
    /** What `draw` draws are the panes of a bus: between the heights [0] and [1], the seats' backs up to [2]. */
    paned([lo, hi, seat]: [number, number, number], draw: () => void) {
        this.part = { x: lo, y: hi, z: seat, how: BODY };
        draw();
        this.part = STILL;
    }

    /** A quad with a picture on it (a number plate, a sign): corners from the bottom left, as seen from in front of it. */
    sheet([a, b, c, d]: [V3, V3, V3, V3], s: Surface, out: V3) {
        this.tri(a, b, c, s, out, [[0, 0], [1, 0], [1, 1]]);
        this.tri(a, c, d, s, out, [[0, 0], [1, 1], [0, 1]]);
    }

    /** The same with a stretch of the car's own picture on it. */
    drawnOn([a, b, c, d]: [V3, V3, V3, V3], [x0, y0, x1, y1]: Cut, s: Surface, out: V3) {
        this.part = DRAWN_ON;
        this.tri(a, b, c, s, out, [[x0, y0], [x1, y0], [x1, y1]]);
        this.tri(a, c, d, s, out, [[x0, y0], [x1, y1], [x0, y1]]);
        this.part = STILL;
    }

    /** A lamp's glass, with what is behind it drawn on it (material.ts): corners from the bottom at the car's middle; `u` how far across it they are, 0 at the middle, 1 at the corner of the car, over 1 round it. `blinks`: a tail lamp with the indicator in it. */
    lens([a, b, c, d]: [V3, V3, V3, V3], [u0, u1]: V2, s: Surface, out: V3, blinks = false) {
        this.part = { x: 0, y: 0, z: blinks ? 2 : 1, how: BODY };
        this.tri(a, b, c, s, out, [[u0, 0], [u1, 0], [u1, 1]]);
        this.tri(a, c, d, s, out, [[u0, 0], [u1, 1], [u0, 1]]);
        this.part = STILL;
    }

    /** What `draw` draws are a car's tail lamps as they are far off, plain: they blink, all of the lamp. */
    farTail(draw: () => void) {
        this.part = { x: 0, y: 0, z: 0.4, how: BODY };
        draw();
        this.part = STILL;
    }

    /** A joint between two panels: a dark line from a to b, `w` wide, on a face that looks towards `out` (put it a few millimetres off that); or a crease, in a surface of its own. */
    seam(a: V3, b: V3, w: number, out: V3, s = SEAM) {
        const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const c: V3 = [out[1] * d[2] - out[2] * d[1], out[2] * d[0] - out[0] * d[2], out[0] * d[1] - out[1] * d[0]], k = w / 2 / (Math.hypot(...c) || 1);
        const off = (p: V3, q: number): V3 => [p[0] + c[0] * q, p[1] + c[1] * q, p[2] + c[2] * q];
        this.quad(off(a, -k), off(b, -k), off(b, k), off(a, k), s, out);
    }

    /** One stretch of a wheel arch's dark lip, on the side at x: the arch's edge from p to q ([z, y]), round the wheel's middle (z, y), `wide` of its radius wide. */
    lip(x: number, p: readonly [number, number], q: readonly [number, number], [cz, cy]: readonly [number, number], wide: number, s: Surface) {
        const far = ([z, y]: readonly [number, number]): V3 => [x, cy + (y - cy) * (1 + wide), cz + (z - cz) * (1 + wide)];
        this.quad([x, p[1], p[0]], [x, q[1], q[0]], far(q), far(p), s, [Math.sign(x), 0, 0]);
    }

    /** An axis-aligned box, without its underside unless asked. */
    box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, s: Surface, bottom = false) {
        this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], s, [0, 1, 0]);
        if (bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], s, [0, -1, 0]);
        this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], s, [0, 0, -1]);
        this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], s, [0, 0, 1]);
        this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], s, [-1, 0, 0]);
        this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], s, [1, 0, 0]);
    }

    /**
     * A box whose sides are cut away over the wheels: `axles` are the wheels' z and `r` the arch's
     * radius round the wheel's middle at height `wy`. Behind each arch is a dark well `deep` metres in.
     */
    hull(hx: number, y0: number, y1: number, z0: number, z1: number, s: Surface, axles: readonly number[], wy: number, r: number, deep: number, dark: Surface) {
        this.quad([-hx, y1, z0], [hx, y1, z0], [hx, y1, z1], [-hx, y1, z1], s, [0, 1, 0]);
        this.quad([-hx, y0, z0], [hx, y0, z0], [hx, y1, z0], [-hx, y1, z0], s, [0, 0, -1]);
        this.quad([-hx, y0, z1], [hx, y0, z1], [hx, y1, z1], [-hx, y1, z1], s, [0, 0, 1]);
        const edge = archEdge(y0, z0, z1, axles, wy, r);
        const ix = hx - deep;
        this.quad([-ix, y0, z0], [ix, y0, z0], [ix, y0, z1], [-ix, y0, z1], dark, [0, -1, 0]);
        for (const sx of [-1, 1]) {
            const x = sx * hx, i = sx * ix;
            for (let k = 0; k + 1 < edge.length; k++) {
                const [za, ya] = edge[k]!, [zb, yb] = edge[k + 1]!;
                if (zb - za < 1e-5) continue;
                this.quad([x, ya, za], [x, yb, zb], [x, y1, zb], [x, y1, za], s, [sx, 0, 0]);
                // the well's roof and back wall
                if (ya > y0 + 1e-4 || yb > y0 + 1e-4) {
                    this.quad([x, ya, za], [x, yb, zb], [i, yb, zb], [i, ya, za], dark, [0, wy - (ya + yb) / 2, axles.reduce((m, v) => Math.abs(v - za) < Math.abs(m - za) ? v : m, axles[0]!) - (za + zb) / 2]);
                    this.quad([i, y0, za], [i, y0, zb], [i, yb, zb], [i, ya, za], dark, [sx, 0, 0]);
                } else this.quad([x, y0, za], [x, y0, zb], [i, y0, zb], [i, y0, za], dark, [0, -1, 0]);
            }
        }
    }

    /** A wheel standing on the road at (x, z), in full and, for far off, as a plain disc. */
    wheel(x: number, z: number, w: WheelSpec, steers: boolean) {
        const was = this.into;
        this.part = { x, y: w.r, z, how: steers ? STEERS_ROLLING : ROLLS };
        this.into = 'far';
        farWheel(this, x, z, w);
        this.into = 'wheels';
        nearWheel(this, x, z, w, steers, false);
        this.into = 'mid';
        nearWheel(this, x, z, w, steers, true);
        this.into = was;
        this.part = STILL;
    }

    /**
     * The vertices; `userData.near`, `userData.mid` and `userData.far` are the models' [start, count]
     * in the index. The middle one is the near one with plainer wheels: the index holds the near
     * body's and both's triangles a second time after its wheels, so each model is one range.
     */
    geometry(): BufferGeometry { return whole(this.geometryParts()); }
    /** The same, a list of its faces at a time. */
    *geometryParts(): Generator<void, BufferGeometry> {
        const { wheels, near, both, far, mid } = this.lists;
        const pos: number[] = [], nrm: number[] = [], col: number[] = [], surf: number[] = [], part: number[] = [], index: number[] = [];
        // the vertices there are, by everything they hold (rounded)
        const held = new Rows(16, 8192), row = new Float64Array(16), corner = new Float64Array(6);
        const starts: number[] = [];
        for (const list of [wheels, near, both, far, mid]) {
            starts.push(index.length);
            yield;
            // the faces that meet in each corner: smoothed over, but for those at an angle
            const corners = new Rows(6, list.length * 3), n = list.length;
            const face = new Float64Array(n * 3), length = new Float64Array(n), of = new Int32Array(n * 3);
            const first: number[] = [], last: number[] = [], next = new Int32Array(n * 3).fill(-1);
            list.forEach((t, i) => {
                const f = normalOf(t.p);
                face.set(f, i * 3);
                length[i] = Math.hypot(f[0], f[1], f[2]) || 1;
                corner[3] = t.part.how; corner[4] = t.part.x; corner[5] = t.part.z;
                for (let c = 0; c < 3; c++) {
                    const p = t.p[c]!, at = i * 3 + c;
                    for (let k = 0; k < 3; k++) corner[k] = Math.round(p[k]! * 2000);
                    const id = of[at] = corners.of(corner);
                    if (first[id] === undefined) first[id] = at; else next[last[id]!] = at;
                    last[id] = at;
                }
            });
            list.forEach((t, i) => {
                const fx = face[i * 3]!, fy = face[i * 3 + 1]!, fz = face[i * 3 + 2]!, fl = length[i]!, { c, kind } = t.s;
                const rough = Math.round(t.s.rough * 255), metal = Math.round(t.s.metal * 255);
                for (let q = 0; q < 3; q++) {
                    const p = t.p[q]!, uv = t.uv?.[q], px = uv ? uv[0] : t.part.x, py = uv ? uv[1] : t.part.y;
                    let x = 0, y = 0, z = 0;
                    for (let at = first[of[i * 3 + q]!]!; at >= 0; at = next[at]!) {
                        const j = (at - at % 3) / 3, nx = face[j * 3]!, ny = face[j * 3 + 1]!, nz = face[j * 3 + 2]!;
                        if ((nx * fx + ny * fy + nz * fz) / (length[j]! * fl) >= SMOOTH) { x += nx; y += ny; z += nz; }
                    }
                    const l = Math.hypot(x, y, z) || 1;
                    x = Math.round(x / l * 127); y = Math.round(y / l * 127); z = Math.round(z / l * 127);
                    row[0] = p[0]; row[1] = p[1]; row[2] = p[2]; row[3] = x; row[4] = y; row[5] = z;
                    row[6] = c.r; row[7] = c.g; row[8] = c.b; row[9] = kind; row[10] = rough; row[11] = metal;
                    row[12] = px; row[13] = py; row[14] = t.part.z; row[15] = t.part.how;
                    for (let k = 0; k < 16; k++) row[k] = Math.round(row[k]! * 5000);
                    const had = held.count, v = held.of(row);
                    if (v === had) {
                        pos.push(p[0], p[1], p[2]); nrm.push(x, y, z, 0);
                        col.push(Math.round(c.r * 65535), Math.round(c.g * 65535), Math.round(c.b * 65535), 65535);
                        surf.push(kind, rough, metal, 0);
                        part.push(px, py, t.part.z, t.part.how);
                    }
                    index.push(v);
                }
            });
        }
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new BufferAttribute(Int8Array.from(nrm), 4, true));
        g.setAttribute('color', new BufferAttribute(Uint16Array.from(col), 4, true));
        g.setAttribute('aSurf', new BufferAttribute(Uint8Array.from(surf), 4));
        g.setAttribute('aPart', new Float32BufferAttribute(part, 4));
        // the middle model: its wheels, then the near body and both again
        index.push(...index.slice(starts[1], starts[3]));
        g.setIndex(index);
        const W = wheels.length * 3, N = near.length * 3, B = both.length * 3, F = far.length * 3, M = mid.length * 3;
        g.userData.near = [0, W + N + B];
        g.userData.far = [W + N, B + F];
        g.userData.mid = [W + N + B + F, M + N + B];
        /** how many of the near and the middle model's indices are their wheels, which come first */
        g.userData.wheels = [W, M];
        this.lists = lists();
        return g;
    }
}

/** A side's lower edge from z0 to z1, [z, y]: straight but for a round arch over each wheel. */
export function archEdge(y0: number, z0: number, z1: number, axles: readonly number[], wy: number, r: number, steps = 10): [number, number][] {
    const out: [number, number][] = [[z0, y0]];
    for (const a of [...axles].sort((p, q) => p - q)) {
        // straight up to the axle's height, round, and down
        out.push([a - r, y0]);
        for (let k = 0; k <= steps; k++) {
            const t = Math.PI * (1 - k / steps), nudge = k === 0 ? 0.002 : k === steps ? -0.002 : 0;
            out.push([a + Math.cos(t) * r + nudge, wy + Math.sin(t) * r]);
        }
        out.push([a + r, y0]);
    }
    out.push([z1, y0]);
    return out;
}

export type WheelSpec = {
    /** radius, width over the tyre(s), radius of the rim */
    r: number; w: number; rim: number;
    spokes: number;
    /** a lorry's wheel: 'out' a hub that sticks out (steered axle), 'in' a deep dish (driven axle, twin tyres) */
    lorry?: 'out' | 'in';
};

const TYRE = surface('#191a1b', 0.92), TREAD = surface('#121314', 0.96), GROOVE = surface('#222325', 0.96), WALL = surface('#232426', 0.88);
const ALLOY = surface('#b9bec2', 0.3, 0.7), BARREL = surface('#3b3e41', 0.5, 0.5), BEHIND = surface('#0c0d0e', 0.9), DISC = surface('#85898c', 0.28, 0.85);
const CALIPER = surface('#4a4c4e', 0.6, 0.3), STEEL = surface('#a7acaf', 0.4, 0.5), NUT = surface('#5b5f62', 0.45, 0.6), HUBCAP = surface('#c3c8cb', 0.35, 0.5);

/** Points round the wheel at (x, z): `n` of them at radius `q`. */
function ring(x: number, z: number, r: number, q: number, n: number, turn = 0): V3[] {
    return Array.from({ length: n }, (_, i) => { const a = ((i + turn) / n) * Math.PI * 2; return [x, r + Math.sin(a) * q, z + Math.cos(a) * q]; });
}

/** A disc on the vehicle's side, where far bodies have no arches. */
function farWheel(b: VehicleBuilder, x: number, z: number, w: WheelSpec) {
    const sx = Math.sign(x), xo = x + sx * (w.w / 2 + 0.03), n = 8;
    const out = ring(xo, z, w.r, w.r, n), rim = ring(xo + sx * 0.01, z, w.r, w.rim * 1.05, 6);
    for (let i = 0; i < n; i++) b.tri([xo, w.r, z], out[i]!, out[(i + 1) % n]!, TYRE, [sx, 0, 0]);
    for (let i = 0; i < 6; i++) b.tri([xo + sx * 0.01, w.r, z], rim[i]!, rim[(i + 1) % 6]!, i % 2 ? BARREL : STEEL, [sx, 0, 0]);
}

/**
 * A wheel in full, or for the middle distance (`mid`): the same tyre, rim and spokes with fewer
 * sides, and without what is too small to see there (the brake disc and caliper, the rim's
 * barrel, the spokes' sides, the hub's ring).
 */
function nearWheel(b: VehicleBuilder, x: number, z: number, w: WheelSpec, steers: boolean, mid: boolean) {
    const sx = Math.sign(x), N = mid ? 12 : 20, face = x + sx * w.w / 2;
    /** `d` metres in from the tyre's outer face */
    const at = (d: number) => face - sx * d;
    const turning = b.part;
    /** a band from (depth d0, radius q0) to (d1, q1) */
    const band = (d0: number, q0: number, d1: number, q1: number, s: (i: number) => Surface, back = false) => {
        // square to the profile from (d0, q0) to (d1, q1), on the side seen from outside
        const k = (q1 < q0 ? -1 : 1) * (back ? -1 : 1), outX = (q1 - q0) * k, outR = q1 === q0 ? 1 : (d1 - d0) * k;
        const p = ring(at(d0), z, w.r, q0, N), q = ring(at(d1), z, w.r, q1, N);
        for (let i = 0; i < N; i++) {
            const j = (i + 1) % N, a = ((i + 0.5) / N) * Math.PI * 2;
            b.quad(p[i]!, p[j]!, q[j]!, q[i]!, s(i), [sx * outX, Math.sin(a) * outR, Math.cos(a) * outR]);
        }
    };
    const fill = (d: number, q: number, s: Surface, n = N) => {
        const p = ring(at(d), z, w.r, q, n);
        for (let i = 0; i < n; i++) b.tri([at(d), w.r, z], p[i]!, p[(i + 1) % n]!, s, [sx, 0, 0]);
    };
    const tread = (i: number) => (i % 2 ? TREAD : GROOVE);
    const bevel = w.r * 0.05, tyre = w.lorry === 'in' ? w.w * 0.46 : w.w;
    band(bevel * 2, w.r, tyre - bevel, w.r, tread);
    band(0, w.r - bevel * 1.6, bevel * 2, w.r, () => TYRE);              // the shoulder
    band(bevel * 0.4, w.rim, 0, w.r - bevel * 1.6, (i) => (mid ? i % 6 < 1 : i % 10 < 2) ? WALL : TYRE);
    if (w.lorry === 'in') {                                           // the inner of the twins
        band(tyre - bevel, w.r, tyre + 0.01, w.r - bevel * 1.5, () => TYRE, true);
        band(w.w - tyre, w.r, w.w, w.r, tread);
        band(w.w - tyre - bevel, w.r - bevel * 1.5, w.w - tyre, w.r, () => TYRE);
    }
    // its inner side, seen under the car from across: the half below the axle, which doesn't turn
    b.part = { ...turning, how: steers ? STEERS : AXLE };
    const inner = ring(at(w.lorry === 'in' ? w.w : tyre - bevel), z, w.r, w.r, N);
    for (let i = N / 2 + 1; i < N; i++) b.tri(inner[N / 2]!, inner[i]!, inner[(i + 1) % N]!, TYRE, [-sx, 0, 0]);
    b.part = turning;
    if (w.lorry) {
        const dish = w.lorry === 'in' ? 0.17 : 0.06;
        band(0.02, w.rim * 0.9, bevel * 0.4, w.rim, () => STEEL);
        band(dish, w.rim * 0.82, 0.02, w.rim * 0.9, () => BARREL);
        fill(dish, w.rim * 0.82, STEEL);
        // hand holes, the hub and its nuts
        for (let k = 0; k < 8; k++) dot(k / 8, w.rim * 0.66, w.rim * 0.09, dish - 0.004, BEHIND);
        const hub = w.lorry === 'in' ? dish - 0.1 : -0.03, q = w.rim * 0.3;
        band(hub + 0.03, q, dish, q * 1.1, () => NUT);
        band(hub, q * 0.75, hub + 0.03, q, () => NUT);
        fill(hub, q * 0.75, NUT);
        for (let k = 0; k < 10; k++) dot(k / 10, w.rim * 0.46, 0.022, dish - 0.02, NUT);
        return;
    }
    // the rim's edge and barrel, and what is behind the spokes: a brake disc that doesn't turn
    band(0.012, w.rim * 0.93, bevel * 0.4, w.rim, () => ALLOY);
    if (!mid) band(0.075, w.rim * 0.88, 0.012, w.rim * 0.93, () => BARREL);
    b.part = { ...turning, how: steers ? STEERS : AXLE };
    fill(mid ? 0.03 : 0.08, w.rim * (mid ? 0.93 : 0.9), BEHIND, mid ? 8 : 12);   // (behind the spokes, closing the rim)
    if (!mid) {
        const p = ring(at(0.072), z, w.r, w.rim * 0.4, 14), q = ring(at(0.072), z, w.r, w.rim * 0.74, 14);
        for (let i = 0; i < 14; i++) b.quad(p[i]!, p[(i + 1) % 14]!, q[(i + 1) % 14]!, q[i]!, DISC, [sx, 0, 0]);
        // the caliper, behind the disc's middle
        b.quad([at(0.066), w.r - 0.05, z + w.rim * 0.48], [at(0.066), w.r - 0.05, z + w.rim * 0.82], [at(0.066), w.r + 0.07, z + w.rim * 0.78], [at(0.066), w.r + 0.07, z + w.rim * 0.46], CALIPER, [sx, 0, 0]);
    }
    b.part = turning;
    const cap = w.spokes > 6 ? HUBCAP : ALLOY;
    for (let k = 0; k < w.spokes; k++) {
        const a = (k / w.spokes) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), wide = (w.rim * 2.1) / w.spokes;
        const p = (q: number, t: number, d: number): V3 => [at(d), w.r + sn * q + cs * t, z + cs * q - sn * t];
        const q0 = w.rim * 0.14, q1 = w.rim * 0.92, t0 = wide * 0.22, t1 = wide * (w.spokes > 6 ? 0.36 : 0.26);
        b.quad(p(q0, -t0, 0.012), p(q0, t0, 0.012), p(q1, t1, 0.018), p(q1, -t1, 0.018), cap, [sx, 0, 0]);
        if (!mid) for (const s of [-1, 1]) b.quad(p(q0, s * t0, 0.012), p(q1, s * t1, 0.018), p(q1, s * t1, 0.05), p(q0, s * t0, 0.05), BARREL, [0, cs * s, -sn * s]);
    }
    if (!mid) band(0.004, w.rim * 0.13, 0.02, w.rim * 0.2, () => cap);
    fill(0.004, w.rim * 0.13, BARREL, mid ? 6 : 10);

    /** A small disc on the wheel's face, `turn` of the way round at radius `q`. */
    function dot(turn: number, q: number, size: number, d: number, s: Surface) {
        const a = turn * Math.PI * 2, cy = w.r + Math.sin(a) * q, cz = z + Math.cos(a) * q;
        for (let i = 0; i < 6; i++) {
            const g = (i / 6) * Math.PI * 2, h = ((i + 1) / 6) * Math.PI * 2;
            b.tri([at(d), cy, cz], [at(d), cy + Math.sin(g) * size, cz + Math.cos(g) * size], [at(d), cy + Math.sin(h) * size, cz + Math.cos(h) * size], s, [sx, 0, 0]);
        }
    }
}

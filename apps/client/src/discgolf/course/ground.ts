// The things on the ground of a disc golf course (courses.ts), as geometry: for each hole a tee pad
// (artificial turf in a board frame, on a gravel bed) with its sign on a post beside it, and
// where its DiscGolfPark basket stands (Baskets.tsx draws it); the course's map board on its two
// posts. Built a tile at a time, so each part stands on its own tile's ground. Plain geometry: it
// needs no scene.
import { Color } from 'three';
import { BASKET, LocalFrame, MeshBuilder, frameBox, type DiscBasket, type V3 } from '@elmhood/town-kit';
import { nearestOnSeg, type CourseHole } from '@elmhood/protocol';
import type { DrawnBoard } from '../../world/drawnBoards.ts';
import { drawHole, drawMap } from './boards.ts';
import { fairwayOf, fromMarker, tileAt, type Course, type Marker } from './courses.ts';
import type { Around } from './around.ts';
import { NEON, type Night } from './night.ts';

type H = (x: number, z: number) => number;

const TURF = new Color('#3f8f45'), EDGE = new Color('#e9ebe6'), TIMBER = new Color('#80654c'), GRAVEL = new Color('#6f675b');
const STEEL = new Color('#a9aeb1'), WEAR = new Color('#6f5a43'), SIGN_BACK = new Color('#55595b'), POST = new Color('#2c3a33');

/** What a tile's part of the courses is made of: drawn, bumped into, the signs' faces (lit at
 *  night), what glows at night, where its baskets stand. */
export type Parts = { solid: MeshBuilder; walk: MeshBuilder; boards: DrawnBoard[]; lit: Night; baskets: DiscBasket[] };

/** The tee pad's size (its frame's outside): u along the line of play, v across. */
const PAD_U = 1.54, PAD_V = 0.83;

/**
 * A slab hugging the ground in frame `f` (u0..u1 by v0..v1, cells of about 0.5 m): its top `lift`
 * above the ground, and with `sides` its edges down into the ground.
 */
function slab(m: MeshBuilder, f: LocalFrame, h: H, u0: number, u1: number, v0: number, v1: number, lift: number, col: Color, sides = true) {
    const nu = Math.max(1, Math.round((u1 - u0) / 0.5)), nv = Math.max(1, Math.round((v1 - v0) / 0.5));
    const at = (u: number, v: number, y: number): V3 => { const p = f.P(u, v, 0); return [p[0], h(p[0], p[2]) + y, p[2]]; };
    const U = (i: number) => u0 + ((u1 - u0) * i) / nu, V = (j: number) => v0 + ((v1 - v0) * j) / nv;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) m.quad(at(U(i), V(j), lift), at(U(i + 1), V(j), lift), at(U(i + 1), V(j + 1), lift), at(U(i), V(j + 1), lift), col, [0, 1, 0]);
    if (!sides) return;
    const side = (a: [number, number], b: [number, number], out: V3) => m.quad(at(a[0], a[1], -0.04), at(b[0], b[1], -0.04), at(b[0], b[1], lift), at(a[0], a[1], lift), col, out);
    for (let i = 0; i < nu; i++) { side([U(i), v0], [U(i + 1), v0], f.N(0, -1, 0)); side([U(i), v1], [U(i + 1), v1], f.N(0, 1, 0)); }
    for (let j = 0; j < nv; j++) { side([u0, V(j)], [u0, V(j + 1)], f.N(-1, 0, 0)); side([u1, V(j)], [u1, V(j + 1)], f.N(1, 0, 0)); }
}

/**
 * A tee pad as it is stood on: the mat's top, 5 cm above the ground it follows, and an apron from
 * its edge to 2 cm under the ground 0.6 m out (about 5°). Any steeper rise met at an angle turns the
 * character controller aside along it (a 0.3 m apron, a bare edge, a level pad up to 0.4 m off the
 * slope all did); this one is walked onto from every side at every speed. `f` is the pad's frame.
 */
export function padCollider(walk: MeshBuilder, f: LocalFrame, h: H) {
    slab(walk, f, h, -PAD_U, PAD_U, -PAD_V, PAD_V, 0.05, TURF, false);
    const at = (u: number, v: number, y: number): V3 => { const p = f.P(u, v, 0); return [p[0], h(p[0], p[2]) + y, p[2]]; };
    const OUT = 0.6, N = 6, corners: [number, number][] = [[-PAD_U, -PAD_V], [PAD_U, -PAD_V], [PAD_U, PAD_V], [-PAD_U, PAD_V]];
    const inner: V3[] = [], outer: V3[] = [];
    for (let s = 0; s < 4; s++) {
        const [u0, v0] = corners[s]!, [u1, v1] = corners[(s + 1) % 4]!;
        for (let i = 0; i < N; i++) {
            const u = u0 + ((u1 - u0) * i) / N, v = v0 + ((v1 - v0) * i) / N;
            inner.push(at(u, v, 0.05));
            // out from the edge it is on, a corner both ways; under the ground, so no edge to trip on
            outer.push(at(u + (Math.abs(u) === PAD_U ? Math.sign(u) * OUT : 0), v + (Math.abs(v) === PAD_V ? Math.sign(v) * OUT : 0), -0.02));
        }
    }
    for (let i = 0; i < inner.length; i++) {
        const j = (i + 1) % inner.length;
        walk.quad(inner[i]!, inner[j]!, outer[j]!, outer[i]!, GRAVEL, [0, 1, 0]);
    }
}

/** A round patch hugging the ground a little above it: in rings half a metre wide, as the slab's
 *  cells, so it follows a hollow as closely and never comes up through the mat over it. */
function patch(m: MeshBuilder, f: LocalFrame, h: H, ru: number, rv: number, n: number, lift: number, col: Color) {
    const at = (u: number, v: number): V3 => { const p = f.P(u, v, 0); return [p[0], h(p[0], p[2]) + lift, p[2]]; };
    const rings = Math.max(1, Math.ceil(Math.max(ru, rv) / 0.5));
    const rim = (i: number, k: number) => { const a = (i / n) * Math.PI * 2; return at((Math.cos(a) * ru * k) / rings, (Math.sin(a) * rv * k) / rings); };
    for (let i = 0; i < n; i++) {
        m.tri(at(0, 0), rim(i + 1, 1), rim(i, 1), col, [0, 1, 0]);
        for (let k = 1; k < rings; k++) m.quad(rim(i, k), rim(i + 1, k), rim(i + 1, k + 1), rim(i, k + 1), col, [0, 1, 0]);
    }
}

/** A tee: u along the line of play, v to the right of a player throwing. */
export function teeFrames(c: Course, hole: CourseHole, marker?: Marker) {
    const [f0, f1] = fairwayOf(hole);
    const f = new LocalFrame(f0![0], f0![1], Math.atan2(f1![1] - f0![1], f1![0] - f0![0]), 0);
    const side = (marker ? marker.left : c.details?.[hole.n]?.left) ? -1 : 1;
    const s = f.sub(-1.0, side * 1.4, Math.PI / 2 + side * 0.4);
    return { pad: f, sign: s };
}

function addTee(c: Course, hole: CourseHole, h: H, around: Around, p: Parts, marker?: Marker) {
    const { solid, walk, lit } = p, { pad: f, sign: s } = teeFrames(c, hole, marker);
    // Mat 5 cm up, frame 7 cm. The collider has a walkable apron around the mat.
    if (!marker?.drop) {
        const edge = c.timber ? TIMBER : EDGE;
        patch(solid, f, h, 2.1, 1.25, 16, 0.02, GRAVEL);
        slab(solid, f, h, -1.5, 1.5, -0.75, 0.75, 0.05, TURF);              // the mat
        for (const v of [-0.79, 0.79]) slab(solid, f, h, -PAD_U, PAD_U, v - 0.04, v + 0.04, 0.07, edge);
        for (const u of [-1.5, 1.5]) slab(solid, f, h, u - 0.04, u + 0.04, -0.75, 0.75, 0.07, edge);
        padCollider(walk, f, h);
        // at night a neon tube along the top of the frame, and a little light on the turf
        for (const v of [-0.79, 0.79]) slab(lit.glow, f, h, -PAD_U - 0.01, PAD_U + 0.01, v - 0.022, v + 0.022, 0.09, NEON.tee, false);
        for (const u of [-1.5, 1.5]) slab(lit.glow, f, h, u - 0.022, u + 0.022, -0.77, 0.77, 0.09, NEON.tee, false);
        const mid = f.P(0, 0, 0);
        lit.lamps.push({ x: mid[0], y: h(mid[0], mid[2]) + 1.2, z: mid[2], r: 4.5, k: 0.35 });
    } else {
        patch(solid, f, h, 0.8, 0.7, 10, 0.015, WEAR);
    }
    const sg = s.P(0, 0, 0), sy = h(sg[0], sg[2]);                        // the post on its own ground
    for (const m of [solid, walk]) frameBox(m, s, -0.025, 0.025, -0.06, -0.01, sy - 0.4, sy + 1.66, STEEL);
    frameBox(solid, s, -0.23, 0.23, -0.01, 0.0, sy + 0.99, sy + 1.63, SIGN_BACK);
    p.boards.push({ from: s.P(-0.22, 0.004, sy + 1.0), to: s.P(0.22, 0.004, sy + 1.0), h: 0.62, ppm: 700, draw: (d, w, hh) => drawHole(d, w, hh, c, hole, around, marker) });
    // its frame lit at night (the face itself lights up too)
    for (const [u0, u1, y0, y1] of [[-0.25, 0.25, 0.97, 0.99], [-0.25, 0.25, 1.63, 1.65], [-0.25, -0.23, 0.97, 1.65], [0.23, 0.25, 0.97, 1.65]] as const)
        frameBox(lit.glow, s, u0, u1, 0.0, 0.012, sy + y0, sy + y1, NEON.sign);
}

function addBasket(hole: CourseHole, h: H, { solid, walk, lit, baskets }: Parts) {
    const line = fairwayOf(hole), b = line.at(-1)!, back = line.at(-2)!;
    const f = new LocalFrame(b[0], b[1], 0, h(...b));
    patch(solid, f, h, 1.3, 1.3, 12, 0.015, WEAR);                        // worn ground round it
    // the basket itself, its chains and the text on its band: here where it stands, its text
    // towards who comes down the fairway
    baskets.push({ x: b[0], y: f.base, z: b[1], yaw: Math.atan2(b[0] - back[0], b[1] - back[1]) });
    const at = (r: number) => (a: number, y: number) => f.P(Math.cos(a) * r, Math.sin(a) * r, y);
    const out = (a0: number, a1: number): V3 => [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)];
    // bump into the pole, and into the tray and the band as eight-sided drums
    const drum = (r: number, y0: number, y1: number) => {
        const p = at(r);
        for (let i = 0; i < 8; i++) {
            const a0 = ((i - 0.5) / 8) * Math.PI * 2, a1 = ((i + 0.5) / 8) * Math.PI * 2;
            walk.quad(p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), STEEL, out(a0, a1));
            walk.tri(f.P(0, 0, y1), p(a0, y1), p(a1, y1), STEEL, [0, 1, 0]);
            walk.tri(f.P(0, 0, y0), p(a0, y0), p(a1, y0), STEEL, [0, -1, 0]);
        }
    };
    drum(BASKET.poleR + 0.01, 0, BASKET.floor);
    drum(BASKET.rimR, BASKET.floor, BASKET.rim);
    drum(BASKET.bandR, BASKET.band0, BASKET.band1);
    // at night the band's edges and the tray's rim glow, and a little light falls round the basket
    const glowRing = (r: number, y0: number, y1: number) => {
        const p = at(r), n = 20;
        for (let i = 0; i < n; i++) {
            const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, o = out(a0, a1);
            lit.glow.quad(p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), NEON.band, o);
            lit.glow.quad(p(a0, y1), p(a1, y1), p(a1, y0), p(a0, y0), NEON.band, [-o[0], 0, -o[2]]);
        }
    };
    glowRing(BASKET.bandR + 0.004, BASKET.band0, BASKET.band0 + 0.012);
    glowRing(BASKET.bandR + 0.004, BASKET.band1 - 0.012, BASKET.band1);
    glowRing(BASKET.rimR + 0.008, BASKET.rim - 0.008, BASKET.rim + 0.008);
    const top = f.P(0, 0, 1.4);
    lit.lamps.push({ x: top[0], y: top[1], z: top[2], r: 4, k: 0.35 });
}

// Keep the posts north/south and put the print on the side facing the nearest path.
function boardFrame(c: Course, h: H, around: Around) {
    const [x, z] = c.at;
    let distance = Infinity, angle = Math.PI / 2;
    for (const path of around.paths) for (let i = 1; i < path.length; i++) {
        const { q, d } = nearestOnSeg(x, z, path[i - 1]!, path[i]!);
        if (d >= distance) continue;
        distance = d;
        angle = q[0] > x ? -Math.PI / 2 : Math.PI / 2;
    }
    return new LocalFrame(x, z, angle, h(x, z));
}

function addMapBoard(c: Course, h: H, around: Around, { solid, walk }: Parts) {
    const f = boardFrame(c, h, around);
    const box = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, hit = true) => {
        frameBox(solid, f, u0, u1, v0, v1, y0, y1, POST);
        if (hit) frameBox(walk, f, u0, u1, v0, v1, y0, y1, POST);
    };
    for (const u of [-0.83, 0.83]) box(u - 0.04, u + 0.04, -0.1, -0.02, -0.4, 1.95);
    box(-0.8, 0.8, -0.02, 0.0, 0.78, 1.88);                                // the plate behind the print
    box(-0.8, 0.8, -0.02, 0.02, 1.86, 1.89, false);                         // its rim
    box(-0.8, 0.8, -0.02, 0.02, 0.77, 0.8, false);
}

/** The map board's face. */
export function mapBoard(c: Course, h: H, around: Around): DrawnBoard {
    const f = boardFrame(c, h, around);
    return { from: f.P(-0.77, 0.024, 0.81), to: f.P(0.77, 0.024, 0.81), h: 1.04, ppm: 900, draw: (d, w, hh) => drawMap(d, w, hh, c, around) };
}

/** What of a course stands in tile `id`, on the ground `h`. */
export function addCourse(c: Course, id: string, h: H, around: Around, p: Parts) {
    for (const hole of c.holes) {
        const line = fairwayOf(hole);
        if (tileAt(line[0]!) === id) addTee(c, hole, h, around, p);
        for (const m of c.details?.[hole.n]?.extra ?? [])
            if (tileAt(m.at) === id) addTee(c, fromMarker(hole, m), h, around, p, m);
        if (tileAt(line.at(-1)!) === id) addBasket(hole, h, p);
    }
    if (tileAt(c.at) === id) addMapBoard(c, h, around, p);
}

// The things on the ground of the 9-hole Älmhult Discgolfpark (holes in discgolf9.ts): for each
// hole a tee pad (artificial turf in a white board frame, on a gravel bed) with its hole sign on a
// post beside it, and a DiscGolfPark basket (galvanised pole, tray, two rings of chains under a
// yellow band). See refs.md.
//
// The course crosses three tiles, and a tile's heightAt only knows its own ground, so each tile
// builds the parts that stand in it: this tile from park.ts, tiles +2_-4 and +1_-4 through
// courseTile.tsx. Plain geometry, so it can be built without a scene.
import { Color } from 'three';
import { LocalFrame, MeshBuilder, frameBox } from '@elmhood/town-kit';
import { NINE_HOLES, type XZ } from './discgolf9.ts';
import type { Board } from './park.ts';
import { NEON, type Night } from './night.ts';

type H = (x: number, z: number) => number;

const TURF = new Color('#3f8f45'), EDGE = new Color('#e9ebe6'), GRAVEL = new Color('#6f675b');
const STEEL = new Color('#a9aeb1'), STEEL_DARK = new Color('#7d8285'), CHAIN = new Color('#c4c8ca');
const BAND = new Color('#e3b22b'), WEAR = new Color('#6f5a43'), SIGN_BACK = new Color('#55595b');

/** World bounds of a tile from its id (AGENTS.md section 3): x in [x0, x1), z in (z0, z1]. */
export function tileBounds(id: string) {
    const m = /^([+-]\d+)_([+-]\d+)$/.exec(id);
    if (!m) throw new Error(`bad tile id ${id}`);
    const tx = Number(m[1]), ty = Number(m[2]);
    return { x0: 250 * tx, x1: 250 * (tx + 1), z0: -250 * (ty + 1), z1: -250 * ty };
}

/** Is a spot in the tile? */
export function inTile(id: string, [x, z]: XZ) {
    const b = tileBounds(id);
    return x >= b.x0 && x < b.x1 && z > b.z0 && z <= b.z1;
}

type V3 = [number, number, number];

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

/** The parts of the course that stand in tile `id`: the drawn ones into `solid`, the ones you bump
 *  into into `walk` too, and the hole signs' faces into `boards`; what glows at night into `lit`. */
export function addCourse(id: string, h: H, solid: MeshBuilder, walk: MeshBuilder, boards: Board[], lit: Night) {
    const box = (f: LocalFrame, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, col: Color, collide = true) => {
        frameBox(solid, f, u0, u1, v0, v1, y0, y1, col);
        if (collide) frameBox(walk, f, u0, u1, v0, v1, y0, y1, col);
    };
    /** A flat patch hugging the ground a little above it: corners in the frame, each at its own height. */
    const patch = (f: LocalFrame, pts: [number, number][], lift: number, col: Color) => {
        const at = ([u, v]: [number, number]) => { const p = f.P(u, v, 0); return [p[0], h(p[0], p[2]) + lift, p[2]] as [number, number, number]; };
        const c = at([0, 0]);
        for (let i = 0; i < pts.length; i++) solid.tri(c, at(pts[(i + 1) % pts.length]), at(pts[i]), col, [0, 1, 0]);
    };
    for (const hole of NINE_HOLES) {
        const f0 = hole.fairway[0], f1 = hole.fairway[1], b = hole.fairway[hole.fairway.length - 1];
        // ---- the tee: u along the line of play, v to the right of a player throwing --------------
        if (inTile(id, f0)) {
            const a = Math.atan2(f1[1] - f0[1], f1[0] - f0[0]);
            // the pad follows the ground (a few degrees here): the mat 5 cm up, its white frame 7 cm,
            // on a gravel bed; stood on, not walked into (padCollider)
            const f = new LocalFrame(f0[0], f0[1], a, 0);
            const ring: [number, number][] = [];
            for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; ring.push([Math.cos(t) * 2.1, Math.sin(t) * 1.25]); }
            patch(f, ring, 0.02, GRAVEL);
            slab(solid, f, h, -1.5, 1.5, -0.75, 0.75, 0.05, TURF);              // the mat
            for (const v of [-0.79, 0.79]) slab(solid, f, h, -PAD_U, PAD_U, v - 0.04, v + 0.04, 0.07, EDGE);
            for (const u of [-1.5, 1.5]) slab(solid, f, h, u - 0.04, u + 0.04, -0.75, 0.75, 0.07, EDGE);
            padCollider(walk, f, h);
            // at night a neon tube along the top of the frame, and a little light on the turf
            for (const v of [-0.79, 0.79]) slab(lit.glow, f, h, -PAD_U - 0.01, PAD_U + 0.01, v - 0.022, v + 0.022, 0.09, NEON.tee, false);
            for (const u of [-1.5, 1.5]) slab(lit.glow, f, h, u - 0.022, u + 0.022, -0.77, 0.77, 0.09, NEON.tee, false);
            const mid = f.P(0, 0, 0);
            lit.lamps.push({ x: mid[0], y: h(mid[0], mid[2]) + 1.2, z: mid[2], r: 4.5, k: 0.35 });
            // the hole sign on a post at the back right of the pad, turned to face the way you come
            const s = f.sub(-1.0, 1.4, Math.PI / 2 + 0.4);
            const sg = s.P(0, 0, 0), sy = h(sg[0], sg[2]);                        // the post on its own ground
            box(s, -0.025, 0.025, -0.06, -0.01, sy - 0.4, sy + 1.66, STEEL);
            box(s, -0.23, 0.23, -0.01, 0.0, sy + 0.99, sy + 1.63, SIGN_BACK, false);
            boards.push({ id: 'hole', hole: hole.n, from: s.P(-0.22, 0.004, sy + 1.0), to: s.P(0.22, 0.004, sy + 1.0), h: 0.62, ppm: 700 });
            // its frame lit at night (the face itself lights up too: boards.ts)
            for (const [u0, u1, y0, y1] of [[-0.25, 0.25, 0.97, 0.99], [-0.25, 0.25, 1.63, 1.65], [-0.25, -0.23, 0.97, 1.65], [0.23, 0.25, 0.97, 1.65]])
                frameBox(lit.glow, s, u0, u1, 0.0, 0.012, sy + y0, sy + y1, NEON.sign);
        }
        // ---- the basket ----------------------------------------------------------------------
        if (inTile(id, b)) {
            const f = new LocalFrame(b[0], b[1], 0, h(...b));
            const ring: [number, number][] = [];
            for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ring.push([Math.cos(a) * 1.3, Math.sin(a) * 1.3]); }
            patch(f, ring, 0.015, WEAR);                                           // worn ground round it
            frameBox(walk, f, -0.32, 0.32, -0.32, 0.32, 0, 1.45, STEEL);           // bump into it as a box
            box(f, -0.025, 0.025, -0.025, 0.025, -0.3, 1.8, STEEL, false);         // the pole
            const n = 14;
            const cyl = (r0: number, r1: number, y0: number, y1: number, col: Color) => {   // drawn double-sided
                for (let i = 0; i < n; i++) {
                    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
                    const p = (r: number, a: number, y: number) => f.P(Math.cos(a) * r, Math.sin(a) * r, y);
                    const out: [number, number, number] = [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)];
                    solid.quad(p(r0, a0, y0), p(r0, a1, y0), p(r1, a1, y1), p(r1, a0, y1), col, out);
                }
            };
            const disc = (r: number, y: number, col: Color) => {
                for (let i = 0; i < n; i++) {
                    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
                    solid.tri(f.P(0, 0, y), f.P(Math.cos(a0) * r, Math.sin(a0) * r, y), f.P(Math.cos(a1) * r, Math.sin(a1) * r, y), col, [0, 1, 0]);
                }
            };
            disc(0.33, 0.56, STEEL_DARK);                                           // the tray: floor
            cyl(0.33, 0.34, 0.56, 0.8, STEEL);                                     //   and its wall
            cyl(0.28, 0.28, 1.32, 1.44, BAND);                                     // the yellow band
            disc(0.06, 1.8, STEEL_DARK);                                           // the cap
            // two rings of chains from the band in to the pole above the tray
            for (const [r, y, k] of [[0.27, 1.32, 18], [0.17, 1.3, 12]] as const) {
                for (let i = 0; i < k; i++) {
                    const a = (i / k) * Math.PI * 2 + r, w = 0.012;
                    const top = (d: number) => f.P(Math.cos(a) * r - Math.sin(a) * d, Math.sin(a) * r + Math.cos(a) * d, y);
                    const bot = (d: number) => f.P(Math.cos(a) * 0.06 - Math.sin(a) * d, Math.sin(a) * 0.06 + Math.cos(a) * d, 0.86);
                    solid.quad(top(-w), top(w), bot(w), bot(-w), CHAIN, [Math.cos(a), 0, Math.sin(a)]);
                    // at night every other chain of the outer ring glows, a cage of light round the pole
                    if (r > 0.2 && i % 2 === 0) {
                        const tg = (d: number) => f.P(Math.cos(a) * (r + 0.006) - Math.sin(a) * d, Math.sin(a) * (r + 0.006) + Math.cos(a) * d, y);
                        const bg = (d: number) => f.P(Math.cos(a) * 0.066 - Math.sin(a) * d, Math.sin(a) * 0.066 + Math.cos(a) * d, 0.86);
                        lit.glow.quad(tg(-0.008), tg(0.008), bg(0.008), bg(-0.008), NEON.chains, [Math.cos(a), 0, Math.sin(a)]);
                        lit.glow.quad(bg(-0.008), bg(0.008), tg(0.008), tg(-0.008), NEON.chains, [-Math.cos(a), 0, -Math.sin(a)]);
                    }
                }
            }
            // at night the band and the tray's rim glow, and a little light falls round the basket
            const glowRing = (r: number, y0: number, y1: number) => {
                for (let i = 0; i < n; i++) {
                    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
                    const p = (a: number, y: number) => f.P(Math.cos(a) * r, Math.sin(a) * r, y);
                    const out: V3 = [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)];
                    lit.glow.quad(p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), NEON.band, out);
                    lit.glow.quad(p(a0, y1), p(a1, y1), p(a1, y0), p(a0, y0), NEON.band, [-out[0], 0, -out[2]]);
                }
            };
            glowRing(0.288, 1.33, 1.43);
            glowRing(0.346, 0.775, 0.8);
            const top = f.P(0, 0, 1.4);
            lit.lamps.push({ x: top[0], y: top[1], z: top[2], r: 4, k: 0.35 });
        }
    }
}

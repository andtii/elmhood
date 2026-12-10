// Street and garden furniture for tile +1_+1: plain geometry at world coordinates, all added to
// one MeshBuilder (placed in props.ts). A Spot is a place on the ground with a direction.
import { Color } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';

export type HeightAt = (x: number, z: number) => number;

const IRON = new Color('#1d1f21'), WOOD = new Color('#8a6a48'), STEEL = new Color('#9a9fa2'), GRANITE = new Color('#c08d80'), BRONZE = new Color('#33352f');
const WALL = new Color('#57534f'), COPING = new Color('#6a6662');

/** A place on the ground: s metres along (dx, dz), t metres to its right, at height y above it. */
export class Spot {
    readonly ax: number; readonly az: number; readonly y: number;
    constructor(readonly m: MeshBuilder, heightAt: HeightAt, readonly x: number, readonly z: number, dx: number, dz: number) {
        const l = Math.hypot(dx, dz) || 1;
        this.ax = dx / l; this.az = dz / l;
        this.y = heightAt(x, z);
    }
    p = (s: number, t: number, y: number): V3 => [this.x + this.ax * s - this.az * t, this.y + y, this.z + this.az * s + this.ax * t];
    n = (s: number, t: number, y = 0): V3 => [this.ax * s - this.az * t, y, this.az * s + this.ax * t];
    /** A box from s0..s1 along, t0..t1 across, y0..y1 up (no underside). */
    box(s0: number, s1: number, t0: number, t1: number, y0: number, y1: number, c: Color) {
        const { p, n, m } = this;
        m.quad(p(s0, t0, y0), p(s1, t0, y0), p(s1, t0, y1), p(s0, t0, y1), c, n(0, -1));
        m.quad(p(s0, t1, y0), p(s1, t1, y0), p(s1, t1, y1), p(s0, t1, y1), c, n(0, 1));
        m.quad(p(s0, t0, y0), p(s0, t1, y0), p(s0, t1, y1), p(s0, t0, y1), c, n(-1, 0));
        m.quad(p(s1, t0, y0), p(s1, t1, y0), p(s1, t1, y1), p(s1, t0, y1), c, n(1, 0));
        m.quad(p(s0, t0, y1), p(s1, t0, y1), p(s1, t1, y1), p(s0, t1, y1), c, [0, 1, 0]);
    }
    /** A round piece (n sides), radius r0 at y0 to r1 at y1, centred s along and t across, with its top. */
    round(s: number, t: number, r0: number, r1: number, y0: number, y1: number, c: Color, sides = 8) {
        for (let i = 0; i < sides; i++) {
            const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2, h = (a + b) / 2;
            const q = (k: number, r: number, y: number) => this.p(s + Math.cos(k) * r, t + Math.sin(k) * r, y);
            if (r1 > 0.001) this.m.quad(q(a, r0, y0), q(b, r0, y0), q(b, r1, y1), q(a, r1, y1), c, this.n(Math.cos(h), Math.sin(h), (r0 - r1) / Math.max(0.01, y1 - y0)));
            else this.m.tri(q(a, r0, y0), q(b, r0, y0), this.p(s, t, y1), c, this.n(Math.cos(h), Math.sin(h), 0.5));
            if (r1 > 0.001) this.m.tri(q(a, r1, y1), q(b, r1, y1), this.p(s, t, y1), c, [0, 1, 0]);
        }
    }
    /** A sloping quad both sides can be seen of. */
    sheet(a: V3, b: V3, c: V3, d: V3, col: Color, n: V3) { this.m.quad(a, b, c, d, col, n); }
}

/** A picnic table with its two benches, the table along (dx, dz). */
export function picnicTable(k: Spot, wood = WOOD) {
    k.box(-0.9, 0.9, -0.36, 0.36, 0.7, 0.75, wood);
    for (const t of [-0.75, 0.75]) k.box(-0.9, 0.9, t - 0.14, t + 0.14, 0.42, 0.46, wood);
    for (const s of [-0.65, 0.65]) {
        k.box(s - 0.03, s + 0.03, -0.75, 0.75, 0.36, 0.42, STEEL);
        for (const t of [-0.5, 0.5]) k.box(s - 0.03, s + 0.03, t - 0.03, t + 0.03, 0, 0.7, STEEL);
    }
}

/** A café table with chairs at both ends (and at both sides when `four`). */
export function cafeTable(k: Spot, colour = IRON, four = false) {
    k.box(-0.36, 0.36, -0.36, 0.36, 0.72, 0.75, colour);
    k.box(-0.03, 0.03, -0.03, 0.03, 0, 0.72, colour);
    const chair = (s: number, t: number) => {
        const l = Math.hypot(s, t), us = s / l, ut = t / l;
        k.box(s - 0.21, s + 0.21, t - 0.21, t + 0.21, 0.43, 0.47, colour);
        for (const [a, b] of [[-0.18, -0.18], [-0.18, 0.18], [0.18, -0.18], [0.18, 0.18]]) k.box(s + a - 0.014, s + a + 0.014, t + b - 0.014, t + b + 0.014, 0, 0.43, colour);
        const bs = s + us * 0.2, bt = t + ut * 0.2, hs = Math.abs(ut) * 0.21 + 0.015, ht = Math.abs(us) * 0.21 + 0.015;
        k.box(bs - hs, bs + hs, bt - ht, bt + ht, 0.5, 0.9, colour);
    };
    chair(-0.72, 0); chair(0.72, 0);
    if (four) { chair(0, -0.72); chair(0, 0.72); }
}

/** A parasol, its pole at the spot. */
export function parasol(k: Spot, colour: Color, r = 1.4) {
    k.round(0, 0, 0.025, 0.025, 0, 2.5, STEEL, 5);
    k.round(0, 0, 0.25, 0.22, 0, 0.1, IRON, 6);
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2;
        k.m.tri(k.p(Math.cos(a) * r, Math.sin(a) * r, 2.1), k.p(Math.cos(b) * r, Math.sin(b) * r, 2.1), k.p(0, 0, 2.6), colour, [0, 1, 0]);
    }
}

/** A low railing along a path of points: posts on feet, a frame and crossed bars (a pavement café's). */
export function terraceRail(m: MeshBuilder, heightAt: HeightAt, pts: readonly (readonly [number, number])[], colour = IRON, h = 0.95) {
    for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.6)), w = L / n;
        for (let j = 0; j < n; j++) {
            const t = j / n, k = new Spot(m, heightAt, ax + (bx - ax) * t, az + (bz - az) * t, bx - ax, bz - az);
            k.box(0, 0.05, -0.025, 0.025, 0, h, colour);
            k.box(-0.15, 0.2, -0.12, 0.12, 0, 0.04, STEEL);
            k.box(0, w, -0.02, 0.02, h - 0.05, h, colour);
            k.box(0, w, -0.02, 0.02, 0.12, 0.16, colour);
            for (const [y0, y1] of [[0.14, h - 0.03], [h - 0.03, 0.14]]) k.m.quad(k.p(0, 0, y0), k.p(w, 0, y1), k.p(w, 0, y1 - 0.035), k.p(0, 0, y0 - 0.035), colour, k.n(0, 1));
        }
        const e = new Spot(m, heightAt, bx, bz, bx - ax, bz - az);
        e.box(-0.05, 0, -0.025, 0.025, 0, h, colour);
    }
}

/** A pavement sign facing along (dx, dz): two leaves, boards in `face`. */
export function aBoard(k: Spot, face: Color) {
    for (const s of [1, -1]) {
        k.sheet(k.p(s * 0.28, -0.32, 0.02), k.p(s * 0.28, 0.32, 0.02), k.p(s * 0.03, 0.32, 1.05), k.p(s * 0.03, -0.32, 1.05), IRON, k.n(s, 0, 0.25));
        k.sheet(k.p(s * 0.275, -0.27, 0.16), k.p(s * 0.275, 0.27, 0.16), k.p(s * 0.06, 0.27, 1.0), k.p(s * 0.06, -0.27, 1.0), face, k.n(s, 0, 0.25));
    }
}

/** "Schoolgirl" by Peter Linde: a girl in a hat with a book, in bronze on a block of pink granite. */
export function schoolgirl(k: Spot) {
    k.box(-0.42, 0.42, -0.42, 0.42, -0.1, 0.52, GRANITE);
    const y = 0.52;
    for (const t of [-0.09, 0.09]) { k.box(-0.06, 0.14, t - 0.055, t + 0.055, y, y + 0.09, BRONZE); k.round(0, t, 0.06, 0.055, y + 0.05, y + 0.34, BRONZE, 6); }
    k.round(0, 0, 0.25, 0.15, y + 0.28, y + 0.82, BRONZE, 10);        // the skirt
    k.round(0, 0, 0.15, 0.17, y + 0.82, y + 1.02, BRONZE, 10);
    k.round(0, 0, 0.17, 0.11, y + 1.02, y + 1.2, BRONZE, 10);
    for (const t of [-0.19, 0.19]) k.round(0.01, t, 0.05, 0.06, y + 0.8, y + 1.16, BRONZE, 6);
    k.box(0.1, 0.2, -0.2, 0.2, y + 0.78, y + 0.87, BRONZE);            // her forearms, round a book
    k.box(0.17, 0.22, -0.11, 0.11, y + 0.82, y + 1.06, BRONZE);
    k.round(0, 0, 0.05, 0.05, y + 1.18, y + 1.26, BRONZE, 6);
    k.round(0.01, 0, 0.08, 0.1, y + 1.24, y + 1.34, BRONZE, 8);
    k.round(0.01, 0, 0.1, 0.07, y + 1.34, y + 1.45, BRONZE, 8);
    k.round(-0.03, 0, 0.21, 0.2, y + 1.4, y + 1.43, BRONZE, 12);      // the hat's brim
    k.round(-0.03, 0, 0.12, 0.08, y + 1.43, y + 1.53, BRONZE, 10);
}

/** A dry-stone granite wall along points, following the ground. */
export function graniteWall(m: MeshBuilder, heightAt: HeightAt, pts: readonly (readonly [number, number])[], h = 0.75) {
    for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.5));
        for (let j = 0; j < n; j++) {
            const t = j / n, k = new Spot(m, heightAt, ax + (bx - ax) * t, az + (bz - az) * t, bx - ax, bz - az), shade = 0.9 + 0.2 * (((i * 7 + j * 13) % 5) / 5);
            k.box(0.01, L / n - 0.01, -0.22, 0.22, -0.5, h - 0.12, WALL.clone().multiplyScalar(shade));
            k.box(0, L / n, -0.26, 0.26, h - 0.12, h, COPING);
        }
    }
}

/** A clipped round shrub. */
export function shrub(k: Spot, r: number, colour: Color) {
    k.round(0, 0, r * 0.8, r, 0, r * 0.5, colour, 7);
    k.round(0, 0, r, r * 0.55, r * 0.5, r * 1.1, colour, 7);
}

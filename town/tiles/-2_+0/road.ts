// What stands along Hallandsvägen and is painted on it, west of the bridge: paint, striped posts,
// direction signs, the slatted fences over the cycle tunnel and the tall light masts. Also used by
// tile -2_-1, which has the other half of the roundabout.
import { Color } from 'three';
import { LocalFrame, bar, cylinder, frameBox, spot, type Yard } from '@elmhood/town-kit';
import { SurfaceBuilder, tint } from '../../../apps/client/src/world/ground/builder.ts';
import { SURF } from '../../../apps/client/src/world/ground/surf.ts';
import { INK, arrow, plate, word, type Board, type BoardSheet } from './boards.ts';

export type P2 = [number, number];
export type HeightAt = (x: number, z: number) => number;

const PAINT = tint('#ecebe4');
const STEEL = new Color('#8d9397'), WHITE = new Color('#f1f0ec'), BLUE = new Color('#1457a8'), SLAT = new Color('#c9cac6'), DARK = new Color('#34383a'), MAST = new Color('#9aa0a2');

/** A sign's yaw for a driver coming along (dx, dz). */
export const against = (dx: number, dz: number) => Math.atan2(-dx, -dz);

/** Ray casting: is (x, z) inside the ring? */
export function inside(ring: readonly (readonly [number, number])[], x: number, z: number) {
    let on = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, az] = ring[i], [bx, bz] = ring[j];
        if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) on = !on;
    }
    return on;
}

// ---- paint

type Arrow = 'left' | 'straight-right' | 'merge-right';

export class Paint {
    readonly b = new SurfaceBuilder();
    constructor(private readonly heightAt: HeightAt, private readonly lift = 0.066) {}

    private at = ([x, z]: P2) => this.b.v(x, this.heightAt(x, z) + this.lift, z, 0, 1, 0, PAINT, x, z, SURF.paint, 0.8);
    private quad(p: P2, q: P2, r: P2, s: P2) { const [a, b, c, d] = [p, q, r, s].map(this.at); this.b.triUp(a, b, c); this.b.triUp(a, c, d); }
    private tri(p: P2, q: P2, r: P2) { const [a, b, c] = [p, q, r].map(this.at); this.b.triUp(a, b, c); }

    /** A line from p to q, in pieces short enough to follow the ground. */
    line(p: P2, q: P2, w: number) {
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (L < 0.05) return;
        const n = Math.ceil(L), nx = (-(q[1] - p[1]) / L) * (w / 2), nz = ((q[0] - p[0]) / L) * (w / 2);
        const on = (t: number): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        for (let i = 0; i < n; i++) {
            const c = on(i / n), d = on((i + 1) / n);
            this.quad([c[0] + nx, c[1] + nz], [d[0] + nx, d[1] + nz], [d[0] - nx, d[1] - nz], [c[0] - nx, c[1] - nz]);
        }
    }
    /** A line along points: whole, or `dash` metres long with `gap` between. */
    path(pts: readonly P2[], w: number, dash = 0, gap = 0) {
        let s = 0;
        for (let i = 0; i + 1 < pts.length; i++) {
            const [a, c] = [pts[i], pts[i + 1]], L = Math.hypot(c[0] - a[0], c[1] - a[1]), on = (t: number): P2 => [a[0] + ((c[0] - a[0]) * t) / L, a[1] + ((c[1] - a[1]) * t) / L];
            if (!dash) this.line(a, c, w);
            else for (let k = Math.floor(s / (dash + gap)); k * (dash + gap) < s + L; k++) {
                const t0 = Math.max(0, k * (dash + gap) - s), t1 = Math.min(L, k * (dash + gap) + dash - s);
                if (t1 > t0) this.line(on(t0), on(t1), w);
            }
            s += L;
        }
    }
    /** A white line `out` metres outside each ring's edge, but not where it would run inside another
     *  one or where `keep` says no. */
    round(rings: readonly (readonly P2[])[], out: number, w: number, keep: (x: number, z: number) => boolean = () => true) {
        for (const ring of rings) {
            const n = ring.length, area = ring.reduce((s, [x, z], i) => { const [p, q] = ring[(i + 1) % n]; return s + x * q - p * z; }, 0), turn = area > 0 ? 1 : -1;
            const edge = (i: number, off = out) => {
                const [ax, az] = ring[(i + n) % n], [bx, bz] = ring[(i + 1 + n) % n], L = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / L, dz = (bz - az) / L;
                return { x: ax + dz * off * turn, z: az - dx * off * turn, dx, dz, mid: [(ax + bx) / 2 + dz * turn * out, (az + bz) / 2 - dx * turn * out] as P2 };
            };
            const corner = (i: number, d: number): P2 => {   // where the lines along edges i - 1 and i meet, d to one side
                const e = edge(i - 1, out + d), f = edge(i, out + d), x = e.dx * f.dz - e.dz * f.dx;
                if (Math.abs(x) < 0.05) return [f.x, f.z];
                const t = Math.max(-40, Math.min(40, ((f.x - e.x) * f.dz - (f.z - e.z) * f.dx) / x));
                return [e.x + e.dx * t, e.z + e.dz * t];
            };
            for (let i = 0; i < n; i++) {
                const { mid } = edge(i);
                if (rings.some((r) => r !== ring && inside(r, ...mid)) || !keep(...mid)) continue;
                // mitred: wide lines round a bend have no gaps
                const [p, q, r, s] = [corner(i, -w / 2), corner(i, w / 2), corner(i + 1, w / 2), corner(i + 1, -w / 2)], k = Math.max(1, Math.ceil(Math.hypot(r[0] - q[0], r[1] - q[1])));
                const on = (a: P2, c: P2, t: number): P2 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
                for (let j = 0; j < k; j++) this.quad(on(p, s, j / k), on(q, r, j / k), on(q, r, (j + 1) / k), on(p, s, (j + 1) / k));
            }
        }
    }
    /** An arrow in a lane: its foot, and the way the traffic goes. */
    arrow(kind: Arrow, [x, z]: P2, [dx, dz]: P2) {
        const L = Math.hypot(dx, dz), P = (f: number, r: number): P2 => [x + (dx * f - dz * r) / L, z + (dz * f + dx * r) / L];
        const S = 0.09, side = kind === 'left' ? -1 : 1;
        if (kind === 'straight-right') {
            this.line(P(0, 0), P(3.6, 0), 2 * S);
            this.tri(P(3.6, -0.36), P(5, 0), P(3.6, 0.36));
            this.quad(P(1.2, 0), P(1.7, 0), P(2.4, 0.5), P(2.15, 0.6));
            this.tri(P(2.75, 0.3), P(2.45, 1.15), P(1.8, 0.75));
        } else {
            this.line(P(0, 0), P(2.2, 0), 2 * S);
            this.quad(P(2, -S), P(2.2, S), P(3.2, side * 0.5), P(3, side * 0.62));
            this.tri(P(3.6, side * 0.3), P(3.8, side * 1.3), P(2.6, side * 0.8));
        }
    }
}

// ---- posts and signs

/** The blue and white bands of a post that stands in the traffic. */
export function stripes(b: Yard, x: number, z: number, h: number) {
    const f = spot(b, x, z, 0);
    for (let i = 0; i * 0.26 < h; i++) cylinder(b.m, f, 0, 0, 0.05, i * 0.26 - 0.1, (i + 1) * 0.26 - 0.1, 0, Math.PI * 2, i % 2 ? WHITE : BLUE, 8);
}

/** Boards, the lowest `y` up and the others over it, on a steel post (or on `feet` posts side by side). */
export function signpost(b: Yard, sheet: BoardSheet, [x, z]: P2, yaw: number, y: number, boards: Board[], { feet = 1, r = 0.045, striped = false } = {}) {
    const g = b.y(x, z), f = new LocalFrame(x, z, -yaw, g), wide = Math.max(...boards.map((d) => d.w));
    const top = y + boards.reduce((s, d) => s + d.h, 0);
    for (let i = 0; i < feet; i++) {
        const u = feet === 1 ? 0 : (i / (feet - 1) - 0.5) * wide * 0.62, [px, , pz] = f.P(u, 0, 0), low = b.y(px, pz) - g;
        cylinder(b.m, f, u, 0, r, low - 0.3, top, 0, Math.PI * 2, STEEL, 8);
        frameBox(b.solid, f, u - 0.07, u + 0.07, -0.07, 0.07, low - 0.3, top, STEEL);
    }
    if (striped) stripes(b, x, z, y);
    let at = y;
    for (const d of boards) { sheet.hang(b.m, f, d, at, r + 0.03); at += d.h; }
}

/** A road number in its box. */
export function number(g: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, h: number, dashed = false) {
    g.strokeStyle = INK.white; g.lineWidth = h * 0.08; g.setLineDash(dashed ? [h * 0.2, h * 0.14] : []);
    g.beginPath(); g.roundRect(x, y, w, h, h * 0.18); g.stroke(); g.setLineDash([]);
    word(g, s, x + w / 2, y + h / 2, h * 0.74, INK.white, w * 0.8, 700);
}

/** A direction sign's plate, pointing to the reader's right or left. */
export const pointer = (text: string, bg: string, fg: string, way: 1 | -1, nr = ''): Board => ({
    w: 1.5, h: 0.34, paint: (g, w, h) => {
        plate(g, w, h, bg, fg);
        arrow(g, [[way > 0 ? w * 0.84 : w * 0.16, h / 2], [way > 0 ? w * 0.96 : w * 0.04, h / 2]], h * 0.13, fg);
        const x = way > 0 ? w * 0.05 : w * 0.2;
        if (nr) number(g, nr, x, h * 0.22, w * 0.18, h * 0.56);
        word(g, text, x + (nr ? w * 0.48 : w * 0.38), h / 2, h * 0.6, fg, nr ? w * 0.5 : w * 0.7, 700);
    },
});

// ---- over the tunnel, and the light masts

/** Corrugated panels between posts, with a rail on top, along points. */
export function slatFence(b: Yard, pts: readonly P2[]) {
    for (let i = 0; i + 1 < pts.length; i++) {
        const [a, c] = [pts[i], pts[i + 1]], L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.max(1, Math.round(L / 2));
        for (let k = 0; k < n; k++) {
            const q = (t: number): P2 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t], p0 = q(k / n), p1 = q((k + 1) / n);
            const y0 = b.y(...p0), y1 = b.y(...p1), f = new LocalFrame(p0[0], p0[1], Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), y0), l = L / n, y = (u: number) => ((y1 - y0) * u) / l;
            frameBox(b.m, f, -0.04, 0.04, -0.04, 0.04, -0.4, 1.06, STEEL);
            for (let j = 0, m = Math.round(l / 0.16); j < m; j++) { const u = (j / m) * l, v = j % 2 ? 0.015 : -0.015; frameBox(b.m, f, u, u + l / m, v - 0.012, v + 0.012, y(u) + 0.12, y(u) + 0.76, SLAT); }
            bar(b.m, [p0[0], y0 + 1.06, p0[1]], [p1[0], y1 + 1.06, p1[1]], 0.04, STEEL, 4);
            bar(b.m, [p0[0], y0 + 0.82, p0[1]], [p1[0], y1 + 0.82, p1[1]], 0.02, STEEL, 4);
            frameBox(b.solid, f, 0, l, -0.05, 0.05, -0.4, 1.1, STEEL);
        }
        if (i + 2 === pts.length) frameBox(b.m, spot(b, ...c, 0), -0.04, 0.04, -0.04, 0.04, -0.4, 1.06, STEEL);
    }
}

/** A lattice mast with two floodlights, `h` metres tall; the lamps point along `a`. */
export function lightMast(b: Yard, [x, z]: P2, h: number, a: number) {
    const f = spot(b, x, z, a), foot = 0.34, top = 0.16;
    const at = (k: number, y: number) => { const r = foot + ((top - foot) * y) / h, t = (k / 3) * Math.PI * 2; return f.P(Math.cos(t) * r, Math.sin(t) * r, y); };
    for (let k = 0; k < 3; k++) {
        bar(b.m, at(k, -0.4), at(k, h), 0.03, MAST, 4);
        for (let y = 0.2, i = 0; y < h - 0.6; y += 0.6, i++) bar(b.m, at(i % 2 ? k : k + 1, y), at(i % 2 ? k + 1 : k, y + 0.6), 0.012, MAST);
    }
    for (const s of [-1, 1]) {
        bar(b.m, f.P(0, 0, h), f.P(s * 0.5, 0.4, h + 0.05), 0.04, MAST, 4);
        const g = f.sub(s * 0.8, 0.6, s * 0.35);
        frameBox(b.m, new LocalFrame(g.cx, g.cz, g.angle, f.base + h), -0.2, 0.2, -0.4, 0.4, 0, 0.1, DARK);
    }
    frameBox(b.solid, f, -0.3, 0.3, -0.3, 0.3, -0.4, 4, STEEL);
}

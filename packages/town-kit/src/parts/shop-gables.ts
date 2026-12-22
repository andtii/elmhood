// The gabled front of a row of shops: each shop's roof, the pitched porch over its entrance, and the
// flat canopy on posts along the fronts. In the building's own frame: u along the front, v out from
// it, y over its floor. Made for Handelsplatsen, where the gables' walls are each row's own.
import type { Color } from 'three';
import { frameBox, type LocalFrame } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { CladWall } from './clad-wall.ts';

/** A gable of a front: from a0 to a1, its ridge at `peak`, the eaves and the ridge this high. */
export type ShopGable = { a0: number; a1: number; peak: number; eave: number; top: number };
/** A gable roof's colours; how far it goes out past the row's ends (0.5 m), how tall the boards along the gables are (0.4 m). */
export type ShopRoof = { roof: Color; seam: Color; trim: Color; out?: number; board?: number };

/** A gable's roof: two slopes from the front `back` metres to the back, with standing seams, boards along both gables, and a gutter where it is the `first` or `last` of the row. */
export function shopGableRoof(m: MeshBuilder, f: LocalFrame, g: ShopGable, c: ShopRoof, back: number, first: boolean, last: boolean) {
    const over = 0.45, v0 = over, v1 = -back - over, lift = 0.16, low = (c.board ?? 0.4) - 0.04;
    for (const s of [-1, 1] as const) {
        const end = s < 0 ? g.a0 : g.a1, k = (g.top - g.eave) / Math.abs(g.peak - end), out = (s < 0 ? first : last) ? (c.out ?? 0.5) : 0;
        const e = end + s * out, ye = g.eave + lift - out * k, yp = g.top + lift;
        m.quad(f.P(g.peak, v0, yp), f.P(g.peak, v1, yp), f.P(e, v1, ye), f.P(e, v0, ye), c.roof, f.N(s * k, 0, 1));
        for (let t = 0.07; t < 1; t += 0.07) {
            const u = g.peak + (e - g.peak) * t, y = yp + (ye - yp) * t;
            m.quad(f.P(u, v0, y + 0.045), f.P(u, v1, y + 0.045), f.P(u, v1, y - 0.01), f.P(u, v0, y - 0.01), c.seam, f.N(s, 0, 0.2));
        }
        for (const [v, d] of [[v0, 1], [v1, -1]] as const) {
            m.quad(f.P(g.peak, v, yp + 0.04), f.P(e, v, ye + 0.04), f.P(e, v, ye - low), f.P(g.peak, v, yp - low), c.trim, f.N(0, d, 0));
            m.quad(f.P(g.peak, v, yp - 0.2), f.P(e, v, ye - 0.2), f.P(e, v - d * over, ye - 0.2), f.P(g.peak, v - d * over, yp - 0.2), c.trim, [0, -1, 0]);
        }
        if (out) {
            frameBox(m, f, Math.min(e, e + s * 0.14), Math.max(e, e + s * 0.14), v1, v0, ye - 0.16, ye + 0.02, c.trim);
            m.quad(f.P(e, v0, ye - 0.1), f.P(e, v1, ye - 0.1), f.P(end, v1, ye - 0.1), f.P(end, v0, ye - 0.1), c.trim, [0, -1, 0]);
        }
    }
    frameBox(m, f, g.peak - 0.2, g.peak + 0.2, v1, v0, g.top + lift - 0.02, g.top + lift + 0.06, c.seam);
}

/** The pitched porch over an entrance at u: its gable (the wall it returns, for a sign) over the canopy's edge, its roof back to the front. */
export function shopPorch(m: MeshBuilder, f: LocalFrame, u: number, width: number, floor: number, c: { front: Color; roof: Color; trim: Color; soffit: Color }) {
    const h = width / 2, v1 = 5.7, y0 = floor + 3.3, y1 = y0 + width * 0.27, t = 0.12, o = 0.35, k = (y1 - y0) / h;
    for (const d of [-1, 1]) {
        const ue = u + d * (h + o), ye = y0 - o * k + t;
        m.quad(f.P(u, 0, y1 + t), f.P(u, v1 + 0.2, y1 + t), f.P(ue, v1 + 0.2, ye), f.P(ue, 0, ye), c.roof, f.N(d * k, 0, 1));
        m.quad(f.P(u, 0, y1), f.P(u, v1 + 0.2, y1), f.P(ue, v1 + 0.2, ye - t), f.P(ue, 0, ye - t), c.soffit, f.N(0, 0, -1));
        m.quad(f.P(u, v1 + 0.2, y1 + t + 0.03), f.P(ue, v1 + 0.2, ye + 0.03), f.P(ue, v1 + 0.2, ye - 0.24), f.P(u, v1 + 0.2, y1 - 0.14), c.trim, f.N(0, 1, 0));
        m.quad(f.P(ue, 0, ye), f.P(ue, v1 + 0.2, ye), f.P(ue, v1 + 0.2, ye - 0.16), f.P(ue, 0, ye - 0.16), c.trim, f.N(d, 0, 0));
    }
    const w = new CladWall(m, f, u - h, v1, 1, 0, 0, 1, width);
    w.metal(0, width, y0 - 0.35, y0, c.front);
    w.done();
    w.tri([0, y0], [width, y0], [h, y1], c.front);
    m.quad(f.P(u - h, 0, y0 - 0.02), f.P(u + h, 0, y0 - 0.02), f.P(u + h, v1, y0 - 0.02), f.P(u - h, v1, y0 - 0.02), c.soffit, [0, -1, 0]);
    return w;
}

/** A stretch of canopy: a flat metal roof on two rows of posts at `posts`, its underside at y. `foot`: how far down the posts go (4.2 m); `beams`: where the cross beams are, if not at the posts. */
export type ShopCanopy = { u0: number; u1: number; v0: number; v1: number; y: number; posts: readonly number[]; foot?: number; beams?: readonly number[] };
export type CanopyColours = { roof: Color; edge: Color; under: Color; post: Color };

/** Posts every `step` or so from u0 to u1, none within 1.8 m of a door at `doors`. */
export function postsAlong(u0: number, u1: number, step: number, doors: readonly number[] = []): number[] {
    const n = Math.max(1, Math.round((u1 - u0) / step));
    return Array.from({ length: n + 1 }, (_, i) => u0 + ((u1 - u0) * i) / n).map((u) => (doors.some((d) => Math.abs(d - u) < 1.8) ? u + 2.4 : u));
}

/** What of a canopy is solid: its roof and its posts. You walk under it. */
export function shopCanopyFrame(m: MeshBuilder, f: LocalFrame, c: ShopCanopy, col: Pick<CanopyColours, 'roof' | 'post'>) {
    frameBox(m, f, c.u0, c.u1, c.v0, c.v1, c.y + 0.16, c.y + 0.28, col.roof);
    for (const u of c.posts) for (const v of [c.v0 + 0.2, c.v1 - 0.2]) frameBox(m, f, u - 0.07, u + 0.07, v - 0.07, v + 0.07, c.y - (c.foot ?? 4.2), c.y, col.post);
}

/** All of a canopy: the frame, its edges, and the corrugated sheet on cross beams under it. */
export function shopCanopy(m: MeshBuilder, f: LocalFrame, c: ShopCanopy, col: CanopyColours) {
    shopCanopyFrame(m, f, c, col);
    // the edges stand 2 cm out from the roof they hide: in one plane with it they flickered
    for (const [a, b] of [[c.v0 - 0.02, c.v0 + 0.06], [c.v1 - 0.06, c.v1 + 0.02]] as const) frameBox(m, f, c.u0 - 0.02, c.u1 + 0.02, a, b, c.y, c.y + 0.3, col.edge);
    for (const [a, b] of [[c.u0 - 0.02, c.u0 + 0.06], [c.u1 - 0.06, c.u1 + 0.02]] as const) frameBox(m, f, a, b, c.v0 - 0.02, c.v1 + 0.02, c.y, c.y + 0.3, col.edge);
    for (let u = c.u0 + 0.6; u < c.u1; u += 0.6) frameBox(m, f, u - 0.1, u + 0.1, c.v0 + 0.06, c.v1 - 0.06, c.y + 0.12, c.y + 0.18, col.under);
    for (const u of c.beams ?? c.posts) frameBox(m, f, u - 0.06, u + 0.06, c.v0 + 0.06, c.v1 - 0.06, c.y, c.y + 0.14, col.post);
}

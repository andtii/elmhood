// What the locos (and coaches with buffers) share: a rounded front made from its profile and its
// plan, things that lie on it, buffers, and marks on a side.
import { MARK, surface, type CarBuilder, type Surface, type V3 } from './build.ts';
import { aspect, uvOf, type Mark } from './atlas.ts';
import { onSide, widthAt } from './shapes.ts';

export type Section = [number, number][];
type Curve = [number, number][];
type UV = [number, number, number, number];
const IRON = surface('#26282c');

function along(list: Curve, v: number): number {
    for (let i = 0; i + 1 < list.length; i++) if (v <= list[i + 1]![0]) { const [a, p] = list[i]!, [c, q] = list[i + 1]!; return p + (q - p) * Math.max(0, (v - a) / (c - a)); }
    return list.at(-1)![1];
}

/** A loco's front, the same at both ends (`e`: 1 ahead, -1 behind). */
export class Front {
    /** `front`: where it ends (x); `cab`: where the cab begins; `back`: how far it leans back at a height;
     *  `plan`: how far its corners are rounded, by the share of the half width. */
    constructor(readonly front: number, readonly cab: number, readonly section: Section, readonly back: Curve, readonly plan: Curve) {}

    /** Its surface at (y, z), `up` proud of it. */
    on(e: number, y: number, z: number, up = 0.012): V3 {
        return [e * (this.front - along(this.back, y) - along(this.plan, Math.abs(z) / widthAt(this.section, y)) + up), y, z];
    }
    /** The front and the cab's sides and roof behind it, in rows at the heights `ys`. */
    skin(b: CarBuilder, e: number, ys: number[], plan: Curve, paint: Surface) {
        for (let i = 0; i + 1 < ys.length; i++) for (const side of [1, -1]) {
            const row = (y: number): V3[] => {
                const w = widthAt(this.section, y);
                return [...plan.map(([f, d]): V3 => [e * Math.max(this.front - along(this.back, y) - d, this.cab), y, side * w * f]), [e * this.cab, y, side * w]];
            };
            const p = row(ys[i]!), q = row(ys[i + 1]!), [y0, y1] = [ys[i]!, ys[i + 1]!];
            // (which way it faces: by how fast it leans back)
            const lean = (along(this.back, y1) - along(this.back, y0)) / (y1 - y0);
            for (let j = 0; j + 1 < p.length; j++) b.quad(p[j]!, p[j + 1]!, q[j + 1]!, q[j]!, paint, [e, 0.1 + lean, side * (j === p.length - 2 ? 9 : 0.3)]);
        }
    }
    /** A strip across the front, as wide as `zs`, with a top. */
    ledge(b: CarBuilder, e: number, y0: number, y1: number, zs: number[], up: number, s: Surface) {
        for (let i = 0; i + 1 < zs.length; i++) {
            const [a, c] = [zs[i]!, zs[i + 1]!], o: V3 = [e, 0, (a + c) * 0.3];
            b.quad(this.on(e, y0, a, up), this.on(e, y0, c, up), this.on(e, y1, c, up), this.on(e, y1, a, up), s, o);
            b.quad(this.on(e, y1, a, up), this.on(e, y1, c, up), this.on(e, y1, c, 0), this.on(e, y1, a, 0), s, [0, 1, 0]);
        }
    }
    /** A piece of the atlas bent round the front, from z0 (its left as seen from ahead) to z1, in `n` pieces. */
    wrap(b: CarBuilder, e: number, z0: number, z1: number, y0: number, y1: number, uv: UV, s: Surface, n: number) {
        for (let i = 0; i < n; i++) {
            const f = i / n, g = (i + 1) / n, za = z0 + (z1 - z0) * f, zb = z0 + (z1 - z0) * g, ua = uv[0] + (uv[2] - uv[0]) * f, ub = uv[0] + (uv[2] - uv[0]) * g;
            b.sheet([this.on(e, y0, za, 0.02), this.on(e, y0, zb, 0.02), this.on(e, y1, zb, 0.02), this.on(e, y1, za, 0.02)], [ua, uv[1], ub, uv[3]], s, [e, 0.1, 0]);
        }
    }
}

/** A mark on one side, its middle at x, in the side's paint. */
export function mark(b: CarBuilder, section: Section, side: number, m: Mark, x: number, y: number, h: number, paint: Surface) {
    const w = h * aspect(m);
    onSide(b, section, side, x - w / 2, x + w / 2, y, y + h, 0.012, { ...paint, kind: MARK }, uvOf(m));
}

/** A pair of buffers on the end at `from`, their faces at `to`; `square`: half the size of a square one's face. */
export function buffers(b: CarBuilder, from: number, to: number, square?: [number, number]) {
    const dir = Math.sign(to - from);
    for (const z of [-0.875, 0.875]) {
        b.into = 'near';
        b.cylinder('x', (from + to) / 2, 1.06, z, 0.12, Math.abs(to - from) / 2, 8, IRON);
        if (square) b.box(Math.min(to, to - dir * 0.07), Math.max(to, to - dir * 0.07), 1.06 - square[1], 1.06 + square[1], z - square[0], z + square[0], IRON);
        else b.cylinder('x', to - dir * 0.03, 1.06, z, 0.23, 0.03, 12, IRON);
        b.into = 'far';
        b.box(Math.min(from, to), Math.max(from, to), 0.9, 1.22, z - 0.24, z + 0.24, IRON);
    }
    b.into = 'both';
}

/** A pantograph that is down, its middle at x: its arms lie on the frame, the head between its ends. */
export function folded(b: CarBuilder, x: number, y: number, dir: 1 | -1, s: Surface) {
    const was = b.into;
    b.into = 'near';
    for (const z of [-0.5, 0.5]) { b.box(x - 0.85, x + 0.85, y + 0.26, y + 0.34, z - 0.05, z + 0.05, s); for (const u of [-0.7, 0.7]) b.box(x + u - 0.07, x + u + 0.07, y - 0.08, y + 0.26, z - 0.07, z + 0.07, surface('#7a4b3a'), 'b'); }
    for (const z of [-0.28, 0.28]) b.beam([x - dir * 0.8, y + 0.37, z], [x + dir * 0.8, y + 0.37, z * 0.5], 0.025, s);
    for (const u of [-0.65, -0.45]) b.box(x + dir * u - 0.035, x + dir * u + 0.035, y + 0.38, y + 0.42, -0.7, 0.7, s);
    b.into = was;
}

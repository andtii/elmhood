// Trim on a car's body that follows its nose or tail round the corners, seen from above (carBody.ts): bumpers, lips, lines of
// light; and round lamps. For cars with a face of their own (traffic/rare.ts).
import type { V3 } from '@elmhood/town-kit';
import { SEAM, type Surface, type VehicleBuilder } from './builder.ts';
import { planOf, type CarSpec } from './carBody.ts';

type P = [x: number, z: number];

/** The outline of the nose or the tail on the right, from the middle out and along the side to `to` metres from the end. */
function outline(s: CarSpec, tail: boolean, to: number): P[] {
    const { width, back } = planOf(s), at = (d: number): P => { const e = tail ? s.len - d : d; return [width(e), e + back(e) - s.len / 2]; };
    const corner = at(0), end = (tail ? 1 : -1) * s.len / 2;
    return [[0, end], [corner[0] * (tail ? 0.6 : 0.5), end], corner, ...[0.07, 0.2, 0.4, 0.6].filter((d) => d < to - 0.02).map(at), ...(to > 0 ? [at(to)] : [])];
}

/** `l` moved `by` metres outwards. */
function moved(l: readonly P[], by: number, tail: boolean): P[] {
    const way = (i: number): P => { const a = l[i]!, b = l[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz) || 1; return tail ? [-dz / n, dx / n] : [dz / n, -dx / n]; };
    return l.map(([x, z], i) => {
        const p = way(Math.max(0, i - 1)), q = i === 0 ? p : way(Math.min(l.length - 2, i)), k = 1 / Math.max(0.5, 1 + p[0] * q[0] + p[1] * q[1]);
        // (the middle stays in the middle)
        return i === 0 ? [x, z + (tail ? by : -by)] : [x + (p[0] + q[0]) * k * by, z + (p[1] + q[1]) * k * by];
    });
}

/** What a band along the nose or tail is like: its underside and top (m), how far it stands out, how far it goes round the side; or only from `x0` to `x1` out from the middle. */
export type Band = { y: [number, number]; out: number; to?: number; x?: [number, number] };

/** A band round the nose or the tail, both halves of it; `paint` may go by the side (1: right). */
export function band(b: VehicleBuilder, s: CarSpec, tail: boolean, { y: [y0, y1], out, to = 0, x }: Band, paint: Surface | ((side: 1 | -1) => Surface)) {
    let l = outline(s, tail, to);
    if (x) {
        // the stretch between the two, on the end itself
        const on = (v: number): P => { let i = 0; while (i < l.length - 2 && l[i + 1]![0] < v) i++; const [a, c] = [l[i]!, l[i + 1]!], k = (v - a[0]) / (c[0] - a[0] || 1); return [v, a[1] + (c[1] - a[1]) * k]; };
        l = [on(x[0]), ...l.slice(0, 3).filter(([v]) => v > x[0] + 0.005 && v < x[1] - 0.005), on(x[1])];
    }
    const o = moved(l, out, tail);
    if (x) o[0] = [l[0]![0], l[0]![1] + (tail ? out : -out)];
    const e = Math.min(0.012, (y1 - y0) / 4);   // (its edges are a little rounded)
    for (const sx of [1, -1] as const) {
        const c = typeof paint === 'function' ? paint(sx) : paint, v = ([px, pz]: P, y: number): V3 => [sx * px, y, pz];
        const inner = o.map(([px, pz], i): P => [px + (l[i]![0] - px) * 0.35, pz + (l[i]![1] - pz) * 0.35]);
        for (let i = 0; i + 1 < l.length; i++) {
            const p = o[i]!, q = o[i + 1]!, n: V3 = [sx * Math.abs(q[1] - p[1]), 0, (tail ? 1 : -1) * Math.abs(q[0] - p[0])], up: V3 = [n[0], Math.hypot(n[0], n[2]), n[2]];
            b.quad(v(p, y0 + e), v(q, y0 + e), v(q, y1 - e), v(p, y1 - e), c, n);
            b.quad(v(p, y1 - e), v(q, y1 - e), v(inner[i + 1]!, y1), v(inner[i]!, y1), c, up);
            b.quad(v(inner[i]!, y1), v(inner[i + 1]!, y1), v(l[i + 1]!, y1), v(l[i]!, y1), c, [0, 1, 0]);
            b.quad(v(p, y0 + e), v(q, y0 + e), v(l[i + 1]!, y0), v(l[i]!, y0), c, [0, -1, 0]);
        }
        const z = l.length - 1;
        b.quad(v(l[z]!, y0), v(o[z]!, y0 + e), v(o[z]!, y1 - e), v(l[z]!, y1), c, x ? [sx, 0, 0] : [0, 0, tail ? -1 : 1]);
        if (x && x[0] > 0) b.quad(v(l[0]!, y0), v(o[0]!, y0 + e), v(o[0]!, y1 - e), v(l[0]!, y1), c, [-sx, 0, 0]);
    }
}

/** A round lamp on both sides: its middle `x` out and `y` up, its glass at `z`, `r` its size, a bright `ring` round it, and a shell in `shell`'s paint `deep` metres back into the body. */
export function roundLamps(b: VehicleBuilder, tail: boolean, { x, y, z, r, deep }: { x: number; y: number; z: number; r: number; deep: number }, glass: Surface | ((side: 1 | -1) => Surface), ring: Surface, shell: Surface, n = 12) {
    const f = tail ? 1 : -1;
    for (const sx of [1, -1] as const) {
        const g = typeof glass === 'function' ? glass(sx) : glass, at = (i: number, k: number, d: number): V3 => { const a = (i / n) * Math.PI * 2; return [sx * x + Math.cos(a) * r * k, y + Math.sin(a) * r * k, z - f * d]; };
        const out = (i: number, face: number): V3 => { const a = ((i + 0.5) / n) * Math.PI * 2; return [Math.cos(a) * (1 - face), Math.sin(a) * (1 - face), f * face]; };
        const middle: V3 = [sx * x, y, z + f * r * 0.16];
        for (let i = 0; i < n; i++) {
            // the glass is domed, the ring stands out a little round it
            b.tri(middle, at(i, 0.55, -r * 0.11), at(i + 1, 0.55, -r * 0.11), g, [0, 0, f]);
            b.quad(at(i, 0.55, -r * 0.11), at(i + 1, 0.55, -r * 0.11), at(i + 1, 0.86, 0.004), at(i, 0.86, 0.004), g, out(i, 0.8));
            b.quad(at(i, 0.86, 0.004), at(i + 1, 0.86, 0.004), at(i + 1, 0.95, -0.012), at(i, 0.95, -0.012), ring, [0, 0, f]);
            b.quad(at(i, 0.95, -0.012), at(i + 1, 0.95, -0.012), at(i + 1, 1.06, 0.012), at(i, 1.06, 0.012), ring, out(i, 0.4));
            b.quad(at(i, 1.05, 0.01), at(i + 1, 1.05, 0.01), at(i + 1, 1.05, deep), at(i, 1.05, deep), shell, out(i, 0));
        }
        // the bright line through a headlamp's middle, from side to side
        if (!tail && r > 0.09) b.seam([sx * x - r * 0.5, y, z + f * r * 0.17], [sx * x + r * 0.5, y, z + f * r * 0.17], 0.004, [0, 0, f], SEAM);
    }
}

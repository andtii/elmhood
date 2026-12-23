// The way somebody cycles: from the door to the nearest street or cycle path, along it, and to the
// other door. Pure, tested.
import { outOf, type Net, type Router } from './net.ts';
import { layPath, type Path } from './walk.ts';

/** Where somebody gets on: the pavement outside (the last of the way `out` of the door, vertices of the walking network), and the nearest
 *  way there (edge a-b of the cycling network, and the place on it). */
export type Mount = { out: number[]; a: number; b: number; x: number; z: number };

/** Nobody cycles on a door's landing or its steps, higher than this over the ground (m): the bicycle stands at their foot. */
const STEP = 0.1;
/** The cycling network's nearest way to door `v` of the walking network; null: none within 40 m. */
export function mountAt(walk: Net, ride: Net, v: number): Mount | null {
    const all = outOf(walk, v), q = all[all.length - 1]!, way = all.slice(all.findLastIndex((i) => i !== q && walk.lift[i] > STEP) + 1), x = walk.x[q], z = walk.z[q];
    let best = 1600, out: Mount | null = null;
    for (let a = 0; a < ride.n; a++) {
        const ax = ride.x[a], az = ride.z[a];
        if (ax < x - 400 || ax > x + 400 || az < z - 400 || az > z + 400) continue;
        for (let k = ride.first[a]; k < ride.first[a + 1]; k++) {
            const b = ride.to[k];
            const dx = ride.x[b] - ax, dz = ride.z[b] - az, l2 = dx * dx + dz * dz;
            if (l2 < 1e-6) continue;
            const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
            const ex = ax + dx * t - x, ez = az + dz * t - z, d = ex * ex + ez * ez;
            if (d < best - 1e-6) { best = d; out = { out: way, a, b, x: ax + dx * t, z: az + dz * t }; }
        }
    }
    return out;
}

/** The whole way, from door to door; `route`: the cycling network's, from `from.a` to `to.b`. */
export function ridePath(walk: Net, ride: Net, router: Router, from: Mount, to: Mount, route: number[]): Path | null {
    let r = route;
    // not back to where one got on, nor past where one gets off
    if (r.length > 1 && r[1] === from.b) r = r.slice(1);
    if (r.length > 1 && r[r.length - 2] === to.a) r = r.slice(0, -1);
    if (r.length < 2) return null;
    // the two ends become points of their own: a little network of just this way
    const n = r.length + 2, xs = new Float64Array(n), zs = new Float64Array(n), lift = new Float32Array(n), y = new Float32Array(n).fill(NaN);
    xs[0] = from.x; zs[0] = from.z; lift[0] = ride.lift[r[0]];
    r.forEach((v, i) => { xs[i + 1] = ride.x[v]; zs[i + 1] = ride.z[v]; lift[i + 1] = ride.lift[v]; y[i + 1] = ride.y[v]; });
    xs[n - 1] = to.x; zs[n - 1] = to.z; lift[n - 1] = ride.lift[r[r.length - 1]];
    const name = (i: number) => (i === 0 ? -1 : i === n - 1 ? -2 : r[i - 1]);
    const line = { ...ride, x: xs, z: zs, lift, y };
    const side = (i: number) => {
        // between the sides of the stretch before and the one after
        const a = Math.max(1, Math.min(n - 3, i - 1)), b = Math.max(1, Math.min(n - 3, i));
        return (router.side(name(a), name(a + 1)) + router.side(name(b), name(b + 1))) / 2;
    };
    const p = layPath(line, { crossing: (a, b) => router.crossing(name(a), name(b)) }, Array.from({ length: n }, (_, i) => i), side);
    // and from and to the doors, or the foot of their steps
    const points = (l: number[]) => l.map((v) => [walk.x[v], walk.z[v], walk.lift[v]]);
    const add = points(from.out), end = points([...to.out].reverse()), A = add.length;
    const N = n + A + end.length, out: Path = { len: 0, x: new Float64Array(N), z: new Float64Array(N), cum: new Float64Array(N), lift: new Float32Array(N), y: new Float32Array(N).fill(NaN), cross: p.cross, i: 0 };
    add.forEach(([x, z, l], i) => { out.x[i] = x; out.z[i] = z; out.lift[i] = l; });
    end.forEach(([x, z, l], i) => { out.x[n + A + i] = x; out.z[n + A + i] = z; out.lift[n + A + i] = l; });
    out.x.set(p.x, A); out.z.set(p.z, A); out.lift.set(p.lift, A); out.y.set(p.y, A);
    for (let i = 1; i < N; i++) out.cum[i] = out.cum[i - 1] + Math.hypot(out.x[i] - out.x[i - 1], out.z[i] - out.z[i - 1]);
    out.len = out.cum[N - 1];
    for (const c of p.cross) { c.from += out.cum[A]; c.to += out.cum[A]; }
    return out;
}

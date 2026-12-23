// One walk laid out along the network: where somebody is after s metres. Pure, tested.
import type { Net, Router } from './net.ts';

/** How near its first and last point a walker comes out of and goes in at a door (m). */
export const DOOR = 0.5;

export type Path = {
    len: number;
    x: Float64Array; z: Float64Array; cum: Float64Array;
    /** the surface above the terrain (m), and its height where it isn't the terrain (NaN: it is) */
    lift: Float32Array; y: Float32Array;
    /** stretches in a carriageway: from, to (m along), middle x, z */
    cross: { from: number; to: number; x: number; z: number }[];
    /** where the last look was, so the next one is quick */
    i: number;
};
export type Spot = { x: number; z: number; yaw: number; lift: number; y: number };

/** The path along network vertices `route`, `lane` m to the right of the line (by point of the route). */
export function layPath(net: Pick<Net, 'x' | 'z' | 'lift' | 'y'>, router: Pick<Router, 'crossing'>, route: number[], lane: number | ((k: number) => number)): Path {
    const n = route.length;
    const p: Path = { len: 0, x: new Float64Array(n), z: new Float64Array(n), cum: new Float64Array(n), lift: new Float32Array(n), y: new Float32Array(n), cross: [], i: 0 };
    for (let k = 0; k < n; k++) {
        const v = route[k];
        let nx = 0, nz = 0;
        if (k > 0 && k < n - 1) { // the doors at both ends stay where they are
            let cos = 1, fx = 0, fz = 0;
            for (const [a, b] of [[route[k - 1], v], [v, route[k + 1]]]) {
                const dx = net.x[b] - net.x[a], dz = net.z[b] - net.z[a], l = Math.hypot(dx, dz);
                if (l < 1e-6) continue;
                fx = -dz / l; fz = dx / l;
                nx += fx; nz += fz;
            }
            const l = Math.hypot(nx, nz);
            if (l > 0.3) { nx /= l; nz /= l; cos = Math.max(0.6, nx * fx + nz * fz); } else { nx = fx; nz = fz; } // turning back
            const off = typeof lane === 'number' ? lane : lane(k);
            nx *= off / cos; nz *= off / cos;
        }
        p.x[k] = net.x[v] + nx; p.z[k] = net.z[v] + nz;
        p.lift[k] = net.lift[v]; p.y[k] = net.y[v];
        if (k > 0) p.cum[k] = p.cum[k - 1] + Math.hypot(p.x[k] - p.x[k - 1], p.z[k] - p.z[k - 1]);
        if (k > 0 && router.crossing(route[k - 1], v)) {
            const last = p.cross[p.cross.length - 1];
            const c = last && p.cum[k - 1] - last.to < 1.5 ? last : { from: p.cum[k - 1], to: 0, x: 0, z: 0 };
            if (c !== last) p.cross.push(c);
            c.to = p.cum[k];
        }
    }
    p.len = p.cum[n - 1];
    const o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
    for (const c of p.cross) { pathAt(p, (c.from + c.to) / 2, o); c.x = o.x; c.z = o.z; }
    return p;
}

/** The path with a way out to (x, z) and back from its point `k`, `lift` m over the terrain there: to stand off the network a while. */
export function detour(p: Path, k: number, x: number, z: number, lift = 0): Path {
    const n = p.x.length, d = Math.hypot(x - p.x[k], z - p.z[k]);
    const put = <A extends Float64Array | Float32Array>(a: A, at: number, back: number): A => {
        const out = new (a.constructor as new (n: number) => A)(n + 2);
        out.set(a.subarray(0, k + 1)); out[k + 1] = at; out[k + 2] = back; out.set(a.subarray(k + 1), k + 3);
        return out;
    };
    const cum = put(p.cum, p.cum[k] + d, p.cum[k] + 2 * d);
    for (let i = k + 3; i < n + 2; i++) cum[i] += 2 * d;
    const cross = p.cross.map((c) => (c.from >= p.cum[k] ? { ...c, from: c.from + 2 * d, to: c.to + 2 * d } : c));
    return { len: p.len + 2 * d, x: put(p.x, x, p.x[k]), z: put(p.z, z, p.z[k]), cum, lift: put(p.lift, lift, p.lift[k]), y: put(p.y, NaN, p.y[k]), cross, i: 0 };
}

/** The path begun at (x, z) off the network, `lift` m over the terrain there (a bus's door). */
export function comeFrom(p: Path, x: number, z: number, lift: number): Path {
    const d = Math.hypot(p.x[0] - x, p.z[0] - z);
    const put = <A extends Float64Array | Float32Array>(a: A, v: number, by = 0): A => {
        const out = new (a.constructor as new (n: number) => A)(a.length + 1);
        out[0] = v;
        for (let i = 0; i < a.length; i++) out[i + 1] = a[i] + by;
        return out;
    };
    const cross = p.cross.map((c) => ({ ...c, from: c.from + d, to: c.to + d }));
    return { len: p.len + d, x: put(p.x, x), z: put(p.z, z), cum: put(p.cum, 0, d), lift: put(p.lift, lift), y: put(p.y, NaN), cross, i: 0 };
}

/** Steeper than this (m a metre) a way goes down a door's steps, each `TREAD` deep (town-kit's house-details.ts). */
const STEEP = 0.4, TREAD = 0.3;
/** How high one is over the foot of steps `rise` high and `l` long, `u` (0..1) of the way up them: on each tread, over to the next in a moment. */
export function treads(u: number, l: number, rise: number): number {
    const n = Math.max(1, Math.round(l / TREAD)), at = u * n, i = Math.min(n - 1, Math.floor(at)), f = Math.min(1, Math.max(0, (at - i - 0.6) / 0.4));
    return (rise * (i + f * f * (3 - 2 * f))) / n;
}

/** How high one is `u` (0..1) of the way along `l` m that go from `a` to `b` m over the ground: even, or on the treads where it is as steep as steps. */
export const liftAt = (a: number, b: number, l: number, u: number) => (a - b > STEEP * l ? b + treads(1 - u, l, a - b) : b - a > STEEP * l ? a + treads(u, l, b - a) : a + (b - a) * u);

/** Where the path is after `s` metres, and which way it goes there (`y`: NaN on the terrain). */
export function pathAt(p: Path, s: number, out: Spot): Spot {
    const n = p.cum.length;
    if (n < 2) { out.x = p.x[0]; out.z = p.z[0]; out.yaw = 0; out.lift = p.lift[0]; out.y = p.y[0]; return out; }
    s = s < 0 ? 0 : s > p.len ? p.len : s;
    let i = p.i;
    if (i > n - 2 || p.cum[i] > s) i = 0;
    while (i < n - 2 && p.cum[i + 1] < s) i++;
    p.i = i;
    const l = p.cum[i + 1] - p.cum[i], u = l > 0 ? (s - p.cum[i]) / l : 0;
    const dx = p.x[i + 1] - p.x[i], dz = p.z[i + 1] - p.z[i];
    out.x = p.x[i] + dx * u; out.z = p.z[i] + dz * u;
    if (l > 0) out.yaw = Math.atan2(-dx, -dz);
    out.lift = liftAt(p.lift[i], p.lift[i + 1], l, u);
    out.y = p.y[i] + (p.y[i + 1] - p.y[i]) * u; // NaN unless both ends are off the terrain
    return out;
}

/** A car near a crossing: where it is, its heading (unit vector) and speed. */
export type Car = { x: number; z: number; hx: number; hz: number; v: number };

/** May somebody step out at (x, z)? Not in front of a car that would be there within 3.5 s. */
export function roadClear(x: number, z: number, cars: readonly Car[], n: number): boolean {
    for (let i = 0; i < n; i++) {
        const c = cars[i], dx = x - c.x, dz = z - c.z;
        const along = dx * c.hx + dz * c.hz, off = Math.abs(dx * c.hz - dz * c.hx);
        if (off > 5 || along < -4) continue;
        if (along < (c.v > 0.5 ? Math.max(8, c.v * 3.5) : 4)) return false;
    }
    return true;
}

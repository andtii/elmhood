import { wrapAngle } from '@elmhood/protocol';
// A closed way that something drives round (a boat): corners rounded, even samples along it, how fast it goes where, and
// where it is after so many seconds. Pure, tested in loop.test.ts and through the boat over Möckeln (boat/route.test.ts).
export type P = readonly [number, number];

/** A closed line of corners, each rounded: along every straight, then an arc as wide as it has room for, at most `most` m. */
export function rounded(c: readonly P[], step: number, most = 300): P[] {
    const out: P[] = [];
    c.forEach((p, i) => {
        const a = c[(i + c.length - 1) % c.length]!, b = c[(i + 1) % c.length]!;
        const la = Math.hypot(p[0] - a[0], p[1] - a[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
        const u = [(p[0] - a[0]) / la, (p[1] - a[1]) / la] as const, w = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb] as const;
        const turn = Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1]), tan = Math.tan(Math.abs(turn) / 2);
        if (Math.abs(turn) < 1e-6) { out.push(p); return; }
        const cut = Math.min(0.47 * la, 0.47 * lb, most * tan), r = cut / tan, s = Math.sign(turn), x0 = p[0] - u[0] * cut, z0 = p[1] - u[1] * cut;
        const n = Math.max(2, Math.ceil((Math.abs(turn) * r) / step));
        for (let k = 0; k <= n; k++) {
            const f = (turn * k) / n, along = Math.sin(Math.abs(f)) * r, over = (1 - Math.cos(f)) * r * s;
            out.push([x0 + u[0] * along - u[1] * over, z0 + u[1] * along + u[0] * over]);
        }
    });
    return out;
}

export type Loop = {
    /** every `step` m, about: x, z, the way it points (running on, never wrapped), the speed, the time from the start */
    x: Float64Array; z: Float64Array; yaw: Float64Array; v: Float64Array; t: Float64Array; n: number; step: number;
    /** the samples of the points asked for (`marks`) */
    marks: number[];
};

/** Even samples round `ring` (its last point its first one). `marks`: which of its points are samples exactly, from 0 to the last. */
export function sampled(ring: readonly P[], step: number, marks: readonly number[] = [0, ring.length - 1]): Loop {
    const xs: number[] = [], zs: number[] = [], at: number[] = [];
    let from = marks[0]!;
    for (const to of marks.slice(1)) {
        const part = ring.slice(from, to + 1), len = part.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - part[i]![0], p[1] - part[i]![1]), 0), n = Math.round(len / step);
        at.push(xs.length);
        let k = 0, s0 = 0;
        for (let i = 0; i < n; i++) {
            const s = (i / n) * len;
            for (;;) { const l = Math.hypot(part[k + 1]![0] - part[k]![0], part[k + 1]![1] - part[k]![1]); if (s0 + l >= s || k + 2 >= part.length) { const u = l ? (s - s0) / l : 0; xs.push(part[k]![0] + (part[k + 1]![0] - part[k]![0]) * u); zs.push(part[k]![1] + (part[k + 1]![1] - part[k]![1]) * u); break; } s0 += l; k++; }
        }
        from = to;
    }
    const n = xs.length, x = Float64Array.from([...xs, xs[0]!]), z = Float64Array.from([...zs, zs[0]!]), yaw = new Float64Array(n + 1), w = (i: number) => (i + n) % n;
    for (let i = 0; i <= n; i++) {
        const y = Math.atan2(-(x[w(i + 1)]! - x[w(i - 1)]!), -(z[w(i + 1)]! - z[w(i - 1)]!));
        yaw[i] = i ? yaw[i - 1]! + Math.atan2(Math.sin(y - yaw[i - 1]!), Math.cos(y - yaw[i - 1]!)) : y;
    }
    return { x, z, yaw, v: new Float64Array(n + 1), t: new Float64Array(n + 1), n, step, marks: at };
}

/** Signed curvature over four samples. The same bend sets speed and heel. */
export function curvature(yaw: Float64Array, step: number, i: number, lead = 0): number {
    const n = yaw.length - 1;
    const ahead = i + 2 < n ? i + 2 : lead + i + 2 - n;
    const back = i < 2 && !lead ? i + n - 2 : Math.max(0, i - 2);
    return wrapAngle(yaw[ahead]! - yaw[back]!) / (4 * step);
}

export function bendAt(yaw: Float64Array, step: number, i: number, u: number, lead = 0): number {
    return (1 - u) * curvature(yaw, step, i, lead) + u * curvature(yaw, step, i + 1, lead);
}

/** How it goes: at most `fast` (m/s; by sample, when it goes faster in one part than in another), no faster than a bend lets it (`side` m/s² over 4 samples), speeding up and slowing down by
 *  `push` (m/s²). `calls`: it stands at each mark, and within `within` m of one goes at most `slow`. */
export function paced(l: Loop, o: { fast: number | ((i: number) => number); side: number; push: number; calls?: { slow: number; within: number } }): Loop {
    const { n, step, x, z, yaw, v, t } = l;
    const { fast } = o, most = typeof fast === 'number' ? () => fast : fast;
    for (let i = 0; i <= n; i++) {
        const bend = Math.abs(curvature(yaw, step, i));
        v[i] = Math.min(most(i), Math.sqrt(o.side / Math.max(bend, 1e-6)));
    }
    if (o.calls) { const { slow, within } = o.calls; for (const c of [...l.marks, n]) for (let i = Math.max(0, c - within / step); i <= Math.min(n, c + within / step); i++) v[i] = i === c ? 0 : Math.min(v[i]!, slow); }
    for (let i = 1; i <= n; i++) v[i] = Math.min(v[i]!, Math.sqrt(v[i - 1]! ** 2 + 2 * o.push * step));
    for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[i + 1]! ** 2 + 2 * o.push * step));
    for (let i = 1; i <= n; i++) t[i] = t[i - 1]! + (2 * Math.hypot(x[i]! - x[i - 1]!, z[i]! - z[i - 1]!)) / (v[i]! + v[i - 1]!);
    return l;
}

/** Where it is between two samples: the first of them, how far on to the next (0..1), and its speed. */
export type Spot = { i: number; u: number; v: number };
/** Where it is at `t` s of its way (`l.t`), between the samples `a` and `b`, as it speeds up or slows down. */
export function spotAt(l: Loop, t: number, a: number, b: number, out: Spot): Spot {
    t = Math.min(t, l.t[b]!);
    while (b - a > 1) { const m = (a + b) >> 1; if (l.t[m]! <= t) a = m; else b = m; }
    const d = l.t[a + 1]! - l.t[a]!, dt = t - l.t[a]!, v0 = l.v[a]!, v1 = l.v[a + 1]!, acc = (v1 - v0) / d;
    out.i = a; out.u = Math.min(1, (v0 * dt + (acc * dt * dt) / 2) / (((v0 + v1) / 2) * d)); out.v = v0 + acc * dt;
    return out;
}
/** Its place and the way it points there, into `out`. */
export function placeOn(l: Loop, { i, u }: Spot, out: { x: number; z: number; yaw: number }) {
    out.x = l.x[i]! + (l.x[i + 1]! - l.x[i]!) * u; out.z = l.z[i]! + (l.z[i + 1]! - l.z[i]!) * u; out.yaw = l.yaw[i]! + (l.yaw[i + 1]! - l.yaw[i]!) * u;
}

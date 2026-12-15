// A small curve over time: where its points come on a picture of W × H, pure. Drawn by Curve.tsx.

/** A moment (epoch ms) and its value, null: unknown. */
export type Point = readonly [at: number, value: number | null];
export const W = 600, H = 100;

/** The round number at or above `v` the scale goes to: 1, 2, 2.5 or 5 times a power of ten, counted in
 *  `unit`s (1024 for what is shown in kB). */
export function niceTop(v: number, unit = 1): number {
    if (unit !== 1) return niceTop(v / unit) * unit;
    if (!(v > 0)) return 1;
    const p = 10 ** Math.floor(Math.log10(v));
    // (a hair of slack: 0.3 / 0.1 is a little over 3)
    return [1, 2, 2.5, 5, 10].map((k) => k * p).find((t) => t >= v * (1 - 1e-9))!;
}

export const xOf = (at: number, from: number, to: number) => (at - from) / (to - from) * W;
export const yOf = (v: number, top: number) => H - Math.min(1, Math.max(0, v / top)) * H;

/** The runs of points to draw, each a line of its own: it breaks where a value is unknown and where
 *  nothing was measured for longer than `gap` (ms). */
export function runs(points: readonly Point[], from: number, to: number, gap: number): [at: number, value: number][][] {
    const out: [number, number][][] = [];
    let run: [number, number][] = [], last = -Infinity;
    for (const [at, v] of points) {
        if (at < from || at > to) continue;
        if (v === null || at - last > gap) { if (run.length) out.push(run); run = []; }
        if (v === null) continue;
        run.push([at, v]);
        last = at;
    }
    if (run.length) out.push(run);
    return out;
}

/** One point for every `each` ms, the highest there: a long curve keeps its peaks and loses its noise. */
export function highest(points: readonly Point[], each: number): Point[] {
    const out: Point[] = [];
    let slot = NaN;
    for (const p of points) {
        const s = Math.floor(p[0] / each), top = out.at(-1);
        if (s !== slot || !top) { out.push(p); slot = s; } else if (p[1] !== null && (top[1] === null || p[1] > top[1])) out[out.length - 1] = p;
    }
    return out;
}

const n = (v: number) => String(Math.round(v * 10) / 10);

/** The line's path, and the wash under it. A run of one point is a short dash, or it would not show. */
export function paths(rs: [number, number][][], from: number, to: number, top: number): { line: string; area: string } {
    let line = '', area = '';
    for (const r of rs) {
        const pts = r.map(([at, v]) => [xOf(at, from, to), yOf(v, top)] as const);
        if (pts.length === 1) pts.push([pts[0]![0] + 1.5, pts[0]![1]]);
        const d = pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L');
        line += `M${d}`;
        area += `M${n(pts[0]![0])} ${H}L${d}L${n(pts.at(-1)![0])} ${H}Z`;
    }
    return { line, area };
}

/** The index of the known point nearest the moment `at`, -1 without any. */
export function nearest(points: readonly Point[], at: number, from: number, to: number): number {
    let best = -1;
    points.forEach(([t, v], i) => {
        if (v !== null && t >= from && t <= to && (best < 0 || Math.abs(t - at) < Math.abs(points[best]![0] - at))) best = i;
    });
    return best;
}

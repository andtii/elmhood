// Windows one can't see: panes that lie behind the face of the wall they are in, because that wall has no opening there
// (a gable's triangle drawn over the windows in it). What is left is a frame round bare wall. Pure, tested on every
// hand-made building in samePlane.test.tsx.

/** A flat triangle: nine numbers of `p` from `o`. */
export type Tri = { p: ArrayLike<number>; o: number };
/** Up to so far (m) before the pane it is the wall's face; a wall farther out is another wall. */
const DEEP = 0.3;
/** What hides a pane's triangle is so many times as large: a wall, not a poster in the window or a door's leaf. */
const WALL = 3;
/** Where in the triangle it is looked for: a bar before its middle hides nothing. */
const PLACES = [[0.34, 0.33, 0.33], [0.8, 0.1, 0.1], [0.1, 0.8, 0.1], [0.1, 0.1, 0.8], [0.46, 0.46, 0.08], [0.46, 0.08, 0.46], [0.08, 0.46, 0.46]] as const;

/** How much (m²) of the upright `panes` has one of `walls` before it, facing as it does, and the middle of the largest. */
export function hiddenGlass(panes: readonly Tri[], walls: readonly Tri[]): { m2: number; at: V | null } {
    const made = walls.map(plane).filter((t) => t !== null && Math.abs(t.n[1]) < 0.3) as Plane[];
    let m2 = 0, most = 0, at: V | null = null;
    for (const g of panes) {
        const t = plane(g);
        if (!t || Math.abs(t.n[1]) > 0.3) continue;
        const near = made.filter((w) => w.area >= WALL * t.area && dot(w.n, t.n) > 0.98);
        const covered = (q: V) => near.some((w) => {
            const d = w.d - dot(w.n, q);   // so far before the pane
            return d > 0.002 && d < DEEP && inside([q[0] + w.n[0] * d, q[1] + w.n[1] * d, q[2] + w.n[2] * d], w);
        });
        const [a, b, c] = t.c;
        if (PLACES.filter(([i, j, k]) => covered([a[0] * i + b[0] * j + c[0] * k, a[1] * i + b[1] * j + c[1] * k, a[2] * i + b[2] * j + c[2] * k])).length < PLACES.length - 1) continue;
        m2 += t.area;
        if (t.area > most) { most = t.area; at = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]; }
    }
    return { m2, at };
}

type V = [number, number, number];
type Plane = { n: V; d: number; area: number; c: [V, V, V] };
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function plane({ p, o }: Tri): Plane | null {
    const c = [0, 3, 6].map((k): V => [p[o + k]!, p[o + k + 1]!, p[o + k + 2]!]) as [V, V, V];
    const k = cross(minus(c[1], c[0]), minus(c[2], c[0])), l = Math.hypot(...k);
    if (l < 1e-6) return null;
    const n: V = [k[0] / l, k[1] / l, k[2] / l];
    return { n, d: dot(n, c[0]), area: l / 2, c };
}
/** Whether `q`, in the plane of the triangle, is in it. */
const inside = (q: V, { n, c }: Plane) => c.every((a, i) => dot(cross(minus(c[(i + 1) % 3]!, a), minus(q, a)), n) > -1e-9);

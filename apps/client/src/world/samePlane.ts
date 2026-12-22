// Two faces of different colours in the same plane, one over the other: which of them is seen changes from pixel to
// pixel and with every step one takes, so the wall flickers. A trim laid *in* a wall instead of on it does it.
// Pure; samePlane.test.tsx looks at every hand-made building with it.
type V3 = [number, number, number];
export type Face = { p: [V3, V3, V3]; /** colour */ c: V3; /** normal */ n: V3; /** the plane: n · x = d */ d: number };
export type Clash = { /** m2 */ area: number; a: Face; b: Face; at: V3 };

/** Nearer each other than this (m) two planes are one from across a street: the depth buffer can't tell them apart. */
const SAME = 0.0015;
/** Colours this alike don't show it. */
const ALIKE = 0.03;
/** What stands this near before a face hides it (m). */
const BEFORE = 4;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The faces of a MeshBuilder's triangles (three vertices each). */
export function facesOf(pos: ArrayLike<number>, col: ArrayLike<number>): Face[] {
    const out: Face[] = [], at = (l: ArrayLike<number>, i: number): V3 => [l[i]!, l[i + 1]!, l[i + 2]!];
    for (let i = 0; i + 8 < pos.length; i += 9) {
        const p: Face['p'] = [at(pos, i), at(pos, i + 3), at(pos, i + 6)], x = cross(sub(p[1], p[0]), sub(p[2], p[0])), L = Math.hypot(...x);
        if (L < 0.004) continue;
        const n: V3 = [x[0] / L, x[1] / L, x[2] / L];
        out.push({ p, c: at(col, i), n, d: dot(n, p[0]) });
    }
    return out;
}

type P2 = [number, number];
const area2 = (q: P2[]) => q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]!; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
/** The part of the convex `q` inside the triangle `t` (both the same way round). */
function within(q: P2[], t: P2[]): P2[] {
    for (let e = 0; e < 3 && q.length; e++) {
        const a = t[e]!, b = t[(e + 1) % 3]!, side = (v: P2) => (b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0]), r: P2[] = [];
        q.forEach((v, k) => {
            const w = q[(k + 1) % q.length]!, x = side(v), y = side(w);
            if (x >= 0) r.push(v);
            if (x > 0 !== y > 0 && x !== y) { const f = x / (x - y); if (f > 0 && f < 1) r.push([v[0] + (w[0] - v[0]) * f, v[1] + (w[1] - v[1]) * f]); }
        });
        q = r;
    }
    return q;
}

/** Whether a face stands before `c` in the direction `dir`; `box`: each face's, from x0, y0, z0 to x1, y1, z1. */
function stands(faces: Face[], box: Float64Array, c: V3, dir: V3): boolean {
    const L = Math.hypot(...dir), D: V3 = [dir[0] / L, dir[1] / L, dir[2] / L];
    return faces.some((t, i) => {
        // (farther off than it could hide anything)
        for (let k = 0; k < 3; k++) if (box[i * 6 + k]! > c[k]! + BEFORE || box[i * 6 + 3 + k]! < c[k]! - BEFORE) return false;
        const dn = dot(t.n, D);
        if (Math.abs(dn) < 1e-6) return false;
        const r = (t.d - dot(t.n, c)) / dn;
        if (r < 0.006 || r > BEFORE) return false;
        const h: V3 = [c[0] + D[0] * r, c[1] + D[1] * r, c[2] + D[2] * r];
        return t.p.every((a, e) => dot(cross(sub(t.p[(e + 1) % 3]!, a), sub(h, a)), t.n) >= -1e-9);
    });
}

/** Every pair of them that clashes where it is seen: not from below, nor behind something. */
export function clashes(faces: Face[]): Clash[] {
    /** the faces in a plane, and the range of their colours */
    const planes = new Map<string, { faces: number[]; lo: V3; hi: V3 }>(), out: Clash[] = [];
    const box = new Float64Array(faces.length * 6), ways = faces.map((t) => `${t.n.map((v) => Math.round(v * 50))} `);
    faces.forEach((t, i) => { for (let k = 0; k < 3; k++) { const [a, b, c] = t.p; box[i * 6 + k] = Math.min(a[k]!, b[k]!, c[k]!); box[i * 6 + 3 + k] = Math.max(a[k]!, b[k]!, c[k]!); } });
    const key = (i: number, o: number) => ways[i]! + (Math.round(faces[i]!.d / 0.01) + o);
    faces.forEach((t, i) => {
        const k = key(i, 0), l = planes.get(k);
        if (!l) { planes.set(k, { faces: [i], lo: [...t.c], hi: [...t.c] }); return; }
        l.faces.push(i);
        for (let a = 0; a < 3; a++) { l.lo[a] = Math.min(l.lo[a]!, t.c[a]!); l.hi[a] = Math.max(l.hi[a]!, t.c[a]!); }
    });
    faces.forEach((t, i) => {
        if (t.n[1] < -0.5) return;
        const g = [0, 1, 2].reduce((m, a) => (Math.abs(t.n[a]!) > Math.abs(t.n[m]!) ? a : m), 0), [u, w] = [0, 1, 2].filter((a) => a !== g) as [number, number];
        const flat = (s: Face): P2[] => { const q = s.p.map((v): P2 => [v[u]!, v[w]!]); return area2(q) < 0 ? q.reverse() : q; };
        const boxOf = (s: Face) => { const q = flat(s); return { q, lo: [0, 1].map((k) => Math.min(...q.map((v) => v[k]!))), hi: [0, 1].map((k) => Math.max(...q.map((v) => v[k]!))) }; };
        let own: ReturnType<typeof boxOf> | undefined;   // (most faces have none of another colour in their plane)
        for (const o of [-1, 0, 1]) {
          const plane = planes.get(key(i, o));
          // all of it of this one's colour, as most planes are
          if (!plane || [0, 1, 2].every((a) => Math.abs(plane.lo[a]! - t.c[a]!) < ALIKE && Math.abs(plane.hi[a]! - t.c[a]!) < ALIKE)) continue;
          for (const j of plane.faces) {
            const s = faces[j]!;
            if (j <= i || Math.abs(s.d - t.d) > SAME || (Math.abs(s.c[0] - t.c[0]) < ALIKE && Math.abs(s.c[1] - t.c[1]) < ALIKE && Math.abs(s.c[2] - t.c[2]) < ALIKE)) continue;
            const A = own ??= boxOf(t), B = boxOf(s);
            if ([0, 1].some((k) => B.lo[k]! >= A.hi[k]! || B.hi[k]! <= A.lo[k]!)) continue;
            const q = within(A.q, B.q), area = q.length > 2 ? Math.abs(area2(q) / t.n[g]!) : 0;
            if (area < 0.003) continue;
            const at: V3 = [0, 0, 0];
            at[u] = q.reduce((m, v) => m + v[0], 0) / q.length; at[w] = q.reduce((m, v) => m + v[1], 0) / q.length;
            at[g] = (t.d - t.n[u]! * at[u]! - t.n[w]! * at[w]!) / t.n[g]!;
            // far from the origin two planes a degree apart can have the same d and still lie metres from each other
            if (Math.abs(dot(s.n, at) - s.d) > SAME * 2) continue;
            // straight out, and from either side; what lies flat (a sill under an eave) from above and slanting from all round
            const from: V3[] = t.n[1] > 0.7 ? [[0, 1, 0], [1.5, 1, 0], [-1.5, 1, 0], [0, 1, 1.5], [0, 1, -1.5]] : ([[0, 0], [0.5, 0.3], [-0.5, 0.3]] as const).map(([x, y]): V3 => [t.n[0] - t.n[2] * x, t.n[1] + y, t.n[2] + t.n[0] * x]);
            if (from.every((d) => stands(faces, box, at, d))) continue;
            out.push({ area, a: t, b: s, at });
          }
        }
    });
    return out;
}

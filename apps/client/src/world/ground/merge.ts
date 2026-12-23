// The inside of a field (field.ts) as few triangles. Marching squares cuts it in pieces of a metre;
// here the pieces inside one triangle of the terrain, flat together, become one polygon again.
// Pure.
import { ShapeUtils, Vector2 } from 'three';
import type { XZ } from '@elmhood/town-kit';
import type { Field } from './field.ts';
import { FIELD_RES } from './field.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';

export type MergeOptions = {
    /** field cells per terrain cell */
    cells: number;
    /** a terrain cell this deep inside (all of it: d below this) is two triangles */
    whole: number;
    /** pieces of different kinds aren't merged (by the owner of a sample) */
    kind(owner: number): number;
    /** kinds whose edges against the others are finer than the samples (kinds.ts): where the field's sign says it
     *  is that kind, whoever the owner is. The first that holds counts. */
    finer?: { kind: number; at: Float32Array }[];
    /** what is nearer the edge than this is kept apart, so that a vertex's distance from the edge is
     *  right along the edge and right this far in */
    rim?: number;
    /** whether the ground bends in a terrain cell (its corner and size), so that its pieces stay small */
    bends?(x: number, z: number, size: number): boolean;
};

/** A vertex of a piece: x, z, the field there, and that of the finer kind being cut out. */
type V = readonly [number, number, number, number?];

/** The part of a convex polygon where `side` is negative. */
function clip(p: V[], side: (v: V) => number): V[] {
    const out: V[] = [];
    for (let k = 0; k < p.length; k++) {
        const a = p[k]!, b = p[(k + 1) % p.length]!, sa = side(a), sb = side(b);
        if (sa < 0) out.push(a);
        if (sa < 0 !== sb < 0) {
            const t = sa / (sa - sb);
            out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, (a[3] ?? 0) + ((b[3] ?? 0) - (a[3] ?? 0)) * t]);
        }
    }
    return out;
}

/** Vertices nearer each other than this (m) are one. */
const SNAP = 1 / 4096, PER = FIELD_RES / SNAP;
/** A vertex this near (m) the line between its neighbours is left out. */
const STRAIGHT = 0.0007;

/** Vertices a terrain cell can have, and edges out of one. */
const MOST = 2048, OUT = 4;

/** Pieces added to each other: an edge two of them have in common goes. Used again and again. */
class Outline {
    key = 0;
    private at = new Map<number, number>();
    private px: number[] = [];
    private pz: number[] = [];
    /** by vertex: where its edges go */
    private out = new Int16Array(MOST * OUT);
    private outs = new Uint8Array(MOST);
    /** the vertices that have had edges */
    private used: number[] = [];
    private x0 = 0;
    private z0 = 0;
    /** samples along the cell's side; their ids come first */
    private s = 0;
    /** the pieces themselves, and their area */
    private pieces: V[][] = [];
    private squares: number[] = [];
    private area = 0;

    start(key: number, x0: number, z0: number, cells: number) {
        this.key = key; this.x0 = x0; this.z0 = z0; this.s = cells + 1;
        for (const v of this.used) this.outs[v] = 0;
        this.pieces.length = this.squares.length = this.area = 0;
        this.used.length = 0;
        if (this.px.length) { this.at.clear(); this.px.length = this.pz.length = 0; }
        return this;
    }

    private edge(a: number, b: number) {
        const { out, outs } = this;
        for (let n = outs[b]!, k = 0; k < n; k++) if (out[b * OUT + k] === a) { out[b * OUT + k] = out[b * OUT + n - 1]!; outs[b] = n - 1; return; }
        const n = outs[a]!;
        if (n === OUT) return;
        if (!n) this.used.push(a);
        out[a * OUT + n] = b; outs[a] = n + 1;
    }

    private x(id: number) { const { s } = this; return id < s * s ? this.x0 + (id % s) * FIELD_RES : this.px[id - s * s]!; }
    private z(id: number) { const { s } = this; return id < s * s ? this.z0 + Math.floor(id / s) * FIELD_RES : this.pz[id - s * s]!; }

    /** The whole square between four samples: (i, j) of the cell and the next ones. */
    square(i: number, j: number) {
        const a = j * this.s + i, d = a + this.s;
        this.squares.push(a); this.area += FIELD_RES * FIELD_RES;
        this.edge(a, a + 1); this.edge(a + 1, d + 1); this.edge(d + 1, d); this.edge(d, a);
    }

    add(p: V[]) {
        this.pieces.push(p);
        for (let k = 0, j = p.length - 1; k < p.length; j = k++) this.area += (p[j]![0] * p[k]![1] - p[k]![0] * p[j]![1]) / 2;
        let first = -1, last = -1, two = -1, three = false;
        // less than three different vertices: nothing
        const ids: number[] = [];
        for (const [x, z] of p) {
            const u = Math.round((x - this.x0) / SNAP), w = Math.round((z - this.z0) / SNAP);
            let id: number | undefined;
            if (u % PER === 0 && w % PER === 0) id = w / PER * this.s + u / PER;
            else {
                const key = u * 24576 + w;
                id = this.at.get(key);
                if (id === undefined) { id = this.s * this.s + this.px.length; this.at.set(key, id); this.px.push(x); this.pz.push(z); }
            }
            if (id === last) continue;
            if (first < 0) first = id; else if (id !== first && two < 0) two = id; else if (id !== first && id !== two) three = true;
            ids.push(last = id);
        }
        if (!three) return;
        if (last === first) ids.pop();
        for (let k = 0; k < ids.length; k++) this.edge(ids[k]!, ids[k + 1 < ids.length ? k + 1 : 0]!);
    }

    /** What is left, as triangles. Where the outline can't be cut in triangles (it touches itself,
     *  in a few places in the town), the pieces' own. */
    triangles(emit: (a: XZ, b: XZ, c: XZ) => void) {
        const out: XZ[] = [];
        let area = 0;
        this.cut((a, b, c) => { out.push(a, b, c); area += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; });
        if (Math.abs(area - this.area) < 0.02) { for (let k = 0; k < out.length; k += 3) emit(out[k]!, out[k + 1]!, out[k + 2]!); return; }
        for (const id of this.squares) {
            const at = (v: number): XZ => [this.x(v), this.z(v)], a = at(id), c = at(id + this.s + 1);
            emit(a, at(id + 1), c); emit(a, c, at(id + this.s));
        }
        for (const p of this.pieces) for (let k = 1; k + 1 < p.length; k++) emit([p[0]![0], p[0]![1]], [p[k]![0], p[k]![1]], [p[k + 1]![0], p[k + 1]![1]]);
    }

    private cut(emit: (a: XZ, b: XZ, c: XZ) => void) {
        const { out, outs } = this;
        const loops: XZ[][] = [], holes: XZ[][] = [];
        for (const from of this.used) while (outs[from]!) {
            const all: XZ[] = [];
            for (let v = from; ;) {
                all.push([this.x(v), this.z(v)]);
                if (!outs[v]) break;
                const next = out[v * OUT + --outs[v]!]!;
                if (next === from) break;
                v = next;
            }
            const loop: XZ[] = [];
            for (let k = 0, n = all.length; k < n; k++) {
                // from the last one kept: of two in a corner, nearly the same, one stays
                const a = loop[loop.length - 1] ?? all[n - 1]!, p = all[k]!, b = all[k + 1 < n ? k + 1 : 0]!;
                const dx = b[0] - a[0], dz = b[1] - a[1], ax = p[0] - a[0], az = p[1] - a[1], cross = ax * dz - az * dx, l2 = dx * dx + dz * dz;
                // on the way from the one to the other
                if (l2 < 1e-12 || cross * cross > STRAIGHT * STRAIGHT * l2 || ax * (b[0] - p[0]) + az * (b[1] - p[1]) < 0) loop.push(p);
            }
            if (loop.length < 3) continue;
            let area = 0;
            for (let k = 0, j = loop.length - 1; k < loop.length; j = k++) area += loop[j]![0] * loop[k]![1] - loop[k]![0] * loop[j]![1];
            if (Math.abs(area) < 2e-5) continue;
            (area > 0 ? loops : holes).push(loop);
        }
        for (const l of loops) {
            const own = loops.length === 1 ? holes : holes.filter((h) => inside(h, l));
            if (!own.length && convex(l)) {
                for (let k = 1; k + 1 < l.length; k++) emit(l[0]!, l[k]!, l[k + 1]!);
                continue;
            }
            const pts = own.length ? [...l, ...own.flat()] : l, vs = (q: XZ[]) => q.map(([x, z]) => new Vector2(x, z));
            for (const [a, b, c] of ShapeUtils.triangulateShape(vs(l), own.map(vs))) emit(pts[a!]!, pts[b!]!, pts[c!]!);
        }
    }
}

function convex(l: XZ[]): boolean {
    for (let k = 0, n = l.length; k < n; k++) {
        const a = l[k]!, b = l[k + 1 < n ? k + 1 : 0]!, c = l[k + 2 < n ? k + 2 : k + 2 - n]!;
        if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < 0) return false;
    }
    return true;
}

/** Whether a hole is in a polygon: the middle of its first edge. */
function inside(h: XZ[], l: XZ[]): boolean {
    return inRing(l, (h[0]![0] + h[1]![0]) / 2, (h[0]![1] + h[1]![1]) / 2);
}

/** Calls `tri` with triangles covering the inside (d < 0), each within one triangle of the terrain
 *  (whose cells are cut from their low corner to their high one). */
export function mergedTriangles(f: Field, o: MergeOptions, tri: (a: XZ, b: XZ, c: XZ, kind: number) => void) {
    const { n, d, owner, minX, minZ } = f, m = o.cells, R = FIELD_RES;
    const rim = o.rim ?? 0, pool: Outline[] = [];
    const kindOf = (sample: number, own: number) => {
        for (const k of o.finer ?? []) if (k.at[sample]! < 0) return k.kind;
        return o.kind(o.finer ? -1 : own);
    };
    for (let cj = 0; cj + m < n; cj += m) for (let ci = 0; ci + m < n; ci += m) {
        let all = true, any = false;
        for (let j = cj; j <= cj + m; j++) for (let i = ci; i <= ci + m; i++) {
            const v = d[j * n + i]!;
            if (v < 0) any = true;
            if (v >= o.whole) all = false;
        }
        if (!any) continue;
        // of several kinds: in pieces
        if (all && o.finer) for (const { at } of o.finer) {
            const first = at[cj * n + ci]! < 0;
            for (let j = cj; all && j <= cj + m; j++) for (let i = ci; i <= ci + m; i++) if (at[j * n + i]! < 0 !== first) { all = false; break; }
        }
        const x0 = minX + ci * R, z0 = minZ + cj * R, S = m * R;
        if (all) {
            const mid = (cj + (m >> 1)) * n + ci + (m >> 1), k = kindOf(mid, owner[mid]!);
            tri([x0, z0], [x0 + S, z0], [x0 + S, z0 + S], k);
            tri([x0, z0], [x0 + S, z0 + S], [x0, z0 + S], k);
            continue;
        }
        const small = o.bends?.(x0, z0, S) ?? false;
        let count = 0;
        const group = (key: number) => {
            for (let k = 0; k < count; k++) if (pool[k]!.key === key) return pool[k]!;
            return (pool[count++] ??= new Outline()).start(key, x0, z0, m);
        };
        const add = (kind: number, part: number, p: V[]) => {
            if (p.length < 3) return;
            if (small) { for (let k = 1; k + 1 < p.length; k++) tri([p[0]![0], p[0]![1]], [p[k]![0], p[k]![1]], [p[k + 1]![0], p[k + 1]![1]], kind); return; }
            group(kind * 4 + part).add(p);
        };
        for (let j = cj; j < cj + m; j++) for (let i = ci; i < ci + m; i++) {
            // (its four samples; most squares are outside, or whole: nothing is made for those)
            const k0 = j * n + i, k1 = k0 + 1, k2 = k0 + n + 1, k3 = k0 + n;
            let deep = k0;
            if (d[k1]! < d[deep]!) deep = k1;
            if (d[k2]! < d[deep]!) deep = k2;
            if (d[k3]! < d[deep]!) deep = k3;
            const least = d[deep]!, most = Math.max(d[k0]!, d[k1]!, d[k2]!, d[k3]!);
            if (least >= 0) continue;
            const kind = kindOf(deep, owner[deep]!);
            let cuts = false;
            if (o.finer) for (const { at } of o.finer) { const first = at[k0]! < 0; if (at[k1]! < 0 !== first || at[k2]! < 0 !== first || at[k3]! < 0 !== first) { cuts = true; break; } }
            if (!cuts && !small && most < 0 && i - ci !== j - cj && (!rim || least >= -rim || most < -rim)) {
                group(kind * 4 + (rim && most < -rim ? 2 : 0) + (i - ci > j - cj ? 0 : 1)).square(i - ci, j - cj);
                continue;
            }
            const x = minX + i * R, z = minZ + j * R, ks = [k0, k1, k2, k3];
            let p: V[] = [[x, z, d[ks[0]!]!], [x + R, z, d[ks[1]!]!], [x + R, z + R, d[ks[2]!]!], [x, z + R, d[ks[3]!]!]];
            if (most >= 0) p = clip(p, (v) => v[2]);
            const halves = (kind: number, part: number, q: V[]) => {
                if (i - ci !== j - cj) { add(kind, part + (i - ci > j - cj ? 0 : 1), q); return; }
                add(kind, part, clip(q, (v) => (v[1] - z) - (v[0] - x)));
                add(kind, part + 1, clip(q, (v) => (v[0] - x) - (v[1] - z)));
            };
            const rims = (kind: number, p: V[]) => {
                if (!rim || least >= -rim) halves(kind, 0, p);
                else if (most < -rim) halves(kind, 2, p);
                // deep at two opposite corners only: the two sides would lap over each other
                else if (p.filter((v, k) => v[2] < -rim !== p[(k + 1) % p.length]![2] < -rim).length > 2) halves(kind, 0, p);
                else {
                    halves(kind, 0, clip(p, (v) => -rim - v[2]));
                    halves(kind, 2, clip(p, (v) => v[2] + rim));
                }
            };
            if (!cuts) { rims(kind, p); continue; }
            // the kinds in this square, each cut out of what is left, along the straight line its field gives
            for (const f of o.finer!) {
                const c = ks.map((k) => f.at[k]!);
                if (c.every((v) => v >= 0)) continue;
                const g = p.map((v): V => { const u = (v[0] - x) / R, w = (v[1] - z) / R; return [v[0], v[1], v[2], (c[0]! * (1 - u) + c[1]! * u) * (1 - w) + (c[3]! * (1 - u) + c[2]! * u) * w]; });
                rims(f.kind, clip(g, (v) => v[3]!));
                p = clip(g, (v) => -v[3]!);
                if (p.length < 3) break;
            }
            if (p.length > 2) rims(o.kind(-1), p);
        }
        for (let k = 0; k < count; k++) { const g = pool[k]!, kind = g.key >> 2; g.triangles((a, b, c) => tri(a, b, c, kind)); }
    }
}

// Which of two ground surfaces shows where both lie. Paths follow the ground only so closely (a piece of
// one is flat for up to 4 m), so two that cross come within millimetres of each other, or one dips through the
// other, and they flicker. No height step is sure to keep them apart: the lower one is cut away
// where the upper one lies, and a small upright face closes the seam where they don't meet in height. Pure; numbers only.
import { SurfaceBuilder } from './builder.ts';

/** x, y, z and the normal */
type Pt = number[];
type Poly = Pt[];
/** A triangle of an upper surface: its corners so that inside is left of every edge, and its height a x + b z + c. */
type Cutter = { p: [number, number][]; plane: [number, number, number] };

const CELL = 4;
/** Less than this (m2) isn't worth a triangle. */
const CRUMB = 2e-4;
/** A seam whose sides are closer than this (m) in height needs no face. */
const LEVEL = 0.002;

const area = (p: Poly): number => {
    let s = 0;
    for (let i = 1; i + 1 < p.length; i++) s += (p[i]![0]! - p[0]![0]!) * (p[i + 1]![2]! - p[0]![2]!) - (p[i]![2]! - p[0]![2]!) * (p[i + 1]![0]! - p[0]![0]!);
    return Math.abs(s) / 2;
};

/** The part of p on one side of the line a-b: left of it (`keep` 1) or right of it (-1). */
function side(p: Poly, a: [number, number], b: [number, number], keep: 1 | -1): Poly {
    const dx = b[0] - a[0], dz = b[1] - a[1], out: Poly = [];
    const d = (q: Pt) => (dx * (q[2]! - a[1]) - dz * (q[0]! - a[0])) * keep;
    for (let i = 0; i < p.length; i++) {
        const q = p[i]!, r = p[(i + 1) % p.length]!, dq = d(q), dr = d(r);
        if (dq >= 0) out.push(q);
        if ((dq > 0 && dr < 0) || (dq < 0 && dr > 0)) { const t = dq / (dq - dr); out.push(q.map((v, k) => v + (r[k]! - v) * t)); }
    }
    return out;
}

/** p without what lies under c; p itself where they don't meet, or where c is more than `clear` above it all over. */
function without(p: Poly, c: Cutter, clear: number): Poly[] {
    let rest = p;
    const out: Poly[] = [];
    for (let i = 0; i < 3; i++) {
        const a = c.p[i]!, b = c.p[(i + 1) % 3]!, off = side(rest, a, b, -1);
        if (off.length > 2 && area(off) > CRUMB) out.push(off);
        rest = side(rest, a, b, 1);
        if (rest.length < 3 || area(rest) < CRUMB) return [p];
    }
    const [ka, kb, kc] = c.plane;
    if (rest.every((q) => ka * q[0]! + kb * q[2]! + kc - q[1]! > clear)) return [p];
    return out;
}

const holds = (c: Cutter, x: number, z: number) => c.p.every((a, i) => { const b = c.p[(i + 1) % 3]!; return (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; });

/** The surfaces that show so far, the uppermost first: `lay` puts another under them. */
export class Layers {
    private readonly cells = new Map<string, Cutter[]>();

    /** The triangles of `b` that lie (not a kerb's side) are in the way of what is laid from now on. */
    over(b: SurfaceBuilder): void {
        for (let i = 0; i < b.idx.length; i += 3) {
            const [a, d, e] = [0, 1, 2].map((k) => { const v = b.idx[i + k]! * 3; return [b.pos[v]!, b.pos[v + 1]!, b.pos[v + 2]!] as const; }) as [Readonly<[number, number, number]>, Readonly<[number, number, number]>, Readonly<[number, number, number]>];
            const ux = d[0] - a[0], uz = d[2] - a[2], vx = e[0] - a[0], vz = e[2] - a[2], k = ux * vz - uz * vx;
            if (Math.abs(k) < 1e-4) continue;
            const ka = ((d[1] - a[1]) * vz - (e[1] - a[1]) * uz) / k, kb = ((e[1] - a[1]) * ux - (d[1] - a[1]) * vx) / k;
            if (Math.hypot(ka, kb) > 1) continue;
            const c: Cutter = { p: (k > 0 ? [a, d, e] : [a, e, d]).map((q) => [q[0], q[2]]), plane: [ka, kb, a[1] - ka * a[0] - kb * a[2]] };
            this.eachCell(c.p.map((q) => q[0]), c.p.map((q) => q[1]), (key) => { (this.cells.get(key) ?? this.cells.set(key, []).get(key)!).push(c); });
        }
    }

    /** Adds `b`'s triangles to `to`, each without what lies under the surfaces so far (but where those are more than
     *  `clear` above it). What is solid stays whole: it is never drawn. */
    lay(b: SurfaceBuilder, to: SurfaceBuilder, clear = Infinity): void {
        const at = new Map<number, number>(), made = new Map<string, number>();
        const copy = (v: number) => {
            let n = at.get(v);
            if (n === undefined) at.set(v, n = this.put(b, v, to, [0, 1, 2].map((k) => b.pos[v * 3 + k]!).concat([0, 1, 2].map((k) => b.nrm[v * 3 + k]!))));
            return n;
        };
        for (const v of b.solid) to.solid.push(copy(v));
        for (let i = 0; i < b.idx.length; i += 3) {
            const vs = [b.idx[i]!, b.idx[i + 1]!, b.idx[i + 2]!];
            const p: Poly = vs.map((v) => [b.pos[v * 3]!, b.pos[v * 3 + 1]!, b.pos[v * 3 + 2]!, b.nrm[v * 3]!, b.nrm[v * 3 + 1]!, b.nrm[v * 3 + 2]!]);
            const hits = new Set<Cutter>();
            this.eachCell(p.map((q) => q[0]!), p.map((q) => q[2]!), (key) => { for (const c of this.cells.get(key) ?? []) hits.add(c); });
            let parts: Poly[] = [p];
            for (const c of hits) parts = parts.flatMap((q) => without(q, c, clear));
            if (parts.length === 1 && parts[0] === p) { to.tri(copy(vs[0]!), copy(vs[1]!), copy(vs[2]!)); continue; }
            for (const q of parts) {
                const ids = q.map((pt) => {
                    const key = `${Math.round(pt[0]! * 1000)} ${Math.round(pt[1]! * 1000)} ${Math.round(pt[2]! * 1000)}`;
                    let n = made.get(key);
                    if (n === undefined) made.set(key, n = this.put(b, vs[0]!, to, pt));
                    return n;
                });
                this.seams(q, hits, clear, (pt) => this.put(b, vs[0]!, to, pt), to);
                for (let k = 1; k + 1 < ids.length; k++) if (ids[0] !== ids[k] && ids[k] !== ids[k + 1] && ids[0] !== ids[k + 1]) to.triUp(ids[0]!, ids[k]!, ids[k + 1]!);
            }
        }
    }

    /** Upright faces along the edges of `q` that border on an upper surface, from its height to that one's. Up to a
     *  street (`clear`) there is none: its own side is there. */
    private seams(q: Poly, hits: Set<Cutter>, clear: number, put: (pt: Pt) => number, to: SurfaceBuilder): void {
        let turn = 0;
        for (let i = 0; i < q.length; i++) { const a = q[i]!, b = q[(i + 1) % q.length]!; turn += a[0]! * b[2]! - a[2]! * b[0]!; }
        for (let i = 0; i < q.length; i++) {
            const a = q[i]!, b = q[(i + 1) % q.length]!, L = Math.hypot(b[0]! - a[0]!, b[2]! - a[2]!);
            if (L < 0.01) continue;
            const s = Math.sign(turn), ox = (s * (b[2]! - a[2]!)) / L, oz = (-s * (b[0]! - a[0]!)) / L;   // out of q
            const x = (a[0]! + b[0]!) / 2 + ox * 0.004, z = (a[2]! + b[2]!) / 2 + oz * 0.004;
            for (const c of hits) {
                if (!holds(c, x, z)) continue;
                const at = (p: Pt) => c.plane[0] * p[0]! + c.plane[1] * p[2]! + c.plane[2], da = a[1]! - at(a), db = b[1]! - at(b), up = da + db > 0;
                if (Math.max(Math.abs(da), Math.abs(db)) < LEVEL || (!up && clear < Infinity)) break;
                const foot = (p: Pt) => put([p[0]!, at(p), ...p.slice(2)]);
                to.quadFacing(put(a), put(b), foot(b), foot(a), up ? ox : -ox, up ? oz : -oz);
                break;
            }
        }
    }

    /** A vertex like b's `v` at `pt` (the texture lies by world x and z). */
    private put(b: SurfaceBuilder, v: number, to: SurfaceBuilder, pt: Pt): number {
        return to.v(pt[0]!, pt[1]!, pt[2]!, pt[3]!, pt[4]!, pt[5]!, { r: b.col[v * 3]!, g: b.col[v * 3 + 1]!, b: b.col[v * 3 + 2]! }, pt[0]!, pt[2]!, b.srf[v * 3]!, b.srf[v * 3 + 1]!, b.srf[v * 3 + 2]!);
    }

    private eachCell(xs: number[], zs: number[], f: (key: string) => void): void {
        const x1 = Math.floor(Math.max(...xs) / CELL), z0 = Math.floor(Math.min(...zs) / CELL), z1 = Math.floor(Math.max(...zs) / CELL);
        for (let x = Math.floor(Math.min(...xs) / CELL); x <= x1; x++) for (let z = z0; z <= z1; z++) f(`${x} ${z}`);
    }
}

// Which of two ground surfaces shows where both lie. Paths follow the ground only so closely (a piece of
// one is flat for up to 4 m), so two that cross come within millimetres of each other, or one dips through the
// other, and they flicker. No height step is sure to keep them apart: the lower one is cut away
// where the upper one lies, and a small upright face closes the seam where they don't meet in height. Pure; numbers only.
import { SurfaceBuilder } from './builder.ts';
import { side, type Poly, type Pt } from './cut.ts';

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

/** p without what lies under c; null where they don't meet, or where c is more than `clear` above it all over. */
function without(p: Poly, c: Cutter, clear: number): Poly[] | null {
    // most of c's lie beside p: all of p on the outer side of one of its edges. Then nothing is cut
    for (let i = 0; i < 3; i++) {
        const a = c.p[i]!, b = c.p[i < 2 ? i + 1 : 0]!, dx = b[0] - a[0], dz = b[1] - a[1];
        let k = 0;
        while (k < p.length && dx * (p[k]![2]! - a[1]) - dz * (p[k]![0]! - a[0]) <= 0) k++;
        if (k === p.length) return null;
    }
    let rest = p;
    const out: Poly[] = [];
    for (let i = 0; i < 3; i++) {
        const a = c.p[i]!, b = c.p[(i + 1) % 3]!, off = side(rest, a, b, -1);
        if (off.length > 2 && area(off) > CRUMB) out.push(off);
        rest = side(rest, a, b, 1);
        if (rest.length < 3 || area(rest) < CRUMB) return null;
    }
    const [ka, kb, kc] = c.plane;
    if (rest.every((q) => ka * q[0]! + kb * q[2]! + kc - q[1]! > clear)) return null;
    return out;
}

const holds = (c: Cutter, x: number, z: number) => c.p.every((a, i) => { const b = c.p[(i + 1) % 3]!; return (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; });

/** The surfaces that show so far, the uppermost first: `lay` puts another under them. */
export class Layers {
    /** by cell: a number for each, as text for so many takes more memory than all that is cut */
    private readonly cells = new Map<number, Cutter[]>();

    /** The triangles of `b` that lie (not a kerb's side) are in the way of what is laid from now on. */
    over(b: SurfaceBuilder): void {
        for (let i = 0; i < b.idx.length; i += 3) {
            const a = b.idx[i]! * 3, d = b.idx[i + 1]! * 3, e = b.idx[i + 2]! * 3, { pos } = b;
            const ax = pos[a]!, ay = pos[a + 1]!, az = pos[a + 2]!, dx = pos[d]!, dz = pos[d + 2]!, ex = pos[e]!, ez = pos[e + 2]!;
            const ux = dx - ax, uz = dz - az, vx = ex - ax, vz = ez - az, k = ux * vz - uz * vx;
            if (Math.abs(k) < 1e-4) continue;
            const uy = pos[d + 1]! - ay, vy = pos[e + 1]! - ay, ka = (uy * vz - vy * uz) / k, kb = (vy * ux - uy * vx) / k;
            if (Math.hypot(ka, kb) > 1) continue;
            const c: Cutter = { p: k > 0 ? [[ax, az], [dx, dz], [ex, ez]] : [[ax, az], [ex, ez], [dx, dz]], plane: [ka, kb, ay - ka * ax - kb * az] };
            this.eachCell([ax, dx, ex], [az, dz, ez], (key) => { (this.cells.get(key) ?? this.cells.set(key, []).get(key)!).push(c); });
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
            for (const c of hits) for (let k = 0; k < parts.length; k++) {
                const cut = without(parts[k]!, c, clear);
                if (!cut) continue;
                if (parts.length === 1) { parts = cut; break; }
                parts.splice(k, 1, ...cut);
                k += cut.length - 1;
            }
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

    private eachCell(xs: number[], zs: number[], f: (key: number) => void): void {
        const x1 = Math.floor(Math.max(...xs) / CELL), z0 = Math.floor(Math.min(...zs) / CELL), z1 = Math.floor(Math.max(...zs) / CELL);
        for (let x = Math.floor(Math.min(...xs) / CELL); x <= x1; x++) for (let z = z0; z <= z1; z++) f(x * 0x100000 + z);
    }
}

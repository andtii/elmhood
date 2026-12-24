// Signed-distance grid over one tile (1 m samples, aligned with the 5 m terrain grid) used to
// build road surfaces as a true union: carriageways / pavements of all road pieces are stamped
// as distance fields, joined with a rounded union where different streets meet (kerb radii),
// then polygonised with marching squares. That gives seamless junctions (no overlaps, no
// z-fighting), and its contour is the kerb line.
import type { XZ } from '@elmhood/town-kit';

export const FAR = 8;          // field value meaning "well outside"
const SPECK = 1.1, SPECK_SIZE = 4;   // how far from the surfaces about it, and how many samples, at most
/** How far outside both a sample on the seam between two shapes may lie (m): a street drawn narrower than its fronts are paved up to leaves 0.65 between. */
const SEAM = 0.4;
export const FIELD_RES = 1;    // metres per sample

/** As an owner: the shape is taken out of what is stamped so far. */
export const CUT = -2;

export type Cap = 'round' | 'flat';

export class Field {
    readonly n: number;
    readonly d: Float32Array;
    readonly owner: Int32Array;
    readonly minX: number;
    readonly minZ: number;
    private tmp: Float32Array;
    private compat: (a: number, b: number) => boolean;
    private fillet: number;

    constructor(minX: number, minZ: number, size: number, compat: (a: number, b: number) => boolean, fillet: number) {
        this.minX = minX; this.minZ = minZ; this.compat = compat; this.fillet = fillet;
        this.n = Math.round(size / FIELD_RES) + 1;
        this.d = new Float32Array(this.n * this.n).fill(FAR);
        this.owner = new Int32Array(this.n * this.n).fill(-1);
        this.tmp = new Float32Array(this.n * this.n).fill(FAR);
    }

    /** Distance at a world point (bilinear). */
    at(x: number, z: number): number {
        const n = this.n;
        const fx = Math.min(Math.max((x - this.minX) / FIELD_RES, 0), n - 1.0001), fz = Math.min(Math.max((z - this.minZ) / FIELD_RES, 0), n - 1.0001);
        const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * n + i, d = this.d;
        return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + n] * (1 - u) + d[k + n + 1] * u) * v;
    }

    /**
     * How deep inside each sample is, measured from the edge of all that is stamped together. A union of shapes says too little where two lie side by side
     * (two car parks, a street through one): each has its own edge there, in the midst of the asphalt, and what goes by the edge, grime, ploughed snow,
     * where a bay's lines end, showed it. Only `at` the places asked for: in the middle of a junction the streets' own edges are the ones to go by, or their
     * lanes would lie in rings there. The outline stays as it is. The samples at the tile's border keep what they had, so that two tiles agree.
     */
    deepen(at: (x: number, z: number) => boolean) {
        const { n, d } = this, t = new Float64Array(n * n), inner: number[] = [], rows: [from: number, to: number][] = [];
        for (let j = 0; j < n; j++) { const from = inner.length; for (let i = 0; i < n; i++) {
            const k = j * n + i;
            if (d[k]! >= 0) continue;
            const edge = i === 0 || j === 0 || i === n - 1 || j === n - 1 || [-n - 1, -n, -n + 1, -1, 1, n - 1, n, n + 1].some((o) => d[k + o]! >= 0);
            t[k] = edge ? -d[k]! : Infinity;
            if (!edge) inner.push(k);
        } rows.push([from, inner.length]); }
        // (the way outwards: a step from the nearer of its neighbours along each axis; there and back in both directions)
        const reach = (k: number) => {
            const a = Math.min(t[k - 1]!, t[k + 1]!), b = Math.min(t[k - n]!, t[k + n]!), lo = Math.min(a, b), hi = Math.max(a, b);
            const v = hi - lo >= FIELD_RES ? lo + FIELD_RES : (a + b + Math.sqrt(2 * FIELD_RES * FIELD_RES - (a - b) ** 2)) / 2;
            if (v < t[k]!) t[k] = v;
        };
        // (each way along the rows, from the first and from the last: twice, for what lies round a corner)
        for (let round = 0; round < 2; round++) for (const down of [true, false]) for (let q = 0; q < rows.length; q++) {
            const [from, to] = rows[down ? q : rows.length - 1 - q]!;
            for (let c = from; c < to; c++) reach(inner[c]!);
            for (let c = to - 1; c >= from; c--) reach(inner[c]!);
        }
        for (const k of inner) if (t[k]! < Infinity && -t[k]! < d[k]! && at(this.minX + (k % n) * FIELD_RES, this.minZ + Math.floor(k / n) * FIELD_RES)) d[k] = -t[k]!;
    }

    /** Owner of the nearest sample. */
    ownerAt(x: number, z: number): number {
        const i = Math.round((x - this.minX) / FIELD_RES), j = Math.round((z - this.minZ) / FIELD_RES);
        if (i < 0 || j < 0 || i >= this.n || j >= this.n) return -1;
        return this.owner[j * this.n + i];
    }

    /**
     * Stamps one shape (piece `owner`): a polyline band from lateral offset lo to hi (metres,
     * positive = right of travel), with end caps. The shape's own segments are min-joined in
     * a scratch buffer first, then merged into the field once (rounded union where the owner
     * of a sample is not compatible with this piece).
     */
    stampBand(pts: XZ[], lo: number, hi: number, owner: number, capA: Cap, capB: Cap, ext = 0) {
        const mid = (lo + hi) / 2, half = (hi - lo) / 2;
        const reach = Math.max(Math.abs(lo), Math.abs(hi)) + ext + this.fillet + 1;
        let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
        for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
        const box = this.box(x0 - reach, z0 - reach, x1 + reach, z1 + reach);
        if (!box) return;
        const { i0, j0, i1, j1 } = box, n = this.n, tmp = this.tmp;
        for (let s = 0; s + 1 < pts.length; s++) {
            const [ax, az] = pts[s], [bx, bz] = pts[s + 1];
            const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
            if (L < 1e-6) continue;
            const tx = dx / L, tz = dz / L;
            const first = s === 0, last = s + 2 === pts.length;
            const eA = first ? ext : 0, eB = last ? ext : 0;
            const rA = first ? capA === 'round' : true, rB = last ? capB === 'round' : true;
            const si0 = Math.max(i0, Math.floor((Math.min(ax, bx) - reach - this.minX) / FIELD_RES));
            const si1 = Math.min(i1, Math.ceil((Math.max(ax, bx) + reach - this.minX) / FIELD_RES));
            const sj0 = Math.max(j0, Math.floor((Math.min(az, bz) - reach - this.minZ) / FIELD_RES));
            const sj1 = Math.min(j1, Math.ceil((Math.max(az, bz) + reach - this.minZ) / FIELD_RES));
            for (let j = sj0; j <= sj1; j++) for (let i = si0; i <= si1; i++) {
                const px = this.minX + i * FIELD_RES - ax, pz = this.minZ + j * FIELD_RES - az;
                const al = px * tx + pz * tz;           // along, from A
                const q = -px * tz + pz * tx;           // lateral, positive = right (x/z, z down)
                const lat = Math.abs(q - mid) - half;
                let v: number;
                if (al < -eA) {
                    v = rA && lo === -hi ? Math.hypot(px, pz) - hi : boxd(lat, -eA - al);
                } else if (al > L + eB) {
                    v = rB && lo === -hi ? Math.hypot(px - dx, pz - dz) - hi : boxd(lat, al - L - eB);
                } else v = lat;
                const k = j * n + i;
                if (v < tmp[k]) tmp[k] = v;
            }
        }
        this.merge(box, owner);
    }

    /** Stamps a polygon (with holes) as signed distance, negative inside. */
    stampPolygon(ring: XZ[], holes: XZ[][] | undefined, owner: number) {
        const box = this.polygon(ring, holes);
        if (box) this.merge(box, owner);
    }

    /** Takes a polygon (a traffic island) out of what is stamped; what is left round it becomes `owner`'s. */
    cutPolygon(ring: XZ[], owner: number) {
        const box = this.polygon(ring, undefined);
        if (!box) return;
        const { d, tmp, n } = this;
        for (let j = box.j0; j <= box.j1; j++) for (let i = box.i0; i <= box.i1; i++) {
            const k = j * n + i, b = tmp[k];
            tmp[k] = FAR;
            if (d[k] < 0 && b < 2 * FIELD_RES) this.owner[k] = owner;
            if (-b > d[k]) d[k] = -b;
        }
    }

    /** Holds what is stamped `by` metres off a polygon (a house that stands in the street). */
    keepOff(ring: XZ[], by: number) {
        const box = this.polygon(ring, undefined);
        if (!box) return;
        for (let j = box.j0; j <= box.j1; j++) for (let i = box.i0; i <= box.i1; i++) {
            const k = j * this.n + i, off = by - this.tmp[k]!;
            this.tmp[k] = FAR;
            if (off > this.d[k]!) this.d[k] = off;
        }
    }

    /** Makes a polygon (a cobbled island) `owner`'s all over, whatever else is stamped there. */
    ownPolygon(ring: XZ[], owner: number) {
        const box = this.polygon(ring, undefined);
        if (!box) return;
        for (let j = box.j0; j <= box.j1; j++) for (let i = box.i0; i <= box.i1; i++) {
            const k = j * this.n + i;
            if (this.tmp[k] < FIELD_RES) this.owner[k] = owner;
            this.tmp[k] = FAR;
        }
    }

    /** A polygon's signed distance, negative inside, into the scratch buffer. */
    private polygon(ring: XZ[], holes: XZ[][] | undefined) {
        let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
        for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
        const m = this.fillet + 1;
        const box = this.box(x0 - m, z0 - m, x1 + m, z1 + m);
        if (!box) return null;
        // the edges, flat: start, direction, length squared, extent
        const E: number[] = [];
        for (const r of [ring, ...(holes ?? [])]) for (let a = 0, b = r.length - 1; a < r.length; b = a++) {
            const [ax, az] = r[b], [bx, bz] = r[a], dx = bx - ax, dz = bz - az;
            E.push(ax, az, dx, dz, dx * dx + dz * dz || 1, Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz));
        }
        const e = Float64Array.from(E), zGap2 = new Float64Array(e.length / 9), { tmp, n } = this;
        const cross: number[] = [];
        for (let j = box.j0; j <= box.j1; j++) {
            const z = this.minZ + j * FIELD_RES;
            // where the row crosses the outline: inside is where an odd number lies ahead
            cross.length = 0;
            for (let k = 0, q = 0; k < e.length; k += 9, q++) {
                const az = e[k + 1];
                if (e[k + 7] <= z && e[k + 8] > z) cross.push(e[k] + ((z - az) * e[k + 2]) / e[k + 3]);
                const gap = Math.max(e[k + 7] - z, 0, z - e[k + 8]);
                zGap2[q] = gap * gap;
            }
            cross.sort((p, q) => p - q);
            let ahead = 0, best2 = Infinity;
            for (let i = box.i0; i <= box.i1; i++) {
                const x = this.minX + i * FIELD_RES;
                while (ahead < cross.length && cross[ahead] <= x) ahead++;
                // one sample on, the outline is at most one sample farther: edges beyond that don't matter
                best2 = best2 === Infinity ? Infinity : (Math.sqrt(best2) + FIELD_RES) ** 2 + 1e-6;
                for (let k = 0, q = 0; k < e.length; k += 9, q++) {
                    const g = zGap2[q];
                    if (g >= best2) continue;
                    const ex = x < e[k + 5] ? e[k + 5] - x : x > e[k + 6] ? x - e[k + 6] : 0;
                    if (g + ex * ex >= best2) continue;
                    const px = x - e[k], pz = z - e[k + 1], dx = e[k + 2], dz = e[k + 3];
                    let s = (px * dx + pz * dz) / e[k + 4];
                    s = s < 0 ? 0 : s > 1 ? 1 : s;
                    const ox = px - s * dx, oz = pz - s * dz, d2 = ox * ox + oz * oz;
                    if (d2 < best2) best2 = d2;
                }
                const best = Math.sqrt(best2);
                tmp[j * n + i] = (cross.length - ahead) & 1 ? -best : best;
            }
        }
        return box;
    }

    /** Fills the strips up to about 2 m wide between two surfaces whose owners are `from` or more
     *  (car parks mapped a little apart): too narrow to draw as anything but slivers of kerb. */
    closeGaps(from: number) {
        const { n, d, owner } = this, was = d.slice(), whose = owner.slice();
        const at = (i: number, j: number) => (i >= 0 && j >= 0 && i < n && j < n && was[j * n + i] < 0 && whose[j * n + i] >= from ? whose[j * n + i] : -1);
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
            const k = j * n + i;
            if (was[k] < 0 || was[k] > 1.1) continue;
            for (const [di, dj] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
                const a = Math.max(at(i + di, j + dj), at(i + 2 * di, j + 2 * dj)), b = Math.max(at(i - di, j - dj), at(i - 2 * di, j - 2 * dj));
                if (a < 0 || b < 0) continue;
                d[k] = -0.25; owner[k] = a;
                break;
            }
        }
    }

    /**
     * Closes the seams between shapes that only just touch (a street's pavement and the paving before its houses): a
     * sample on the seam says that it lies at the edge of both, or a hair outside, and there would be a hole there, and a
     * notch where something is cut out near by. One with the inside on both sides of it, along a row or a column, is as
     * deep in as they are. Inside one shape that changes nothing: there it is as deep already.
     */
    closeSeams() {
        const { n, d } = this, was = d.slice();
        for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
            const k = j * n + i;
            if (was[k]! > SEAM) continue;
            for (const o of [1, n]) {
                const a = was[k - o]!, b = was[k + o]!;
                if (a < 0 && b < 0) d[k] = Math.min(d[k]!, (a + b) / 2);
            }
        }
    }

    /** Fills specks of bare ground a few metres big, shut in by surfaces (where a street grazes a car
     *  park): they would be stones of kerb standing about. */
    fillSpecks() {
        const { n, d, owner } = this, seen = new Uint8Array(d.length), speck: number[] = [];
        for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
            const start = j * n + i;
            if (seen[start] || d[start] < 0 || d[start] > SPECK) continue;
            speck.length = 0;
            speck.push(start);
            seen[start] = 1;
            let open = false, by = -1;
            for (let q = 0; q < speck.length && speck.length <= SPECK_SIZE; q++) for (const o of [1, -1, n, -n]) {
                const k = speck[q] + o, x = k % n;
                if (d[k] < 0) { by = Math.max(by, owner[k]); continue; }
                if (x === 0 || x === n - 1 || k < n || k >= n * (n - 1) || d[k] > SPECK) open = true;
                else if (!seen[k]) { seen[k] = 1; speck.push(k); }
                else if (!speck.includes(k)) open = true;   // part of something bigger
            }
            if (open || by < 0 || speck.length > SPECK_SIZE) continue;
            for (const k of speck) { d[k] = -0.25; owner[k] = by; }
        }
    }

    /** Field = max(field, -other + off): removes other's interior (grown by `off`) from this one. */
    subtract(other: Field, off: number) {
        for (let k = 0; k < this.d.length; k++) {
            const c = off - other.d[k];
            if (c > this.d[k]) this.d[k] = c;
        }
    }

    private box(x0: number, z0: number, x1: number, z1: number) {
        const n = this.n;
        const i0 = Math.max(0, Math.floor((x0 - this.minX) / FIELD_RES)), i1 = Math.min(n - 1, Math.ceil((x1 - this.minX) / FIELD_RES));
        const j0 = Math.max(0, Math.floor((z0 - this.minZ) / FIELD_RES)), j1 = Math.min(n - 1, Math.ceil((z1 - this.minZ) / FIELD_RES));
        return i0 > i1 || j0 > j1 ? null : { i0, j0, i1, j1 };
    }

    private merge(box: { i0: number; j0: number; i1: number; j1: number }, owner: number) {
        const { d, tmp, n } = this, r = this.fillet;
        for (let j = box.j0; j <= box.j1; j++) for (let i = box.i0; i <= box.i1; i++) {
            const k = j * n + i, b = tmp[k];
            tmp[k] = FAR;
            const a = d[k];
            if (b >= FAR) continue;
            if (owner === CUT) { if (-b > a) d[k] = -b; continue; }
            const o = this.owner[k];
            if (o < 0 || r <= 0 || this.compat(o, owner)) {
                if (b < a) { d[k] = b; this.owner[k] = owner; }
            } else {
                // rounded union (fillet of radius r between non-compatible shapes)
                const u = Math.max(r, Math.min(a, b)) - Math.hypot(Math.max(r - a, 0), Math.max(r - b, 0));
                if (b < a) this.owner[k] = owner;
                d[k] = Math.min(u, FAR);
            }
        }
    }
}

const boxd = (lat: number, ax: number) => (lat > 0 && ax > 0 ? Math.hypot(lat, ax) : Math.max(lat, ax));

export type Poly = { pts: XZ[]; owner: number };
export type Seg = { a: XZ; b: XZ; ka: number; kb: number; owner: number };

/**
 * Marching squares over the field: calls `poly` (if any) with convex polygons covering the inside
 * (d < 0), merging fully-inside terrain cells (`merge` field cells square) into one quad, and
 * returns the contour segments (keyed by grid edge so shared points can be matched).
 */
export function polygonise(f: Field, merge: number, poly: ((p: Poly) => void) | null = null, mergeBelow = -0.02): Seg[] {
    const { n, d, owner, minX, minZ } = f;
    const segs: Seg[] = [];
    const R = FIELD_RES;
    const X = (i: number) => minX + i * R, Z = (j: number) => minZ + j * R;
    for (let cj = 0; cj + merge < n; cj += merge) for (let ci = 0; ci + merge < n; ci += merge) {
        // whole terrain cell inside?
        let all = true, any = false;
        for (let j = cj; j <= cj + merge; j++) for (let i = ci; i <= ci + merge; i++) {
            const v = d[j * n + i];
            if (v < 0) any = true;
            if (v >= mergeBelow) all = false;
        }
        if (!any) continue;
        if (all) {
            const c = (cj + (merge >> 1)) * n + ci + (merge >> 1);
            poly?.({ pts: [[X(ci), Z(cj)], [X(ci + merge), Z(cj)], [X(ci + merge), Z(cj + merge)], [X(ci), Z(cj + merge)]], owner: owner[c] });
            continue;
        }
        // Fully-inside subcells are merged into row runs. A run never crosses the terrain cell's
        // diagonal subcell, so every run lies inside one terrain triangle (stays planar-exact).
        let runStart = -1, runOwner = -1, runJ = -1, runEnd = -1;
        const flush = () => {
            if (runStart >= 0) poly?.({ pts: [[X(runStart), Z(runJ)], [X(runEnd + 1), Z(runJ)], [X(runEnd + 1), Z(runJ + 1)], [X(runStart), Z(runJ + 1)]], owner: runOwner });
            runStart = -1;
        };
        for (let j = cj; j < cj + merge; j++) for (let i = ci; i < ci + merge; i++) {
            if (i === ci) flush();
            const k0 = j * n + i, k1 = k0 + 1, k2 = k0 + n + 1, k3 = k0 + n;
            if (!poly) { // only the outline: most cells have none of it
                const a = d[k0] < 0;
                if (d[k1] < 0 === a && d[k2] < 0 === a && d[k3] < 0 === a) continue;
            }
            const v = [d[k0], d[k1], d[k2], d[k3]];
            const ins = v.map((x) => x < 0);
            if (!ins[0] && !ins[1] && !ins[2] && !ins[3]) { flush(); continue; }
            const cx = [X(i), X(i + 1), X(i + 1), X(i)], cz = [Z(j), Z(j), Z(j + 1), Z(j + 1)];
            const ks = [k0, k1, k2, k3];
            // most-inside corner decides the owner
            let mi = 0;
            for (let c = 1; c < 4; c++) if (v[c] < v[mi]) mi = c;
            if (ins[0] && ins[1] && ins[2] && ins[3]) {
                const o = owner[ks[mi]];
                if (i - ci === j - cj || Math.max(v[0], v[1], v[2], v[3]) >= mergeBelow) { flush(); poly?.({ pts: [[cx[0], cz[0]], [cx[1], cz[1]], [cx[2], cz[2]], [cx[3], cz[3]]], owner: o }); continue; }
                if (runStart >= 0 && (o !== runOwner || runEnd !== i - 1)) flush();
                if (runStart < 0) { runStart = i; runOwner = o; runJ = j; }
                runEnd = i;
                continue;
            }
            flush();
            const pts: XZ[] = [];
            const cross: { p: XZ; key: number; exit: boolean }[] = [];
            for (let c = 0; c < 4; c++) {
                const e = (c + 1) & 3;
                if (ins[c]) pts.push([cx[c], cz[c]]);
                if (ins[c] !== ins[e]) {
                    const t = v[c] / (v[c] - v[e]);
                    const p: XZ = [cx[c] + (cx[e] - cx[c]) * t, cz[c] + (cz[e] - cz[c]) * t];
                    pts.push(p);
                    // edge key: horizontal edges (c 0 and 2) and vertical edges (c 1 and 3)
                    const kLo = Math.min(ks[c], ks[e]);
                    cross.push({ p, key: kLo * 2 + (c === 0 || c === 2 ? 0 : 1), exit: ins[c] });
                }
            }
            poly?.({ pts, owner: owner[ks[mi]] });
            // segments: from each exit crossing to the following entry crossing
            for (let a = 0; a < cross.length; a++) if (cross[a].exit) {
                const b = cross[(a + 1) % cross.length];
                segs.push({ a: cross[a].p, b: b.p, ka: cross[a].key, kb: b.key, owner: owner[ks[mi]] });
            }
        }
        flush();
    }
    return segs;
}

// The roads on the light ground: the roads of a far block's file (town/far/r<bx>_<by>.json, made by
// tools/pipeline/src/build-far-roads.ts) laid on a cell's ground as the tiles lay their carriageways
// (ground/roads.ts): each road a strip cut at the ground's own triangles, so it lies on what is drawn
// (never in it, never over it), ROAD_LIFT above it, in the tiles' vertex layout (ground/builder.ts), so
// it takes the tiles' road material: snow, wet, the lamps. A dashed middle line on a road of two lanes
// both ways. Pure, no three: it runs in the light worker.

/** A road of a far block's file: kind, carriageway width (m), lanes, one way, gravel, bridge, points in dm. A bridge's
 *  `b` is its verdict on the light ground (tools/pipeline/src/far-bridges.ts): 'ground', its road lies on the ground;
 *  anything else (or 1, not judged), it keeps its gap. */
export type FarRoad = { k: string; w: number; l: number; o?: 1; g?: 1; b?: 1 | 'ground' | 'rail' | 'dip' | 'ramp' | 'long'; p: number[] };
/** A cell's roads as the ground's material draws them (ground/builder.ts SurfaceBuilder's attributes). */
export type RoadMesh = { pos: Float32Array; nrm: Float32Array; col: Float32Array; tuv: Float32Array; srf: Float32Array; idx: Uint32Array };

/** Heights above the ground (m), as the tiles' (ground/roads.ts ROAD_LIFT); the paint a little above. */
export const ROAD_LIFT = 0.06, PAINT_LIFT = 0.075;
/** The middle line: its width and its dash and gap along the road (m), as on Swedish country roads. */
export const LINE_W = 0.15, DASH = 3, GAP = 9;
/** How far from a road a tree may stand (m beyond its edge). */
export const TREE_ROOM = 1.5;
// the tiles' colours (ground/roads.ts C), linear as three makes them from the same hex
const lin = (hex: string) => [1, 3, 5].map((k) => { const v = parseInt(hex.slice(k, k + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
const ASPHALT = lin('#5b5c5e'), GRAVEL = lin('#8e8573'), TRACK = lin('#867961'), PAINT = lin('#ecebe4');
// ground/surf.ts SURF
const S_ASPHALT = 0, S_GRAVEL = 2, S_PAINT = 4;

type XZ = [number, number];
/** A vertex of a strip being cut: where it is, how far along the road and across it. */
type V = { x: number; z: number; s: number; t: number };

/** A road's points in metres. */
export const pointsOf = (r: FarRoad): XZ[] => { const o: XZ[] = []; for (let k = 0; k + 1 < r.p.length; k += 2) o.push([r.p[k]! / 10, r.p[k + 1]! / 10]); return o; };

/** Does the road draw a middle line? Two lanes or more both ways, paved, not a service road or a track. */
export const middleLine = (r: FarRoad) => r.l >= 2 && !r.o && !r.g && r.k !== 'service' && r.k !== 'track';

/** The parts of a road's line `pts` left once `gaps` ([from, to] m along it) are taken out. */
export function withoutGaps(pts: XZ[], gaps: [number, number][]): { pts: XZ[]; s0: number }[] {
    if (!gaps.length) return [{ pts, s0: 0 }];
    const len: number[] = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
    const total = len[len.length - 1]!;
    const at = (s: number): XZ => {
        let i = 1;
        while (i < pts.length - 1 && len[i]! < s) i++;
        const a = pts[i - 1]!, b = pts[i]!, f = (s - len[i - 1]!) / Math.max(1e-9, len[i]! - len[i - 1]!);
        return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    };
    const keep: [number, number][] = [];
    let from = 0;
    for (const [g0, g1] of [...gaps].sort((a, b) => a[0] - b[0])) {
        if (g0 > from) keep.push([from, Math.min(g0, total)]);
        from = Math.max(from, g1);
    }
    if (from < total) keep.push([from, total]);
    return keep.filter(([a, b]) => b - a > 0.5).map(([a, b]) => {
        const part: XZ[] = [at(a)];
        for (let i = 1; i < pts.length - 1; i++) if (len[i]! > a && len[i]! < b) part.push(pts[i]!);
        part.push(at(b));
        return { pts: part, s0: a };
    });
}

/** The strip of a line `w` m wide as quads (convex, in order along it; each segment's left half then its right), mitred
 *  at the bends; `s0` m along the road. */
export function strip(pts: XZ[], w: number, s0 = 0): V[][] {
    const n = pts.length, h = w / 2, L: V[] = [], R: V[] = [];
    let s = s0;
    for (let i = 0; i < n; i++) {
        if (i > 0) s += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
        const norm = (a: XZ, b: XZ): XZ => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
        const n1 = i > 0 ? norm(pts[i - 1]!, pts[i]!) : norm(pts[i]!, pts[i + 1]!);
        const n2 = i < n - 1 ? norm(pts[i]!, pts[i + 1]!) : n1;
        let mx = n1[0] + n2[0], mz = n1[1] + n2[1];
        const ml = Math.hypot(mx, mz);
        if (ml < 1e-6) { mx = n1[0]; mz = n1[1]; } else { mx /= ml; mz /= ml; }
        // the mitre's length, kept to twice the half width at sharp bends
        const k = Math.min(2, 1 / Math.max(0.5, mx * n1[0] + mz * n1[1]));
        const [x, z] = pts[i]!;
        L.push({ x: x + mx * h * k, z: z + mz * h * k, s, t: h });
        R.push({ x: x - mx * h * k, z: z - mz * h * k, s, t: -h });
    }
    // each segment in two halves, edge to middle line: the distance from the edge (the material's kerb, its grime
    // and its snow) rises to the middle instead of being the edges' 0 straight across
    const C = L.map((l, i) => ({ x: (l.x + R[i]!.x) / 2, z: (l.z + R[i]!.z) / 2, s: l.s, t: 0 }));
    const quads: V[][] = [];
    for (let i = 0; i + 1 < n; i++) quads.push([L[i]!, L[i + 1]!, C[i + 1]!, C[i]!], [C[i]!, C[i + 1]!, R[i + 1]!, R[i]!]);
    return quads;
}

/** The dashes of a middle line along a line, as quads. */
function dashes(pts: XZ[], s0: number): V[][] {
    const out: V[][] = [];
    let s = s0;
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!, b = pts[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 1e-6) continue;
        const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, nx = -uz * LINE_W / 2, nz = ux * LINE_W / 2;
        // the dashes that fall on this segment: from where each starts on the road's own count
        let d = Math.floor(s / (DASH + GAP)) * (DASH + GAP);
        for (; d < s + l; d += DASH + GAP) {
            const p = Math.max(d, s), q = Math.min(d + DASH, s + l);
            if (q - p < 0.05) continue;
            const pa: XZ = [a[0] + ux * (p - s), a[1] + uz * (p - s)], pb: XZ = [a[0] + ux * (q - s), a[1] + uz * (q - s)];
            out.push([
                { x: pa[0] + nx, z: pa[1] + nz, s: p, t: LINE_W / 2 }, { x: pb[0] + nx, z: pb[1] + nz, s: q, t: LINE_W / 2 },
                { x: pb[0] - nx, z: pb[1] - nz, s: q, t: -LINE_W / 2 }, { x: pa[0] - nx, z: pa[1] - nz, s: p, t: -LINE_W / 2 },
            ]);
        }
        s += l;
    }
    return out;
}

/** Sutherland-Hodgman: the part of convex polygon `poly` on the side of line a-b that `keep` is on. */
function clipHalf(poly: V[], a: XZ, b: XZ, keep: XZ): V[] {
    const side = (x: number, z: number) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const want = Math.sign(side(keep[0], keep[1]));
    const out: V[] = [];
    for (let i = 0; i < poly.length; i++) {
        const p = poly[i]!, q = poly[(i + 1) % poly.length]!, sp = side(p.x, p.z) * want, sq = side(q.x, q.z) * want;
        if (sp >= 0) out.push(p);
        if ((sp >= 0) !== (sq >= 0)) {
            const f = sp / (sp - sq);
            out.push({ x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f, s: p.s + (q.s - p.s) * f, t: p.t + (q.t - p.t) * f });
        }
    }
    return out;
}

/** The cell's ground: `n` × `n` heights every `step` m from (x0, z0), split as the tiles' terrain (sampleGrid):
 *  each square's diagonal from (i, j) to (i + 1, j + 1). */
export type Ground = { x0: number; z0: number; step: number; n: number; heights: ArrayLike<number> };

/** The roads of a cell laid on its ground: `parts` each a line with its road and how far along it begins. */
export function roadMesh(g: Ground, parts: { r: FarRoad; pts: XZ[]; s0: number }[]): RoadMesh | null {
    const pos: number[] = [], nrm: number[] = [], col: number[] = [], tuv: number[] = [], srf: number[] = [], idx: number[] = [];
    const H = (i: number, j: number) => g.heights[j * g.n + i]!;
    /** Lays convex polygon `q` on the ground, `lift` above it, cut at the ground's triangles. */
    const lay = (q: V[], lift: number, c: [number, number, number], type: number, half: number) => {
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const v of q) { minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minZ = Math.min(minZ, v.z); maxZ = Math.max(maxZ, v.z); }
        const i0 = Math.max(0, Math.floor((minX - g.x0) / g.step)), i1 = Math.min(g.n - 2, Math.floor((maxX - g.x0) / g.step));
        const j0 = Math.max(0, Math.floor((minZ - g.z0) / g.step)), j1 = Math.min(g.n - 2, Math.floor((maxZ - g.z0) / g.step));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const ax = g.x0 + i * g.step, az = g.z0 + j * g.step, bx = ax + g.step, bz = az + g.step;
            // the square's two triangles: (i, j) (i, j+1) (i+1, j+1) and (i, j) (i+1, j+1) (i+1, j)
            for (const tri of [[[ax, az, H(i, j)], [ax, bz, H(i, j + 1)], [bx, bz, H(i + 1, j + 1)]], [[ax, az, H(i, j)], [bx, bz, H(i + 1, j + 1)], [bx, az, H(i + 1, j)]]] as const) {
                const [p, r, s] = tri;
                let poly = q;
                poly = clipHalf(poly, [p[0], p[1]], [r[0], r[1]], [s[0], s[1]]); if (poly.length < 3) continue;
                poly = clipHalf(poly, [r[0], r[1]], [s[0], s[1]], [p[0], p[1]]); if (poly.length < 3) continue;
                poly = clipHalf(poly, [s[0], s[1]], [p[0], p[1]], [r[0], r[1]]); if (poly.length < 3) continue;
                // the triangle's plane: y = p.y + gx (x - p.x) + gz (z - p.z)
                const ux = r[0] - p[0], uz = r[1] - p[1], uy = r[2] - p[2], vx = s[0] - p[0], vz = s[1] - p[1], vy = s[2] - p[2];
                const det = ux * vz - uz * vx;
                if (Math.abs(det) < 1e-9) continue;
                const gx = (uy * vz - vy * uz) / det, gz = (vy * ux - uy * vx) / det, nl = Math.hypot(gx, 1, gz);
                const base = pos.length / 3;
                for (const v of poly) {
                    pos.push(v.x, p[2] + gx * (v.x - p[0]) + gz * (v.z - p[1]) + lift, v.z);
                    nrm.push(-gx / nl, 1 / nl, -gz / nl);
                    col.push(c[0], c[1], c[2]);
                    tuv.push(v.x, v.z);
                    // type, roughness, distance from the road's edge (its rim shows dirt, snow)
                    srf.push(type, type === S_GRAVEL ? 1 : 0.92, Math.max(0, half - Math.abs(v.t)));
                }
                // a fan, wound to face up
                for (let k = 1; k + 1 < poly.length; k++) {
                    const A = poly[0]!, B = poly[k]!, C = poly[k + 1]!;
                    const up = (B.x - A.x) * (C.z - A.z) - (B.z - A.z) * (C.x - A.x) < 0;
                    if (up) idx.push(base, base + k, base + k + 1); else idx.push(base, base + k + 1, base + k);
                }
            }
        }
    };
    for (const { r, pts, s0 } of parts) {
        if (pts.length < 2) continue;
        const c = r.g ? (r.k === 'track' ? TRACK : GRAVEL) : ASPHALT, type = r.g ? S_GRAVEL : S_ASPHALT;
        for (const q of strip(pts, r.w, s0)) lay(q, ROAD_LIFT, c, type, r.w / 2);
        if (middleLine(r)) for (const q of dashes(pts, s0)) lay(q, PAINT_LIFT, PAINT, S_PAINT, LINE_W / 2);
    }
    if (!idx.length) return null;
    return { pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), col: Float32Array.from(col), tuv: Float32Array.from(tuv), srf: Float32Array.from(srf), idx: Uint32Array.from(idx) };
}

/** Is (x, z) on one of `roads` or within TREE_ROOM of its edge? (Trees are kept off them.) */
export function onRoad(roads: { pts: XZ[]; w: number }[], x: number, z: number): boolean {
    for (const r of roads) {
        const lim = r.w / 2 + TREE_ROOM;
        for (let i = 0; i + 1 < r.pts.length; i++) {
            const a = r.pts[i]!, b = r.pts[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz;
            if (Math.min(a[0], b[0]) - lim > x || Math.max(a[0], b[0]) + lim < x || Math.min(a[1], b[1]) - lim > z || Math.max(a[1], b[1]) + lim < z) continue;
            const u = l > 0 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)) : 0;
            if (Math.hypot(x - a[0] - u * dx, z - a[1] - u * dz) < lim) return true;
        }
    }
    return false;
}

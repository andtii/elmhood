// The far map has no centre lines. Follow narrow water one pixel at a time,
// leaving the wider patch of damp grass as banks. Built once in the worker.
import { sampleGrid } from '../../../../../packages/protocol/src/gridHeight.ts';
import { nearestOnSeg } from '../../../../../packages/protocol/src/segment.ts';
import { Geo, hex } from '../nature/geo.ts';
import { hashXZ, rng } from '../nature/rand.ts';
import type { Growth } from '../nature/undergrowthPlan.ts';
import { onTriangles, type Samples } from '../ground/cut.ts';
import { strip, type XZ } from '../ground/strip.ts';

export type Streams = { position: Float32Array; index: Uint32Array; phase: Float32Array; across: Float32Array };

type Road = { pts: XZ[]; w: number };
export type Brook = { water: Streams; cuts: XZ[][]; banks: { pos: number[]; nor: number[]; shore: number[]; idx: number[] };
    details: Geo; culverts: number };
const gravel = hex('#45362b');
const rim = hex('#a29a85'), pipe = hex('#746e60'), dark = hex('#1d1b14');

/** Reach towards the road only where the last mapped stretch points into it. */
function verge(p: XZ, prev: XZ, roads: Road[]): XZ | undefined {
    const dx = p[0] - prev[0], dz = p[1] - prev[1];
    let best = 15, end: XZ | undefined;
    for (const r of roads) for (let k = 1; k < r.pts.length; k++) {
        const { q, d } = nearestOnSeg(...p, r.pts[k - 1]!, r.pts[k]!);
        const gap = d - r.w / 2;
        if (gap >= best || gap < 2) continue;
        const x = (q[0] - p[0]) / d, z = (q[1] - p[1]) / d;
        if (x * dx + z * dz < .48 * Math.hypot(dx, dz)) continue;
        best = gap;
        end = [p[0] + x * (gap - 1.5), p[1] + z * (gap - 1.5)];
    }
    return end;
}

/** A recessed opening, a concrete collar and two low wings in the verge.
 * Local +z faces the channel. The bore is scenery, not a tunnel to enter. */
function culvert(out: Geo, p: XZ, toward: XZ, y: number) {
    const m = new Geo();
    m.box([-1.06, -.46, -.42], [1.06, .27, .01], pipe);
    m.box([-1.14, .27, -.47], [1.14, .36, .07], rim);
    for (const x of [-1.12, .94]) m.box([x, -.43, 0], [x + .18, .045, .72], pipe);
    m.tube([0, -.13, 0], [0, -.13, .32], .38, .38, 12, pipe);
    m.tube([0, -.13, .32], [0, -.13, .33], .38, .30, 12, rim);
    const c = m.vert([0, -.13, .04], [0, 0, 1], 0, 0, dark);
    for (let k = 0; k <= 12; k++) {
        const a = k * Math.PI / 6;
        const v = m.vert([.304 * Math.cos(a), -.13 + .304 * Math.sin(a), .33], [0, 0, 1], 0, 0, dark);
        if (k) m.idx.push(c, v - 1, v);
    }
    out.append(m, [p[0], y, p[1]], Math.atan2(toward[0] - p[0], toward[1] - p[1]));
}

export function streams(g: Samples, px: number, wet: (x: number, z: number) => boolean, height: (x: number, z: number) => number,
    roads: Road[] = [], under: Growth[] = []): Brook | undefined {
    const [x0, z0] = g.origin, size = (g.n - 1) * g.step;
    const pos: number[] = [], idx: number[] = [], phase: number[] = [], across: number[] = [];
    // Overlap past the bend: both cells clip the same segment at their common edge.
    const paths = new Map<number, XZ[]>();
    const key = ([x, z]: XZ) => (z - z0) * (size + 9 * px) + x - x0;
    const link = (a: XZ, b: XZ) => {
        const k = key(a);
        if (!paths.has(k)) paths.set(k, []);
        paths.get(k)!.push(b);
    };
    const lines: [XZ, XZ][] = [];
    for (let z = z0 - 2.5 * px; z <= z0 + size + 2.5 * px; z += px) {
        for (let x = x0 - 2.5 * px; x <= x0 + size + 2.5 * px; x += px) {
            if (!wet(x, z)) continue;
            for (const [u, v] of [[px, 0], [0, px], [px, px], [-px, px]] as const) {
                if (!wet(x + u, z + v)) continue;
                // No diagonal shortcuts through a bend.
                if (u && v && (wet(x + u, z) || wet(x, z + v))) continue;
                const a: XZ = [x, z], b: XZ = [x + u, z + v];
                link(a, b); link(b, a); lines.push([a, b]);
            }
        }
    }
    const other = (a: XZ, b: XZ) => {
        const joins = paths.get(key(a))!;
        return joins.length === 2 ? joins.find((p) => key(p) !== key(b)) : undefined;
    };
    // Round the stair steps of a raster diagonal, keeping the junctions fixed.
    const smooth = (p: XZ): XZ => {
        const joins = paths.get(key(p))!;
        if (joins.length === 1) return verge(p, joins[0]!, roads) ?? p;
        if (joins.length !== 2) return p;
        const [a, b] = joins as [XZ, XZ];
        // The channel wanders a little within the mapped ten-metre bank.
        const [x, z] = p;
        return [(2 * x + a[0] + b[0]) / 4 + .95 * Math.sin(z * .16),
            (2 * z + a[1] + b[1]) / 4 + .95 * Math.sin(x * .15)];
    };
    if (!lines.length) return;
    const banks: Brook['banks'] = { pos: [], nor: [], shore: [], idx: [] }, cuts: XZ[][] = [], details = new Geo();
    const owns = (x: number, z: number) => x >= x0 && x < x0 + size && z >= z0 && z < z0 + size;
    let culverts = 0, tufts = 0;
    // Signed curvature, measured from the incoming to the outgoing tangent.
    const turn = (p: XZ, q: XZ, r: XZ) => ((q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0])) / (px * px);
    for (const [from, to] of lines) {
        const prev = other(from, to), next = other(to, from);
        const mouthA = paths.get(key(from))!.length === 1 && verge(from, to, roads);
        const mouthB = paths.get(key(to))!.length === 1 && verge(to, from, roads);
        const a = mouthA || smooth(from), b = mouthB || smooth(to);
        const length = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (length < 1) continue;
        const sign = height(...a) >= height(...b) ? 1 : -1;
        const rand = rng(hashXZ(...from, hashXZ(...to)));
        // A unit mitre at each end. Interpolate the section along it, so that
        // changes of width on the two banks are independent but meet at bends.
        const [left] = strip([a, b], 2, 0, prev && smooth(prev), next && smooth(next));
        const first = prev ? turn(prev, from, to) : 0, last = next ? turn(from, to, next) : 0;
        // Ground triangles already subdivide each reach. Spend another section
        // only on a tight bend or an unusually long approach to a pipe.
        const count = Math.max(Math.abs(first) + Math.abs(last) > 1 ? 2 : 1, Math.ceil(length / 7.6));
        const rows = Array.from({ length: count + 1 }, (_, i) => {
            const u = i / count, x = a[0] + u * (b[0] - a[0]), z = a[1] + u * (b[1] - a[1]);
            const nx = left![0]!.x + u * (left![1]!.x - left![0]!.x) - x;
            const nz = left![0]!.z + u * (left![1]!.z - left![0]!.z) - z;
            const mouth = i === 0 && mouthA || i === count && mouthB;
            const end = (i === 0 && !prev || i === count && !next) && !mouth;
            const depth = end ? 0 : .30 + .058 * Math.sin(x * .37 - z * .29);
            const pool = .5 + .5 * Math.sin(x * .19 + z * .24);
            const half = mouth ? .61 : end ? .22 : .32 + .75 * pool * pool + .09 * Math.cos(z * .85 - x * .73);
            const shift = i === 0 || i === count ? 0 : .46 * (rand() - .5);
            const at = (off: number): XZ => [x + nx * (off + shift), z + nz * (off + shift)];
            const detail = rng(hashXZ(x, z, 83));
            const bend = (1 - u) * first + u * last;
            // A longer, lower gravel shelf on the inside, a short scoured face outside.
            const width = (side: number) => mouth ? .64 : .93 + .37 * side * bend + .14 * Math.sin(.51 * x + .42 * z);
            if (mouth && owns(x, z)) {
                culvert(details, mouth, i ? a : b, sampleGrid(g, x, z));
                culverts++;
            }
            if (!end && (mouth || i < count)) {
                for (const side of [-1, 1]) {
                    const patch = detail(), spread = width(side);
                    const n = mouth ? 4 : patch < .31 ? 0 : patch < .56 ? 1 : 3 + Math.floor(3 * detail());
                    for (let j = 0; j < n; j++) {
                        const off = mouth ? .48 + detail() * .28 : spread * (.24 + .42 * detail());
                        const [cx, cz] = at(side * (half + off));
                        const along = mouth ? (.22 + .7 * detail()) * (i ? -1 : 1) : 1.65 * (detail() - .5);
                        const gx = cx + along * nz, gz = cz - along * nx;
                        if (owns(gx, gz) && tufts < 200) {
                            under.push({ kind: 'sedge',
                                x: gx, z: gz, yaw: detail() * 6.28, s: .72 + .28 * detail() });
                            tufts++;
                        }
                    }
                    if (!mouth && patch < .18) {
                        const stones = 2 + Math.floor(detail() * 2);
                        for (let j = 0; j < stones; j++) {
                            const [cx, cz] = at(side * (half + .32 * detail() - .17));
                            const along = .42 * (j - 1) + detail() * .18, sx = cx + along * nz, sz = cz - along * nx;
                            if (!owns(sx, sz)) continue;
                            const r = .1 + .21 * detail(), y = sampleGrid(g, sx, sz) - depth;
                            details.blob([sx, y - .045, sz], [r, r * .8, r * .87], r > .29 ? 0 : -1, .35, detail, (ny) => ny > .45 ? pipe : gravel);
                        }
                    }
                }
            }
            return { at, depth, half, width, bend };
        });
        for (let i = 1; i < rows.length; i++) {
            const l = rows[i - 1]!, r = rows[i]!;
            const section = (p: typeof l, k: number) => {
                const d = Math.abs(k);
                const off = p.half + (d === 1 ? 0 : 1) * p.width(Math.sign(k));
                return p.at(Math.sign(k) * off);
            };
            const ring = [section(l, 3), section(r, 3), section(r, -3), section(l, -3)];
            if (ring.every(([x]) => x < x0) || ring.every(([x]) => x > x0 + size) ||
                ring.every(([, z]) => z < z0) || ring.every(([, z]) => z > z0 + size)) continue;
            cuts.push(ring);
            // The bed, water and both slopes are cut at precisely the same ground triangles.
            const lay = (high: number, low: number, surface = false) => {
                const point = (p: typeof l, k: number) => {
                    const [x, z] = surface ? p.at(k * (p.half + .32 * p.width(k))) : section(p, k), d = Math.abs(k);
                    const drop = surface ? p.depth : d === 1 ? 1.39 * p.depth : 0;
                    const shore = d === 1 ? .89 + .11 * Math.abs(p.bend) : 0;
                    return [x, 0, z, drop, p.depth, k, shore];
                };
                const q = [point(l, high), point(r, high), point(r, low), point(l, low)];
                // Tip the lighting normal across the bank as well as along the grade.
                const dx = q[0]![0]! - q[3]![0]!, dz = q[0]![2]! - q[3]![2]!;
                const tilt = (q[0]![3]! - q[3]![3]!) / Math.max(.001, dx * dx + dz * dz);
                onTriangles(g, q, (piece, gx, gz) => {
                    const start = surface ? pos.length / 3 : banks.pos.length / 3;
                    for (const p of piece) {
                        const [x, y, z, drop, depth, k, shore] = p as [number, number, number, number, number, number, number];
                        if (surface) {
                            // Projection stays affine even where the two cells clip a trapezoid in different orders.
                            const t = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (length * length);
                            pos.push(x, y - drop, z);
                            phase.push(12 + sign * 8 * Math.min(1, Math.max(0, t)));
                            across.push(k);
                        } else {
                            banks.pos.push(x, y - drop, z);
                            const slope = tilt * Math.min(1, 3 - Math.abs(k));
                            banks.nor.push(dx * slope - gx, 1, dz * slope - gz);
                            banks.shore.push((y - depth) * shore, shore);
                        }
                    }
                    for (let j = 2; j < piece.length; j++) (surface ? idx : banks.idx).push(start, start + j - 1, start + j);
                });
            };
            lay(3, 1); lay(1, -1); lay(-1, -3);
            lay(1, -1, true);
        }
    }
    if (!idx.length) return;
    return { water: { position: Float32Array.from(pos), index: Uint32Array.from(idx),
        phase: Float32Array.from(phase), across: Float32Array.from(across) }, cuts, banks, details, culverts };
}

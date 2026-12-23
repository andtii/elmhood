// The far map has no centre lines. Follow narrow water one pixel at a time,
// leaving the wider patch of damp grass as banks. Built once in the worker.
import type { BufferGeometry } from 'three';
import { sampleGrid } from '../../../../../packages/protocol/src/gridHeight.ts';
import { nearestOnSeg } from '../../../../../packages/protocol/src/segment.ts';
import { Geo, hex } from '../nature/geo.ts';
import { hashXZ, rng } from '../nature/rand.ts';
import type { Growth } from '../nature/undergrowthPlan.ts';
import { onTriangles, type Samples } from '../ground/cut.ts';
import { strip, type XZ } from '../ground/strip.ts';

export type Streams = { position: Float32Array; index: Uint32Array; phase: Float32Array; across: Float32Array; shade: Float32Array };

/** Each clipped piece has its own vertices. Its face normal would put a hard
 * reflection edge over every change in bed slope. Keep the ripple normal
 * relative to level water across the whole brook, including cell borders.
 * waterQuads appends these vertices after the lakes. */
export function levelBrookNormals(geometry: BufferGeometry, brook: Streams) {
    const n = geometry.getAttribute('normal');
    for (let i = n.count - brook.phase.length; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
}

export const BROOK_REACH = 64;

/** The lake index prefix stays in place. Compact the brook tail in a separate
 * render buffer when the eye moves, always reading the original triangles. */
export function nearWater(position: Float32Array, index: Uint32Array, start: number, x: number, z: number, out: Uint32Array) {
    let n = start;
    for (let i = start; i < index.length; i += 3) {
        const a = index[i]! * 3, b = index[i + 1]! * 3, c = index[i + 2]! * 3;
        const dx = (position[a]! + position[b]! + position[c]!) / 3 - x;
        const dz = (position[a + 2]! + position[b + 2]! + position[c + 2]!) / 3 - z;
        if (dx * dx + dz * dz > BROOK_REACH * BROOK_REACH) continue;
        out[n++] = index[i]!; out[n++] = index[i + 1]!; out[n++] = index[i + 2]!;
    }
    return n;
}

type Road = { pts: XZ[]; w: number };
export type Brook = { plainBanks: boolean; water: Streams; cuts: XZ[][]; banks: { bed: XZ[]; start: number; end: number }[];
    details: Geo; culverts: number };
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
    roads: Road[] = [], under: Growth[] = [], wooded?: (x: number, z: number) => boolean, litest = false): Brook | undefined {
    const [x0, z0] = g.origin, size = (g.n - 1) * g.step;
    const pos: number[] = [], idx: number[] = [], phase: number[] = [], across: number[] = [], shade: number[] = [];
    // Overlap past the bend: both cells clip the same segment at their common edge.
    const paths = new Map<number, XZ[]>();
    const key = ([x, z]: XZ) => (z - z0) * (size + 14 * px) + x - x0;
    const link = (a: XZ, b: XZ) => {
        const k = key(a);
        if (!paths.has(k)) paths.set(k, []);
        paths.get(k)!.push(b);
    };
    const lines: [XZ, XZ][] = [];
    for (let z = z0 - 5.5 * px; z <= z0 + size + 5.5 * px; z += px) {
        for (let x = x0 - 5.5 * px; x <= x0 + size + 5.5 * px; x += px) {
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
    const banks: Brook['banks'] = [], cuts: XZ[][] = [], details = new Geo();
    const owns = (x: number, z: number) => x >= x0 && x < x0 + size && z >= z0 && z < z0 + size;
    let culverts = 0;
    const patches: { order: number; group: Growth[] }[] = [];
    // Signed curvature, measured from the incoming to the outgoing tangent.
    const turn = (p: XZ, q: XZ, r: XZ) => ((q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0])) / (px * px);
    // Keep the through channel wide at a fork and taper the tributary.
    const fork = (p: XZ, q: XZ) => {
        if (!litest) return 0;
        const joins = paths.get(key(p))!;
        if (joins.length < 3) return 0;
        return joins.some(([x, z]) => x + q[0] === 2 * p[0] && z + q[1] === 2 * p[1]) ? .63 : .32;
    };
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
        // A cubic bow follows the tangent at each mitre. Only the interior
        // wanders, so the two reaches still share their entire end section.
        const nx0 = left![0]!.x - a[0], nz0 = left![0]!.z - a[1];
        const nx1 = left![1]!.x - b[0], nz1 = left![1]!.z - b[1];
        const tangent = (nx: number, nz: number) => ((a[0] - b[0]) * nx + (a[1] - b[1]) * nz) / Math.hypot(nx, nz);
        const start = tangent(nx0, nz0), finish = tangent(nx1, nz1);
        const deflection = Math.max(Math.abs(start), Math.abs(finish)), curve = deflection > 1.5;
        const inlet = fork(from, to), outlet = fork(to, from);
        const sharp = deflection > .45 * length;
        const count = litest ? (sharp ? 4 : curve || inlet || outlet ? 3
            : !prev || !next || length > 12 ? 2 : 1)
            : Math.max(2, Math.ceil(length / (curve ? 3.8 : 7.5)));
        const sway = .62 * (rand() - .5);
        const rows = Array.from({ length: count + 1 }, (_, i) => {
            const u = i / count, x = a[0] + u * (b[0] - a[0]), z = a[1] + u * (b[1] - a[1]);
            const nx = left![0]!.x + u * (left![1]!.x - left![0]!.x) - x;
            const nz = left![0]!.z + u * (left![1]!.z - left![0]!.z) - z;
            const mouth = i === 0 && mouthA || i === count && mouthB;
            const end = (i === 0 && !prev && !inlet || i === count && !next && !outlet) && !mouth;
            const depth = end ? 0 : .30 + .058 * Math.sin(x * .37 - z * .29);
            const pool = .5 + .5 * Math.sin(x * .19 + z * .24);
            const taper = inlet && u < .5 ? 1 - 2 * u : outlet && u > .5 ? 2 * u - 1 : 0;
            const channel = litest ? .42 + .48 * pool * pool + .055 * Math.cos(z * .51 - x * .49) : 0;
            const half = mouth ? .61 : end ? .22 : litest ? channel + taper * ((u < .5 ? inlet : outlet) - channel)
                : .30 + .69 * pool * pool + .105 * Math.cos(z * .85 - x * .73);
            const bow = u * (1 - u) * ((1 - u) * start - u * finish);
            const shift = Math.max(-.85, Math.min(.85, bow + sway * (litest ? 4 * u * (1 - u) : 4) * u * (1 - u)));
            const at = (off: number): XZ => [x + nx * (off + shift), z + nz * (off + shift)];
            const detail = rng(hashXZ(x, z, 83));
            const bend = (1 - u) * first + u * last;
            // A longer, lower gravel shelf on the inside, a short scoured face outside.
            const width = (side: number) => mouth ? .64 : 1.14 + .32 * side * bend + .19 * Math.sin(.51 * x + .42 * z);
            if (mouth && owns(x, z)) {
                culvert(details, mouth, i ? a : b, sampleGrid(g, x, z));
                culverts++;
            }
            // The map marks the bed as water. Look across it to the trees
            // on both sides, then interpolate their cover along each quad.
            let cover = 0;
            if (wooded) for (const d of [-14, -8, 8, 14]) if (wooded(...at(d))) cover += .25;
            if (!end && (mouth || i < count) && !(i === 0 && inlet)) {
                for (const side of [-1, 1]) {
                    const patch = detail(), spread = width(side);
                    const group: Growth[] = [];
                    const n = mouth ? 4 : patch < .28 ? 0 : 2 + Math.floor(4 * detail());
                    for (let j = 0; j < n; j++) {
                        const off = mouth ? .48 + detail() * .28 : spread * (.29 + .32 * detail());
                        const [cx, cz] = at(side * (half + off));
                        const along = mouth ? (.22 + .7 * detail()) * (i ? -1 : 1) : 1.9 * (detail() - .5);
                        const gx = cx + along * nz, gz = cz - along * nx;
                        if (owns(gx, gz)) {
                            group.push({ kind: 'sedge',
                                x: gx, z: gz, yaw: detail() * 6.28, s: (litest ? 1.06 : .78) + .46 * detail() });
                        }
                    }
                    const stones = patch < .18 || mouth ? 2 + Math.floor(3 * detail()) : patch > .74 ? 1 : 0;
                    for (let j = 0; j < stones; j++) {
                        const [cx, cz] = at(side * (half + .46 * detail() + .04));
                        const along = (detail() - .5) * 1.65;
                        const sx = cx + along * nz, sz = cz - along * nx;
                        if (owns(sx, sz)) {
                            group.push({ kind: 'pebble', x: sx, z: sz, yaw: detail() * 6.28, s: .12 + .23 * detail() });
                        }
                    }
                    if (group.length) patches.push({ order: mouth ? -1 : hashXZ(x, z, side), group });
                }
            }
            // Hide the wet rim where another arm covers it at a junction.
            return { at, depth, half, width, cover, rim: 1 - .52 * taper };
        });
        // The channel closes inside the collar, where the bed climbs back to
        // the uncut verge. Without this last face the end is open below grade.
        const endRow = (row: typeof rows[number], shift: number) => ({
            ...row, depth: 0,
            at(off: number): XZ {
                const [x, z] = row.at(off);
                return [x + shift * (b[0] - a[0]) / length, z + shift * (b[1] - a[1]) / length];
            },
        });
        if (mouthA) rows.unshift(endRow(rows[0]!, -.25));
        if (mouthB) rows.push(endRow(rows[rows.length - 1]!, .25));
        for (let i = 1; i < rows.length; i++) {
            const l = rows[i - 1]!, r = rows[i]!;
            const section = (p: typeof l, k: number) => {
                const d = Math.abs(k);
                const off = p.half + (d === 1 ? 0 : 1) * p.width(Math.sign(k));
                return p.at(Math.sign(k) * off);
            };
            const ring = [section(l, 3), section(r, 3), section(r, -3), section(l, -3)];
            if (ring.every(([x]) => x < x0 - g.step) || ring.every(([x]) => x > x0 + size + g.step) ||
                ring.every(([, z]) => z < z0 - g.step) || ring.every(([, z]) => z > z0 + size + g.step)) continue;
            cuts.push(ring);
            banks.push({ bed: [section(l, 1), section(r, 1), section(r, -1), section(l, -1)], start: l.depth, end: r.depth });
            const point = (p: typeof l, k: number) => {
                const [x, z] = p.at(k * (p.half + .32 * p.width(k)));
                return [x, 0, z, p.depth, k * p.rim, p.cover];
            };
            onTriangles(g, [point(l, 1), point(r, 1), point(r, -1), point(l, -1)], (piece) => {
                const start = pos.length / 3;
                for (const [x, y, z, drop, k, trees] of piece as [number, number, number, number, number, number][]) {
                    // Projection stays affine even where cells clip in different orders.
                    const t = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / (length * length);
                    pos.push(x, y - drop, z);
                    phase.push(12 + sign * 8 * Math.min(1, Math.max(0, t)));
                    across.push(k); shade.push(trees);
                }
                for (let j = 2; j < piece.length; j++) idx.push(start, start + j - 1, start + j);
            });
        }
    }
    if (!idx.length) return;
    // Keep clumps together across the whole cell when a long reach hits
    // the budget. Taking them in map order would leave the south bank bare.
    let room = litest ? 96 : 200;
    // Spend the phone budget across the cell before filling in a second
    // clump on the same bend. A long bank must not lose all its sedge.
    patches.sort((a, b) => a.order - b.order);
    if (litest) {
        const planted = new Set<number>();
        for (const { group } of patches) {
            const first = group[0]!;
            const bin = Math.floor((first.x - x0) / px) + Math.ceil(size / px) * Math.floor((first.z - z0) / px);
            if (first.kind !== 'sedge' || planted.has(bin)) continue;
            planted.add(bin);
            under.push(first);
            group.shift();
            room--;
            if (!room) break;
        }
    }
    for (const { group } of patches) {
        if (!room) break;
        if (litest && group.length > 2) group.length = 2;
        if (group.length > room) continue;
        under.push(...group);
        room -= group.length;
    }
    return { plainBanks: litest, water: { position: Float32Array.from(pos), index: Uint32Array.from(idx),
        phase: Float32Array.from(phase), across: Float32Array.from(across), shade: Float32Array.from(shade) }, cuts, banks, details, culverts };
}

// The island the summer course lies on (pure): how high the ground is everywhere, what lies on it, and where
// each hole stands. Metres, y up, the sea at 0. West (−x) the lagoon and the beach, north (−z) the green
// mountains with the waterfall. The ground meets each lane's edge, hills and all.
import { edgeDist } from '../../../../../packages/protocol/src/segment.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import type { HolePlace, P2 } from '../course.ts';
import { heightOf, ringsOf } from './floor.ts';
import { BED, RAIL_LENGTH, railAt, SOMMAR, VOLCANO, WATERS, winding, YARDS } from './holes.ts';

/** Where each hole's frame stands (`y`: its floor), +y of the hole to the north. */
export const PLACES: HolePlace[] = [{ n: 1, x: 0, z: 0, yaw: 0, y: 3 }, { n: 2, x: 13.5, z: 2, yaw: 0, y: 3.15 }, { n: 3, x: 28, z: 3, yaw: 0, y: 3.3 }, { n: 4, x: 42, z: 2, yaw: 0, y: 3.45 }, { n: 5, x: 55.5, z: 2.5, yaw: 0, y: 3.6 }, { n: 6, x: 70, z: 3, yaw: 0, y: 3.75 }, { n: 7, x: 84.5, z: 2.5, yaw: 0, y: 3.9 }, { n: 8, x: 98.5, z: 2.5, yaw: 0, y: 4.05 }, { n: 9, x: 112.5, z: 3, yaw: 0, y: 4.2 }];
/** The door one comes and goes by: behind the first tee, and where one stands coming out of it. */
export const DOOR = { x: 2.7, z: 4.4, yaw: 0.35 };
/** The waterfall: its lip and its pool. */
export const FALL = { x: 9, z: -96, top: 37, foot: 5.2, width: 7 };
const MID = { x: 122, z: -150 }, R = 209;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** A steady number 0..1 for a pair of whole numbers. */
export function rnd2(i: number, j: number): number { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
/** Smooth noise 0..1, a hump a metre. */
export function noise(x: number, z: number): number {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return mix(mix(rnd2(i, j), rnd2(i + 1, j), a), mix(rnd2(i, j + 1), rnd2(i + 1, j + 1), a), b);
}
const fbm = (x: number, z: number, n: number) => { let s = 0, a = 0.5, q = 0; for (let i = 0; i < n; i++) { s += a * noise(x, z); q += a; a *= 0.5; const t = x * 1.6 - z * 1.2; z = x * 1.2 + z * 1.6; x = t; } return s / q; };

/** How far inland (m); under 0 out at sea. */
export const inland = (x: number, z: number) => R - Math.hypot(x - MID.x, z - MID.z) + (fbm(x / 46, z / 46, 3) - 0.5) * 34 - 3;

/** The ground as nature left it. */
function wild(x: number, z: number): number {
    const d = inland(x, z);
    if (d < 0) return d > -70 ? -0.9 * smooth(0, -9, d) - 1.7 * smooth(-8, -60, d) : -2.6 - 42 * smooth(-70, -150, d);
    let h = 1.15 * smooth(0, 9, d) + 1.1 * smooth(8, 15, d) + 0.75 * smooth(14, 26, d) + (noise(x / 7, z / 7) - 0.5) * 0.5 * smooth(9, 20, d);
    // the mountains: steep, with sharp ribs running down them
    const up = smooth(62, 188, d);
    if (up > 0) {
        const a = Math.atan2(z - MID.z, x - MID.x), r = Math.hypot(x - MID.x, z - MID.z), w = fbm(x / 60, z / 60, 3) * 3.2;
        const rib = 1 - Math.abs(2 * noise(a * 9 + w, r / 90) - 1), fine = 1 - Math.abs(2 * noise(a * 26 + w * 2, r / 40 + 9) - 1);
        h += up * (52 + 92 * smooth(0.25, 1, up)) * (0.55 + 0.75 * rib * rib + 0.16 * fine) + up * 9 * (fbm(x / 11, z / 11, 3) - 0.5);
    }
    h += smooth(26, 62, d) * (3 + 5 * noise(x / 24, z / 24));
    // the cliff the waterfall comes over, a hollow at its foot, and its valley opening towards the course
    const dx = x - FALL.x, bow = z + 0.0065 * dx * dx + (noise(x / 5, z / 9) - 0.5) * 5, wide = smooth(62, 34, Math.abs(dx));
    if (wide > 0) {
        const wall = smooth(FALL.z + 6, FALL.z - 5, bow), rough = (fbm(x / 6, z / 6, 3) - 0.5) * 8, lip = Math.abs(dx) < FALL.width ? -2.5 * smooth(FALL.width, FALL.width - 3, Math.abs(dx)) : rough * 0.6 + 4 * noise(x / 9, 3);
        const low = mix(Math.min(h, 4.6 + 0.03 * Math.abs(dx)), FALL.foot - 2.2, smooth(12, 5, Math.hypot(dx, z - FALL.z - 13)));
        const cliff = mix(low + wall * rough * 0.5, Math.max(FALL.top, h) + lip, wall);
        h = mix(h, cliff, wide * smooth(-52, -74, z));
    }
    return h;
}

const RAILS: P2[] = Array.from({ length: 72 }, (_, i) => { const r = railAt((i * RAIL_LENGTH) / 72); return [r.x, r.y]; });
/** How far (x, y) of hole 1 lies from the middle of its railway. */
export const railDist = (x: number, y: number) => edgeDist(RAILS, x, y);
/** A world place in hole i's frame. */
export function toHole(i: number, x: number, z: number): P2 { const p = PLACES[i]!, dx = x - p.x, dz = z - p.z, c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [dx * c - dz * s, -dx * s - dz * c]; }
/** And out of it, `h` over the hole's floor. */
export function fromHole(i: number, x: number, y: number, h = 0): [number, number, number] { const p = PLACES[i]!, c = Math.cos(p.yaw), s = Math.sin(p.yaw); return [p.x + x * c - y * s, p.y + h, p.z - x * s - y * c]; }

/** The water nearest (x, y) of hole i: how far its edge is (under 0: in it) and how high it stands; null: none. */
export function waterAt(i: number, x: number, y: number): { d: number; up: number } | null {
    const w = WATERS[PLACES[i]!.n]; if (!w) return null;
    let d = Infinity, up = 0;
    for (const b of w.brooks) for (let k = 0; k + 1 < b.length; k++) {
        const p = b[k]!, q = b[k + 1]!, dx = q[0] - p[0], dy = q[1] - p[1], s = clamp(((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy), 0, 1), e = Math.hypot(x - p[0] - dx * s, y - p[1] - dy * s) - mix(p[3], q[3], s);
        if (e < d) { d = e; up = mix(p[2], q[2], s); }
    }
    for (const p of w.ponds) { const e = (Math.hypot((x - p.x) / p.rx, (y - p.y) / p.ry) - 1) * Math.min(p.rx, p.ry); if (e < d) { d = e; up = p.up; } }
    return { d, up };
}
/** How far (x, y) of hole i lies from its yards (0 on one), and that yard's height. */
function yardAt(i: number, x: number, y: number): { d: number; up: number } {
    let d = Infinity, up = 0;
    for (const q of YARDS[PLACES[i]!.n] ?? []) { const [a, b, c, e] = q.box, l = Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - e)); if (l <= d) { d = l; up = q.up; } }
    return { d, up };
}
/** The hole whose tee-to-green middle is nearest. */
export function nearest(x: number, z: number): number {
    let best = 0, d = Infinity;
    PLACES.forEach((_, i) => { const [u, v] = toHole(i, x, z), e = Math.hypot(u, v - clamp(v, 0, 11)); if (e < d) { d = e; best = i; } });
    return best;
}

/** Each hole's lane as plain numbers: its corners one after another, and the box round it. */
const LANES = PLACES.map((_, i) => ringsOf(SOMMAR[i]!).map((r) => { const xs = r.map((q) => q[0]), ys = r.map((q) => q[1]); return { ring: r, p: Float64Array.from([...r, r[0]!].flat()), box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] as const }; }));
type Lane = (typeof LANES)[number][number];
/** How far (x, y) lies from the box round a lane: never further than from the lane itself. */
const boxDist = ({ box: [a, b, c, d] }: Lane, x: number, y: number) => { const u = Math.max(a - x, 0, x - c), v = Math.max(b - y, 0, y - d); return Math.sqrt(u * u + v * v); };
/** The square of how far (x, y) is from a lane's edge. */
function edge2({ p }: Lane, x: number, y: number): number {
    let best = Infinity;
    for (let i = 0; i + 3 < p.length; i += 2) {
        const ax = p[i]!, ay = p[i + 1]!, dx = p[i + 2]! - ax, dy = p[i + 3]! - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1), u = x - ax - dx * k, v = y - ay - dy * k, e = u * u + v * v;
        if (e < best) best = e;
    }
    return best;
}

/** How far from the nearest lane (0 on it), up to `most`. */
export function laneDist(x: number, z: number, most = 30): number {
    let d = most;
    PLACES.forEach((p, i) => { if (Math.abs(x - p.x) > d + 20 || Math.abs(z - p.z) > d + 20) return; const [u, v] = toHole(i, x, z); for (const l of LANES[i]!) { const near = boxDist(l, u, v); if (near < d) d = near === 0 && inRing(l.ring, u, v) ? 0 : Math.min(d, Math.sqrt(edge2(l, u, v))); } });
    return d;
}
/** The nearest point of a lane to (x, y) of its hole. */
function onto(i: number, x: number, y: number): P2 {
    let bx = x, by = y, d = Infinity;
    for (const l of LANES[i]!) {
        const near = boxDist(l, x, y); if (near === 0 && inRing(l.ring, x, y)) return [x, y]; if (near * near >= d) continue; const p = l.p;
        for (let j = 0; j + 3 < p.length; j += 2) {
            const ax = p[j]!, ay = p[j + 1]!, dx = p[j + 2]! - ax, dy = p[j + 3]! - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1), qx = ax + dx * k, qy = ay + dy * k, e = (x - qx) * (x - qx) + (y - qy) * (y - qy);
            if (e < d) { d = e; bx = qx; by = qy; }
        }
    }
    return [bx, by];
}

/** So far from its lane (m) a hole's laying out reaches, with its rails, its water and its yards. */
const REACH = 13;
/** The ground at (x, z): nature's, eased to the lanes' edges and the railway's bed, and dug out under the lanes. */
export function groundAt(x: number, z: number): number {
    let h = wild(x, z);
    PLACES.forEach((p, i) => {
        if (Math.abs(x - p.x) > 24 || Math.abs(z - p.z) > 34) return;
        const hole = SOMMAR[i]!, [u, v] = toHole(i, x, z); if (LANES[i]!.every((l) => boxDist(l, u, v) > REACH)) return;
        const q = onto(i, u, v), d = Math.hypot(u - q[0], v - q[1]);
        // all round the hole the ground is laid out: gentle, a little higher away from the lane
        const lawn = p.y + 0.10 * smooth(1, 5, d) + (noise(x / 3.1, z / 3.1) - 0.5) * 0.24 * smooth(0.8, 3.5, d);
        h = mix(lawn, h, smooth(4.5, 13, d));
        h = mix(p.y + heightOf(hole, ...q) - 0.012, h, smooth(0.12, 1.9, d));
        if (i === 0) h = d < 9 ? mix(p.y - 0.055, h, smooth(0.20, 0.62, railDist(u, v))) : h;
        const yard = yardAt(i, u, v); if (yard.d < 1) h = mix(p.y + yard.up, h, smooth(0.08, 1, yard.d));
        const w = waterAt(i, u, v); if (w && w.d < 1) h = mix(p.y + w.up + (w.d < 0 ? -0.05 - 0.22 * smooth(0, -0.5, w.d) : -0.05), Math.max(h, p.y + w.up + 0.035 - 0.5 * Math.max(0, w.d - 0.3)), smooth(-0.02, p.n === 9 ? 0.95 : 0.13, w.d)); // (by the volcano a beach, else a bank)
        // over the pipe hole 2's ball comes out of: a grassy mound
        if (p.n === 2) h += 0.42 * smooth(0.62, 0.24, Math.hypot(u, v - clamp(v, 6.75, 6.93))) * smooth(7.09, 7.0, v);
        if (d === 0) h = p.y + heightOf(hole, u, v) - 0.22; else if (d < 0.06) h = Math.min(h, p.y + heightOf(hole, ...q) - 0.05);
    });
    const e = Math.hypot(x - DOOR.x, z - DOOR.z);
    if (e < 2.4) h = mix(PLACES[0]!.y + 0.03, h, smooth(1.2, 2.4, e));
    return h;
}

/** How far in among the green (m): inland, and the lawn laid out round each lane. */
export const green = (x: number, z: number) => { const d = inland(x, z); return mix(d, Math.max(d, 22), smooth(5, 2.2, laneDist(x, z, 6))); };
/** Whether (x, z) lies between the tee and the waterfall: nothing tall may hide it. */
export const vista = (x: number, z: number) => PLACES.some((p) => { const k = (p.z + 1 - z) / (p.z + 1 - FALL.z); return k > -0.03 && k < 1 && Math.abs(x - mix(p.x, FALL.x, k)) < 3.4 + 11 * k; });

/** What lies at (x, z) (a lawn round every lane), as shares of sand, grass, bare rock and jungle floor; `slope`: the ground's rise a metre. */
export function coverAt(x: number, z: number, h: number, slope: number): [number, number, number, number] {
    const d = green(x, z) + (noise(x / 2.3, z / 2.3) - 0.5) * 5;
    const sand = 1 - smooth(9.5, 13, d), rock = smooth(1.0, 1.75, slope + (noise(x / 3, h / 3) - 0.5) * 0.7) * (1 - sand), wood = smooth(30, 44, d) * smooth(4, 9, laneDist(x, z, 9)) * (1 - rock) * (1 - sand);
    return [sand, Math.max(0, 1 - sand - rock - wood), rock, wood];
}
/** Whether something may grow at (x, z): not on a lane, the rails, the door's step or the way from it to the tee. */
export function free(x: number, z: number, margin: number): boolean {
    if (laneDist(x, z, margin + 1) < margin) return false;
    const [u, v] = toHole(0, x, z);
    if (Math.abs(u) < 12 && v > 0 && v < 18 && railDist(u, v) < Math.max(0.42, margin * 0.8)) return false;
    if (PLACES.some((_, i) => { const w = waterAt(i, ...toHole(i, x, z)); return !!w && w.d < Math.min(margin, 0.4); })) return false;
    if (PLACES.some((_, i) => yardAt(i, ...toHole(i, x, z)).d < 0.06 + margin * 0.7)) return false;
    if (PLACES.some((p, i) => { if (p.n !== 5 || Math.abs(x - p.x) > 4) return false; const [a, b] = toHole(i, x, z), w = winding(b); return b > BED.y0 - margin && b < BED.y1 + margin && Math.abs(a - w.x) / Math.hypot(1, w.lean) < BED.to + margin; })) return false;
    if (PLACES.some((p, i) => { if (p.n !== 9) return false; const [a, b] = toHole(i, x, z); return Math.hypot(a - VOLCANO.x, b - VOLCANO.y) < VOLCANO.foot - 0.35 + margin; })) return false;
    if (Math.hypot(x - DOOR.x, z - DOOR.z) < 1.3 + margin) return false;
    // the way from the door to the tee
    const ax = DOOR.x, az = DOOR.z, bx = 0.2, bz = 0.6, k = clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
    return Math.hypot(x - ax - (bx - ax) * k, z - az - (bz - az) * k) > 0.55 + margin * 0.5;
}

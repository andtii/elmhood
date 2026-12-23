// The works' and shops' great yards of asphalt, painted into the ground's own picture, so they cost nothing to draw: the paver's lanes side by
// side, no two of quite the same grey, places dug up and mended, and where the lorries turn before a dock. The picture has some four dots a
// metre, so what is finer lies on it as strips of tar in the tile's markings mesh (yardStrips): the joints between the lanes and round what
// was mended, and cracks. All a guess, from the place alone. Pure, tested.
import { hashString, inRing, type XZ } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { rng } from '../nature/rand.ts';
import type { Poly } from './cut.ts';
import { crackPieces } from './mends.ts';

/** How wide the paver lays (m). */
const LANE = 4.2;
/** One place dug up for so much of a yard (m²), one crack for so much; less of a yard than SMALL has none. */
const DUG = 900, CRACKED = 900, SMALL = 500;

type Area = Pick<GenTile['areas'][0], 'id' | 'ring' | 'holes'>;
/** A box in the lanes' own frame: from u0 to u1 along them, v0 to v1 across. `dark`: how much newer than the rest it is. */
export type Dug = { u0: number; u1: number; v0: number; v1: number; dark: number };
export type YardLook = {
    /** the way the lanes run */ way: XZ;
    /** each lane's number (its middle is LANE times that across) and its tone, -1..1 */ lanes: { n: number; tone: number }[];
    from: number; to: number; dug: Dug[]; cracks: XZ[][];
};

const areaOf = (r: readonly XZ[]) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

/** The way a tile's yards are laid: along the longest wall of its largest house. */
export function yardWay(houses: readonly { footprint: readonly XZ[] }[]): XZ {
    let most = 0, way: XZ = [1, 0];
    for (const { footprint: r } of houses) {
        const a = areaOf(r);
        if (a <= most) continue;
        most = a;
        let long = 0;
        r.forEach((p, i) => { const q = r[(i + 1) % r.length]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > long) { long = l; way = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; } });
    }
    return way[0] < 0 || (way[0] === 0 && way[1] < 0) ? [-way[0], -way[1]] : way;
}

export const alongYard = (w: XZ, [x, z]: XZ): XZ => [x * w[0] + z * w[1], z * w[0] - x * w[1]];
export const fromYard = (w: XZ, u: number, v: number): XZ => [u * w[0] - v * w[1], u * w[1] + v * w[0]];

export function yardLook(a: Area, way: XZ): YardLook {
    const uv = a.ring.map((p) => alongYard(way, p)), us = uv.map((p) => p[0]), vs = uv.map((p) => p[1]);
    const from = Math.min(...us), to = Math.max(...us), low = Math.min(...vs), high = Math.max(...vs);
    // (a lane has its tone by where it lies, so it goes on over a tile's edge)
    const lanes = Array.from({ length: Math.floor(high / LANE + 0.5) - Math.floor(low / LANE + 0.5) + 1 }, (_, i) => { const n = Math.floor(low / LANE + 0.5) + i; return { n, tone: rng(hashString(`lane ${n}`))() * 2 - 1 }; });
    const look: YardLook = { way, lanes, from, to, dug: [], cracks: [] }, size = areaOf(a.ring), chance = rng(hashString(a.id));
    if (size < SMALL) return look;
    const inside = (u: number, v: number) => { const p = fromYard(way, u, v); return inRing(a.ring, p[0], p[1]) && !(a.holes ?? []).some((h) => inRing(h, p[0], p[1])); };
    for (let i = 0; i < size / DUG; i++) {
        const u = from + chance() * (to - from), v = low + chance() * (high - low), long = 2 + 9 * chance() ** 2, wide = chance() < 0.4 ? LANE : 1.2 + 2 * chance(), dark = 0.25 + 0.75 * chance();
        // (one as wide as a lane is that lane, laid anew)
        const v0 = wide === LANE ? (Math.floor(v / LANE + 0.5) - 0.5) * LANE : v - wide / 2, d = { u0: u - long / 2, u1: u + long / 2, v0, v1: v0 + wide, dark };
        if (inside(d.u0, d.v0) && inside(d.u1, d.v0) && inside(d.u1, d.v1) && inside(d.u0, d.v1) && !look.dug.some((o) => o.u0 < d.u1 && d.u0 < o.u1 && o.v0 < d.v1 && d.v0 < o.v1)) look.dug.push(d);
    }
    for (let i = 0; i < size / CRACKED; i++) {
        let u = from + chance() * (to - from), v = low + chance() * (high - low), turn = chance() < 0.7 ? 0 : Math.PI / 2;
        const pts: XZ[] = [];
        for (let k = 0; k < 4 + 7 * chance() && inside(u, v); k++) { pts.push(fromYard(way, u, v)); turn += (chance() - 0.5) * 0.7; u += Math.cos(turn); v += Math.sin(turn); }
        if (pts.length > 3) look.cracks.push(pts);
    }
    return look;
}

/** How wide a joint of tar is (m), how long the pieces are that are there or worn away, and how close its line is looked at. */
const JOINT = 0.034, PIECE = 9, STEP = 1.5;

/** Its joints and cracks, as flat pieces of tar, where the yard is `free` (its own bare asphalt, with nothing on it). */
export function yardStrips({ way, lanes, from, to, dug, cracks }: YardLook, free: (p: XZ) => boolean): Poly[] {
    const out: Poly[] = [], put = (u0: number, u1: number, v0: number, v1: number) => out.push(([[u0, v0], [u1, v0], [u1, v1], [u0, v1]] as const).map(([u, v]) => { const [x, z] = fromYard(way, u, v); return [x, 0, z]; }));
    /** along at v, or across at u: only the stretches that are free */
    const line = (a0: number, a1: number, c: number, across: boolean, may = free) => {
        const n = Math.max(1, Math.ceil((a1 - a0) / STEP)), at = (i: number) => a0 + ((a1 - a0) * i) / n, w = JOINT / 2;
        let start: number | null = null;
        for (let i = 0; i <= n + 1; i++) {
            const ok = i <= n && may(across ? fromYard(way, c, at(i)) : fromYard(way, at(i), c));
            if (ok) { start ??= i; continue; }
            if (start !== null && i - 1 > start) { if (across) put(c - w, c + w, at(start), at(i - 1)); else put(at(start), at(i - 1), c - w, c + w); }
            start = null;
        }
    };
    const whole = (p: XZ) => { const [u, v] = alongYard(way, p); return !dug.some((d) => u > d.u0 && u < d.u1 && v > d.v0 - 0.1 && v < d.v1 + 0.1); };
    for (const { n } of lanes) {
        const v = (n + 0.5) * LANE;
        // (counted from the map's middle, so it goes on over a tile's edge)
        for (let k = Math.floor(from / PIECE); k * PIECE < to; k++) if (rng(hashString(`${n} joint ${k}`))() > 0.55) line(Math.max(from, k * PIECE + 0.6), Math.min(to, (k + 1) * PIECE), v, false, (p) => free(p) && whole(p));
    }
    for (const d of dug) for (const [a, b, c, across] of [[d.u0, d.u1, d.v0, false], [d.u0, d.u1, d.v1, false], [d.v0, d.v1, d.u0, true], [d.v0, d.v1, d.u1, true]] as const) line(a, b, c, across);
    for (const pts of cracks) if (pts.every((p) => free(p) && whole(p))) out.push(...crackPieces({ pts }));
    return out;
}

/** Paints one, `g` clipped to it; `px`: a place in the picture, `k`: dots a metre; `docks`: where lorries back up, and the way they stand (x, z, yaw). */
export function paintYard(g: CanvasRenderingContext2D, look: YardLook, px: (p: XZ) => [number, number], k: number, docks: readonly (readonly [number, number, number])[] = []) {
    const { way, from, to } = look, box = (u0: number, u1: number, v0: number, v1: number) => {
        g.beginPath();
        for (const [i, [u, v]] of ([[u0, v0], [u1, v0], [u1, v1], [u0, v1]] as const).entries()) { const [x, y] = px(fromYard(way, u, v)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
        g.closePath();
    };
    for (const { n, tone } of look.lanes) {
        g.fillStyle = tone < 0 ? `rgba(30,29,28,${(-tone * 0.09).toFixed(3)})` : `rgba(235,232,224,${(tone * 0.08).toFixed(3)})`;
        box(from, to, (n - 0.5) * LANE, (n + 0.5) * LANE); g.fill();
    }
    for (const d of look.dug) {
        g.fillStyle = `rgba(58,56,54,${(0.2 + 0.35 * d.dark).toFixed(3)})`;
        box(d.u0, d.u1, d.v0, d.v1); g.fill();
    }
    // before a dock: two dark tracks out from it, fading, and a stain
    for (const [x, z, yaw] of docks) {
        const s = Math.sin(yaw), c = Math.cos(yaw), at = (o: number, a: number) => px([x - s * o + c * a, z - c * o - s * a]);
        for (const a of [-0.95, 0.95]) {
            const [x0, y0] = at(-6, a), [x1, y1] = at(16, a), f = g.createLinearGradient(x0, y0, x1, y1);
            f.addColorStop(0, 'rgba(36,34,33,0.3)'); f.addColorStop(0.5, 'rgba(36,34,33,0.2)'); f.addColorStop(1, 'rgba(36,34,33,0)');
            g.strokeStyle = f; g.lineWidth = 0.6 * k;
            g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
        }
    }
}

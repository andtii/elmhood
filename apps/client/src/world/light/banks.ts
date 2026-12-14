// The banks up to the road bridges over the railway on the light ground (tools/pipeline/src/far-ramps.ts writes them
// on the bridge's record: `b` 'over', its deck's height `y` and the roads down from it `s`): the ground a cell draws
// is raised to them (lightWork.ts), so the roads lie on them as on any ground and heightAt is the bank. Pure.
import type { FarRoad } from './roads.ts';

/** The bank's sides fall 1 in SIDE (far-ramps.ts SIDE); the deck's front slope starts FRONT m past its end:
 *  more than a 5 m grid square's diagonal, so the ground drawn at the deck's end is as high as the bank. */
export const SIDE = 2, FRONT = 7.5;
/** A bank's foot eases into the ground over about 4·EASE_K / grade m (a smooth maximum, m). */
export const EASE_K = 0.6;

/** One road down from a deck: its half width with the shoulder, its points [x, z, bank top], whether it starts at a
 *  deck's end (whose front slope has no shoulder), and the box its bank reaches. */
export type Bank = { w: number; pts: [number, number, number][]; deck: boolean; x0: number; x1: number; z0: number; z1: number };

/** A road bridge with a deck: over the line with its ramps (its road's height `y`, m), or over a dip (its road's height
 *  at its first end `y` and its last `y2`, the deck sloping between). */
export type Overpass = { r: FarRoad; pts: [number, number][]; y: number; y2?: number };

const ptsOf = (p: number[]) => { const o: [number, number, number][] = []; for (let i = 0; i + 2 < p.length; i += 3) o.push([p[i]! / 10, p[i + 1]! / 10, p[i + 2]! / 100]); return o; };

/** The overpasses and banks of `roads` that reach the square (x0, z0)..(x0 + size, z0 + size) (or `margin` m beyond). */
export function banksNear(roads: FarRoad[], x0: number, z0: number, size: number, margin = 0): { banks: Bank[]; overpasses: Overpass[] } {
    const banks: Bank[] = [], overpasses: Overpass[] = [];
    for (const r of roads) {
        // a bridge over a dip: a deck between its ends' heights, no banks (its ends lie on the ground)
        if (r.b === 'dip' && r.d && r.d.length == 2) {
            const line: [number, number][] = [];
            for (let i = 0; i + 1 < r.p.length; i += 2) line.push([r.p[i]! / 10, r.p[i + 1]! / 10]);
            let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
            for (const [x, z] of line) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
            if (!(b < x0 - margin - 20 || a > x0 + size + margin + 20 || d < z0 - margin - 20 || c > z0 + size + margin + 20)) overpasses.push({ r, pts: line, y: r.d[0]! / 100, y2: r.d[1]! / 100 });
            continue;
        }
        if (r.b !== 'over' || r.y === undefined || !r.s) continue;
        const line: [number, number][] = [];
        for (let i = 0; i + 1 < r.p.length; i += 2) line.push([r.p[i]! / 10, r.p[i + 1]! / 10]);
        let any = false;
        for (const s of r.s) {
            const pts = ptsOf(s.p);
            let lo = Infinity;
            for (const p of pts) lo = Math.min(lo, p[2]);
            // how far its sides reach: from its highest point
            const top = Math.max(...pts.map((p) => p[2])), reach = s.w + (top - lo) * SIDE + 2 * SIDE + FRONT;
            let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
            for (const [x, z] of pts) { a = Math.min(a, x - reach); b = Math.max(b, x + reach); c = Math.min(c, z - reach); d = Math.max(d, z + reach); }
            if (b < x0 - margin || a > x0 + size + margin || d < z0 - margin || c > z0 + size + margin) continue;
            const deck = line.some(([x, z]) => Math.hypot(x - pts[0]![0], z - pts[0]![1]) < 1);
            banks.push({ w: s.w, pts, deck, x0: a, x1: b, z0: c, z1: d });
            any = true;
        }
        let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
        for (const [x, z] of line) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); }
        if (any || !(b < x0 - margin - 20 || a > x0 + size + margin + 20 || d < z0 - margin - 20 || c > z0 + size + margin + 20)) overpasses.push({ r, pts: line, y: r.y / 100 });
    }
    return { banks, overpasses };
}

/** The highest bank at (x, z), or -Infinity. Each bank goes by the point of its road nearest to (x, z): its top there
 *  within its road's width and shoulder, then falling 1 in SIDE, as past its foot; before a deck's end, a front
 *  falling from FRONT m on (the deck rests on it). (Never by a piece's height beyond the piece: on a straight ramp
 *  its high pieces would go on over the low ones, and the road end in a cliff where the bank's box ends.) */
export function bankAt(banks: Bank[], x: number, z: number): number {
    let best = -Infinity;
    for (const b of banks) {
        if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
        const p = b.pts;
        let near = Infinity, h = -Infinity;
        for (let i = 0; i + 1 < p.length; i++) {
            const a = p[i]!, c = p[i + 1]!, dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz);
            if (l < 1e-6) continue;
            const along = ((x - a[0]) * dx + (z - a[1]) * dz) / l, t = Math.max(0, Math.min(1, along / l));
            const d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z);
            if (d >= near) continue;
            near = d;
            if (along < 0 && i === 0) {
                // before its start: a deck's front (no shoulder along), or an end falling away from the road
                const lat = Math.abs((z - a[1]) * dx - (x - a[0]) * dz) / l, past = b.deck ? Math.max(0, -along - FRONT) : -along;
                h = a[2] - Math.hypot(Math.max(0, lat - b.w), past) / SIDE;
            } else if (along > l && i === p.length - 2) {
                const lat = Math.abs((z - a[1]) * dx - (x - a[0]) * dz) / l;
                h = c[2] - Math.hypot(Math.max(0, lat - b.w), along - l) / SIDE;
            } else h = a[2] + (c[2] - a[2]) * t - Math.max(0, d - b.w) / SIDE;
        }
        if (h > best) best = h;
    }
    return best;
}

/** The ground `g` with the bank `bank` over it: a smooth maximum, so a bank's foot eases into the ground. */
export function withBank(g: number, bank: number): number {
    if (!(bank > -Infinity)) return g;
    const d = bank - g;
    if (d >= EASE_K) return bank;
    if (d <= -EASE_K) return g;
    return g + ((d + EASE_K) * (d + EASE_K)) / (4 * EASE_K);
}


// People on foot and on bicycles at a closed level crossing: they stop short of its barrier at the first
// red light and go on when it has begun to rise, a moment apart. One already past that place goes on over. When it is
// closed follows from the trains (crossings/store.ts), so all clients hold the same people up. Pure, tested.
import type { Closing, Crossing } from '@elmhood/protocol';
import { chance } from './mood.ts';
import { pathAt, type Path, type Spot } from '@elmhood/walk';

/** A track on somebody's way: which crossing, where they stop for it and where they are past its other barrier (m along), and how far to the right of their way. */
export type Track = { id: string; from: number; to: number; side: number };

/** They stand this far short of the barrier (m), and up to so much farther back and to either side. */
const SHORT = 0.6, BACK = 2.5, ASIDE = 0.4;
/** They set off this long after the barriers begin to rise, when they are above their heads, and up to so much later (ms). */
const OFF = 3500, LATER = 2500;
/** A way farther than this from the road's edge doesn't go over at the crossing (m). */
const BESIDE = 4;

/** Is `s` m along a way on a crossing, or nearer than this to either side of it (m)? Nobody stops there of their own accord. */
const KEEP = 3;
export const byTracks = (tracks: readonly Track[], s: number) => { for (const t of tracks) if (s > t.from - KEEP && s < t.to + KEEP) return true; return false; };

/** How long after it opens the one on walk `id` sets off (ms). */
export const slowness = (id: string) => OFF + LATER * chance(`${id} off`);

/** The crossings on `path`, in order; `half`: how far in front of their middle they reach (a bicycle's front wheel, m). */
export function tracksOn(path: Path, crossings: readonly Crossing[], id: string, half = 0): Track[] {
    const out: Track[] = [], o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
    const back = SHORT + half + BACK * chance(`${id} back`);
    const across = 2 * chance(`${id} side`) - 1;
    for (const c of crossings) {
        const [dx, dz] = c.dir as [number, number], p = c.path;
        // how far past the track (m along the road) one is at point (x, z), and how far to the road's right
        const right = (x: number, z: number) => (z - c.z) * dx - (x - c.x) * dz;
        const past = (x: number, z: number) => (x - c.x) * dx + (z - c.z) * dz - (p ? (p.at * right(x, z)) / p.side : 0);
        for (let i = 1; i < path.cum.length; i++) {
            const a = past(path.x[i - 1]!, path.z[i - 1]!), b = past(path.x[i]!, path.z[i]!);
            if (a < 0 === b < 0) continue;
            const s = path.cum[i - 1]! + ((path.cum[i]! - path.cum[i - 1]!) * a) / (a - b);
            pathAt(path, s, o);
            const r = right(o.x, o.z);
            if (Math.abs(r) > c.half + BESIDE) continue;
            const own = p && Math.abs(r - p.side) < p.half + 0.5;
            // on a path of its own anywhere across it (right of their way: of the road's on the way along it)
            const side = own ? (p.side + across * (p.half - 0.2) - r) * (b > a ? 1 : -1) : across * ASIDE;
            const line = own ? p.line : c.line;
            out.push({ id: c.id, from: Math.max(0, s - line - back), to: s + line + SHORT + half, side });
        }
    }
    return out.sort((a, b) => a.from - b.from);
}

/** When somebody who comes to crossing `id` at `t` may go on (ms): `t` itself if it is open. */
export function mayGo(closings: readonly Closing[], id: string, t: number, slow: number): number {
    for (const c of closings) if (c.id === id && t >= c.warn && t < c.up + slow) return c.up + slow;
    return t;
}

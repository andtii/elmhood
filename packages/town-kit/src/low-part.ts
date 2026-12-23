// An end of a house that is lower than the rest of it under a flat roof or one that slopes away from it (a carport or a garage in its outline): looks.ts says it, `flat` with an `h`.
// The house stays one building, with one outline, its doors and its garden; here is how high its walls go where, and its outline cut in two for
// the roofs. Pure, tested.
import { clipU } from './parts/clip-u.ts';
import { endWay, flatEnds } from './wings.ts';
import type { GenBuilding, XZ } from './types.ts';

/** What of a house lies farther than `cut` (m, in the world) the way `n`, how high its walls go over the floor at its outer end, and how much higher they are for each metre in from there. */
export type LowPart = { n: XZ; cut: number; w: number; top: number; slope: number };

/** A low part is at least so much lower than the house (m), and so high over the floor. */
const LESS = 0.15, LEAST = 1.8;
/** So far (m) past the cut a place is on the low part. */
const PAST = 0.01;

/** A building's low parts: none for nearly every one. */
export function lowParts(b: Pick<GenBuilding, 'footprint' | 'flatEnd' | 'front' | 'foot' | 'height' | 'obb'>): LowPart[] {
  return flatEnds(b).flatMap((e): LowPart[] => {
    const top = Math.max(LEAST, (b.foot ?? 0) + (e.h ?? Infinity));
    if (top > b.height - LESS) return [];
    // (its roof meets the house's wall under the eaves)
    const rise = Math.min(e.rise ?? 0, b.height - top);
    const n = endWay(b, e.side);
    return [{ n, cut: Math.max(...b.footprint.map(([x, z]) => x * n[0] + z * n[1])) - e.w, w: e.w, top, slope: rise / e.w }];
  });
}

const past = (p: LowPart, x: number, z: number) => x * p.n[0] + z * p.n[1] - p.cut;
/** The low part a place on the walls is in; the lowest where two meet. */
export const lowIn = (parts: readonly LowPart[], x: number, z: number): LowPart | undefined => parts.filter((p) => past(p, x, z) > PAST).sort((p, q) => p.top - q.top)[0];
/** How high its walls go over the floor there. */
export const topAt = (p: LowPart, x: number, z: number) => p.top + p.slope * (p.w - past(p, x, z));

/** A wall from `a` to `b` in stretches of one height: from where to where along it (m), and how high over the floor at its two ends when it is low there. */
export function stretches(parts: readonly LowPart[], a: XZ, b: XZ): { a0: number; a1: number; low?: LowPart; y0?: number; y1?: number }[] {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), cuts = parts.flatMap((p) => { const d = past(p, ...a), e = past(p, ...b); return d * e < 0 ? [(L * d) / (d - e)] : []; }).filter((c) => c > PAST && c < L - PAST).sort((c, d) => c - d);
  return [...cuts, L].map((a1, i) => { const a0 = cuts[i - 1] ?? 0, at = (d: number): XZ => [a[0] + ((b[0] - a[0]) * d) / L, a[1] + ((b[1] - a[1]) * d) / L], low = lowIn(parts, ...at((a0 + a1) / 2)); return { a0, a1, ...(low && { low, y0: topAt(low, ...at(a0)), y1: topAt(low, ...at(a1)) }) }; });
}

/** A ring's part on the one side of a cut: `out`, the low part. */
function side(ring: readonly XZ[], p: LowPart, out: boolean): XZ[] {
  const [c, s] = p.n;
  return clipU(ring.map(([x, z]): XZ => [x * c + z * s, -x * s + z * c]), out ? p.cut : -Infinity, out ? Infinity : p.cut).map(([u, v]): XZ => [u * c - v * s, u * s + v * c]);
}
/** The outline of the house itself, and of each low part with the house's wall over its roof, from corner to corner. */
export function cutOutline(ring: readonly XZ[], parts: readonly LowPart[]): { house: XZ[]; low: { p: LowPart; ring: XZ[]; walls: [XZ, XZ][] }[] } {
  let house = [...ring];
  const low = parts.map((p) => {
    const own = side(house, p, true);
    house = side(house, p, false);
    return { p, ring: own, walls: own.flatMap((a, i): [XZ, XZ][] => { const b = own[(i + 1) % own.length]!; return Math.hypot(b[0] - a[0], b[1] - a[1]) > PAST && [a, b].every((q) => Math.abs(past(p, ...q)) < 1e-6) ? [[a, b]] : []; }) };
  });
  return { house, low };
}

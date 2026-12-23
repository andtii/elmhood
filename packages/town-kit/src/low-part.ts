// An end of a house that is lower than the rest of it under a flat roof (a carport or a garage in its outline): looks.ts says it, `flat` with an `h`.
// The house stays one building, with one outline, its doors and its garden; here is how high its walls go where, and its outline cut in two for
// the roofs. Pure, tested.
import { clipU } from './parts/clip-u.ts';
import { endWay, flatEnds } from './wings.ts';
import type { GenBuilding, XZ } from './types.ts';

/** What of a house lies farther than `cut` (m, in the world) the way `n`, and how high its walls go over the floor. */
export type LowPart = { n: XZ; cut: number; top: number };

/** A low part is at least so much lower than the house (m), and so high over the floor. */
const LESS = 0.15, LEAST = 1.8;
/** So far (m) past the cut a place is on the low part. */
const PAST = 0.01;

/** A building's low parts: none for nearly every one. */
export function lowParts(b: Pick<GenBuilding, 'footprint' | 'flatEnd' | 'front' | 'foot' | 'height'>): LowPart[] {
  return flatEnds(b).flatMap((e): LowPart[] => {
    const top = Math.max(LEAST, (b.foot ?? 0) + (e.h ?? Infinity));
    if (top > b.height - LESS) return [];
    const n = endWay(b, e.side);
    return [{ n, cut: Math.max(...b.footprint.map(([x, z]) => x * n[0] + z * n[1])) - e.w, top }];
  });
}

const past = (p: LowPart, x: number, z: number) => x * p.n[0] + z * p.n[1] - p.cut;
/** How high the walls go over the floor at a place on them, where that is lower than the house's. */
export const lowAt = (parts: readonly LowPart[], x: number, z: number): number | undefined => {
  const on = parts.filter((p) => past(p, x, z) > PAST);
  return on.length ? Math.min(...on.map((p) => p.top)) : undefined;
};

/** A wall from `a` to `b` in stretches of one height: from where to where along it (m), and how high over the floor when it is low there. */
export function stretches(parts: readonly LowPart[], a: XZ, b: XZ): { a0: number; a1: number; top?: number }[] {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), cuts = parts.flatMap((p) => { const d = past(p, ...a), e = past(p, ...b); return d * e < 0 ? [(L * d) / (d - e)] : []; }).filter((c) => c > PAST && c < L - PAST).sort((c, d) => c - d);
  return [...cuts, L].map((a1, i) => { const a0 = cuts[i - 1] ?? 0, t = (a0 + a1) / 2 / L; return { a0, a1, top: lowAt(parts, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) }; });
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

// Lamps along the foot and cycle paths the map says are lit (town/path-lamps.gen.json, build-path-lamps.ts): where along a path, and on
// which side, is made up; that it is lit is the map's. Pure.
import { r2 } from '../../../packages/protocol/src/num.ts';
import type { XZ } from './osm.ts';

/** A lamp: where it stands, and the way it looks (yaw, atan2(dx, dz)): at the path. */
export type PathLamp = [x: number, z: number, a: number];
export type LitPath = { way: string; width: number; pts: XZ[] };

/** So far apart (m), so far from a street's lamp, and so far out from the path's edge. */
export const EVERY = 28, OFF_STREETS = 20, OUT = 0.65;
/** Where there is no room one stands so far on or back along the path instead, at most (m). */
const ASIDE = 8, STEP = 1;

/** Sets out the lamps along all `paths`, in their order, none near one of `have`; `clear`: may one stand there? */
export function alongPaths(paths: readonly LitPath[], have: readonly XZ[], clear: (x: number, z: number) => boolean): PathLamp[] {
  const out: PathLamp[] = [], far = (x: number, z: number) => have.every((p) => Math.hypot(p[0] - x, p[1] - z) > OFF_STREETS) && out.every((p) => Math.hypot(p[0] - x, p[1] - z) > EVERY * 0.7);
  for (const { pts, width } of paths) {
    const len = pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1]), 0), n = Math.max(1, Math.round(len / EVERY));
    if (len < EVERY / 2) continue;
    const at = (s: number, side: number): PathLamp => {
      let i = 0, d = s;
      for (; i < pts.length - 2; i++) { const l = Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]); if (d <= l) break; d -= l; }
      const [p, q] = [pts[i]!, pts[i + 1]!], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = (q[0] - p[0]) / l, tz = (q[1] - p[1]) / l, o = (width / 2 + OUT) * side;
      return [r2(p[0] + tx * d - tz * o), r2(p[1] + tz * d + tx * o), r2(Math.atan2(tz * side, -tx * side))];
    };
    // the whole path's on one side: the one with more room
    const sides = [1, -1].map((side) => Array.from({ length: n }, (_, k) => {
      const mid = ((k + 0.5) * len) / n;
      for (let o = 0; o <= ASIDE; o += STEP) for (const s of o ? [mid + o, mid - o] : [mid]) if (s > 0 && s < len) { const l = at(s, side); if (clear(l[0], l[1])) return l; }
      return null;
    }).filter((l) => l !== null));
    for (const l of sides[1]!.length > sides[0]!.length ? sides[1]! : sides[0]!) if (far(l[0], l[1])) out.push(l);
  }
  return out;
}

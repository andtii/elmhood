// Where a town's own tracks (town/rail.gen.json, town/areas/<key>/rail.gen.json) hand over to the line's
// (town/line.gen.json): the town's reach 400 m past its box, and were smoothed with a loose end there, up to
// 1.4 m from the line's heights. A train runs on the town's tracks to their end, over rails the light ground
// draws from the line: it sank through them or floated, and stepped at the end. So outside its box a town's
// tracks take the line's heights (at the box the two differ by centimetres). Pure, tested.
import type { Rect } from './clip.ts';

type P3 = [number, number, number];

/** The line's height at (x, z): of its track within 3 m, else null. */
export function lineHeight(tracks: P3[][], x: number, z: number): number | null {
  let best = 3, y: number | null = null;
  for (const t of tracks) for (let i = 0; i + 1 < t.length; i++) {
    const a = t[i], b = t[i + 1];
    if (Math.min(a[0], b[0]) - 3 > x || Math.max(a[0], b[0]) + 3 < x || Math.min(a[2], b[2]) - 3 > z || Math.max(a[2], b[2]) + 3 < z) continue;
    const dx = b[0] - a[0], dz = b[2] - a[2], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(x - a[0] - dx * u, z - a[2] - dz * u);
    if (d < best) { best = d; y = a[1] + (b[1] - a[1]) * u; }
  }
  return y;
}

/** `net`, a town's tracks, with the line's heights outside the town's `box`. What the line has no track for stays. */
export function meetLine<F extends { nodes: { x: number; y: number; z: number }[]; edges: { pts: P3[] }[] }>(net: F, tracks: P3[][], box: Rect): F {
  const at = (x: number, y: number, z: number) => {
    if (x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ) return y;
    const h = lineHeight(tracks, x, z);
    return h === null ? y : Math.round(h * 100) / 100;
  };
  return { ...net, nodes: net.nodes.map((n) => ({ ...n, y: at(n.x, n.y, n.z) })), edges: net.edges.map((e) => ({ ...e, pts: e.pts.map((p): P3 => [p[0], at(...p), p[2]]) })) };
}

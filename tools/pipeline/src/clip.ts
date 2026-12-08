// Clipping to axis-aligned tile rectangles.
import type { XZ } from './osm.ts';

export type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Sutherland–Hodgman polygon clip against a rectangle. */
export function clipPolygon(ring: XZ[], b: Rect): XZ[] {
  const edges: [(p: XZ) => boolean, (a: XZ, c: XZ) => XZ][] = [
    [(p) => p[0] >= b.minX, (a, c) => lerpX(a, c, b.minX)],
    [(p) => p[0] <= b.maxX, (a, c) => lerpX(a, c, b.maxX)],
    [(p) => p[1] >= b.minZ, (a, c) => lerpZ(a, c, b.minZ)],
    [(p) => p[1] <= b.maxZ, (a, c) => lerpZ(a, c, b.maxZ)],
  ];
  let out = ring;
  for (const [inside, cut] of edges) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i], prev = input[(i + input.length - 1) % input.length];
      if (inside(cur)) {
        if (!inside(prev)) out.push(cut(prev, cur));
        out.push(cur);
      } else if (inside(prev)) out.push(cut(prev, cur));
    }
    if (!out.length) break;
  }
  return out;
}

const lerpX = (a: XZ, c: XZ, x: number): XZ => [x, r2(a[1] + ((c[1] - a[1]) * (x - a[0])) / (c[0] - a[0]))];
const lerpZ = (a: XZ, c: XZ, z: number): XZ => [r2(a[0] + ((c[0] - a[0]) * (z - a[1])) / (c[1] - a[1])), z];

/** Liang–Barsky: clips a polyline into the pieces that lie inside the rectangle. */
export function clipPolyline(pts: XZ[], b: Rect): XZ[][] {
  const pieces: XZ[][] = [];
  let cur: XZ[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = clipSegment(pts[i], pts[i + 1], b);
    if (!seg) { if (cur.length > 1) pieces.push(cur); cur = []; continue; }
    const [a, c] = seg;
    const last = cur[cur.length - 1];
    if (!last || last[0] !== a[0] || last[1] !== a[1]) { if (cur.length > 1) pieces.push(cur); cur = [a]; }
    cur.push(c);
    if (c !== pts[i + 1]) { pieces.push(cur); cur = []; }
  }
  if (cur.length > 1) pieces.push(cur);
  return pieces;
}

function clipSegment(a: XZ, c: XZ, b: Rect): [XZ, XZ] | null {
  const dx = c[0] - a[0], dz = c[1] - a[1];
  let t0 = 0, t1 = 1;
  const p = [-dx, dx, -dz, dz];
  const q = [a[0] - b.minX, b.maxX - a[0], a[1] - b.minZ, b.maxZ - a[1]];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) { if (q[i] < 0) return null; continue; }
    const t = q[i] / p[i];
    if (p[i] < 0) { if (t > t1) return null; if (t > t0) t0 = t; }
    else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  const at = (t: number): XZ => [r2(a[0] + t * dx), r2(a[1] + t * dz)];
  return [t0 === 0 ? a : at(t0), t1 === 1 ? c : at(t1)];
}

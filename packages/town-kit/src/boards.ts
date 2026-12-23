// A floor of laid boards, as a wooden porch and its steps have: each its own shade, with a dark gap to the next. Real strips, a few
// triangles, as the buildings' material draws nothing of what lies flat but roofs. Pure, tested.
import type { Color } from 'three';
import type { LocalFrame } from './hand.ts';
import type { MeshBuilder } from './mesh-builder.ts';

/** How wide a board is with its gap, and the gap (m). */
const BOARD = 0.145, GAP = 0.013;
/** Their shades, one after another, and the gap's. */
const SHADES = [1, 0.84, 0.95, 0.78, 1.06, 0.88], DARK = 0.3;

/** Boards over a width: from where to where each lies, whole ones only. */
export function boardsOver(wide: number): [number, number][] {
  const n = Math.max(1, Math.round(wide / BOARD)), w = wide / n;
  return Array.from({ length: n }, (_, i) => [i * w, (i + 1) * w - (i < n - 1 ? GAP : 0)]);
}

/** The top of a box in frame `f` at y, of boards along u; `turn`: which shade the first one has. */
export function boardTop(m: MeshBuilder, f: Pick<LocalFrame, 'P' | 'N'>, u0: number, u1: number, v0: number, v1: number, y: number, col: Color, turn = 0) {
  const up = f.N(0, 0, 1), strip = (a: number, b: number, shade: number) => m.quad(f.P(u0, a, y), f.P(u1, a, y), f.P(u1, b, y), f.P(u0, b, y), col.clone().multiplyScalar(shade), up);
  const boards = boardsOver(v1 - v0);
  boards.forEach(([a, b], i) => {
    strip(v0 + a, v0 + b, SHADES[(i + turn) % SHADES.length]!);
    if (i < boards.length - 1) strip(v0 + b, v0 + boards[i + 1]![0], DARK);
  });
}

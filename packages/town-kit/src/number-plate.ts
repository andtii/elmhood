// A number on a wall: a plate with its figures as strokes, a few triangles each. A house's by its door (door-step.ts), a gate's beside it (works-details.ts).
import { Color } from 'three';
import { frameBox, type LocalFrame } from './hand.ts';
import type { MeshBuilder } from './mesh-builder.ts';

export const PLATE = new Color('#f0eee6');
const INK = new Color('#1f2124');
/** How high a figure is, how broad, its strokes' width (m). */
const HIGH = 0.1, BROAD = 0.056, STROKE = 0.015;
/** How wide the plate of `text` is, `k` times as large (m). */
export const plateWide = (text: string, k = 1) => (text.length * (BROAD + 0.026) + 0.034) * k;

/** The figures as strokes on a grid 2 broad and 4 high, from the lower left. */
const STROKES: Record<string, readonly (readonly [number, number, number, number])[]> = {
  0: [[0, 0, 2, 0], [2, 0, 2, 4], [2, 4, 0, 4], [0, 4, 0, 0]], 1: [[1, 0, 1, 4], [1, 4, 0, 3]], 2: [[0, 4, 2, 4], [2, 4, 2, 2.2], [2, 2.2, 0, 0], [0, 0, 2, 0]],
  3: [[0, 4, 2, 4], [2, 4, 2, 0], [2, 0, 0, 0], [0.5, 2, 2, 2]], 4: [[1.5, 0, 1.5, 4], [1.5, 4, 0, 1.3], [0, 1.3, 2, 1.3]], 5: [[2, 4, 0, 4], [0, 4, 0, 2.2], [0, 2.2, 2, 2.2], [2, 2.2, 2, 0], [2, 0, 0, 0]],
  6: [[2, 4, 0, 4], [0, 4, 0, 0], [0, 0, 2, 0], [2, 0, 2, 2.2], [2, 2.2, 0, 2.2]], 7: [[0, 4, 2, 4], [2, 4, 0.7, 0]], 8: [[0, 0, 2, 0], [2, 0, 2, 4], [2, 4, 0, 4], [0, 4, 0, 0], [0, 2, 2, 2]],
  9: [[0, 0, 2, 0], [2, 0, 2, 4], [2, 4, 0, 4], [0, 4, 0, 1.8], [0, 1.8, 2, 1.8]],
  A: [[0, 0, 0, 3], [0, 3, 1, 4], [1, 4, 2, 3], [2, 3, 2, 0], [0, 1.6, 2, 1.6]], B: [[0, 0, 0, 4], [0, 4, 1.6, 4], [1.6, 4, 1.6, 2.1], [0, 2.1, 2, 2.1], [2, 2.1, 2, 0], [2, 0, 0, 0]],
  C: [[2, 4, 0, 4], [0, 4, 0, 0], [0, 0, 2, 0]], D: [[0, 0, 0, 4], [0, 4, 1.3, 4], [1.3, 4, 2, 3.2], [2, 3.2, 2, 0.8], [2, 0.8, 1.3, 0], [1.3, 0, 0, 0]],
};
/** Draws `text` on a wall in the frame `d` (along it, out from it, over the floor), its middle `a` along it and `y` over the floor, as one reads it from outside; `k`: so many times as large. */
export function numberPlate(m: MeshBuilder, d: LocalFrame, a: number, y: number, text: string, k = 1) {
  const step = (BROAD + 0.026) * k, w = plateWide(text, k) / 2, high = HIGH * k, broad = BROAD * k, stroke = STROKE * k, h = high / 2 + 0.028 * k, n = d.N(0, 1, 0), out = 0.02;
  frameBox(m, d, a - w, a + w, 0, out - 0.004, y - h, y + h, PLATE);
  // (which way along the wall is to the right for whoever reads it)
  const [ax, , az] = d.N(1, 0, 0), [ox, , oz] = n, right = ax * oz - az * ox > 0 ? 1 : -1;
  for (let i = 0; i < text.length; i++) {
    const left = -((text.length - 1) * step) / 2 + i * step - broad / 2;
    for (const [u0, v0, u1, v1] of STROKES[text[i]!]!) {
      const x0 = left + (u0 / 2) * broad, x1 = left + (u1 / 2) * broad, y0 = y - high / 2 + (v0 / 4) * high, y1 = y - high / 2 + (v1 / 4) * high, L = Math.hypot(x1 - x0, y1 - y0);
      const ex = ((x1 - x0) / L) * (stroke / 2), ey = ((y1 - y0) / L) * (stroke / 2), p = (x: number, z: number) => d.P(a + right * x, out, z);
      m.quad(p(x0 - ex + ey, y0 - ey - ex), p(x1 + ex + ey, y1 + ey - ex), p(x1 + ex - ey, y1 + ey + ex), p(x0 - ex - ey, y0 - ey + ex), INK, n);
    }
  }
}

// What lies and hangs at a home's front door besides its lamp: a mat or a grate on the landing, and its number on the wall where the map knows its
// address; none is made up. Which mat follows from the house's id. In the buildings' own mesh, a few triangles each.
import { Color } from 'three';
import { byDoor, lampSide } from './door-lamps.ts';
import { frameBox, type LocalFrame } from './hand.ts';
import { outOfDoor, type HouseSite } from './house-details.ts';
import { chance } from './house-look.ts';
import { buildingFacade, type BuildingOptions } from './massing.ts';
import type { MeshBuilder } from './mesh-builder.ts';
import type { GenBuilding } from './types.ts';

const COIR = new Color('#8a6a44'), EDGE = new Color('#2f2c2a'), RUBBER = new Color('#3a3b3c'), ZINC = new Color('#a3a8aa'), GAP = new Color('#4a4e50');
const PLATE = new Color('#f0eee6'), INK = new Color('#1f2124');
/** Of the landings, so many have a mat of coir, so many a rubber one, so many a grate; the rest nothing. */
const KINDS = [0.4, 0.62, 0.88];
/** The number's middle over the threshold, how far from the door's frame its plate begins, how high a figure is, how broad, its strokes' width (m). */
const UP = 1.62, BESIDE = 0.16, HIGH = 0.1, BROAD = 0.056, STROKE = 0.015;

/** The figures as strokes on a grid 2 broad and 4 high, from the lower left. */
const STROKES: Record<string, readonly (readonly [number, number, number, number])[]> = {
  0: [[0, 0, 2, 0], [2, 0, 2, 4], [2, 4, 0, 4], [0, 4, 0, 0]], 1: [[1, 0, 1, 4], [1, 4, 0, 3]], 2: [[0, 4, 2, 4], [2, 4, 2, 2.2], [2, 2.2, 0, 0], [0, 0, 2, 0]],
  3: [[0, 4, 2, 4], [2, 4, 2, 0], [2, 0, 0, 0], [0.5, 2, 2, 2]], 4: [[1.5, 0, 1.5, 4], [1.5, 4, 0, 1.3], [0, 1.3, 2, 1.3]], 5: [[2, 4, 0, 4], [0, 4, 0, 2.2], [0, 2.2, 2, 2.2], [2, 2.2, 2, 0], [2, 0, 0, 0]],
  6: [[2, 4, 0, 4], [0, 4, 0, 0], [0, 0, 2, 0], [2, 0, 2, 2.2], [2, 2.2, 0, 2.2]], 7: [[0, 4, 2, 4], [2, 4, 0.7, 0]], 8: [[0, 0, 2, 0], [2, 0, 2, 4], [2, 4, 0, 4], [0, 4, 0, 0], [0, 2, 2, 2]],
  9: [[0, 0, 2, 0], [2, 0, 2, 4], [2, 4, 0, 4], [0, 4, 0, 1.8], [0, 1.8, 2, 1.8]],
  A: [[0, 0, 0, 3], [0, 3, 1, 4], [1, 4, 2, 3], [2, 3, 2, 0], [0, 1.6, 2, 1.6]], B: [[0, 0, 0, 4], [0, 4, 1.6, 4], [1.6, 4, 1.6, 2.1], [0, 2.1, 2, 2.1], [2, 2.1, 2, 0], [2, 0, 0, 0]],
  C: [[2, 4, 0, 4], [0, 4, 0, 0], [0, 0, 2, 0]], D: [[0, 0, 0, 4], [0, 4, 1.3, 4], [1.3, 4, 2, 3.2], [2, 3.2, 2, 0.8], [2, 0.8, 1.3, 0], [1.3, 0, 0, 0]],
};
/** The number in an address, "Eriksgatan 25B" 25B; null when it has none, or several, or a letter there is no figure for. */
export const numberIn = (address: string | undefined) => { const n = / (\d{1,3}) ?([A-Da-d]?)$/.exec(address ?? ''); return n && !/[,-]/.test(address!) ? n[1]! + n[2]!.toUpperCase() : null; };

/** Draws `text` on the wall in the door's frame `d`, its middle `a` along it and `y` over the floor, as one reads it from outside. */
function plate(m: MeshBuilder, d: LocalFrame, a: number, y: number, text: string) {
  const step = BROAD + 0.026, w = (text.length * step + 0.034) / 2, h = HIGH / 2 + 0.028, n = d.N(0, 1, 0), out = 0.02;
  frameBox(m, d, a - w, a + w, 0, out - 0.004, y - h, y + h, PLATE);
  // (which way along the wall is to the right for whoever reads it)
  const [ax, , az] = d.N(1, 0, 0), [ox, , oz] = n, right = ax * oz - az * ox > 0 ? 1 : -1;
  for (let i = 0; i < text.length; i++) {
    const left = -((text.length - 1) * step) / 2 + i * step - BROAD / 2;
    for (const [u0, v0, u1, v1] of STROKES[text[i]!]!) {
      const x0 = left + (u0 / 2) * BROAD, x1 = left + (u1 / 2) * BROAD, y0 = y - HIGH / 2 + (v0 / 4) * HIGH, y1 = y - HIGH / 2 + (v1 / 4) * HIGH, L = Math.hypot(x1 - x0, y1 - y0);
      const ex = ((x1 - x0) / L) * (STROKE / 2), ey = ((y1 - y0) / L) * (STROKE / 2), p = (x: number, z: number) => d.P(a + right * x, out, z);
      m.quad(p(x0 - ex + ey, y0 - ey - ex), p(x1 + ex + ey, y1 + ey - ex), p(x1 + ex - ey, y1 + ey + ex), p(x0 - ex - ey, y0 - ey + ex), INK, n);
    }
  }
}

/** Draws what is at the front door of `b` in `m`. `bare`: where a shop has a front of its own. */
export function doorStep(m: MeshBuilder, b: GenBuilding, opts: BuildingOptions, site: HouseSite, bare?: (x: number, z: number) => boolean) {
  const f = buildingFacade(b, opts), h = f && byDoor(b, f);
  if (!f || !h || bare?.(h.x, h.z)) return;
  const { d } = h, on = outOfDoor(b, f, site)?.[0]?.y, kind = KINDS.findIndex((k) => chance(b.id, 'door mat') < k), number = numberIn(b.address);
  if (on != null && kind >= 0) {
    const w = kind === 2 ? 0.42 : 0.36, o0 = 0.12, o1 = kind === 2 ? 0.58 : 0.54, y = on + 0.012;   // (thin: the door opens over it)
    frameBox(m, d, -w, w, o0, o1, on - 0.01, y, kind === 0 ? EDGE : kind === 1 ? RUBBER : ZINC, { under: false });
    const strip = (a0: number, a1: number, p0: number, p1: number, c: Color) => m.quad(d.P(a0, p0, y + 0.004), d.P(a1, p0, y + 0.004), d.P(a1, p1, y + 0.004), d.P(a0, p1, y + 0.004), c, d.N(0, 0, 1));
    if (kind === 0) strip(-w + 0.035, w - 0.035, o0 + 0.035, o1 - 0.035, COIR);
    // (a grate's bars, a rubber mat's grooves)
    else for (let i = 0; i < 6; i++) { const a = -w + ((i + 0.5) * 2 * w) / 6; strip(a - 0.035, a + 0.035, o0 + 0.04, o1 - 0.04, kind === 1 ? EDGE : GAP); }
  }
  if (!number) return;
  // on the side the lamp isn't, else under the lamp
  const lamp = lampSide(b, h), wide = (number.length * (BROAD + 0.026) + 0.034) / 2, off = h.half + BESIDE + wide, side = lamp === undefined ? 1 : -Math.sign(lamp);
  const a = [side * off, -side * off].find((q) => h.free(q, UP));
  if (a !== undefined) plate(m, d, a, h.sill + (lamp !== undefined && Math.sign(a) === Math.sign(lamp) ? UP - 0.14 : UP), number);
}

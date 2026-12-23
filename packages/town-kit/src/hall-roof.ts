// What is on and over the roof of a made-up hall: a higher part of a large one nobody has measured, strips of skylight and vents along the
// ridge of a pitched roof, a ladder up to it, and the firm's plate over the way in, with a mark and no name. A guess, from the building's id.
import { Color } from 'three';
import { inRing } from '../../protocol/src/ring.ts';
import { FacadeStyle, facadeStyle } from './facade.ts';
import { LocalFrame, frameBox, type Wall } from './hand.ts';
import { chance, weighted } from './house-look.ts';
import type { MeshBuilder } from './mesh-builder.ts';
import { onSlope } from './parts/slope.ts';
import { SKIN } from './roofs.ts';
import type { GenBuilding, XZ } from './types.ts';
import type { RoofPart } from './wings.ts';

const STEEL = new Color('#6f7477'), DARK = new Color('#2c2f31'), SKY = new Color('#c3ccd0'), PALE = new Color('#e8e6df');

/** A hall so large (m²) may have a higher part (a store of racks), which stands so far in from its walls (m). */
const LARGE = 1500, IN = 0.6;
/** The higher part of a hall: its outline, how it lies in the building's own box (u0, u1, v0, v1) and how much higher it is. */
export type Raised = { ring: XZ[]; u: readonly [number, number]; v: readonly [number, number]; up: number };

/** The higher part of `b`, or null: only where nobody has measured how high it is. */
export function raisedOf(b: GenBuilding): Raised | null {
  if (b.heightSource !== 'default' || b.roof.height > 0 || b.area < LARGE || b.height > 10 || facadeStyle(b) !== FacadeStyle.Industrial || chance(b.id, 'raised') > 0.6) return null;
  const { len, wid } = b.obb, f = LocalFrame.of(b), at = (u: number, v: number): XZ => { const [x, , z] = f.P(u, v, 0); return [x, z]; };
  const part = 0.28 + 0.22 * chance(b.id, 'raisedl'), side = chance(b.id, 'raiseds') < 0.5 ? 1 : -1;
  // (one that has corners cut out of it: where it fits, smaller when it must be)
  for (const [k, q] of [[1, 1], [1, 0.6], [0.7, 0.5]] as const) for (const where of [side, -side, 0]) for (const across of q === 1 ? [0] : [0, 1, -1]) {
    const L = len * part * k, W = (wid - 2 * IN) * q;
    if (L < 9 || W < 8 || L * W < 150) continue;
    const u0 = where ? where * (len / 2 - IN) - (where > 0 ? L : 0) : -L / 2, v0 = across ? across * (wid / 2 - IN) - (across > 0 ? W : 0) : -W / 2, u1 = u0 + L, v1 = v0 + W;
    const inside = Array.from({ length: 35 }, (_, i) => at(u0 - IN / 2 + ((L + IN) * (i % 7)) / 6, v0 - IN / 2 + ((W + IN) * Math.floor(i / 7)) / 4)).every(([x, z]) => inRing(b.footprint, x, z) && !b.holes?.some((h) => inRing(h, x, z)));
    if (inside) return { ring: [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], u: [u0, u1], v: [v0, v1], up: Math.round((1.8 + 1.8 * chance(b.id, 'raisedh')) * 100) / 100 };
  }
  return null;
}

/** Strips of skylight down both slopes of a hall's roof, and vents along its ridge. */
export function hallRoof(m: MeshBuilder, b: GenBuilding, parts: readonly RoofPart[]) {
  const p = parts[0];
  if (!p || p.u1 - p.u0 < 14 || p.W < 4) return;
  const f = new LocalFrame(p.cx, p.cz, p.angle, b.base), L = p.u1 - p.u0, n = Math.min(8, Math.round(L / 9)), y = b.height + p.h;
  if (chance(b.id, 'strips') < 0.6) for (const side of [-1, 1] as const) {
    const s = onSlope(f, { W: p.W, h: p.h, eave: b.height }, side);
    for (let i = 0; i < n; i++) {
      const u = p.u0 + (L * (i + 0.5)) / n, q = (a: number, d: number) => s.at(u + a, d, SKIN + 0.04);
      m.quad(q(-0.5, p.W * 0.2), q(0.5, p.W * 0.2), q(0.5, p.W * 0.78), q(-0.5, p.W * 0.78), SKY, s.n);
    }
  }
  for (let i = 0, k = Math.min(5, Math.max(1, Math.round(L / 16))); i < k; i++) {
    const u = p.u0 + (L * (i + 0.5)) / k + (chance(b.id, `ridge${i}`) - 0.5) * 2;
    frameBox(m, f, u - 0.45, u + 0.45, -0.45, 0.45, y - 0.35, y + 0.45, STEEL);
    frameBox(m, f, u - 0.6, u + 0.6, -0.6, 0.6, y + 0.45, y + 0.55, DARK);
  }
}

/** A ladder on wall `w` at `a`, from a step over the ground (`foot`) to over the roof's edge. */
export function ladder(w: Wall, a: number, foot: number, top: number) {
  const y0 = foot + 1.9;
  if (top - y0 < 1) return;
  for (const s of [-1, 1]) w.block(a + s * 0.25 - 0.025, a + s * 0.25 + 0.025, y0, top + 0.9, 0.14, 0.2, STEEL);
  for (let y = y0 + 0.2; y < top + 0.1; y += 0.45) w.rect(a - 0.25, a + 0.25, y, y + 0.05, 0.18, STEEL);
}

/** A firm's colour: its stripe under the roof and its plate. */
export const firmColour = (id: string) => new Color(weighted([['#2c2f31', 3], ['#23456b', 3], ['#8c2f27', 2], ['#2f5a3f', 1], ['#d9d9d4', 2]], chance(id, 'stripec')));

/** The firm's plate, standing on a canopy at height `y`, `out` from wall `w`: its colour, a mark of two or three pieces, never a name. */
export function plate(w: Wall, id: string, a: number, hw: number, y: number, out: number) {
  const col = firmColour(id), ink = col.r > 0.5 ? DARK : PALE, k = Math.floor(chance(id, 'mark') * 3), h = 0.62;
  w.block(a - hw, a + hw, y, y + h, out - 0.1, out, col);
  const o = out + 0.02, x = a - hw + 0.2;
  if (k !== 1) w.rect(x, x + 0.34, y + 0.14, y + 0.48, o, ink);
  if (k === 0) w.rect(x + 0.48, a + hw - 0.2, y + 0.26, y + 0.36, o, ink);
  else if (k === 1) for (const i of [0, 1, 2]) w.rect(a - 0.5 + 0.36 * i, a - 0.5 + 0.36 * i + 0.24, y + 0.14, y + 0.24 + 0.12 * i, o, ink);
  else for (const v of [0.16, 0.36]) w.rect(x + 0.48, a + hw - 0.2 - (v > 0.3 ? 0 : 0.5), y + v, y + v + 0.09, o, ink);
}

// The generated block of a building as what one bumps into, with one stretch of a side left out: for a
// hand-made building with a room in it whose front the tile builds itself (a pub on the ground floor of
// a long block). The rest of the house stays as solid as its generated block.
import { Color } from 'three';
import { LocalFrame } from './hand.ts';
import { addFlatRoof } from './massing.ts';
import type { MeshBuilder } from './mesh-builder.ts';
import type { GenBuilding } from './types.ts';

/** `open`: the side (within half a metre of v, facing along ±v) has no wall from u0 to u1 up to `top`
 *  (above the base). The walls start at `low`. */
export function openBlock(m: MeshBuilder, g: GenBuilding, open: { v: number; u0: number; u1: number; top: number }, low: number) {
  const f = LocalFrame.of(g), k = new Color(), ux = f.N(1, 0, 0), vx = f.N(0, 1, 0);
  const uv = ([x, z]: readonly [number, number]) => [(x - f.cx) * ux[0] + (z - f.cz) * ux[2], (x - f.cx) * vx[0] + (z - f.cz) * vx[2]] as const;
  for (const ring of [g.footprint, ...(g.holes ?? [])]) for (let i = 0; i < ring.length; i++) {
    const [pu, pv] = uv(ring[i]!), [qu, qv] = uv(ring[(i + 1) % ring.length]!);
    const wall = (u0: number, u1: number, y0: number) => {
      const at = (u: number) => pv + ((qv - pv) * (u - pu)) / (qu - pu || 1);
      const a = Math.abs(qu - pu) < 1e-6 ? [pu, pv] : [u0, at(u0)], b = Math.abs(qu - pu) < 1e-6 ? [qu, qv] : [u1, at(u1)];
      m.quad(f.P(a[0]!, a[1]!, y0), f.P(b[0]!, b[1]!, y0), f.P(b[0]!, b[1]!, g.height), f.P(a[0]!, a[1]!, g.height), k);
    };
    const lo = Math.min(pu, qu), hi = Math.max(pu, qu);
    if (Math.abs(pv - open.v) > 0.5 || Math.abs(qv - open.v) > 0.5 || hi <= open.u0 || lo >= open.u1) { wall(pu, qu, low); continue; }
    if (lo < open.u0) wall(lo, open.u0, low);
    if (hi > open.u1) wall(open.u1, hi, low);
    wall(Math.max(lo, open.u0), Math.min(hi, open.u1), open.top);
  }
  addFlatRoof(m, g.footprint, g.holes ?? [], g.base + g.height, k);
}

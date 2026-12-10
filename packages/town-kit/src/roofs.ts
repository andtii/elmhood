// The pitched roofs of generated buildings: tiled slopes with eaves, bargeboards and gutters, and
// the gable walls under them, over the parts wings.ts finds.
import { Color } from 'three';
import type { FacadeVertex, MeshBuilder } from './mesh-builder.ts';
import type { WallFacade } from './massing.ts';
import type { RoofPart } from './wings.ts';
import { FacadeStyle } from './facade.ts';
import { LocalFrame } from './hand.ts';

export type RoofLook = {
  roof: Color;
  /** the gable walls */
  wall: Color;
  /** bargeboards, fascias and the underside of the eaves */
  trim: Color;
  /** gutters along the eaves (null: none) */
  gutter?: Color | null;
  /** how far the roof stands out past the walls: at the eaves, and at the gables */
  over?: number;
  gableOver?: number;
  /** FacadeStyle.Tiles or .Sheet; 0: plain */
  cover?: number;
};

const THICK = 0.13;

/** One gable roof on walls whose tops are at `y`. */
export function addGable(m: MeshBuilder, p: RoofPart, y: number, look: RoofLook, facade?: WallFacade) {
  const f = new LocalFrame(p.cx, p.cz, p.angle, y), P = f.P, N = f.N;
  const over = look.over ?? 0.4, gover = look.gableOver ?? 0.35;
  const k = p.h / p.W, ve = p.W + over, ye = -over * k;
  const ua = p.u0 - (p.open[0] ? gover : 0), ub = p.u1 + (p.open[1] ? gover : 0);
  const cover = look.cover ?? FacadeStyle.Tiles, seed = facade?.seed ?? 0.5;
  const run = Math.hypot(ve, p.h - ye);
  const fv = (u: number, v: number): FacadeVertex => [u, v, run, 0, cover, 0, 0, seed];
  const under = look.trim.clone().multiplyScalar(0.7);
  for (const s of [-1, 1]) {
    m.quad(P(ua, s * ve, ye), P(ub, s * ve, ye), P(ub, 0, p.h), P(ua, 0, p.h), look.roof, N(0, s * k, 1),
      fv(ua, 0), fv(ub, 0), fv(ub, run), fv(ua, run));
    m.quad(P(ua, s * ve, ye - THICK), P(ub, s * ve, ye - THICK), P(ub, 0, p.h - THICK), P(ua, 0, p.h - THICK), under, N(0, -s * k, -1));
    m.quad(P(ua, s * ve, ye - THICK), P(ub, s * ve, ye - THICK), P(ub, s * ve, ye), P(ua, s * ve, ye), look.trim, N(0, s, 0));
    for (const [u, d, on] of [[ua, -1, p.open[0]], [ub, 1, p.open[1]]] as const) {
      if (!on || gover < 0.1) continue;
      // bargeboard: a board deeper than the roof, its top edge just over the tiles
      const t = 0.03, b = THICK + 0.1, o = u + d * 0.03;
      m.quad(P(o, 0, p.h + t), P(o, s * ve, ye + t), P(o, s * ve, ye - b), P(o, 0, p.h - b), look.trim, N(d, 0, 0));
      m.quad(P(o, 0, p.h + t), P(o, s * ve, ye + t), P(u - d * 0.09, s * ve, ye + t), P(u - d * 0.09, 0, p.h + t), look.trim, N(0, s * k, 1));
    }
    if (look.gutter) {
      const g = look.gutter, v0 = s * ve, v1 = s * (ve + 0.11), yt = ye - 0.02, yb = ye - 0.12;
      m.quad(P(ua, v1, yt), P(ub, v1, yt), P(ub, v1, yb), P(ua, v1, yb), g, N(0, s, 0));
      m.quad(P(ua, v0, yb), P(ub, v0, yb), P(ub, v1, yb), P(ua, v1, yb), g, N(0, 0, -1));
      m.quad(P(ua, v0, yt - 0.02), P(ub, v0, yt - 0.02), P(ub, v1, yt), P(ua, v1, yt), g, N(0, 0, 1));
    }
  }
  // the gable walls, in the walls' plane (and, for a wing, the wall it runs into)
  for (const [u, d, on] of [[p.u0, -1, p.open[0]], [p.u1, 1, p.open[1]]] as const) {
    if (!on) continue;
    const g = facade && ((a: number, yy: number): FacadeVertex => [a, y + yy - facade.base, -2 * p.W, p.h, facade.style, facade.levelHeight, facade.wallTop, facade.seed]);
    m.tri(P(u, -p.W, 0), P(u, p.W, 0), P(u, 0, p.h), look.wall, N(d, 0, 0), g?.(0, 0), g?.(2 * p.W, 0), g?.(p.W, p.h));
  }
}

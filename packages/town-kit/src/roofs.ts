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
  /** a broken roof (brutet tak): steep from the eaves to a knee, then low to the ridge */
  gambrel?: boolean;
};

/** Where a broken roof's knee is: across from the ridge, and up from the walls, as shares of W and h. */
export const KNEE_V = 0.58, KNEE_H = 0.7;

const THICK = 0.13;

/** One gable roof on walls whose tops are at `y`. */
export function addGable(m: MeshBuilder, p: RoofPart, y: number, look: RoofLook, facade?: WallFacade) {
  if (look.gambrel) return addGambrel(m, p, y, look, facade);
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

/** One broken roof (brutet tak) on walls whose tops are at `y`: steep slopes from the eaves to the knees, low ones over them. */
function addGambrel(m: MeshBuilder, p: RoofPart, y: number, look: RoofLook, facade?: WallFacade) {
  const f = new LocalFrame(p.cx, p.cz, p.angle, y), P = f.P, N = f.N;
  const over = look.over ?? 0.4, gover = look.gableOver ?? 0.35;
  const kv = p.W * KNEE_V, kh = p.h * KNEE_H;
  const kLow = kh / (p.W - kv), kTop = (p.h - kh) / kv;
  const ve = p.W + over, ye = -over * kLow;
  const ua = p.u0 - (p.open[0] ? gover : 0), ub = p.u1 + (p.open[1] ? gover : 0);
  const cover = look.cover ?? FacadeStyle.Tiles, seed = facade?.seed ?? 0.5;
  const low = Math.hypot(ve - kv, kh - ye), run = low + Math.hypot(kv, p.h - kh);
  const fv = (u: number, v: number): FacadeVertex => [u, v, run, 0, cover, 0, 0, seed];
  const under = look.trim.clone().multiplyScalar(0.7);
  for (const s of [-1, 1]) {
    m.quad(P(ua, s * ve, ye), P(ub, s * ve, ye), P(ub, s * kv, kh), P(ua, s * kv, kh), look.roof, N(0, s * kLow, 1),
      fv(ua, 0), fv(ub, 0), fv(ub, low), fv(ua, low));
    m.quad(P(ua, s * kv, kh), P(ub, s * kv, kh), P(ub, 0, p.h), P(ua, 0, p.h), look.roof, N(0, s * kTop, 1),
      fv(ua, low), fv(ub, low), fv(ub, run), fv(ua, run));
    m.quad(P(ua, s * ve, ye - THICK), P(ub, s * ve, ye - THICK), P(ub, s * kv, kh - THICK), P(ua, s * kv, kh - THICK), under, N(0, -s * kLow, -1));
    m.quad(P(ua, s * ve, ye - THICK), P(ub, s * ve, ye - THICK), P(ub, s * ve, ye), P(ua, s * ve, ye), look.trim, N(0, s, 0));
    for (const [u, d, on] of [[ua, -1, p.open[0]], [ub, 1, p.open[1]]] as const) {
      if (!on || gover < 0.1) continue;
      const t = 0.03, b = THICK + 0.1, o = u + d * 0.03;
      m.quad(P(o, s * kv, kh + t), P(o, s * ve, ye + t), P(o, s * ve, ye - b), P(o, s * kv, kh - b), look.trim, N(d, 0, 0));
      m.quad(P(o, 0, p.h + t), P(o, s * kv, kh + t), P(o, s * kv, kh - b), P(o, 0, p.h - b), look.trim, N(d, 0, 0));
    }
    if (look.gutter) {
      const g = look.gutter, v0 = s * ve, v1 = s * (ve + 0.11), yt = ye - 0.02, yb = ye - 0.12;
      m.quad(P(ua, v1, yt), P(ub, v1, yt), P(ub, v1, yb), P(ua, v1, yb), g, N(0, s, 0));
      m.quad(P(ua, v0, yb), P(ub, v0, yb), P(ub, v1, yb), P(ua, v1, yb), g, N(0, 0, -1));
    }
  }
  // the gable walls: five corners
  for (const [u, d, on] of [[p.u0, -1, p.open[0]], [p.u1, 1, p.open[1]]] as const) {
    if (!on) continue;
    const g = facade && ((a: number, yy: number): FacadeVertex => [a, y + yy - facade.base, -2 * p.W, p.h, facade.style, facade.levelHeight, facade.wallTop, facade.seed]);
    const W = p.W;
    m.tri(P(u, -W, 0), P(u, W, 0), P(u, kv, kh), look.wall, N(d, 0, 0), g?.(0, 0), g?.(2 * W, 0), g?.(W + kv, kh));
    m.tri(P(u, -W, 0), P(u, kv, kh), P(u, -kv, kh), look.wall, N(d, 0, 0), g?.(0, 0), g?.(W + kv, kh), g?.(W - kv, kh));
    m.tri(P(u, -kv, kh), P(u, kv, kh), P(u, 0, p.h), look.wall, N(d, 0, 0), g?.(W - kv, kh), g?.(W + kv, kh), g?.(W, p.h));
  }
}

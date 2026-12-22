// The pitched roofs of generated buildings: tiled slopes with eaves, bargeboards and gutters, and
// the gable walls under them, over the parts wings.ts finds.
import { Color } from 'three';
import type { FacadeVertex, MeshBuilder } from './mesh-builder.ts';
import type { WallFacade } from './massing.ts';
import type { RoofPart } from './wings.ts';
import { FacadeStyle } from './facade.ts';
import { LocalFrame } from './hand.ts';
import { gambrel } from './parts/gambrel.ts';
import { eaveGutter } from './parts/gutter.ts';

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
/** A roof's upper side lies so far (m) over the walls' and the gables' tops: in one plane with them their edges came through it as a
 *  dotted line. */
export const SKIN = 0.02;

/** One gable roof, or a broken one, on walls whose tops are at `y`. */
export function addGable(m: MeshBuilder, p: RoofPart, y: number, look: RoofLook, facade?: WallFacade, /** what stands under a gable whose middle is there, where it differs from the rest */ other?: (x: number, z: number) => { wall: Color; facade: WallFacade } | undefined) {
  const f = new LocalFrame(p.cx, p.cz, p.angle, y), P = f.P, N = f.N;
  const over = look.over ?? 0.4, gover = look.gableOver ?? 0.35;
  const k = p.h / p.W, ve = p.W + over, ye = -over * k;
  const ends = [p.open[0] ? gover : 0, p.open[1] ? gover : 0] as const, ua = p.u0 - ends[0], ub = p.u1 + ends[1];
  const cover = look.cover ?? FacadeStyle.Tiles, seed = facade?.seed ?? 0.5;
  const run = Math.hypot(ve, p.h - ye);
  const fv = (u: number, v: number): FacadeVertex => [u, v, run, 0, cover, 0, 0, seed];
  const under = look.trim.clone().multiplyScalar(0.7);
  // the gable's outline: along the walls' tops, then up over the ridge and down again
  const gable: [number, number][] = [[-p.W, 0], [p.W, 0], [0, p.h]];
  if (look.gambrel) {
    const kneeW = p.W * KNEE_V, knee = p.h * KNEE_H;
    gable.splice(2, 1, [kneeW, knee], [0, p.h], [-kneeW, knee]);
    gambrel(m, f, {
      u0: p.u0, u1: p.u1, W: p.W, eave: 0, knee, kneeW, ridge: p.h, over, ends, thick: THICK, skin: SKIN, flare: 1,
      colour: look.roof, under, edge: look.trim, gutter: look.gutter, cover: { style: cover, seed },
    });
  } else for (const s of [-1, 1]) {
    m.quad(P(ua, s * ve, ye + SKIN), P(ub, s * ve, ye + SKIN), P(ub, 0, p.h + SKIN), P(ua, 0, p.h + SKIN), look.roof, N(0, s * k, 1),
      fv(ua, 0), fv(ub, 0), fv(ub, run), fv(ua, run));
    m.quad(P(ua, s * ve, ye - THICK), P(ub, s * ve, ye - THICK), P(ub, 0, p.h - THICK), P(ua, 0, p.h - THICK), under, N(0, -s * k, -1));
    m.quad(P(ua, s * ve, ye - THICK), P(ub, s * ve, ye - THICK), P(ub, s * ve, ye + SKIN), P(ua, s * ve, ye + SKIN), look.trim, N(0, s, 0));
    for (const [i, u, d] of [[0, ua, -1], [1, ub, 1]] as const) {
      // (where another roof goes on in the same plane a board would stand up through its tiles: only the edge under them, a little off the gable's wall)
      const e = u + d * 0.02;
      if (p.bare?.[i]) m.quad(P(e, 0, p.h + SKIN), P(e, s * ve, ye + SKIN), P(e, s * ve, ye - THICK), P(e, 0, p.h - THICK), look.trim, N(d, 0, 0));
      if (!p.open[i] || gover < 0.1) continue;
      // bargeboard: a board deeper than the roof, its top edge just over the tiles
      const t = 0.03 + SKIN, b = THICK + 0.1, o = u + d * 0.03;
      m.quad(P(o, 0, p.h + t), P(o, s * ve, ye + t), P(o, s * ve, ye - b), P(o, 0, p.h - b), look.trim, N(d, 0, 0));
      m.quad(P(o, 0, p.h + t), P(o, s * ve, ye + t), P(u - d * 0.09, s * ve, ye + t), P(u - d * 0.09, 0, p.h + t), look.trim, N(0, s * k, 1));
    }
    if (look.gutter) eaveGutter(m, f, ua, ub, s, ve, ye, look.gutter);
  }
  // the gable walls, in the walls' plane (and, for a wing, the wall it runs into)
  for (const [i, u, d] of [[0, p.u0, -1], [1, p.u1, 1]] as const) {
    if (!p.open[i] && !p.bare?.[i]) continue;
    const mid = P(u, 0, 0), own = other?.(mid[0], mid[2]), h = own?.facade ?? facade, wall = own?.wall ?? look.wall;
    const g = h && ((a: number, yy: number): FacadeVertex => [a, y + yy - h.base, -2 * p.W, h.blind ? 0 : p.h, h.style, h.levelHeight, h.wallTop, h.seed]);
    const corner = ([v, yy]: [number, number]) => [P(u, v, yy), g?.(v + p.W, yy)] as const;
    const [p0, g0] = corner(gable[0]);
    for (let i = 1; i + 1 < gable.length; i++) {
      const [p1, g1] = corner(gable[i]), [p2, g2] = corner(gable[i + 1]);
      m.tri(p0, p1, p2, wall, N(d, 0, 0), g0, g1, g2);
    }
  }
}

// What people keep on the balconies of a block of flats, as it is seen from the street: over the railing or on it. Boxes of flowers, a small evergreen in a pot, a
// parasol, a rug hung out. Which have what follows from the building's id and the balcony: made up. In the buildings' own mesh, a few triangles each.
import { Color } from 'three';
import { balconiesOf, type Balcony } from './block-details.ts';
import { FacadeStyle } from './facade.ts';
import { chance } from './house-look.ts';
import { buildingFacade, type BuildingOptions } from './massing.ts';
import type { MeshBuilder, V3 } from './mesh-builder.ts';
import { plainStyle } from './seen-facade.ts';
import type { GenBuilding } from './types.ts';

/** What the time of year does to them: whether the boxes are in flower, green or put away, and whether one sits out. */
export type BalconySeason = { boxes: 'flowers' | 'leaves' | 'none'; out: boolean };

const BOX = [new Color('#6b4a33'), new Color('#4a4e50'), new Color('#d8d5cc')], LEAF = new Color('#4f7a3a'), SHOOT = [new Color('#5f8f45'), new Color('#4a7336')], GREEN = new Color('#35552f'), POT = new Color('#8a5a44'), POLE = new Color('#8f9497');
const BLOOM = ['#d8434a', '#e889a8', '#f0ead8', '#c04a9a', '#e8b23a'].map((c) => new Color(c)), CLOTH = ['#c8bfa8', '#7d3b38', '#3f5f78', '#d9a441', '#e6e2d6'].map((c) => new Color(c));
/** Of the balconies so many have flower boxes, an evergreen, a parasol, a rug on the railing. */
const HAVE = { boxes: 0.34, pot: 0.2, parasol: 0.13, rug: 0.05 };
/** The handrail's top over the floor, and how far within the slab's edge its middle is (block-balcony.ts; m). */
const HAND = 1.02, IN = 0.04;

/** A cone of `n` sides round (a, o) on the balcony's wall. */
function cone(q: Balcony, a: number, o: number, r: number, y0: number, y1: number, c: Color, under?: Color, n = 6) {
  const { w } = q.e, { m } = w, at = (i: number): V3 => w.at(a + r * Math.cos((i * 2 * Math.PI) / n), y0, o + r * Math.sin((i * 2 * Math.PI) / n)), mid = w.at(a, y0, o), tip = w.at(a, y1, o);
  for (let i = 0; i < n; i++) {
    const p = at(i), s = at(i + 1);
    m.tri(p, s, tip, c, [(p[0] + s[0]) / 2 - mid[0], (r * r) / (y1 - y0), (p[2] + s[2]) / 2 - mid[2]]);
    if (under) m.tri(p, s, w.at(a, y0 + (y1 - y0) * 0.6, o), under, [0, -1, 0]);
  }
}

/** Two or three boxes hung outside the railing, the flowers over their edge. */
function boxes(q: Balcony, c: (k: string) => number, look: BalconySeason['boxes']) {
  const n = c('n') < 0.5 ? 2 : 3, colour = BOX[Math.floor(c('box') * 3)]!, bloom = BLOOM[Math.floor(c('bloom') * 5)]!, y = q.y + HAND - 0.22, o = q.deep - IN + 0.04, w = q.e.w;
  for (let i = 0; i < n; i++) {
    const a = q.a - q.hw + (2 * q.hw * (i + 0.5)) / n;
    w.block(a - 0.36, a + 0.36, y, y + 0.17, o, o + 0.17, colour);
    // the green: higher in its middle, and a little over the edge
    const top = (u: number) => y + 0.27 + 0.05 * Math.cos(u * 7 + i) + 0.04 * c(`h${i}`);
    for (const [u0, u1] of [[-0.35, 0], [0, 0.35]] as const) {
      w.m.quad(w.at(a + u0, y + 0.1, o + 0.21), w.at(a + u1, y + 0.1, o + 0.21), w.at(a + u1, top(u1), o + 0.09), w.at(a + u0, top(u0), o + 0.09), LEAF, w.f.N(w.nu, w.nv, 0.6));
      w.m.quad(w.at(a + u0, y + 0.15, o), w.at(a + u1, y + 0.15, o), w.at(a + u1, top(u1), o + 0.09), w.at(a + u0, top(u0), o + 0.09), LEAF, w.f.N(-w.nu, -w.nv, 0.6));
    }
    // flowers all over it; before they are out, shoots along its top, so that it isn't a wedge
    const green = look !== 'flowers';
    for (let k = 0; k < 7; k++) {
      const u = -0.3 + k * 0.1, v = (k * 0.37 + c(`v${i}`)) % 1, r = green ? 0.075 : 0.058, fy = green ? top(u) - 0.01 + v * 0.05 : y + 0.14 + v * 0.12, fo = green ? o + 0.1 + v * 0.03 : o + 0.215 - v * 0.09;
      w.m.quad(w.at(a + u - r, fy, fo), w.at(a + u, fy - r, fo + 0.01), w.at(a + u + r, fy, fo), w.at(a + u, fy + r, fo - 0.01), green ? SHOOT[k % 2]! : bloom, w.n);
    }
  }
}

/** Draws what stands and hangs on the balconies of `b` in `m`. */
export function balconyThings(m: MeshBuilder, b: GenBuilding, opts: BuildingOptions, season: BalconySeason) {
  const f = buildingFacade(b, opts);
  if (!f || plainStyle(f.style) !== FacadeStyle.Apartments || b.kind === 'hotel') return;   // (nobody lives in a hotel)
  for (const q of balconiesOf(m, b, f, opts)) {
    const c = (k: string) => chance(b.id, `${q.key} ${k}`), w = q.e.w, rail = q.deep - IN;
    if (c('boxes') < HAVE.boxes) { if (season.boxes !== 'none') boxes(q, c, season.boxes); }
    // (none over flower boxes)
    else if (c('rug') < HAVE.rug && season.out) {
      const a = q.a + (c('at') - 0.5) * q.hw, y = q.y + HAND + 0.012, half = 0.4, down = 0.5 + 0.2 * c('long'), cloth = CLOTH[Math.floor(c('cloth') * 5)]!;
      w.rect(a - half, a + half, y - down, y, rail + 0.045, cloth);
      m.quad(w.at(a - half, y, rail - 0.045), w.at(a + half, y, rail - 0.045), w.at(a + half, y, rail + 0.045), w.at(a - half, y, rail + 0.045), cloth, [0, 1, 0]);
    }
    // in the corner away from the door
    const side = q.a - q.hw + 0.34;
    if (c('pot') < HAVE.pot) {
      const o = rail - 0.3, h = 1.25 + 0.4 * c('high');
      w.block(side - 0.14, side + 0.14, q.y, q.y + 0.28, o - 0.14, o + 0.14, POT);
      cone(q, side, o, 0.23, q.y + 0.26, q.y + 0.26 + h, GREEN);
    }
    if (season.out && c('parasol') < HAVE.parasol) {
      const a = q.a - q.hw * 0.25, o = q.deep * 0.55, cloth = CLOTH[Math.floor(c('cloth') * 5)]!;
      w.block(a - 0.02, a + 0.02, q.y, q.y + 2.1, o - 0.02, o + 0.02, POLE);
      cone(q, a, o, 0.72, q.y + 1.85, q.y + 2.15, cloth, cloth.clone().multiplyScalar(0.7), 8);
    }
  }
}

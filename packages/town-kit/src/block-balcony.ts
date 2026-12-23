// A balcony of a block of flats nobody has made by hand: a slab, plates between posts with a gap under them, and a handrail over them. How the plates are made
// (ribbed sheet metal, smooth plates with joints, upright boards) and the handrail's colour are the same for the whole block and follow from its id: a guess.
import { Color } from 'three';
import { FacadeStyle } from './facade.ts';
import type { Wall } from './hand.ts';
import { chance } from './house-look.ts';
import type { FacadeVertex } from './mesh-builder.ts';

const SLAB = new Color('#c9cbca'), RAILS = [new Color('#c9cbca'), new Color('#3a3d40'), new Color('#8f9497')];
/** Over the floor: the plates' foot and top, the handrail's top; the slab's thickness; half a post (m). */
const FOOT = 0.07, TOP = 0.92, HAND = 1.02, SLAB_H = 0.16, POST = 0.025;
/** How wide a rib is, and about how wide a plate (m). */
const RIB = 0.15, PLATE = 0.8;

export type BalconyLook = { plates: 'ribs' | 'plates' | 'boards'; hand: Color; seed: number };
/** How a block's balconies are made. `seen`: their colour was seen in life, and no more: smooth plates, which say the least. */
export function balconyLook(id: string, seen: boolean): BalconyLook {
  const c = chance(id, 'balcony plates');
  return { plates: seen || c > 0.75 ? 'plates' : c < 0.5 ? 'ribs' : 'boards', hand: RAILS[Math.floor(chance(id, 'balcony hand') * 3)]!, seed: c };
}

/** Its slab and railing on wall `w`, `hw` to each side of `a`, the floor at `y`, `deep` out. `roof`: how high its own roof is, if it has one: the posts carry it.
 *  Faces nobody sees are left out: behind a post, at a handrail's ends. `few`: for a block with very many, whose side plates go up to the handrail's height instead of having one. */
export function blockBalcony(w: Wall, a: number, hw: number, y: number, deep: number, plate: Color, look: BalconyLook, roof?: number, few = false) {
  const { at, m, f } = w, out = deep - 0.04, y0 = y + FOOT, y1 = y + TOP, h = y1 - y0, inside = plate.clone().multiplyScalar(0.8);
  w.block(a - hw, a + hw, y - SLAB_H, y, 0, deep, SLAB);
  /** a plate as the material draws it, `L` long, `t` along it */
  const skin = (L: number) => (t: number, up: number): FacadeVertex => (look.plates === 'boards' ? [t, up * h, L, -1, FacadeStyle.Boards, 3, h, look.seed]
    : [t, up * h, look.plates === 'ribs' ? RIB : L / Math.max(1, Math.round(L / PLATE)), h, FacadeStyle.Panels, 3, h, look.seed]);
  // (thin: one face out and one in)
  const front = skin(2 * hw), side = skin(out);
  m.quad(at(a - hw, y0, out), at(a + hw, y0, out), at(a + hw, y1, out), at(a - hw, y1, out), plate, w.n, front(0, 0), front(2 * hw, 0), front(2 * hw, 1), front(0, 1));
  m.quad(at(a - hw, y0, out - 0.02), at(a + hw, y0, out - 0.02), at(a + hw, y1, out - 0.02), at(a - hw, y1, out - 0.02), inside, [-w.n[0], 0, -w.n[2]]);
  const yt = few ? y + HAND : y1;
  for (const s of [-1, 1]) {
    const e = a + s * hw, n = f.N(s * w.tu, s * w.tv, 0);
    m.quad(at(e, y0, 0), at(e, y0, out), at(e, yt, out), at(e, yt, 0), plate, n, side(0, 0), side(out, 0), side(out, 1), side(0, 1));
    m.quad(at(e - s * 0.02, y0, 0), at(e - s * 0.02, y0, out), at(e - s * 0.02, yt, out), at(e - s * 0.02, yt, 0), inside, [-n[0], 0, -n[2]]);
    // the post in the corner, up to the handrail or on to the roof: its front and its outer side
    const p0 = e - s * POST, c = look.hand, top = roof ?? y + HAND - 0.02;
    w.rect(p0 - POST, p0 + POST, y, top, out + 0.012, c);
    m.quad(at(e, y, out + 0.012 - 2 * POST), at(e, y, out + 0.012), at(e, top, out + 0.012), at(e, top, out + 0.012 - 2 * POST), c, n);
    if (few) continue;
    const h0 = y + HAND - 0.045, h1 = y + HAND, a0 = e - 0.03, a1 = e + 0.03, far = e + s * 0.03, o = out - 0.03;
    m.quad(at(far, h0, 0), at(far, h0, o), at(far, h1, o), at(far, h1, 0), c, n);
    m.quad(at(a0, h1, 0), at(a1, h1, 0), at(a1, h1, o), at(a0, h1, o), c, [0, 1, 0]);
    m.quad(at(a0, h0, 0), at(a1, h0, 0), at(a1, h0, o), at(a0, h0, o), c, [0, -1, 0]);
  }
  w.block(a - hw - 0.03, a + hw + 0.03, y + HAND - 0.045, y + HAND, out - 0.03, out + 0.03, look.hand);
}

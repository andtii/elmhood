// The leaf of a garage door, the one way all of them are drawn: seen ones, made-up ones and those of hand-made houses. What it is
// made of are the joints and boards the building material draws anyway, so it is one flat piece, a handle and a strip of rubber.
import { Color } from 'three';
import { FacadeStyle } from './facade.ts';
import type { FacadeVertex } from './mesh-builder.ts';
import type { Wall } from './hand.ts';

/** Ribs across it (sheet metal, the most usual), upright boards (a tilting door of wood), or panels in rows. */
export type LeafKind = 'ribs' | 'boards' | 'panels';
/** What a home has where nobody said: of ten doors five, two and three. `c`: 0..1, steady for the house. */
export const leafKind = (c: number): LeafKind => (c < 0.5 ? 'ribs' : c < 0.7 ? 'boards' : 'panels');

/** Between two ribs, and about how large a panel is (m). */
const RIB = 0.26, PANEL = [0.62, 0.52] as const;
/** The material takes wider plates than 2.5 m for concrete: ribs run the whole width as one plate of so much, whatever the door's. */
const PLATE = 2;
const RUBBER = new Color('#1d1e20'), HANDLE = new Color('#3a3c3f'), PALE = new Color('#8d9094'), HANDLE_UP = 0.72;

/** A leaf from a0 to a1 and y0 to y1 on a wall, `out` before it. The handle is `HANDLE_UP` over its foot, and left out in one lower than 1.6 m. */
export function garageLeaf(w: Wall, a0: number, a1: number, y0: number, y1: number, out: number, colour: Color, kind: LeafKind = 'ribs', seed = 0.5) {
  const L = a1 - a0, h = y1 - y0, [pw, ph] = kind === 'panels' ? [L / Math.max(2, Math.round(L / PANEL[0])), h / Math.max(2, Math.round(h / PANEL[1]))] : [PLATE, h / Math.round(h / RIB)];
  const across = kind === 'ribs' ? PLATE / L : 1;
  // (whole ones from edge to edge)
  const fv = kind === 'boards' ? (a: number, y: number): FacadeVertex => [a - a0, y - y0, L, -1, FacadeStyle.Boards, 3, h, seed]
    : (a: number, y: number): FacadeVertex => [(a - a0) * across, y - y0, pw, ph, FacadeStyle.Panels, 3, h, seed];
  w.rect(a0, a1, y0, y1, out, colour, fv);
  w.rect(a0, a1, y0, y0 + 0.045, out + 0.012, RUBBER);
  if (h < 1.6) return;
  const mid = (a0 + a1) / 2, up = y0 + HANDLE_UP;
  w.rect(mid - 0.11, mid + 0.11, up, up + 0.035, out + 0.015, colour.r + colour.g + colour.b < 0.25 ? PALE : HANDLE);
}

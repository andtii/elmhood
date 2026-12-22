import type { Color } from 'three';
import { FacadeStyle } from '../facade.ts';
import type { FacadeVertex } from '../mesh-builder.ts';
import type { Wall } from '../hand.ts';

/** A wall of upright boards that stands by itself in the plane of `w`, seen from both sides: from a0 to a1, y0 to y1, `thick` metres inwards. */
export function boardWall(w: Wall, a0: number, a1: number, y0: number, y1: number, col: Color, seed = 0.5, thick = 0.06) {
    const fv = (a: number, y: number): FacadeVertex => [a - a0, y - y0, a1 - a0, -1, FacadeStyle.Boards, 3, y1 - y0, seed], at = w.at;
    w.rect(a0, a1, y0, y1, 0, col, fv);
    w.m.quad(at(a0, y0, -thick), at(a1, y0, -thick), at(a1, y1, -thick), at(a0, y1, -thick), col, [-w.n[0], -w.n[1], -w.n[2]], fv(a0, y0), fv(a1, y0), fv(a1, y1), fv(a0, y1));
    for (const [a, s] of [[a0, -1], [a1, 1]] as const) w.m.quad(at(a, y0, -thick), at(a, y0, 0), at(a, y1, 0), at(a, y1, -thick), col, w.f.N(s * w.tu, s * w.tv, 0));
}

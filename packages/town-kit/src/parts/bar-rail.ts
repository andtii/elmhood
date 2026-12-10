import type { Color } from 'three';
import type { Wall } from '../hand.ts';

/** A plain railing along wall w from a0 to a1, `out` in front: posts, balusters every `gap`, and a top rail. */
export function barRail(w: Wall, a0: number, a1: number, y: number, h: number, out: number, col: Color, gap = 0.12, post = 1.2) {
    w.block(a0, a1, y + h - 0.04, y + h, out - 0.03, out + 0.03, col);
    w.block(a0, a1, y + 0.08, y + 0.11, out - 0.015, out + 0.015, col);
    for (let a = a0; a <= a1 + 1e-6; a += gap) w.block(a - 0.008, a + 0.008, y + 0.08, y + h, out - 0.008, out + 0.008, col);
    for (let a = a0; a <= a1 + 1e-6; a += post) w.block(a - 0.025, a + 0.025, y, y + h, out - 0.025, out + 0.025, col);
}

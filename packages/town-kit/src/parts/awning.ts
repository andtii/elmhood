import type { Color } from 'three';
import type { Wall } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';

/** A sloping fabric awning over an opening on wall w: from the wall at yTop out to `depth`, dropping by `drop`, with a valance. */
export function awning(m: MeshBuilder, w: Wall, a: number, wd: number, yTop: number, colour: Color, depth = 1.2, drop = 0.5, valance = 0.25) {
    const P = (aa: number, o: number, yy: number) => w.at(aa, yy, o);
    const a0 = a - wd / 2, a1 = a + wd / 2, y1 = yTop - drop;
    m.quad(P(a0, 0.05, yTop), P(a1, 0.05, yTop), P(a1, depth, y1), P(a0, depth, y1), colour, w.n);
    m.quad(P(a1, 0.05, yTop), P(a0, 0.05, yTop), P(a0, depth, y1), P(a1, depth, y1), colour, [0, -1, 0]);
    w.block(a0, a1, y1 - valance, y1, depth - 0.04, depth, colour);
    for (const e of [a0, a1]) m.tri(P(e, 0.05, yTop), P(e, depth, y1), P(e, 0.05, y1), colour, w.n);
}

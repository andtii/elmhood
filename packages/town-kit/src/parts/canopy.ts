import type { Color } from 'three';
import type { Wall } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';

/** A corrugated metal canopy along wall w from a0 to a1 at height y, `depth` out, with a fascia. */
export function canopy(m: MeshBuilder, w: Wall, a0: number, a1: number, y: number, depth: number, colour: Color, rib: Color) {
    w.block(a0, a1, y, y + 0.08, 0, depth, colour);
    w.block(a0, a1, y - 0.12, y + 0.14, depth - 0.05, depth, colour);
    for (let a = a0 + 0.15; a < a1; a += 0.3) w.block(a - 0.03, a + 0.03, y + 0.08, y + 0.11, 0.05, depth - 0.05, rib);
}

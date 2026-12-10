import { Color } from 'three';
import { frameBox, type LocalFrame } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';

const WHITE = new Color('#ecebe6');

/** A white flagpole h high at (u, v) standing on y, without a flag. */
export function barePole(m: MeshBuilder, f: LocalFrame, u: number, v: number, y: number, h = 9) {
    frameBox(m, f, u - 0.05, u + 0.05, v - 0.05, v + 0.05, y - 0.2, y + h, WHITE);
    frameBox(m, f, u - 0.09, u + 0.09, v - 0.09, v + 0.09, y + h, y + h + 0.12, WHITE);
}

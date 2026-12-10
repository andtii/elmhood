import type { Color } from 'three';
import { frameBox, type LocalFrame } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';

/** A square chimney w wide at (u, v), from y0 up to y1, with a darker cap. */
export function chimney(m: MeshBuilder, f: LocalFrame, u: number, v: number, y0: number, y1: number, colour: Color, w = 0.8) {
    frameBox(m, f, u - w / 2, u + w / 2, v - w / 2, v + w / 2, y0, y1, colour);
    frameBox(m, f, u - w / 2 - 0.07, u + w / 2 + 0.07, v - w / 2 - 0.07, v + w / 2 + 0.07, y1, y1 + 0.1, colour.clone().multiplyScalar(0.7));
}

import { Color } from 'three';
import type { MeshBuilder } from '../mesh-builder.ts';
import type { LocalFrame } from '../hand.ts';
import { onSlope, type Slope } from './slope.ts';

/** A solar panel standing on its short side (m). */
export const PANEL = { w: 1.05, h: 1.75 };
/** And one that lies on its long side. */
export const LYING = { w: PANEL.h, h: PANEL.w };
const CELLS = new Color('#17233a'), JOINT = new Color('#8b939c'), EDGE = new Color('#9aa1a8');

/** A field of solar panels in the slope on `side`, `cols` beside each other and `rows` up it: its middle at u, its foot `d0` metres in from
 *  the wall as seen from above. One dark face a hand over the tiles with its edges, and a line at each joint. */
export function solarPanels(m: MeshBuilder, f: LocalFrame, r: Slope, u: number, side: -1 | 1, d0: number, cols: number, rows: number, { w, h } = PANEL) {
    const { at, n, k, cos } = onSlope(f, r, side), hw = (cols * w) / 2, up = h * cos, d1 = d0 + rows * up, top = 0.14, foot = 0.03, j = 0.018;
    m.quad(at(u - hw, d0, top), at(u + hw, d0, top), at(u + hw, d1, top), at(u - hw, d1, top), CELLS, n);
    m.quad(at(u - hw, d0, foot), at(u + hw, d0, foot), at(u + hw, d0, top), at(u - hw, d0, top), EDGE, f.N(0, side, -k));
    for (const s of [-1, 1]) m.quad(at(u + s * hw, d0, foot), at(u + s * hw, d1, foot), at(u + s * hw, d1, top), at(u + s * hw, d0, top), EDGE, f.N(s, 0, 0));
    const line = (a0: number, a1: number, e0: number, e1: number) => m.quad(at(u + a0, e0, top + 0.02), at(u + a1, e0, top + 0.02), at(u + a1, e1, top + 0.02), at(u + a0, e1, top + 0.02), JOINT, n);
    for (let i = 1; i < cols; i++) line(i * w - hw - j, i * w - hw + j, d0, d1);
    for (let i = 1; i < rows; i++) line(-hw, hw, d0 + i * up - j * cos, d0 + i * up + j * cos);
}

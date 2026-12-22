import { Color } from 'three';
import type { FacadeVertex, MeshBuilder } from '../mesh-builder.ts';
import type { LocalFrame } from '../hand.ts';
import { FacadeStyle } from '../facade.ts';
import { onSlope, type Slope } from './slope.ts';

export type RoofWindowOptions = { frame: Color; /** its width and its length up the slope (m) */ w?: number; long?: number; seed?: number };

const BLACK = new Color(0, 0, 0);

/** A roof window in the slope on `side` of a roof whose ridge runs along the frame's u: its middle at u, its foot `up` metres
 *  over the walls' tops. Two faces: the frame, and the glass on it. */
export function roofWindow(m: MeshBuilder, f: LocalFrame, r: Slope, u: number, side: -1 | 1, up: number, o: RoofWindowOptions) {
    const { at, n, k, cos } = onSlope(f, r, side), hw = (o.w ?? 0.8) / 2, d0 = up / k, d1 = d0 + (o.long ?? 1.2) * cos, e = 0.09, seed = o.seed ?? 0.4;
    const p = (a: number, d: number, lift: number) => at(u + a, d, lift);
    m.quad(p(-hw, d0, 0.06), p(hw, d0, 0.06), p(hw, d1, 0.06), p(-hw, d1, 0.06), o.frame, n);
    const g = (x: number, y: number): FacadeVertex => [x, y, 0, 0, FacadeStyle.Glass, 0, 0, seed];
    m.quad(p(-hw + e, d0 + e, 0.09), p(hw - e, d0 + e, 0.09), p(hw - e, d1 - e, 0.09), p(-hw + e, d1 - e, 0.09), BLACK, n, g(0, 0), g(1, 0), g(1, 1), g(0, 1));
}

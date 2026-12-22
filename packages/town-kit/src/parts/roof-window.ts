import { Color } from 'three';
import type { FacadeVertex, MeshBuilder } from '../mesh-builder.ts';
import type { LocalFrame } from '../hand.ts';
import { FacadeStyle } from '../facade.ts';

/** A pitched roof's slope: walls at v = ±W with their tops at `eave`, the ridge (v = 0) `h` higher. */
export type Slope = { W: number; h: number; eave: number };
export type RoofWindowOptions = { frame: Color; /** its width and its length up the slope (m) */ w?: number; long?: number; seed?: number };

const BLACK = new Color(0, 0, 0);

/** A roof window in the slope on `side` of a roof whose ridge runs along the frame's u: its middle at u, its foot `up` metres
 *  over the walls' tops. Two faces: the frame, and the glass on it. */
export function roofWindow(m: MeshBuilder, f: LocalFrame, r: Slope, u: number, side: -1 | 1, up: number, o: RoofWindowOptions) {
    const k = r.h / r.W, cos = 1 / Math.hypot(1, k), hw = (o.w ?? 0.8) / 2, d0 = up / k, d1 = d0 + (o.long ?? 1.2) * cos, e = 0.09, seed = o.seed ?? 0.4;
    const p = (a: number, d: number, lift: number) => f.P(u + a, side * (r.W - d), r.eave + d * k + lift), n = f.N(0, side * k, 1);
    m.quad(p(-hw, d0, 0.06), p(hw, d0, 0.06), p(hw, d1, 0.06), p(-hw, d1, 0.06), o.frame, n);
    const g = (x: number, y: number): FacadeVertex => [x, y, 0, 0, FacadeStyle.Glass, 0, 0, seed];
    m.quad(p(-hw + e, d0 + e, 0.09), p(hw - e, d0 + e, 0.09), p(hw - e, d1 - e, 0.09), p(-hw + e, d1 - e, 0.09), BLACK, n, g(0, 0), g(1, 0), g(1, 1), g(0, 1));
}

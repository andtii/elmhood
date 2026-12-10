import type { Color } from 'three';
import { FacadeStyle } from '../facade.ts';
import type { LocalFrame } from '../hand.ts';
import type { FacadeVertex, MeshBuilder, V3 } from '../mesh-builder.ts';

/** A wall face across the frame at u = const (a gable end): a convex polygon of (v, y) points, facing du; boarded, brick or rendered by `style`. */
export function endFace(m: MeshBuilder, f: LocalFrame, u: number, du: 1 | -1, pts: [number, number][], colour: Color, style: number = FacadeStyle.None) {
    const top = Math.max(...pts.map((p) => p[1]));
    const fv = ([v, y]: [number, number]): FacadeVertex => (style ? [v + 50, y, 100, -1, style, 3, top, 0.5] : [0, 0, 0, 0, 0, 0, 0, 0]);
    const P = ([v, y]: [number, number]): V3 => f.P(u, v, y);
    for (let i = 1; i + 1 < pts.length; i++) m.tri(P(pts[0]), P(pts[i]), P(pts[i + 1]), colour, f.N(du, 0, 0), fv(pts[0]), fv(pts[i]), fv(pts[i + 1]));
}

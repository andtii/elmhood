import type { Color } from 'three';
import type { LocalFrame } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';

/** A gutter hung on an eave that runs along u, on the roof's side `s` (-1 or 1): `ve` out from the ridge, its edge at `ye`. */
export function eaveGutter(m: MeshBuilder, f: LocalFrame, ua: number, ub: number, s: number, ve: number, ye: number, colour: Color) {
    const { P, N } = f, v0 = s * ve, v1 = s * (ve + 0.11), yt = ye - 0.02, yb = ye - 0.12;
    m.quad(P(ua, v1, yt), P(ub, v1, yt), P(ub, v1, yb), P(ua, v1, yb), colour, N(0, s, 0));
    m.quad(P(ua, v0, yb), P(ub, v0, yb), P(ub, v1, yb), P(ua, v1, yb), colour, N(0, 0, -1));
    m.quad(P(ua, v0, yt - 0.02), P(ub, v0, yt - 0.02), P(ub, v1, yt), P(ua, v1, yt), colour, N(0, 0, 1));
}

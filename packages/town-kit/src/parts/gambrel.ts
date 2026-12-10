import type { Color } from 'three';
import { frameBox, type LocalFrame } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';

export type GambrelOptions = {
    /** from u0 to u1 along the ridge */
    u0: number; u1: number;
    /** half width at the eave (W, height eave), at the knee (kneeW, height knee), and the ridge's height */
    W: number; eave: number; knee: number; kneeW: number; ridge: number;
    /** overhang at the eaves and past the ends, and the roof's thickness */
    over?: number; ends?: number; thick?: number;
    colour: Color; under: Color;
};

/** A gambrel (mansard-gabled) roof, ridge along u: steep from the eave to the knee, flatter to the ridge. */
export function gambrel(m: MeshBuilder, f: LocalFrame, o: GambrelOptions) {
    const over = o.over ?? 0.35, e = o.ends ?? 0.25, t = o.thick ?? 0.14;
    const k = (o.knee - o.eave) / (o.W - o.kneeW);
    const line: [number, number][] = [[o.W + over, o.eave - over * k * 0.5], [o.W, o.eave], [o.kneeW, o.knee], [0, o.ridge]];
    const ua = o.u0 - e, ub = o.u1 + e;
    for (const s of [-1, 1]) for (let i = 0; i + 1 < line.length; i++) {
        const [v0, y0] = line[i], [v1, y1] = line[i + 1];
        const n = f.N(0, s * (y1 - y0), v0 - v1);
        m.quad(f.P(ua, s * v0, y0), f.P(ub, s * v0, y0), f.P(ub, s * v1, y1), f.P(ua, s * v1, y1), o.colour, n);
        m.quad(f.P(ua, s * v0, y0 - t), f.P(ub, s * v0, y0 - t), f.P(ub, s * v1, y1 - t), f.P(ua, s * v1, y1 - t), o.under, [-n[0], -n[1], -n[2]]);
        for (const [u, d] of [[ua, -1], [ub, 1]] as const)
            m.quad(f.P(u, s * v0, y0 - t - 0.08), f.P(u, s * v1, y1 - t - 0.08), f.P(u, s * v1, y1 + 0.02), f.P(u, s * v0, y0 + 0.02), o.under, f.N(d, 0, 0));
        if (i === 0) m.quad(f.P(ua, s * v0, y0 - t), f.P(ub, s * v0, y0 - t), f.P(ub, s * v0, y0), f.P(ua, s * v0, y0), o.under, f.N(0, s, 0));
    }
    frameBox(m, f, ua, ub, -0.12, 0.12, o.ridge - 0.02, o.ridge + 0.06, o.colour.clone().multiplyScalar(0.8));
}

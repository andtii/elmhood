import type { Color } from 'three';
import { frameBox, type LocalFrame } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { eaveGutter } from './gutter.ts';
import { covering, roofCover } from './roof-cover.ts';

export type GambrelOptions = {
    /** from u0 to u1 along the ridge */
    u0: number; u1: number;
    /** half width at the eave (W, height eave), at the knee (kneeW, height knee), and the ridge's height */
    W: number; eave: number; knee: number; kneeW: number; ridge: number;
    /** overhang at the eaves and past the ends (one for both, or each its own: an end under 0.1 m has
     *  no boards, as where the roof runs into another), and the roof's thickness */
    over?: number; ends?: number | readonly [number, number]; thick?: number;
    /** its upper side lies so far over the corners given (m), clear of the walls' and the gables' tops there (0 left out) */
    skin?: number;
    /** the overhang's slope as a share of the lower slope's: 0.5 kicks out, 1 runs straight on */
    flare?: number;
    colour: Color; under: Color;
    /** the boards along the gables and the eaves (default: `under`) */
    edge?: Color;
    gutter?: Color | null;
    /** what the building material draws on the slopes: FacadeStyle.Tiles or .Sheet, and the building's seed; by its colour and slope when left out (roofCover) */
    cover?: { style: number; seed: number };
};

/** A gambrel (mansard-gabled) roof, ridge along u: steep from the eave to the knee, flatter to the ridge. */
export function gambrel(m: MeshBuilder, f: LocalFrame, o: GambrelOptions) {
    const over = o.over ?? 0.35, e = o.ends ?? 0.25, [ea, eb] = typeof e === 'number' ? [e, e] : e, t = o.thick ?? 0.14, skin = o.skin ?? 0;
    const flare = o.flare ?? 0.5, edge = o.edge ?? o.under;
    const k = (o.knee - o.eave) / (o.W - o.kneeW);
    const line: [number, number][] = [[o.W + over, o.eave - over * k * flare], [o.W, o.eave], [o.kneeW, o.knee], [0, o.ridge]];
    if (flare === 1) line.splice(1, 1);   // the eave is on the slope: no corner there
    const ua = o.u0 - ea, ub = o.u1 + eb;
    // how far up the slope each corner is, for the tiles
    const up = [0];
    for (let i = 0; i + 1 < line.length; i++) up.push(up[i] + Math.hypot(line[i][0] - line[i + 1][0], line[i + 1][1] - line[i][1]));
    const at = covering(o.cover?.style ?? roofCover(o.colour, (o.ridge - o.eave) / o.W), up[up.length - 1], o.cover?.seed), fv = (u: number, i: number) => at(u, up[i]);
    for (const s of [-1, 1]) {
        for (let i = 0; i + 1 < line.length; i++) {
            const [v0, y0] = line[i], [v1, y1] = line[i + 1];
            const n = f.N(0, s * (y1 - y0), v0 - v1);
            m.quad(f.P(ua, s * v0, y0 + skin), f.P(ub, s * v0, y0 + skin), f.P(ub, s * v1, y1 + skin), f.P(ua, s * v1, y1 + skin), o.colour, n, fv(ua, i), fv(ub, i), fv(ub, i + 1), fv(ua, i + 1));
            m.quad(f.P(ua, s * v0, y0 - t), f.P(ub, s * v0, y0 - t), f.P(ub, s * v1, y1 - t), f.P(ua, s * v1, y1 - t), o.under, [-n[0], -n[1], -n[2]]);
            for (const [u, d, out] of [[ua, -1, ea], [ub, 1, eb]] as const)
                if (out >= 0.1) m.quad(f.P(u, s * v0, y0 - t - 0.08), f.P(u, s * v1, y1 - t - 0.08), f.P(u, s * v1, y1 + skin + 0.02), f.P(u, s * v0, y0 + skin + 0.02), edge, f.N(d, 0, 0));
            if (i === 0) m.quad(f.P(ua, s * v0, y0 - t), f.P(ub, s * v0, y0 - t), f.P(ub, s * v0, y0 + skin), f.P(ua, s * v0, y0 + skin), edge, f.N(0, s, 0));
        }
        if (o.gutter) eaveGutter(m, f, ua, ub, s, line[0][0], line[0][1], o.gutter);
    }
    frameBox(m, f, ua, ub, -0.12, 0.12, o.ridge - 0.02, o.ridge + 0.06, o.colour.clone().multiplyScalar(0.8));
}

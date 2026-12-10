import type { Color } from 'three';
import { type LocalFrame, frameBox } from '../hand.ts';
import type { MeshBuilder, V3 } from '../mesh-builder.ts';

export type HipRoofOptions = {
    /** ridge along the frame's u from u0 to u1 (wall lines); walls at v = -W, +W */
    u0: number; u1: number; W: number;
    /** top surface heights at the wall lines and at the ridge */
    eave: number; ridge: number;
    over?: number; thick?: number;
    colour: Color; under: Color; fascia?: Color;
};

/** A roof hipped at both ends, with thickness, soffit and fascia; ridge along u. */
export function hipRoof(m: MeshBuilder, f: LocalFrame, o: HipRoofOptions) {
    const over = o.over ?? 0.5, t = o.thick ?? 0.16;
    const k = (o.ridge - o.eave) / o.W;
    const ve = o.W + over, ye = o.eave - over * k;
    const ua = o.u0 - over, ub = o.u1 + over;
    const r0 = Math.min(o.u0 + o.W, (o.u0 + o.u1) / 2), r1 = Math.max(o.u1 - o.W, (o.u0 + o.u1) / 2);
    const p = f.P;
    for (const dy of [0, -t]) {
        const top = dy === 0, col = top ? o.colour : o.under;
        const A = p(ua, -ve, ye + dy), B = p(ub, -ve, ye + dy), Cc = p(ub, ve, ye + dy), D = p(ua, ve, ye + dy);
        const R0 = p(r0, 0, o.ridge + dy), R1 = p(r1, 0, o.ridge + dy);
        const q = (a: V3, b: V3, c: V3, d: V3, n: V3) => (top ? m.quad(a, b, c, d, col, n) : m.quad(d, c, b, a, col, [-n[0], -n[1], -n[2]] as V3));
        const tr = (a: V3, b: V3, c: V3, n: V3) => (top ? m.tri(a, b, c, col, n) : m.tri(c, b, a, col, [-n[0], -n[1], -n[2]] as V3));
        q(A, B, R1, R0, f.N(0, -k, 1));
        q(Cc, D, R0, R1, f.N(0, k, 1));
        tr(D, A, R0, f.N(-k, 0, 1));
        tr(B, Cc, R1, f.N(k, 0, 1));
    }
    const fas = o.fascia ?? o.under;
    const ring: [V3, V3, V3][] = [
        [p(ua, -ve, ye), p(ub, -ve, ye), f.N(0, -1, 0)], [p(ub, -ve, ye), p(ub, ve, ye), f.N(1, 0, 0)],
        [p(ub, ve, ye), p(ua, ve, ye), f.N(0, 1, 0)], [p(ua, ve, ye), p(ua, -ve, ye), f.N(-1, 0, 0)],
    ];
    for (const [a, b, n] of ring) m.quad([a[0], a[1] - t - 0.08, a[2]], [b[0], b[1] - t - 0.08, b[2]], [b[0], b[1] + 0.02, b[2]], [a[0], a[1] + 0.02, a[2]], fas, n);
    frameBox(m, f, r0, r1, -0.1, 0.1, o.ridge - 0.02, o.ridge + 0.06, o.colour.clone().multiplyScalar(0.8));
}

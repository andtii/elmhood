import type { Color } from 'three';
import { type LocalFrame, frameBox } from '../hand.ts';
import type { FacadeVertex, MeshBuilder, V3 } from '../mesh-builder.ts';

export type HipRoofOptions = {
    /** ridge along the frame's u from u0 to u1 (wall lines); walls at v = -W, +W */
    u0: number; u1: number; W: number;
    /** top surface heights at the wall lines and at the ridge */
    eave: number; ridge: number;
    over?: number; thick?: number;
    colour: Color; under: Color; fascia?: Color;
    /** how far in from the wall the ridge ends at u0 and at u1 (as steep as the sides when left out; 0: a gable, whose wall is the caller's) */
    hips?: readonly [number | undefined, number | undefined];
    /** what the building material draws on it: FacadeStyle.Sheet or .Tiles (plain when left out) */
    cover?: number;
};

/** A roof hipped at both ends (or where `hips` says), with thickness, soffit and fascia; ridge along u. */
export function hipRoof(m: MeshBuilder, f: LocalFrame, o: HipRoofOptions) {
    const over = o.over ?? 0.5, t = o.thick ?? 0.16;
    const k = (o.ridge - o.eave) / o.W;
    const ve = o.W + over, ye = o.eave - over * k;
    const ua = o.u0 - over, ub = o.u1 + over;
    const [h0, h1] = o.hips ?? [], mid = (o.u0 + o.u1) / 2;
    const r0 = h0 === 0 ? ua : h0 ? o.u0 + h0 : Math.min(o.u0 + o.W, mid), r1 = h1 === 0 ? ub : h1 ? o.u1 - h1 : Math.max(o.u1 - o.W, mid);
    const k0 = h0 ? (o.ridge - o.eave) / h0 : k, k1 = h1 ? (o.ridge - o.eave) / h1 : k;
    const p = f.P;
    for (const dy of [0, -t]) {
        const top = dy === 0, col = top ? o.colour : o.under;
        const A = p(ua, -ve, ye + dy), B = p(ub, -ve, ye + dy), Cc = p(ub, ve, ye + dy), D = p(ua, ve, ye + dy);
        const R0 = p(r0, 0, o.ridge + dy), R1 = p(r1, 0, o.ridge + dy);
        // along each eave, and up each slope
        const cover = o.cover, run = Math.hypot(ve, o.ridge - ye), fv = (a: number, up: number): FacadeVertex => [a, up, run, 0, cover!, 0, 0, 0.5];
        const q = (a: V3, b: V3, c: V3, d: V3, n: V3) => (top ? cover ? m.quad(a, b, c, d, col, n, fv(ua, 0), fv(ub, 0), fv(r1, run), fv(r0, run)) : m.quad(a, b, c, d, col, n) : m.quad(d, c, b, a, col, [-n[0], -n[1], -n[2]] as V3));
        const tr = (a: V3, b: V3, c: V3, n: V3) => (top ? cover ? m.tri(a, b, c, col, n, fv(-ve, 0), fv(ve, 0), fv(0, run)) : m.tri(a, b, c, col, n) : m.tri(c, b, a, col, [-n[0], -n[1], -n[2]] as V3));
        q(A, B, R1, R0, f.N(0, -k, 1));
        q(D, Cc, R1, R0, f.N(0, k, 1));
        if (h0 !== 0) tr(D, A, R0, f.N(-k0, 0, 1));
        if (h1 !== 0) tr(B, Cc, R1, f.N(k1, 0, 1));
    }
    const fas = o.fascia ?? o.under;
    const ring: [V3, V3, V3][] = [[p(ua, -ve, ye), p(ub, -ve, ye), f.N(0, -1, 0)], [p(ub, ve, ye), p(ua, ve, ye), f.N(0, 1, 0)]];
    // along the eaves; at a gable up its slopes
    for (const [u, h, d] of [[ub, h1, 1], [ua, h0, -1]] as const) {
        const n = f.N(d, 0, 0);
        if (h === 0) ring.push([p(u, -ve, ye), p(u, 0, o.ridge), n], [p(u, 0, o.ridge), p(u, ve, ye), n]);
        else ring.push([p(u, -ve, ye), p(u, ve, ye), n]);
    }
    for (const [a, b, n] of ring) m.quad([a[0], a[1] - t - 0.08, a[2]], [b[0], b[1] - t - 0.08, b[2]], [b[0], b[1] + 0.02, b[2]], [a[0], a[1] + 0.02, a[2]], fas, n);
    frameBox(m, f, r0, r1, -0.1, 0.1, o.ridge - 0.02, o.ridge + 0.06, o.colour.clone().multiplyScalar(0.8));
}

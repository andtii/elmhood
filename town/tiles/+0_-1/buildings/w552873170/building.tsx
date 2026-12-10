// The pale apartment house by the car park at the end of Linnégatan. See refs.md.
import { gableRoof } from '@elmhood/town-kit';
import { EAVE, PITCH, backFront, longRoof } from '../../esplanaden.ts';
import { col, detail, gableEnd } from '../../kit.tsx';

const CREAM = col('#cdbf97'), WHITE = col('#e6e2d8');

export default detail('Linnégatan, the cream house', (h) => {
    for (const w of h.walls) backFront(h, w, [[0, CREAM]], w.len > 18.6 ? [w.len * 0.5] : [], WHITE);
    // along the south side, and over the wing to the north
    const r = longRoof(h, -9.8, 9.7, -2.5, 9.3, CREAM, CREAM, [-4, 5]);
    const W = (2.3 + 9.8) / 2, c = (2.3 - 9.8) / 2;
    const nf = h.f.sub(c, r.vc, -Math.PI / 2);
    gableRoof(h.m, nf, { u0: 0, u1: r.vc + 9.3, W, eave: EAVE + 0.14, ridge: EAVE + 0.14 + W * PITCH, over: 0.45, gableOver: [0, 0.25], thick: 0.16, colour: r.roof, under: r.trim, fascia: r.trim, steps: 0.9 });
    const g = r.vc + 9.3;
    h.m.tri(nf.P(g, -W, EAVE), nf.P(g, W, EAVE), nf.P(g, 0, EAVE + W * PITCH), CREAM, nf.N(1, 0, 0));
    gableEnd(h, 9.7, 1, r.vc, r.W, EAVE, r.ridge - 0.04, CREAM);
});

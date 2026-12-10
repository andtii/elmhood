// Norra Esplanaden 9: the ochre apartment house at the south end of the street. See refs.md.
import { gableRoof } from '@elmhood/town-kit';
import { backFront, gableFront, longRoof, streetFront, EAVE, PITCH } from '../../esplanaden.ts';
import { col, detail } from '../../kit.tsx';

const OCHRE = col('#b3966a'), WHITE = col('#e2ded4');

export default detail('Norra Esplanaden 9', (h) => {
    for (const w of h.walls) {
        if (w.nv < -0.9) streetFront(h, w, [[0, OCHRE]], [
            [1.8, 'wide'], [4.5, 'bay'], [6.1, 'pipe'], [7.7, 'wide'], [10.3, 'bay'], [12.3, 'french'], [13.5, 'pipe'],
            [14.8, 'french'], [16.8, 'bay'], [19.4, 'wide'], [21, 'pipe'], [22.6, 'bay'], [25.3, 'wide'],
        ]);
        else if (Math.abs(w.nu) > 0.9 && w.len > 8) gableFront(h, w, OCHRE, w.nu > 0 ? [10.2, 13.6] : [3.2, 8.2]);
        else backFront(h, w, [[0, OCHRE]], w.len > 12 ? [w.len * 0.42] : [], WHITE);
    }
    const u0 = Math.min(...h.ring.map((p) => p[0])), u1 = Math.max(...h.ring.map((p) => p[0]));
    const r = longRoof(h, u0, u1, -8.6, 3.2, OCHRE, OCHRE, [-8, 3]);
    // the wing behind: its ridge meets the long one's
    const c = (1.8 + u1) / 2, W = (u1 - 1.8) / 2;
    gableRoof(h.m, h.f.sub(c, r.vc, Math.PI / 2), { u0: 0, u1: 8.6 - r.vc, W, eave: EAVE + 0.14, ridge: EAVE + 0.14 + W * PITCH, over: 0.45, gableOver: [0, 0.25], thick: 0.16, colour: r.roof, under: r.trim, fascia: r.trim, steps: 0.9 });
    const f = h.f.sub(c, 8.6, Math.PI / 2);
    h.m.tri(f.P(0, -W, EAVE), f.P(0, W, EAVE), f.P(0, 0, EAVE + W * PITCH), OCHRE, f.N(1, 0, 0));
});

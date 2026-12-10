// Norra Esplanaden 7: the long apartment house painted pink to the south and yellow ochre to the
// north. See refs.md.
import { backFront, gableFront, longRoof, streetFront } from '../../esplanaden.ts';
import { col, detail } from '../../kit.tsx';

const PINK = col('#ad7b6c'), OCHRE = col('#b79d6c'), WHITE = col('#e2ded4');

export default detail('Norra Esplanaden 7', (h) => {
    for (const w of h.walls) {
        if (w.len < 3) { w.plain(0, w.len, h.low, 9.3, PINK); continue; }
        if (w.nv < -0.9) streetFront(h, w, [[0, PINK], [18.4, OCHRE]], [
            [1.9, 'wide'], [4.7, 'bay'], [6.3, 'pipe'], [8.2, 'wide'], [10.9, 'bay'], [13.3, 'french'], [16, 'window'], [18.4, 'pipe'],
            [20.2, 'french'], [22.6, 'window'], [25.1, 'bay'], [26.8, 'pipe'], [29.2, 'wide'],
        ]);
        else if (w.nv > 0.9) backFront(h, w, [[0, OCHRE], [w.len - 18.4, PINK]], [w.len * 0.25, w.len * 0.72], WHITE);
        else gableFront(h, w, w.nu > 0 ? PINK : OCHRE, w.nu > 0 ? [w.len - 2.2, w.len - 5.2] : [2.4, 5.4]);
    }
    const us = h.ring.map((p) => p[0]), vs = h.ring.map((p) => p[1]);
    longRoof(h, Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs), PINK, OCHRE, [-9, 0, 9]);
});

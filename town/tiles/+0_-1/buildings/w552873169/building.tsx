// Linnégatan's east side: the long apartment house with Niklas Trafikskola on the ground floor. See refs.md.
import { glaze } from '@elmhood/town-kit';
import { backFront, gableFront, longRoof } from '../../esplanaden.ts';
import { col, detail, seedAt, shopDoor } from '../../kit.tsx';

const SAND = col('#c7ab80'), WHITE = col('#e6e2d8'), BLACK = col('#2b2d30');

export default detail('Linnégatan, Niklas Trafikskola', (h) => {
    const us = h.ring.map((p) => p[0]), vs = h.ring.map((p) => p[1]);
    const school = h.near(138.1, 39.61);
    for (const w of h.walls) {
        if (w.len < 15) gableFront(h, w, SAND, w.nu > 0 ? [2.4, 5.4] : [w.len - 2.4, w.len - 5.4]);
        else if (w === school.w) {
            backFront(h, w, [[0, SAND]], [w.len * 0.2, w.len * 0.82], WHITE);
            const a = school.a, g = h.gnd(w, a, 0.8);
            // the driving school: a glazed front set in the render, its sign over it
            w.block(a - 3.2, a + 3.2, g - 0.4, g + 3.1, 0, 0.06, BLACK);
            const f = h.wall(w.uv(a - 3.2, 0.18), w.uv(a + 3.2, 0.18));
            shopDoor(h, f, 3.2, g + 2.45, BLACK, { floor: g + 0.06 });
            for (const x of [1.35, 5.05]) glaze(f, x, g + 0.55, 2.2, 1.9, { frame: WHITE, cols: 2, depth: 0.02, seed: seedAt(w, x, 1) });
            h.signs.on(f, 3.2, g + 2.55, 5.6, 0.5, 0.03, { text: 'Niklas Trafikskola', bg: '#f4f4f0', fg: '#1b4f9c', dot: '#d33a2c' });
        } else backFront(h, w, [[0, SAND]], [w.len * 0.5], WHITE);
    }
    longRoof(h, Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs), SAND, SAND, [-10, 0, 10]);
});

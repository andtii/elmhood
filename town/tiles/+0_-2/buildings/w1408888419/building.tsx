// The long workshop on Knutsgatan, with a loppis at its south end: pale brick below, sheet metal
// above, roller doors on the yard side. See refs.md.
import { bigDoor, flatRoof, frameBox, glaze } from '@elmhood/town-kit';
import { col, detail, spread, windows } from '../../kit.tsx';

const BRICK = col('#b7a27c'), METAL = col('#9fa8a3'), WHITE = col('#e9e7df'), FOOT = col('#88857f'), EDGE = col('#4a4f4e'), RED = col('#a63a2c'), GREY = col('#8b9092');
const MID = 3.4, TOP = 6.9;

export default detail('Loppis', (s) => {
    const { m, f, ring } = s;
    const shop = s.near(8.61, 390.37);
    const o = { frame: WHITE, cols: 3 };
    for (const w of s.outer) {
        w.plain(0, w.len, s.low, Math.max(s.low + 0.2, s.gnd(w, w.len / 2) + 0.2), FOOT);
        w.brick(0, w.len, Math.max(s.low + 0.2, s.gnd(w, w.len / 2) + 0.2), MID, BRICK);
        w.metal(0, w.len, MID, TOP, METAL);
        w.block(0, w.len, TOP - 0.3, TOP + 0.15, 0, 0.1, EDGE);
        w.block(0, w.len, MID - 0.06, MID + 0.06, 0, 0.06, EDGE);
        const yard = w.len > 30 && w.nu * shop.w.nu + w.nv * shop.w.nv < 0;
        const at = spread(Math.max(1, Math.round(w.len / 4.6)), 1, w.len - 1);
        at.forEach((a, i) => {
            windows(w, [a], 4.4, 2.4, 1.1, o);
            const g = s.gnd(w, a);
            if (w === shop.w && Math.abs(a - shop.a) < 8) return;
            if (yard && i % 3 === 1) bigDoor(w, a, g + 0.05, 3.2, Math.min(3, MID - g - 0.5), GREY);
            else windows(w, [a], Math.max(g + 1.1, 0.5), 2.4, 1.4, o);
        });
    }
    // the loppis: a red door between wide windows, its name over them
    const { w, a } = shop, y = s.gnd(w, a) + 0.08;
    w.door(a, y, 1.2, 2.2, { colour: RED, casing: WHITE, glazed: 0.6, crown: false });
    for (const x of [a - 2.6, a + 2.2]) if (x > 1.6 && x < w.len - 1.6) glaze(w, x, y + 0.5, 2.6, 1.6, { frame: WHITE, cols: 2 });
    w.block(a - 2.2, a + 2.2, y + 2.5, y + 2.62, 0, 1.0, RED);
    s.signs.on(w, a, y + 2.75, 3.4, 0.7, 0.06, { text: 'LOPPIS', fg: '#ffffff', bg: '#a63a2c', weight: '800' });
    flatRoof(m, f, ring, TOP, 0.02, 0.06, col('#55585a'), EDGE, EDGE);
    for (const [u, v] of [[-18, 1], [-6, -2], [8, 2], [17, -1]]) frameBox(m, f, u - 0.9, u + 0.9, v - 0.9, v + 0.9, TOP, TOP + 0.8, GREY);
});

// Danska vägen 5: the low shop building on the corner of Brogatan, with Färgland (paint) on the
// Brogatan side and Delta Data (electronics) facing its car park on Danska vägen. See refs.md.
import { Color } from 'three';
import { bigDoor, flatRoof, frameBox, plainWindow, shopfront, windowRow } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const WALL = new Color('#d8d6cf'), PLINTH = new Color('#7f7e7a'), DARK = new Color('#33373a'), ROOF = new Color('#5a5c5e'), TRIM = new Color('#8f9394'), YELLOW = new Color('#d8ab52');
const TOP = 3.6;

export default detail('Danska vägen 5', (s) => {
    const { m, f, walls, ring } = s;
    for (const w of walls) {
        w.plain(0, w.len, 0.1, TOP, WALL);
        w.plain(0, w.len, s.low, 0.1, PLINTH);
        w.block(0, w.len, TOP - 0.3, TOP + 0.12, 0, 0.08, TRIM);
    }
    flatRoof(m, f, ring, TOP - 0.06, -0.03, 0.14, ROOF, WALL, WALL);
    const shop = (x: number, z: number, half: number, band: string, fg: string, text: string) => {
        const { w, a } = s.near(x, z);
        const a0 = Math.max(0.3, a - half), a1 = Math.min(w.len - 0.3, a + half);
        shopfront(m, w, a0, a1, { y0: 0.02, glassTop: 2.5, band0: 2.65, band1: 3.4, frame: DARK, band: new Color(band), panel: PLINTH, bay: 2.3, doors: [a], bandOut: 0.3 });
        s.signs.add(w.at(Math.max(a0, a - 2.6), 2.7, 0.33), w.at(Math.min(a1, a + 2.6), 2.7, 0.33), 0.64, { fg, weight: '800', text });
        return w;
    };
    const east = shop(417.27, -531, 9, '#e9e7e0', '#c22f2a', 'FÄRGLAND');
    const south = shop(415.29, -501.07, 7.5, '#1e4f8f', '#ffffff', 'DELTA DATA');
    const fa = s.near(417.27, -531).a;
    windowRow(east, 4, 1.0, 1.8, 1.2, plainWindow(DARK, 2), fa > east.len / 2 ? 0.8 : fa + 9.6, fa > east.len / 2 ? fa - 9.6 : east.len - 0.8);
    // workshops and stores on the other sides
    for (const w of walls) {
        if (w === east || w === south || w.len < 8) continue;
        const n = Math.floor(w.len / 5.5);
        for (let i = 0; i < n; i++) {
            const a = (w.len * (i + 0.5)) / n;
            if (i % 3 === 1) bigDoor(w, a, s.gnd(w, a) + 0.02, 2.8, 2.5, YELLOW); else w.window(a, 1.3, 2.0, 0.9, plainWindow(DARK, 2));
        }
    }
    frameBox(m, f, -8, -6, -5, -3.5, TOP, TOP + 0.9, TRIM);
    frameBox(m, f, 2, 2.8, -9, -8.2, TOP, TOP + 0.6, TRIM);
    for (const w of walls) w.done();
});

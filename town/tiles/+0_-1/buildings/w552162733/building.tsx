// Linnégatan 2: a long, narrow house of flats along the street, its yard to the west. See refs.md.
import { backFront, longRoof } from '../../esplanaden.ts';
import { col, detail } from '../../kit.tsx';

const LIGHT = col('#ddd6c6'), RAIL = col('#8a9a8c');

export default detail('Linnégatan 2', (h) => {
    // street doors on the east side, balconies to the yard on the west one, which is in two parts
    for (const w of h.walls) backFront(h, w, [[0, LIGHT]], w.len > 40 ? [w.len * 0.25, w.len * 0.75] : [], RAIL, w.len < 40);
    longRoof(h, -20.9, 20.9, -4.1, 4.1, LIGHT, LIGHT, [-12, 0, 12]);
});

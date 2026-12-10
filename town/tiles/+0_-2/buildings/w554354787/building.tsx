// Södra Esplanaden 11: the southern of the yellow brick tower blocks: brick walls with three
// columns of square windows, glazed corner balconies on the sides, a concrete foot. See refs.md.
import { balcony, flatRoof, frameBox, glaze, stoop } from '@elmhood/town-kit';
import { col, detail, windows } from '../../kit.tsx';

const BRICK = col('#b89d74'), CONCRETE = col('#8f918f'), FRAME = col('#e9e8e3'), BAND = col('#4a4d4f'), SLAB = col('#c3c6c5'), RAIL = col('#a9b7b9'), DOOR = col('#5c4632'), DARK = col('#26292b');
const FIRST = 0.9, STOREY = 2.85, N = 6, TOP = 18.5;

export default detail('Södra Esplanaden 11', (s) => {
    const { m, f, ring } = s;
    for (const w of s.outer) {
        w.plain(0, w.len, s.low, FIRST - 0.1, CONCRETE);
        w.brick(0, w.len, FIRST - 0.1, TOP, BRICK);
        w.block(0, w.len, TOP - 0.1, TOP + 0.3, 0, 0.08, BAND);
        w.block(0, w.len, FIRST - 0.16, FIRST - 0.06, 0, 0.03, CONCRETE);
    }
    const floors = Array.from({ length: N }, (_, i) => FIRST + i * STOREY);
    // the brick faces: three square windows a floor, cellar slits in the foot
    for (const w of [...s.facing(0, 1), ...s.facing(0, -1)]) {
        for (const y of floors) windows(w, [9.9, 13.7, 17.4], y + 0.95, 1.45, 1.4, { frame: FRAME, sill: SLAB, fw: 0.11, cols: 2 });
        for (const y of floors) windows(w, [4.4], y + 1.25, 0.75, 0.9, { frame: FRAME, sill: SLAB, fw: 0.11, cols: 2 });
        windows(w, [5, 9.9, 13.7, 17.4], 0.2, 1.5, 0.32, { frame: DARK, cols: 3, depth: 0.06 });
    }
    // the sides: a stack of glazed balconies at each corner
    for (const w of [...s.facing(1, 0), ...s.facing(-1, 0)]) {
        const mid = w.len / 2;
        for (const a of [2.9, w.len - 2.9]) for (const y of floors) {
            balcony(w, a, 4.6, y, { slab: SLAB, rail: RAIL, glass: 1.35, depth: 1.6 });
            glaze(w, a, y + 0.1, 2.6, 2.15, { frame: FRAME, cols: 3 });
        }
        for (const y of floors) if (w.nu < 0 || y > FIRST + 1) windows(w, [mid - 1.2, mid + 1.2], y + 0.95, 1.3, 1.4, { frame: FRAME, sill: SLAB, fw: 0.11, cols: 2 });
    }
    // the entrance, towards the car park on the east side
    const e = s.facing(1, 0)[0], a = e.len / 2;
    e.door(a, FIRST - 0.08, 1.8, 2.2, { colour: DOOR, casing: CONCRETE, double: true, glazed: 0.75, crown: false });
    e.block(a - 1.7, a + 1.7, FIRST + 2.35, FIRST + 2.5, 0, 1.6, BAND);
    stoop(s, e, a, FIRST - 0.08, 2.6);
    s.signs.on(e, a, FIRST + 2.6, 0.7, 0.4, 0.06, { text: '11', fg: '#26292b' });
    flatRoof(m, f, ring, TOP - 0.02, 0.05, 0.1, col('#5a5c5d'), CONCRETE, BAND);
    frameBox(m, f, -3, 3, -2.2, 2.2, TOP, TOP + 2.3, BAND);
    for (const [u, v] of [[-7, 3], [6, -4], [7.5, 4]]) frameBox(m, f, u, u + 0.6, v, v + 0.6, TOP, TOP + 0.9, CONCRETE);
});

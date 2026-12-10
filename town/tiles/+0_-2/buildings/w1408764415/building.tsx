// Södra Esplanaden 26, with Prästbackens Antikhandel: two storeys of red brick with yellow panels
// framed in white, under a black hipped sheet-metal roof. See refs.md.
import { awning, downpipe, flatRoof, frameBox, glaze, mansard } from '@elmhood/town-kit';
import { col, detail, spread, stoop, windows } from '../../kit.tsx';

const BRICK = col('#86503f'), YELLOW = col('#dcca92'), WHITE = col('#efede4'), ROOF = col('#222528'), FOOT = col('#85827c'), DOOR = col('#3d2d22'), GREEN = col('#3f5a48');
const FL = 0.2, UP = 3.1, EAVE = 6.1, TOP = 7.4;

export default detail('Södra Esplanaden 26', (s) => {
    const { m, f, ring } = s;
    const o = { frame: WHITE, sill: WHITE, cols: 2 };
    const shop = s.near(77.8, 374.23);
    for (const w of s.outer) {
        w.plain(0, w.len, s.low, FL, FOOT);
        // yellow panels: nearly the whole of the side to the street, two on the long south side
        const panels: [number, number][] = w.nu > 0.9 && w.len > 9 ? [[0.4, w.len - 0.5]]
            : w === shop.w ? [[2.2, 7.4], [9.2, 14.6]] : w.len > 12 ? [[3, 8.4], [10.6, 16]] : [];
        let from = 0;
        for (const [a0, a1] of panels) {
            w.brick(from, a0, FL, EAVE, BRICK);
            w.plain(a0, a1, FL, EAVE, YELLOW);
            for (const y of [EAVE - 0.4, FL]) w.block(a0, a1, y, y + 0.22, 0, 0.06, WHITE);
            for (const a of [a0, a1 - 0.22]) w.block(a, a + 0.22, FL, EAVE - 0.2, 0, 0.06, WHITE);
            const wide = a1 - a0 > 7;
            for (const y of [FL, UP]) {
                if (w === shop.w && y === FL && a0 > 8) continue;
                if (wide) windows(w, spread(4, a0 + 0.4, a1 - 0.4), y + 0.85, 1.2, 1.4, o);
                else glaze(w, (a0 + a1) / 2, y + 0.85, 3.6, 1.35, { frame: WHITE, sill: WHITE, cols: 3, bar: 0.12 });
            }
            from = a1;
        }
        w.brick(from, w.len, FL, EAVE, BRICK);
        if (!panels.length && w.len > 3) for (const y of [FL, UP]) windows(w, spread(Math.max(1, Math.round(w.len / 3.4)), 0.4, w.len - 0.4), y + 0.85, 1.15, 1.35, o);
    }
    // the antique shop's door and windows, in the panel nearest the street
    const { w, a } = shop;
    w.door(a, FL, 1.0, 2.15, { colour: GREEN, casing: WHITE, glazed: 0.55, crown: false, casingW: 0.1 });
    stoop(s, w, a, FL);
    for (const x of [a - 1.45, a + 1.75]) glaze(w, x, FL + 0.6, 1.4, 1.55, { frame: WHITE, sill: WHITE });
    awning(m, w, a + 0.1, 4.9, FL + 2.75, GREEN, 0.9, 0.4, 0.2);
    s.signs.on(w, 11.9, FL + 2.8, 4.2, 0.36, 0.06, { text: 'Prästbackens Antikhandel', fg: '#3a2c1e', font: 'Georgia, serif' });
    // the flats' door, on the north side
    const n = s.facing(0, -1)[0], d = n.len / 2;
    n.door(d, FL, 1.1, 2.15, { colour: DOOR, casing: WHITE, glazed: 0.6, crown: false });
    n.block(d - 1, d + 1, FL + 2.4, FL + 2.52, 0, 1.1, ROOF);
    stoop(s, n, d, FL);
    // the roof: low sloping sheet metal with a flat top, the plant and aerial on it
    flatRoof(m, f, ring, EAVE, 0.45, 0.08, ROOF, WHITE, ROOF);
    const top = mansard(m, f, ring, 1.9, EAVE + 0.1, TOP, ROOF);
    flatRoof(m, f, top, TOP - 0.03, 0.02, 0.06, ROOF, ROOF, ROOF);
    frameBox(m, f, -5, -3.2, 0.5, 2, TOP, TOP + 1.2, BRICK.clone().multiplyScalar(0.5));
    frameBox(m, f, -5.1, -3.1, 0.4, 2.1, TOP + 1.2, TOP + 1.3, ROOF);
    frameBox(m, f, -2.3, -2.24, 1, 1.06, TOP, TOP + 2.6, WHITE);
    frameBox(m, f, -2.9, -1.6, 1, 1.05, TOP + 2.3, TOP + 2.35, WHITE);
    for (const c of s.facing(1, 0)) if (c.len > 9) downpipe(c, 0.15, FL, EAVE, ROOF);
});

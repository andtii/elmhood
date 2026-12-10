// Södra Esplanaden 22: three storeys of ochre render under red tiled roofs, along Storgatan with a
// wing at each end; offices (Crowe) on the ground floor at the corner of the esplanade. See refs.md.
import { balcony, chimney, downpipe, flatRoof, glaze, stoop } from '@elmhood/town-kit';
import { col, detail, gableOver, spread, windows } from '../../kit.tsx';

const OCHRE = col('#d3b985'), STONE = col('#6f6a63'), WHITE = col('#efece3'), TILE = col('#8a4a39'), SLAB = col('#b9b4a8'), RAIL = col('#e3ded0'), DARK = col('#2b2d30'), DOOR = col('#5a4130');
const FL = 0.15, STOREY = 2.85, EAVE = FL + 3 * STOREY + 0.2;

export default detail('Södra Esplanaden 22', (s) => {
    const { m, f, ring } = s;
    const o = { frame: WHITE, sill: WHITE, cols: 2, fw: 0.09 };
    const crowe = s.near(143.54, 271.74), front = crowe.w;
    const shop0 = crowe.a - 8, shop1 = Math.min(front.len - 0.5, crowe.a + 6);
    const stairs = [front.len * 0.16, front.len * 0.46];
    for (const w of s.outer) {
        w.plain(0, w.len, s.low, FL, STONE);
        if (w === front) { w.plain(0, shop0, FL, FL + STOREY, OCHRE); w.plain(shop0, shop1, FL, FL + STOREY, STONE); w.plain(shop1, w.len, FL, FL + STOREY, OCHRE); w.plain(0, w.len, FL + STOREY, EAVE, OCHRE); }
        else w.plain(0, w.len, FL, EAVE, OCHRE);
        w.block(0, w.len, FL + STOREY - 0.12, FL + STOREY + 0.06, 0, 0.05, WHITE);
        w.block(0, w.len, EAVE - 0.3, EAVE, 0, 0.12, WHITE);
        if (w.len < 3) continue;
        const at = spread(Math.max(1, Math.round(w.len / 3.1)), 0.5, w.len - 0.5);
        for (let k = 0; k < 3; k++) {
            const y = FL + k * STOREY;
            at.forEach((a, i) => {
                if (w === front && stairs.some((t) => Math.abs(t - a) < 1.7)) return;
                if (w === front && k === 0 && a > shop0 - 0.6 && a < shop1 + 0.6) return;
                // balconies towards the courtyard and, every fourth window, over the street
                const yard = w.nv < -0.9 && w.len > 20;
                if (k > 0 && (yard ? i % 2 === 0 : w === front && i % 4 === 3)) {
                    glaze(w, a, y + 0.05, 1.9, 2.15, { frame: WHITE, cols: 2 });
                    balcony(w, a, 3, y, { slab: SLAB, rail: RAIL, depth: 1.3 });
                } else windows(w, [a], y + 0.85, 1.45, 1.35, o);
            });
        }
    }
    // the stairwells: a door under a canopy, narrow windows above
    for (const a of stairs) {
        front.door(a, FL, 1.3, 2.2, { colour: DOOR, casing: WHITE, glazed: 0.7, crown: false });
        front.block(a - 1.1, a + 1.1, FL + 2.35, FL + 2.48, 0, 1.0, SLAB);
        stoop(s, front, a, FL, 2);
        windows(front, [a], FL + STOREY + 0.3, 1.0, 1.6, { frame: WHITE, rows: 2 });
        windows(front, [a], FL + 2 * STOREY + 0.3, 1.0, 1.6, { frame: WHITE, rows: 2 });
    }
    // the offices at the corner: dark stone, large panes, the name over the door
    const d = crowe.a;
    front.door(d, FL, 1.3, 2.3, { colour: DARK, casing: DARK, glazed: 0.85, crown: false, casingW: 0.06 });
    stoop(s, front, d, FL, 2);
    for (const [a0, a1] of [[shop0 + 0.4, d - 1], [d + 1, shop1 - 0.4]]) glaze(front, (a0 + a1) / 2, FL + 0.5, a1 - a0, 1.85, { frame: DARK, cols: Math.max(1, Math.round((a1 - a0) / 1.7)) });
    s.signs.on(front, d - 3.6, FL + 2.38, 2.2, 0.5, 0.05, { text: 'Crowe', fg: '#f2b233', bg: '#1b2a49' });
    // roofs: along Storgatan, and over the wings to the north
    flatRoof(m, f, ring, EAVE - 0.02, 0.3, 0.06, TILE, WHITE, WHITE);
    const look = { roof: TILE, wall: OCHRE, trim: WHITE, gutter: WHITE, over: 0.5, gableOver: 0.35 };
    gableOver(s, [-25.4, 25.4, -4.5, 9.6], 'u', EAVE, 3.3, look);
    gableOver(s, [-25.4, -12.6, -9.85, 2.5], 'v', EAVE, 3.2, look, [true, false]);
    gableOver(s, [13.4, 25.4, -9.9, 2.5], 'v', EAVE, 3.1, look, [true, false]);
    for (const u of [-17, -2, 16]) chimney(s.m, s.f, u, 2.5, EAVE + 2.6, EAVE + 4.3, col('#7b4c3b'), 1);
    for (const a of [0.2, front.len - 0.2]) downpipe(front, a, 0, EAVE, WHITE);
});

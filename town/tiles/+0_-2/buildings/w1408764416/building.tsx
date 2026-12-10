// Sofia Lägenhetshotell, Södra Esplanaden 19: two white storeys and a loft under a dark tiled roof,
// roof windows, small patios on the garden side. See refs.md.
import { FacadeStyle, glaze, stoop } from '@elmhood/town-kit';
import { col, detail, gableOver, proud, spread, windows } from '../../kit.tsx';

const WHITE = col('#e6e3da'), TRIM = col('#3b3e41'), ROOF = col('#3a3c3f'), FOOT = col('#77746f'), DOOR = col('#4a3424'), STONE = col('#9a968e'), WOOD = col('#8a6a4a');
const FL = 0.3, UP = 3.1, EAVE = 5.8, H = 3.6;

export default detail('Sofia Lägenhetshotell', (s) => {
    const { m, f } = s;
    const o = { frame: TRIM, sill: STONE, cols: 2 };
    const street = s.facing(0, 1)[0], garden = s.facing(0, -1)[0];
    const at = s.near(108.01, 437.6).a;
    for (const w of s.outer) {
        w.plain(0, w.len, s.low, FL, FOOT);
        w.plain(0, w.len, FL, EAVE, WHITE);
        const n = w.len > 12 ? 5 : 3;
        for (const y of [FL, UP]) for (const a of spread(n, 0.6, w.len - 0.6)) {
            if (w === street && y === FL && Math.abs(a - at) < 1.8) continue;
            if (w === garden && y === FL) {
                // a glass door out to a patio between low wooden screens
                glaze(w, a, FL, 1.9, 2.1, { frame: TRIM, cols: 2 });
                w.block(a - 1.2, a + 1.2, s.low, FL - 0.02, 0, 2.2, STONE);
                w.block(a + 1.35, a + 1.42, s.low, FL + 1.6, 0, 2.0, WOOD);
            } else windows(w, [a], y + 0.8, 1.3, 1.35, o);
        }
    }
    for (const w of [...s.facing(1, 0), ...s.facing(-1, 0)]) {
        w.tri([0, EAVE], [w.len, EAVE], [w.len / 2, EAVE + H], WHITE, 0.02);
        for (const d of [-1.4, 1.4]) proud(w, w.len / 2 + d, EAVE + 0.5, 1.2, 1.3, TRIM);
    }
    gableOver(s, [-7.9, 7.9, -5.4, 5.4], 'u', EAVE, H, { roof: ROOF, wall: WHITE, trim: TRIM, gutter: TRIM, over: 0.45, gableOver: 0.3 });
    // roof windows over the lofts
    const k = H / 5.4;
    for (const u of spread(4, -7, 7)) for (const side of [-1, 1]) {
        const p = (du: number, d: number, up: number) => f.P(u + du, side * (5.4 - d), EAVE + d * k + up);
        m.quad(p(-0.55, 1.5, 0.06), p(0.55, 1.5, 0.06), p(0.55, 2.9, 0.06), p(-0.55, 2.9, 0.06), TRIM, f.N(0, side * k, 1));
        m.quad(p(-0.45, 1.6, 0.09), p(0.45, 1.6, 0.09), p(0.45, 2.8, 0.09), p(-0.45, 2.8, 0.09), col('#000000'), f.N(0, side * k, 1),
            [0, 0, 0, 0, FacadeStyle.Glass, 0, 0, 0.4], [1, 0, 0, 0, FacadeStyle.Glass, 0, 0, 0.4], [1, 1, 0, 0, FacadeStyle.Glass, 0, 0, 0.4], [0, 1, 0, 0, FacadeStyle.Glass, 0, 0, 0.4]);
    }
    street.door(at, FL, 1.2, 2.2, { colour: DOOR, casing: TRIM, glazed: 0.7, crown: false });
    for (const x of [at - 1.05, at + 1.05]) glaze(street, x, FL + 0.1, 0.5, 2.1, { frame: TRIM });
    street.block(at - 1.6, at + 1.6, FL + 2.4, FL + 2.8, 0, 1.4, STONE);
    stoop(s, street, at, FL, 2.6);
    s.signs.on(street, at, FL + 2.44, 3.1, 0.32, 1.42, { text: 'Sofia Lägenhetshotell', fg: '#3b3e41', font: 'Georgia, serif' });
});

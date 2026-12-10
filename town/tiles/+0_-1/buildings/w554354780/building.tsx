// The yellow house on Hallandsvägen: two storeys and an attic, a dark hipped roof with brick
// chimneys, a wide attic front over the middle of the long sides. See refs.md.
import { dormer, downpipe, hipRoof } from '@elmhood/town-kit';
import { STONE, chimney, col, detail, flatWindow, seedAt, spread, stoop } from '../../kit.tsx';

const YELLOW = col('#dfcf8c'), WHITE = col('#efece0'), SILL = col('#cfc6a8'), TILE = col('#453a36'), BRICK = col('#8d4f3f'), DOOR = col('#6b4a34');
const EAVE = 6.3, RIDGE = 10.2, W = 7.4, L = 14.3;

export default detail('Hallandsvägen, the yellow house', (h) => {
    const trim = { frame: WHITE, stone: SILL };
    for (const w of h.walls) {
        w.plain(0, w.len, h.low, 0.35, STONE);
        w.plain(0, w.len, 0.35, EAVE, YELLOW);
        w.block(0, w.len, EAVE - 0.25, EAVE, 0, 0.12, WHITE);
        const long = w.len > 20, doors = long && w.nv < 0 ? [w.len * 0.25, w.len * 0.75] : [];
        for (const a of spread(0.7, w.len - 0.7, long ? 2.75 : 3.3)) for (const y of [1.2, 4.1]) if (y > 3 || !doors.some((d) => Math.abs(d - a) < 1.3)) flatWindow(w, a, y, 1.35, 1.4, trim);
        for (const d of doors) {
            const y = Math.max(0.4, h.gnd(w, d, 1) + 0.2);
            w.door(d, y, 1.2, 2.1, { colour: DOOR, casing: WHITE, glazed: 0.5, crown: false });
            stoop(h, w, d, y, 2);
            w.block(d - 1, d + 1, y + 2.4, y + 2.55, 0, 0.9, TILE);
        }
        for (const a of [0.3, w.len - 0.3]) downpipe(w, a, h.gnd(w, a) + 0.1, EAVE - 0.2, WHITE);
    }
    const main = { u0: -L, u1: L, W, eave: EAVE + 0.1, ridge: RIDGE, over: 0.55, thick: 0.16, colour: TILE, under: WHITE };
    hipRoof(h.m, h.f, main);
    for (const side of [-1, 1] as const) {
        const d = dormer(h.m, h.f, main as Parameters<typeof dormer>[2], { u: 0, side, halfWidth: 4.4, eave: EAVE + 2.0, ridge: RIDGE - 0.15, colour: TILE, under: WHITE, wall: YELLOW, inset: 0.15 });
        for (const a of [1.6, 4.4, 7.2]) d.window(a, EAVE + 0.65, 1.3, 1.15, { casing: WHITE, sash: WHITE, casingW: 0.08, sashes: 2, transom: null, crown: false, seed: seedAt(d, a, 6) });
        d.done();
    }
    for (const u of [-7, 2, 7.5]) chimney(h, u, 0.4, RIDGE - 0.6, RIDGE + 1.1, BRICK, 0.6, 0.45);
});

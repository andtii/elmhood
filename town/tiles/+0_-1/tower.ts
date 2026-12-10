// The two tower blocks at Södra Esplanaden 7 and 9: seven storeys of yellow-brown brick, the west
// front white between two stacks of glazed balconies, a set-back top floor.
import { balcony, flatRoof, frameBox, glaze, type CladWall } from '@elmhood/town-kit';
import { type House, type UV, col, flatWindow, seedAt, spread } from './kit.tsx';

const BRICK = col('#a78756'), WHITE = col('#dfe1df'), PANEL = col('#93a1aa'), FRAME = col('#eceeee'), BASE = col('#a3a5a4'), DARK = col('#3b3f42'), ROOF = col('#55575a'), SILL = col('#cfcdc6');
const N = 7, S = 2.64, TOP = 18.5;

export function tower(h: House, number: string) {
    for (const w of h.walls) {
        const west = w.nu < -0.9;
        if (w.len < 4) { if (w.len > 2.5 && w.nu < 0.5) loggias(h, w); else sideOf(h, w); }
        else if (west) front(h, w, number);
        else brick(h, w, w.nu > 0.9);
    }
    flatRoof(h.m, h.f, h.ring, TOP, 0.06, 0.4, ROOF, WHITE, WHITE);
    const top: UV[] = [[-6, -2.6], [4, -2.6], [4, 2.6], [-6, 2.6]];
    for (const w of h.round(top)) { w.panels(0, w.len, TOP, TOP + 2.7, WHITE); if (w.len > 6) glaze(w, w.len / 2, TOP + 1, 5, 1.1, { frame: FRAME, cols: 4, seed: 0.4 }); }
    flatRoof(h.m, h.f, top, TOP + 2.7, 0.15, 0.25, ROOF, WHITE, WHITE);
    frameBox(h.m, h.f, 1, 1.08, 0, 0.08, TOP + 2.7, TOP + 6, DARK);
}

/** A stack of glazed balconies on the short walls towards the west: panels below, sliding glass above. */
function loggias(h: House, w: CladWall) {
    w.plain(0, w.len, h.low, S, BASE);
    for (let k = 1; k < N; k++) {
        const y = k * S;
        w.panels(0, w.len, y, y + S, PANEL, w.len / 3, 1.05);
        w.block(0, w.len, y - 0.1, y + 0.08, 0, 0.05, WHITE);
        glaze(w, w.len / 2, y + 1.08, w.len - 0.2, 1.42, { frame: FRAME, cols: 3, depth: 0.06, fw: 0.05, seed: seedAt(w, 1, y) });
    }
}

function sideOf(h: House, w: CladWall) {
    w.brick(0, w.len, h.low, TOP, BRICK);
}

/** The white front between the balconies: ribbons of windows, the door under a canopy. */
function front(h: House, w: CladWall, number: string) {
    w.plain(0, w.len, h.low, S, BASE);
    w.panels(0, w.len, S, TOP, WHITE, 1.35, 1.32);
    for (let k = 1; k < N; k++) for (const a of [w.len * 0.28, w.len * 0.74]) glaze(w, a, k * S + 0.85, 2.9, 1.35, { frame: FRAME, reveal: SILL, cols: 4, depth: 0.08, seed: seedAt(w, a, k) });
    for (const a of [0.25, w.len - 0.25]) w.block(a - 0.06, a + 0.06, 0, TOP, 0, 0.1, SILL);
    const a = w.len * 0.5, g = h.gnd(w, a, 1) + 0.1;
    w.door(a, g, 1.8, 2.2, { colour: DARK, casing: FRAME, casingW: 0.08, double: true, glazed: 0.85, crown: false });
    w.block(a - 1.6, a + 1.6, g - 0.8, g, -0.1, 1.2, SILL);
    w.block(a - 1.8, a + 1.8, g + 2.5, g + 2.68, 0, 1.6, DARK);
    h.signs.on(w, a + 1.5, g + 1.7, 0.5, 0.5, 0.03, { text: number, bg: '#26408a', fg: '#ffffff' });
}

/** Brick with rows of plain windows; on the east side balconies in the middle. */
function brick(h: House, w: CladWall, east: boolean) {
    w.plain(0, w.len, h.low, 0.1, BASE);
    w.brick(0, w.len, 0.1, TOP, BRICK);
    for (const [i, a] of spread(1, w.len - 1, east ? 3.1 : 3.6).entries()) for (let k = 0; k < N; k++) {
        const y = k * S + 0.1;
        if (east && i % 2 === 1 && k) {
            glaze(w, a, y + 0.15, 1.9, 2.1, { frame: FRAME, cols: 2, depth: 0.1, seed: seedAt(w, a, y) });
            balcony(w, a, 2.8, y + 0.1, { slab: SILL, rail: PANEL, depth: 1.3, railH: 1 });
        } else flatWindow(w, a, y + 0.95, 1.2, 1.3, { frame: FRAME, stone: SILL, cols: 1 });
    }
}

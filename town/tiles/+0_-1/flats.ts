// The three-storey houses of flats between Knutsgatan and Södra Esplanaden: one box each, brick or
// render, stair doors on one long side and balconies on the other, a tiled gable roof.
import { Color } from 'three';
import { balcony, downpipe, glaze, type CladWall } from '@elmhood/town-kit';
import { type House, STONE, chimney, col, flatWindow, gableEnd, seedAt, spread, tiledRoof } from './kit.tsx';

const FRAME = col('#efede7'), SILL = col('#bdb8ad'), PIPE = col('#d8d5cc'), DOOR = col('#5a4032'), STACK = col('#7d4f41');
const FL = 0.5, S = 2.85, EAVE = 9.1;

export type Flats = {
    wall: Color; roof: Color; rail: Color;
    brick?: boolean;
    /** which long side the stair doors are on: the sign of its normal's v */
    doors: 1 | -1;
    /** every how many columns of the other side have balconies */
    every?: number;
    pitch?: number;
};

/** The whole house, its long sides along u. */
export function flats(h: House, o: Flats) {
    const us = h.ring.map((p) => p[0]), vs = h.ring.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    for (const w of h.walls) {
        w.plain(0, w.len, h.low, 0.2, STONE);
        if (o.brick) w.brick(0, w.len, 0.2, EAVE, o.wall); else w.plain(0, w.len, 0.2, EAVE, o.wall);
        cellar(h, w, w.nv * o.doors > 0.5 ? spread(0, w.len, 12.5) : []);
        if (Math.abs(w.nv) < 0.5) end(w);
        else if (w.nv * o.doors > 0) stairs(h, w);
        else balconies(w, o);
    }
    const r = tiledRoof(h, { u0, u1, v0, v1, eave: EAVE + 0.1, pitch: o.pitch ?? 0.42, colour: o.roof, trim: FRAME });
    for (const [u, d] of [[u1, 1], [u0, -1]] as const) gableEnd(h, u, d, r.vc, r.W, EAVE, r.ridge - 0.04, o.wall, o.brick);
    for (const u of spread(u0, u1, 14)) chimney(h, u, r.vc + 0.9, r.ridge - 0.7, r.ridge + 0.8, STACK);
}

/** Where the ground falls away below the first floor: low windows in the stone foot. */
function cellar(h: House, w: CladWall, doors: number[]) {
    for (const a of spread(1.5, w.len - 1.5, 4.2)) if (h.gnd(w, a) < -1.1 && !doors.some((d) => Math.abs(d - a) < 1.6)) glaze(w, a, -0.75, 1, 0.65, { frame: FRAME, cols: 2, depth: 0.1, seed: seedAt(w, a, 9) });
}

function end(w: CladWall) {
    for (const a of [w.len * 0.25, w.len * 0.75]) for (let k = 0; k < 3; k++) flatWindow(w, a, FL + k * S + 0.8, 1.3, 1.35, { frame: FRAME, stone: SILL });
}

/** The side the doors are on: pairs of windows, and a stair every twelve metres. */
function stairs(h: House, w: CladWall) {
    const at = spread(0, w.len, 12.5);
    for (const a of spread(0.8, w.len - 0.8, 2.7)) {
        if (at.some((d) => Math.abs(d - a) < 1.75)) continue;
        for (let k = 0; k < 3; k++) flatWindow(w, a, FL + k * S + 0.8, 1.45, 1.35, { frame: FRAME, stone: SILL });
    }
    for (const d of at) {
        // where the ground is far below the first floor the stair has a window there too
        const g = h.gnd(w, d, 0.8) + 0.12, deep = g < -2.2;
        w.door(d, g, 1.2, 2.1, { colour: DOOR, casing: FRAME, casingW: 0.08, glazed: 0.6, crown: false });
        w.block(d - 0.9, d + 0.9, g - 0.7, g, -0.1, 0.9, STONE);
        w.block(d - 1.1, d + 1.1, g + 2.35, g + 2.48, 0, 1.0, STONE);
        for (let k = deep ? 0 : 1; k < 3; k++) glaze(w, d, FL + k * S - 0.2, 1.1, 1.3, { frame: FRAME, reveal: SILL, depth: 0.08, seed: seedAt(w, d, k) });
    }
    for (const a of [0.3, w.len - 0.3]) downpipe(w, a, h.gnd(w, a) + 0.1, EAVE - 0.1, PIPE);
}

function balconies(w: CladWall, o: Flats) {
    const every = o.every ?? 3;
    spread(0.8, w.len - 0.8, 2.9).forEach((a, i) => {
        for (let k = 0; k < 3; k++) {
            const y = FL + k * S;
            if (i % every === 1) {
                glaze(w, a, y + 0.1, 1.9, 2.05, { frame: FRAME, reveal: SILL, cols: 2, depth: 0.1, seed: seedAt(w, a, y) });
                balcony(w, a, 2.8, y, { slab: SILL, rail: o.rail, depth: 1.4, railH: 1 });
            } else flatWindow(w, a, y + 0.8, i % 2 ? 1.1 : 1.6, 1.35, { frame: FRAME, stone: SILL });
        }
    });
}

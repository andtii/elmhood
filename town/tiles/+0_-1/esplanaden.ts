// The two rendered apartment houses on the west side of Norra Esplanaden, nos 7 and 9: three
// storeys under a brown tiled gable roof along the street, pale stone heads over the windows, a
// moulded cornice, bay windows on the two upper floors and French windows with black rails.
import { Color } from 'three';
import { balcony, downpipe, frenchRail, glaze, type CladWall } from '@elmhood/town-kit';
import { type House, STONE, chimney, col, flatWindow, seedAt, spread, gableEnd, tiledRoof } from './kit.tsx';

const FRAME = col('#f0eee8'), HEAD = col('#c9c3b6'), ROOF = col('#5a4139'), RAIL = col('#26282a'), PIPE = col('#dcd8cf'), LAMP = col('#e9e4d2'), BRICK = col('#7d4f41');
const FL = 0.55, S = 2.85;
export const EAVE = 9.3, PITCH = 0.48;

/** A column of the street front: a wide window, a narrower one, a bay, a French window, or a downpipe. */
export type Column = [a: number, kind: 'wide' | 'window' | 'bay' | 'french' | 'pipe'];

/** The front, painted by `paint` (where along the wall each colour begins). */
export function streetFront(h: House, w: CladWall, paint: [number, Color][], columns: Column[]) {
    clad(h, w, paint);
    for (const [a, kind] of columns) {
        const c = paintAt(paint, a);
        if (kind === 'pipe') { downpipe(w, a, h.gnd(w, a) + 0.1, EAVE - 0.5, PIPE); continue; }
        for (let k = 0; k < 3; k++) {
            const y = FL + k * S;
            if (kind === 'bay' && k > 0) bay(h, w, a, y, c, k === 1);
            else if (kind === 'french' && k > 0) french(w, a, y);
            else if (kind === 'wide') flatWindow(w, a, y + 0.8, 1.95, 1.4, { frame: FRAME, stone: HEAD, cols: 3, head: HEAD });
            else flatWindow(w, a, y + 0.8, 1.35, 1.4, { frame: FRAME, stone: HEAD, cols: 2, head: HEAD });
        }
        if (kind === 'bay') w.block(a - 1.05, a + 1.05, FL + S - 0.42, FL + S - 0.18, 0, 0.5, HEAD);
    }
}

const paintAt = (paint: [number, Color][], a: number) => paint.filter(([from]) => from <= a).pop()![1];

/** Plinth, render and cornice of a wall. */
function clad(h: House, w: CladWall, paint: [number, Color][]) {
    w.plain(0, w.len, h.low, 0.25, STONE);
    paint.forEach(([a0, c], i) => w.plain(a0, paint[i + 1]?.[0] ?? w.len, 0.25, EAVE, c));
    cornice(w);
}

function cornice(w: CladWall) {
    w.block(0, w.len, EAVE - 0.62, EAVE - 0.5, 0, 0.07, HEAD);
    w.block(0, w.len, EAVE - 0.36, EAVE - 0.02, 0, 0.16, HEAD);
}

/** One storey of a bay: a window to the front, narrow ones in its slanting sides. */
function bay(h: House, w: CladWall, a: number, y: number, colour: Color, lowest: boolean) {
    const y0 = y - 0.2, y1 = y + S - 0.2, D = 0.55;
    const p = [w.uv(a - 1.0), w.uv(a - 0.62, D), w.uv(a + 0.62, D), w.uv(a + 1.0)];
    for (let i = 0; i < 3; i++) {
        const b = h.wall(p[i], p[i + 1]);
        b.plain(0, b.len, y0, Math.min(y1, EAVE - 0.3), colour);
        const c = b.len / 2;
        glaze(b, c, y + 0.8, b.len - (i === 1 ? 0.16 : 0.22), 1.4, { frame: FRAME, reveal: HEAD, cols: i === 1 ? 2 : 1, depth: 0.06, fw: 0.06, seed: seedAt(w, a + i * 0.1, y) });
        b.block(0, b.len, y + 2.2, y + 2.42, 0, 0.04, HEAD);
        b.block(0, b.len, y + 0.72, y + 0.8, 0, 0.05, HEAD);
    }
    if (lowest) h.m.quad(w.at(a - 1.0, y0), w.at(a + 1.0, y0), w.at(a + 0.62, y0, D), w.at(a - 0.62, y0, D), HEAD, [0, -1, 0]);
}

/** A French window beside a fixed light, with a black rail in front. */
function french(w: CladWall, a: number, y: number) {
    glaze(w, a, y + 0.1, 1.5, 2.1, { frame: FRAME, reveal: HEAD, cols: 2, depth: 0.1, seed: seedAt(w, a, y) });
    w.block(a - 0.85, a + 0.85, y + 2.2, y + 2.42, 0, 0.03, HEAD);
    frenchRail(w, a, y + 0.05, 1.5, RAIL, 0.1);
}

/** A gable wall: on each floor a narrow window and a wide one. */
export function gableFront(h: House, w: CladWall, colour: Color, at: [number, number]) {
    clad(h, w, [[0, colour]]);
    for (let k = 0; k < 3; k++) {
        flatWindow(w, at[0], FL + k * S + 0.8, 0.75, 1.4, { frame: FRAME, stone: HEAD, cols: 1, head: HEAD });
        flatWindow(w, at[1], FL + k * S + 0.8, 1.95, 1.4, { frame: FRAME, stone: HEAD, cols: 3, head: HEAD });
    }
}

/** The courtyard side: plain windows, balconies on every third column, stair doors. */
export function backFront(h: House, w: CladWall, paint: [number, Color][], doors: number[], front: Color, balconies = true) {
    clad(h, w, paint);
    const cols = spread(0.6, w.len - 0.6, 3.1).filter((a) => !doors.some((d) => Math.abs(d - a) < 1.9));
    cols.forEach((a, i) => {
        const out = balconies && cols.length > 2 && i % 3 === 1;
        for (let k = 0; k < 3; k++) {
            const y = FL + k * S;
            if (out && k > 0) {
                glaze(w, a, y + 0.1, 1.9, 2.1, { frame: FRAME, reveal: HEAD, cols: 2, depth: 0.1, seed: seedAt(w, a, y) });
                balcony(w, a, 2.9, y, { slab: STONE, rail: front, depth: 1.4, railH: 1 });
            } else flatWindow(w, a, y + 0.8, i % 2 ? 1.0 : 1.5, 1.4, { frame: FRAME, stone: HEAD, cols: i % 2 ? 1 : 2 });
        }
    });
    for (const d of doors) {
        const g = h.gnd(w, d, 0.8) + 0.12;
        w.door(d, g, 1.3, 2.15, { colour: col('#5a4032'), casing: HEAD, casingW: 0.08, glazed: 0.6, crown: false, fanlight: 0.3 });
        w.block(d - 1, d + 1, g - 0.8, g, 0, 1.0, STONE);
        w.block(d - 1.2, d + 1.2, g + 2.65, g + 2.8, 0, 1.1, STONE);
        w.block(d + 0.85, d + 0.98, g + 1.9, g + 2.15, 0, 0.14, LAMP);
        for (let k = 1; k < 3; k++) flatWindow(w, d, FL + k * S - S / 2 + 1.2, 1.2, 1.1, { frame: FRAME, stone: HEAD });
    }
}

/** The roof along the street over v0..v1 and its two gables, with chimneys. */
export function longRoof(h: House, u0: number, u1: number, v0: number, v1: number, south: Color, north: Color, chimneys: number[]) {
    const { ridge, vc, W } = tiledRoof(h, { u0, u1, v0, v1, eave: EAVE + 0.14, pitch: PITCH, colour: ROOF, trim: HEAD });
    gableEnd(h, u1, 1, vc, W, EAVE, ridge - 0.04, south);
    gableEnd(h, u0, -1, vc, W, EAVE, ridge - 0.04, north);
    for (const u of chimneys) chimney(h, u, vc + 0.9, ridge - 0.8, ridge + 0.8, BRICK);
    return { ridge, vc, W, roof: ROOF, trim: HEAD };
}

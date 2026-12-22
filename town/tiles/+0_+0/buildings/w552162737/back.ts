// Coop's back towards Hantverksgatan, as seen in Street View (refs.md): a runs from the north corner (0) to the
// south-west one, left to right as one stands in the street.
import { Color } from 'three';
import { type CladWall, type MeshBuilder, type Signs, type Wall, bigDoor, downpipe, glaze, wallFan } from '@elmhood/town-kit';

export const BACK = {
    brick: new Color('#e9e8e3'), metal: new Color('#c6c9c9'), base: new Color('#b3b2ac'), pipe: new Color('#8f9293'),
    vent: new Color('#54585b'), slat: new Color('#34373a'), rail: new Color('#8d8c86'), door: new Color('#8a8d8f'),
    gate: new Color('#4a382d'), frame: new Color('#7b7e80'), box: new Color('#8b857b'), green: new Color('#5f7a62'),
    yellow: new Color('#f2c318'), blue: new Color('#1f4f9c'), red: new Color('#c4342c'), glass: new Color('#d9dcd9'),
};

/** A louvred vent on a wall. */
function vent(w: Wall, a: number, y: number, wd: number, h: number) {
    w.block(a - wd / 2, a + wd / 2, y, y + h, 0, 0.04, BACK.slat);
    for (let k = 0.05; k < h - 0.06; k += 0.14) w.block(a - wd / 2 + 0.05, a + wd / 2 - 0.05, y + k, y + k + 0.08, 0.04, 0.07, BACK.vent);
}

/** A framed poster board: plain colour fields, not the shop's own pictures. */
export function poster(w: Wall, a: number, y: number, wd: number, h: number, colour: string) {
    w.block(a - wd / 2, a + wd / 2, y, y + h, 0, 0.07, BACK.frame);
    w.block(a - wd / 2 + 0.09, a + wd / 2 - 0.09, y + 0.09, y + h - 0.09, 0.07, 0.08, new Color(colour));
}

/** `gy(a)`: the street's height at the wall; `top`: the wall's. */
export function drawBack(m: MeshBuilder, w: CladWall, signs: Signs, low: number, top: number, gy: (a: number) => number, coop: (w: Wall, a: number, y: number, size: number) => void) {
    const L = w.len, LOAD = 17.5, JOINT = 40.5, foot = gy(L) + 0.3, change = top - 2.2;
    // ---- what it is clad with: metal by the loading doors, brick with metal above, brick all the way up ----
    w.plain(0, L, low, foot, BACK.base);
    w.plain(0, 1, foot, top, BACK.brick);
    w.metal(1, LOAD, foot, top, BACK.metal);
    w.brick(LOAD, JOINT, foot, change, BACK.brick);
    w.metal(LOAD, JOINT, change, top, BACK.metal);
    w.brick(JOINT, L, foot, top, BACK.brick);
    w.block(0, L, top - 0.1, top + 0.06, 0, 0.05, BACK.metal);
    w.block(LOAD, JOINT, change - 0.03, change + 0.03, 0, 0.03, BACK.pipe);

    // ---- the loading end: the loading door over its ledge, the staff's door by the corner ----
    for (const y of [0.8, 1.5, 2.3]) for (const [a0, a1] of [[2.7, 5.8], [9.3, LOAD]] as const) w.block(a0, a1, gy(4) + y, gy(4) + y + 0.14, 0, 0.05, BACK.rail);
    bigDoor(w, 7.5, gy(7.5) + 1, 3, 2.5, BACK.gate);
    w.block(5.8, 9.2, low, gy(7.5) + 0.92, 0, 0.35, BACK.base);
    w.door(1.9, gy(1.9) + 0.05, 0.95, 2.1, { colour: BACK.door, casing: BACK.pipe, casingW: 0.07, glazed: 0, crown: false });
    w.block(1.86, 1.94, gy(2) + 2.75, gy(2) + 2.82, 0, 0.5, BACK.pipe);
    w.block(1.78, 2.02, gy(2) + 2.62, gy(2) + 2.75, 0.4, 0.7, BACK.vent);
    w.block(0.15, 1.05, low, gy(0.6) + 1.2, 0.05, 0.5, BACK.pipe);
    signs.add([w.at(10.2, gy(10) + 1.75, 0.06), w.at(11.6, gy(10) + 1.75, 0.06)], 0.45, { bg: '#f2c318', fg: '#1b1c1d', weight: '700', lines: [{ text: 'LASTZON' }] });

    // ---- the middle: glass blocks at the ground, a downpipe, a vent and two boxes by the joint ----
    for (const a of [19.9, 24, 28.1]) glaze(w, a, Math.max(gy(a) + 0.12, low + 0.1), 2.8, 0.5, { frame: BACK.glass, cols: 9, rows: 2, bar: 0.03, fw: 0.04, depth: 0.05 });
    downpipe(w, 31.5, gy(31.5), top - 0.12, BACK.pipe);
    vent(w, 39, change + 0.7, 0.8, 0.5);
    w.block(39.5, 40.05, gy(39.8) + 0.35, gy(39.8) + 1.05, 0, 0.22, BACK.box);
    w.block(38.5, 39, gy(38.8) + 0.35, gy(38.8) + 0.95, 0, 0.2, BACK.green);
    wallFan(w, LOAD + 0.6, gy(LOAD) + 2.3, 0.3, 0, Math.PI * 2, 0.03, BACK.red, 16);
    wallFan(w, LOAD + 0.6, gy(LOAD) + 2.3, 0.23, 0, Math.PI * 2, 0.036, BACK.blue, 16);

    // ---- the south end: the letters, the vents, two boards for posters ----
    w.block(JOINT - 0.05, JOINT + 0.05, gy(JOINT), top - 0.12, 0, 0.09, BACK.pipe);
    vent(w, L - 1.4, top - 1.5, 1, 0.8);
    coop(w, L - 5.6, top - 1.75, 1.25);
    signs.add([w.at(L - 14.6, top - 1.45, 0.03), w.at(L - 10, top - 1.45, 0.03)], 0.75, { bg: null, fg: '#a9aca9', weight: '700', lines: [{ text: 'Öppet 7–22' }] });
    vent(w, L - 12, top - 2.68, 2, 1.1);
    poster(w, L - 3.9, gy(L - 4) + 0.85, 4, 2.5, '#d9b44a');
    poster(w, JOINT + 3.2, gy(JOINT + 3) + 0.7, 4, 2.5, '#c8553d');
}

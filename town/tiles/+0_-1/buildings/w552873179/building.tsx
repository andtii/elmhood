// Norra Esplanaden 3: the long white apartment house across the street, with a cream stone portal,
// red tiles, solar panels and the town's coloured dots painted on its south gable. See refs.md.
import { type CladWall, balcony, downpipe, glaze, wallFan } from '@elmhood/town-kit';
import { type House, STONE, chimney, col, detail, gableEnd, seedAt, spread, stoop, tiledRoof } from '../../kit.tsx';

const WHITE = col('#e8e5dc'), SOCLE = col('#c9c4b8'), FRAME = col('#f2f1ec'), ROOF = col('#7a3a2e'), TRIM = col('#d9d4c8'), PIPE = col('#dedbd3'), PORTAL = col('#d8c9a4'), DOOR = col('#6b4a34'), BRICK = col('#7d4f41'), PANEL = col('#1d2430'), RAIL = col('#d7d3ca');
const FL = 0.9, S = 2.85, EAVE = 9.4, PITCH = 0.5;

export default detail('Norra Esplanaden 3', (h) => {
    const [vs0, vs1] = [Math.min(...h.ring.map((p) => p[1])), Math.max(...h.ring.map((p) => p[1]))];
    const us = h.ring.map((p) => p[0]), u0 = Math.min(...us), u1 = Math.max(...us);
    for (const w of h.walls) {
        w.plain(0, w.len, h.low, FL - 0.25, SOCLE);
        w.plain(0, w.len, FL - 0.25, EAVE, WHITE);
        if (w.len > 20) long(h, w); else gable(h, w);
    }
    const { ridge, vc, W } = tiledRoof(h, { u0, u1, v0: vs0, v1: vs1, eave: EAVE + 0.1, pitch: PITCH, colour: ROOF, trim: TRIM, over: 0.5 });
    gableEnd(h, u1, 1, vc, W, EAVE, ridge - 0.05, WHITE);
    gableEnd(h, u0, -1, vc, W, EAVE, ridge - 0.05, WHITE);
    for (const u of [-12, 0.5, 12]) chimney(h, u, vc - 0.8, ridge - 0.8, ridge + 0.9, BRICK);
    // solar panels on the slope to the street
    const s = h.f.sub(0, vc, 0);
    const at = (u: number, t: number) => s.P(u, W * t, EAVE + 0.1 + W * (1 - t) * PITCH + 0.07);
    for (let i = 0; i < 12; i++) for (const [t0, t1] of [[0.2, 0.46], [0.5, 0.76]]) {
        const u = 2.5 + i * 1.12;
        h.m.quad(at(u, t0), at(u + 1.04, t0), at(u + 1.04, t1), at(u, t1), PANEL, h.f.N(0, PITCH, 1));
    }
});

function pane(w: CladWall, a: number, y: number, wd = 1.4, ht = 1.4, cols = 2) {
    glaze(w, a, y, wd, ht, { frame: FRAME, cols, depth: 0.12, seed: seedAt(w, a, y), sill: TRIM });
}

/** A long side: windows in three rows over low cellar windows; the portal to the street. */
function long(h: House, w: CladWall) {
    const street = w.nv > 0;
    const portal = w.len * 0.07 + 1;
    const doors = street ? [w.len * 0.36, w.len * 0.72] : [w.len * 0.28, w.len * 0.64];
    // where the portal stands: the north end of the street side (u0)
    const pa = w.tu > 0 ? portal : w.len - portal;
    for (const a of spread(0.6, w.len - 0.6, 2.75)) {
        const byPortal = street && Math.abs(a - pa) < 2;
        for (let k = 0; k < 3; k++) if (!(byPortal && k === 0) && !(doors.some((d) => Math.abs(d - a) < 1.2) && k === 0)) pane(w, a, FL + k * S + 0.75);
        const cellar = h.gnd(w, a) + 0.25;
        if (!byPortal && cellar + 0.45 < FL - 0.1) pane(w, a, cellar, 0.9, 0.45, 2);
    }
    for (const d of doors) {
        const y = h.gnd(w, d) + 0.15;
        if (street) continue;
        w.door(d, y, 1.2, 2.2, { colour: DOOR, casing: TRIM, casingW: 0.1, glazed: 0.5, crown: false });
        w.block(d - 1.1, d + 1.1, y + 2.4, y + 2.52, 0, 1, TRIM);
    }
    if (street) {
        const y = h.gnd(w, pa, 1) + 0.15, top = y + 3.5;
        w.block(pa - 1.7, pa + 1.7, y - 0.8, top, 0, 0.14, PORTAL);
        w.block(pa - 1.9, pa + 1.9, top, top + 0.2, 0, 0.3, PORTAL);
        // the doorway in the portal, its window over it
        const q = h.wall(w.uv(pa - 1.7, 0.26), w.uv(pa + 1.7, 0.26));
        q.door(1.7, y, 1.5, 2.2, { colour: DOOR, casing: PORTAL, casingW: 0.1, glazed: 0.35, crown: false });
        glaze(q, 1.7, y + 2.45, 1.5, 0.8, { frame: FRAME, cols: 3, rows: 2, depth: 0.02, seed: 0.3 });
        stoop(h, w, pa, y, 2.6, STONE, 0.9);
    } else for (const a of spread(3, w.len - 3, 11)) for (let k = 1; k < 3; k++) balcony(w, a, 3, FL + k * S, { slab: TRIM, rail: RAIL, depth: 1.3, railH: 1 });
    for (const a of [0.3, w.len / 2, w.len - 0.3]) downpipe(w, a, h.gnd(w, a) + 0.1, EAVE - 0.1, PIPE);
}

const DOTS: [a: number, y: number, r: number, c: string][] = [
    [0.5, 0.66, 1.25, '#d9634a'], [0.36, 0.42, 0.9, '#3f9c95'], [0.66, 0.4, 0.75, '#e0a23b'], [0.3, 0.72, 0.6, '#b9c9c4'], [0.7, 0.68, 0.7, '#7fb8ae'],
    [0.5, 0.36, 0.45, '#e7c9b4'], [0.58, 0.86, 0.5, '#c8502f'], [0.42, 0.9, 0.35, '#e0a23b'], [0.24, 0.5, 0.35, '#e08b6c'], [0.77, 0.52, 0.38, '#3f9c95'],
];

function gable(h: House, w: CladWall) {
    if (w.nu > 0) {
        // the dots: the sign of the town
        DOTS.forEach(([a, y, r, c], i) => wallFan(w, a * w.len, y * EAVE, r, 0, Math.PI * 2, 0.02 + i * 0.004, col(c), 18));
        h.signs.on(w, w.len * 0.5, 1.5, 4.2, 0.9, 0.03, { text: 'Upplev Älmhult', fg: '#3c4a4a', weight: '600' });
    } else for (const a of [w.len * 0.28, w.len * 0.72]) for (let k = 0; k < 3; k++) pane(w, a, FL + k * S + 0.75);
}

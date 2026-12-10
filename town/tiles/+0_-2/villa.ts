// The two-storey houses on the east side of Södra Esplanaden: rendered walls, evenly set windows,
// a tiled gable roof along the street.
import type { Color } from 'three';
import { awning, chimney, downpipe, glaze, stoop } from '@elmhood/town-kit';
import { col, gableOver, proud, spread, windows, type Site } from './kit.tsx';

export type VillaOptions = {
    wall: Color; roof: Color; trim: Color; foot: Color;
    /** awnings over these windows of the upper floor (index), and their colour */
    awnings?: number[]; awningColour?: Color;
    /** a door on the street side at this window place (index); otherwise it is on the north end */
    door?: number; doorColour: Color;
    /** windows along each long side */
    n: number;
    chimneyAt?: number;
};

const FL = 0.45, UP = 3.15, EAVE = 5.7, H = 2.7;

export function villa(s: Site, o: VillaOptions) {
    const us = s.ring.map((p) => p[0]), vs = s.ring.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    const frame = { frame: o.trim, sill: o.trim, cols: 2 };
    const street = s.facing(0, 1)[0], back = s.facing(0, -1)[0], ends = [s.facing(1, 0)[0], s.facing(-1, 0)[0]];
    for (const w of s.outer) {
        w.plain(0, w.len, s.low, FL - 0.1, o.foot);
        w.plain(0, w.len, FL - 0.1, EAVE, o.wall);
        windows(w, spread(2, 0.6, w.len - 0.6), FL - 0.4, 0.8, 0.28, { frame: o.trim, cols: 2, depth: 0.06 });
    }
    for (const w of [street, back]) {
        const at = spread(o.n, 0.6, w.len - 0.6), mid = Math.floor(o.n / 2);
        at.forEach((a, i) => {
            if (w === street && i === o.door) {
                w.door(a, FL, 1.05, 2.1, { colour: o.doorColour, casing: o.trim, glazed: 0.4, crown: false });
                w.block(a - 1, a + 1, FL + 2.35, FL + 2.47, 0, 1.1, o.roof);
                stoop(s, w, a, FL, 1.7);
            } else glaze(w, a, FL + 0.8, o.n % 2 && i === mid ? 0.75 : 1.35, 1.3, frame);
            glaze(w, a, UP + 0.75, o.n % 2 && i === mid ? 0.75 : 1.35, 1.3, frame);
            if (w === street && o.awnings?.includes(i)) awning(s.m, w, a, 1.6, UP + 2.15, o.awningColour ?? o.trim, 0.7, 0.4, 0.15);
        });
        downpipe(w, 0.2, 0, EAVE, o.trim);
        downpipe(w, w.len - 0.2, 0, EAVE, o.trim);
    }
    for (const w of ends) {
        const c = w.len / 2;
        w.tri([0, EAVE], [w.len, EAVE], [c, EAVE + H], o.wall, 0.02);
        proud(w, c, EAVE + 0.55, 1.0, 0.9, o.trim);
        windows(w, spread(2, 0.8, w.len - 0.8), UP + 0.75, 1.35, 1.3, frame);
        if (o.door === undefined && w === ends[1]) {
            w.door(c, FL, 1.05, 2.1, { colour: o.doorColour, casing: o.trim, glazed: 0.4, crown: false });
            w.block(c - 1.1, c + 1.1, FL + 2.35, FL + 2.47, 0, 1.2, o.roof);
            stoop(s, w, c, FL, 1.8);
        } else windows(w, spread(2, 0.8, w.len - 0.8), FL + 0.8, 1.35, 1.3, frame);
    }
    gableOver(s, [u0, u1, v0, v1], 'u', EAVE, H, { roof: o.roof, wall: o.wall, trim: o.trim, gutter: o.trim, over: 0.5, gableOver: 0.35 });
    chimney(s.m, s.f, o.chimneyAt ?? 0, (v0 + v1) / 2 + 0.6, EAVE + H - 0.8, EAVE + H + 0.9, col('#7b5a4b'));
    return { street, back, ends, FL, UP, EAVE };
}

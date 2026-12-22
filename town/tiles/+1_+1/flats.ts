// The blocks of flats of tile +1_+1: plain post-war blocks that differ in colour, storeys, roof and
// where the stairs and balconies are. A block's building.tsx gives its values and this builds it.
import { Color } from 'three';
import { gableRoof } from '@elmhood/town-kit';
import { CladWall, STONE, Site, balcony, downpipe, glaze, hipRoof, spread } from './kit.ts';

export type RoofBlock = { u0: number; u1: number; v0: number; v1: number; along: 'u' | 'v'; rise: number; hip?: boolean };
export type FlatsOptions = {
    wall: Color; render?: boolean;
    /** panels beside the windows */
    panel?: Color;
    frame: Color; tiles: Color; trim: Color;
    floors: number; floor?: number; plinth?: number;
    /** windows every so many metres */
    bay?: number;
    /** walls (by edge) with balconies, on every second or so bay */
    balconies?: Record<number, { every: number; from: number; wd?: number; glass?: number; rail?: Color }>;
    /** stair doors: edge and metres along it */
    doors?: [number, number][];
    roofs: RoofBlock[];
};

/** A gabled (or hipped) roof over a rectangle of the plan, its gables closed in the wall's colour. */
export function roofOver(s: Site, b: RoofBlock, eave: number, o: { tiles: Color; under: Color; wall: Color; over?: number }) {
    const { u0, u1, v0, v1, rise, hip } = b, over = o.over ?? 0.45, ridge = eave + rise, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const L = b.along === 'u' ? u1 - u0 : v1 - v0, W = (b.along === 'u' ? v1 - v0 : u1 - u0) / 2;
    const f = s.f.sub(cu, cv, b.along === 'u' ? 0 : Math.PI / 2);
    if (hip) { hipRoof(s.m, f, { u0: -L / 2, u1: L / 2, W, eave, ridge, over, colour: o.tiles, under: o.under }); return; }
    gableRoof(s.m, f, { u0: -L / 2, u1: L / 2, W, eave, ridge, over, gableOver: [0.3, 0.3], colour: o.tiles, under: o.under });
    const ends: [number, number, number, number][] = b.along === 'u' ? [[u1, v1, 0, -1], [u0, v0, 0, 1]] : [[u0, v1, 1, 0], [u1, v0, -1, 0]];
    for (const [u, v, tu, tv] of ends) new CladWall(s.m, s.f, u, v, tu, tv, -tv, tu, 2 * W).tri([0, eave], [2 * W, eave], [W, ridge], o.wall);
}

export function flats(s: Site, o: FlatsOptions) {
    const PL = o.plinth ?? 0.7, F = o.floor ?? 2.85, eave = PL + o.floors * F, bay = o.bay ?? 3.2;
    const walls = s.raise();
    walls.forEach((w, i) => {
        w.plain(0, w.len, s.low, PL, STONE);
        if (o.render) w.plain(0, w.len, PL, eave, o.wall); else w.brick(0, w.len, PL, eave, o.wall);
        w.block(0, w.len, eave - 0.2, eave, 0, 0.06, o.trim);
        if (w.len < 3) return;
        const doors = (o.doors ?? []).filter(([e]) => e === i).map(([, a]) => a), bal = o.balconies?.[i];
        spread(0.6, w.len - 0.6, bay).forEach((a, n) => {
            const near = doors.some((d) => Math.abs(d - a) < 1.6);
            const out = bal && n % bal.every === bal.from;
            for (let k = 0; k < o.floors; k++) {
                const y = PL + k * F;
                if (near) { if (k) glaze(w, a, y - F * 0.35, 1.1, 1.3, { frame: o.frame, sill: o.trim }); continue; }
                if (out && k) {
                    glaze(w, a, y + 0.1, 1.9, 2.15, { frame: o.frame, cols: 2 });
                    balcony(w, a, bal.wd ?? 3, y + 0.04, { slab: o.trim, rail: bal.rail ?? o.trim, glass: bal.glass, depth: 1.4 });
                    continue;
                }
                glaze(w, a, y + 0.85, 1.5, 1.35, { frame: o.frame, cols: 2, sill: o.trim });
                if (o.panel) for (const e of [-1, 1]) if (k || !doors.some((d) => Math.abs(d - a - e * 1.08) < 1.05)) w.block(a + e * 1.08 - 0.28, a + e * 1.08 + 0.28, y + 0.85, y + 2.2, 0, 0.03, o.panel);
            }
        });
        for (const d of doors) {
            const y = s.groundAt(w, d, 0.8) + 0.05;
            w.door(d, y, 1.2, 2.1, { colour: o.trim, casing: o.frame, glazed: 0.7, sash: o.frame, crown: false });
            w.block(d - 1.1, d + 1.1, y + 2.35, y + 2.48, 0, 1.2, o.trim);
            w.block(d - 0.9, d + 0.9, s.low, y - 0.01, 0, 1.1, STONE);
        }
        if (w.len > 8) downpipe(w, 0.35, 0, eave, o.trim);
    });
    for (const b of o.roofs) roofOver(s, b, eave, { tiles: o.tiles, under: o.trim, wall: o.wall });
    return { walls, eave };
}

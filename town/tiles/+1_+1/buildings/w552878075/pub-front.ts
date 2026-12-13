// Two Guys' front: a recessed entrance between two display windows that slant in to it, two glass
// doors side by side with a tiled post between them (the left one, seen from the street, leads to the
// street floor, the right one to the stairs), blue mosaic tiles with white bands, steel frames, a
// light grey plinth and the black sign. The doors' leaves are the game's (Wall.door's `way`).
import { Color } from 'three';
import type { CladWall, Site } from '../../kit.ts';
import { Wall, sheet, type V3 } from '@elmhood/town-kit';
import { DOOR_H, DOOR_W, DOWN_DOOR, FLOOR, FRONT, NOOK, ROOM_DOOR, SIGN_AT, SILL, VF } from './pub.ts';

const C = {
    tile: new Color('#2c4f86'), band: new Color('#e6e8e6'), plinth: new Color('#b9b8b2'), steel: new Color('#9aa0a4'),
    black: new Color('#1c1d1f'), ceil: new Color('#e2e0d8'), paving: new Color('#8f8c86'),
};
/** The fascia's lower edge, and the top of the shops' band. */
const SIGN = 2.75, TOP = 3.3, PAVED = FLOOR + 0.012;

export function pubFront(s: Site, front: CladWall) {
    const { m, f } = s, N = NOOK, a = (u: number) => { const p = f.P(u, VF, 0); return s.along(front, p[0], p[2]); };
    const walls: Wall[] = [];
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number) => { const w = Wall.between(m, f, u0, v0, u1, v1, nu, nv); walls.push(w); return w; };
    /** Tiles from y0 to y1 with the white bands. */
    const tiles = (w: Wall, a0: number, a1: number, y0: number, y1: number) => {
        w.plain(a0, a1, y0, y1, C.tile);
        for (const y of [SILL + 0.06, N.top + 0.12]) if (y > y0 && y + 0.09 < y1) w.rect(a0, a1, y, y + 0.09, 0.006, C.band);
    };
    const main = wall(FRONT.u0, VF, FRONT.u1, VF, 0, 1), L = main.len, at = (u: number) => u - FRONT.u0;
    // the piers at the ends, the band over the windows, the plinth under them
    for (const [p, q] of [[0, 0.4], [L - 0.4, L]]) tiles(main, p!, q!, SILL, SIGN);
    tiles(main, 0.4, L - 0.4, N.top, SIGN);
    for (const [p, q] of [[0, at(N.u0)], [at(N.u1), L]]) main.plain(p!, q!, s.low, SILL, C.plinth);
    front.block(a(FRONT.u0) < a(FRONT.u1) ? a(FRONT.u0) : a(FRONT.u1), Math.max(a(FRONT.u0), a(FRONT.u1)), SIGN, TOP, 0.14, 0.17, C.black);
    // (lit while the pub is open: the same words hang before it, in pub-art.ts)
    s.signs.on(front, a(SIGN_AT.u), SIGN_AT.y, SIGN_AT.w, SIGN_AT.h, 0.19, { text: 'Two Guys', fg: '#f1efe8', font: 'Georgia, serif' });
    // the windows' steel frames: the two in the front, the two that slant in
    const frames = (w: Wall, p: number, q: number, n: number) => {
        for (let i = 0; i <= n; i++) { const x = p + ((q - p) * i) / n; w.block(x - 0.03, x + 0.03, SILL, N.top, -0.06, 0.02, C.steel); }
        for (const y of [SILL, N.top - 0.06]) w.block(p, q, y, y + 0.06, -0.06, 0.02, C.steel);
    };
    frames(main, 0.4, at(N.u0), 2); frames(main, at(N.u1), L - 0.4, 2);
    const slantL = N.b0 - N.u0, slantV = VF - N.v, sl = Math.hypot(slantL, slantV);
    for (const w of [wall(N.u0, VF, N.b0, N.v, slantV / sl, slantL / sl), wall(N.b1, N.v, N.u1, VF, -slantV / sl, slantL / sl)]) {
        w.plain(0, w.len, s.low, SILL, C.plinth);
        frames(w, 0, w.len, 1);
        w.plain(0, w.len, N.top, N.top + 0.3, C.tile);
    }
    // the recess: its ceiling, its floor down to the pavement, its back wall with the two doors
    const back = wall(N.b0, N.v, N.b1, N.v, 0, 1), b = (u: number) => u - N.b0;
    const floorAt = (u: number, v: number, y: number): V3 => f.P(u, v, y);
    m.quad(floorAt(N.u0, VF, N.top), floorAt(N.u1, VF, N.top), floorAt(N.b1, N.v, N.top), floorAt(N.b0, N.v, N.top), C.ceil, f.N(0, 0, -1));
    m.quad(floorAt(N.u0, VF - 0.1, PAVED), floorAt(N.u1, VF - 0.1, PAVED), floorAt(N.b1, N.v - 0.12, PAVED), floorAt(N.b0, N.v - 0.12, PAVED), C.paving, f.N(0, 0, 1));
    sheet(m, f.P(N.u0, VF + 0.45, FLOOR - 0.13), f.N(N.u1 - N.u0, 0, 0), f.N(0, -0.55, 0.13), C.paving, f.N(0, 0, 1), 5);
    const doors = [DOWN_DOOR, ROOM_DOOR], edges = [N.b0, ...doors.flatMap((d) => [d - DOOR_W / 2, d + DOOR_W / 2]), N.b1];
    for (let i = 0; i < edges.length; i += 2) tiles(back, b(edges[i]!), b(edges[i + 1]!), FLOOR, N.top);
    for (const d of doors) back.door(b(d), FLOOR, DOOR_W, DOOR_H, { colour: C.steel, casing: C.steel, casingW: 0.05, glazed: 0.9, crown: false, way: true });
    for (const w of walls) w.done();
}

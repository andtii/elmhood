// Osby kyrka (OSM w289041416): white rendered stone, a wide nave of 1834-40 under red tiles, its
// transepts and the medieval choir east of it, and the square west tower with its copper belfry,
// clocks, a low copper cap, a gilded ball and cross. See refs.md.
import { Color } from 'three';
import { CladWall, LocalFrame, MeshBuilder, addGable, archWindow, frameBox, frustum, wallFan, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const RENDER = new Color('#eeede7'), PLINTH = new Color('#9a978f'), TILE = new Color('#a6492e'), TRIM = new Color('#e4e2da');
const COPPER = new Color('#4f7f6c'), BELFRY = new Color('#2f4c43'), GOLD = new Color('#c9a227'), GLASS = new Color('#2c3640');
const SASH = new Color('#f2f1ec'), DOOR = new Color('#5a3b26'), OCHRE = new Color('#d9b45a'), STONE = new Color('#b9b5ab');

/** The church's own frame: u east along the nave, v south across it, y above its base. */
const CX = -8615.4, CZ = 18838.4, ANGLE = Math.atan2(5.2, 28.2);
type Box = { u0: number; u1: number; v0: number; v1: number };
const NAVE: Box = { u0: -22.6, u1: 6.3, v0: -9.7, v1: 10.3 };
const CROSS: Box = { u0: 6.3, u1: 17.95, v0: -14.4, v1: 16.6 };
const CHOIR: Box = { u0: 17.95, u1: 24.5, v0: -2.9, v1: 4.4 };
const TOWER: Box = { u0: -28.1, u1: -18.7, v0: -4.7, v1: 4.75 };
const EAVE = 8, NAVE_RISE = 7, CROSS_RISE = 5, CHOIR_EAVE = 6.2, CHOIR_RISE = 3, TOWER_TOP = 22.4;

const frameOf = (g: GenBuilding) => new LocalFrame(CX, CZ, ANGLE, g.base);

export function collider(g: GenBuilding) {
    const m = new MeshBuilder(), f = frameOf(g), c = new Color(0, 0, 0);
    for (const [b, top] of [[NAVE, EAVE + NAVE_RISE / 2], [CROSS, EAVE + CROSS_RISE / 2], [CHOIR, CHOIR_EAVE + 1], [TOWER, 31]] as const)
        frameBox(m, f, b.u0, b.u1, b.v0, b.v1, -2, top, c);
    return m.trimesh();
}

export default detail('osby-kyrka', (s) => {
    const f = frameOf(s.g), m = s.m, low = s.low;
    /** a wall from (u0, v0) to (u1, v1) facing (nu, nv): openings first, then its render, then done */
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, top: number, open?: (w: CladWall) => void) => {
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open?.(w);
        w.plain(0, L, low, 0.4, PLINTH);
        w.plain(0, L, 0.4, top, RENDER);
        w.done();
        return w;
    };
    const arched = (w: CladWall, a: number, sill: number, wd: number, h: number) =>
        archWindow(w, a, sill, wd, h, { casing: TRIM, sash: SASH, sashes: 2, grid: [1, Math.max(1, Math.round(h / 0.6) - 1)], recess: 0.18, transom: null }, TRIM, GLASS);
    const oculus = (w: CladWall, a: number, y: number, r: number) => { wallFan(w, a, y, r + 0.1, 0, Math.PI * 2, 0.02, TRIM, 16); wallFan(w, a, y, r, 0, Math.PI * 2, 0.04, GLASS, 16); };
    const door = (w: CladWall, a: number, wd: number, h: number, surround: Color) => {
        w.door(a, 0, wd, h, { colour: DOOR, casing: surround, casingW: 0.22, double: true, crown: false });
        wallFan(w, a, h, wd / 2 + 0.22, 0, Math.PI, 0.03, surround, 12);
        wallFan(w, a, h, wd / 2, 0, Math.PI, 0.05, DOOR, 12);
    };

    // the nave: three tall arched windows on each long side, a smaller one and a round one by the tower
    const naveSide = (w: CladWall, east: (u: number) => number) => {
        for (const u of [-12.5, -4.2, 3.2]) arched(w, east(u), 2.1, 2.0, 3.5);
        arched(w, east(-19.6), 2.4, 1.2, 1.9);
        oculus(w, east(-19.6), 6.6, 0.45);
    };
    wall(NAVE.u0, NAVE.v1, NAVE.u1, NAVE.v1, 0, 1, EAVE, (w) => naveSide(w, (u) => u - NAVE.u0));
    wall(NAVE.u1, NAVE.v0, NAVE.u0, NAVE.v0, 0, -1, EAVE, (w) => naveSide(w, (u) => NAVE.u1 - u));
    for (const [v0, v1] of [[NAVE.v1, TOWER.v1], [TOWER.v0, NAVE.v0]]) wall(NAVE.u0, v0, NAVE.u0, v1, -1, 0, EAVE);

    // the transepts: a gable to the south and one to the north, each with a door under a round window,
    // an arched window on their east and west faces
    wall(CROSS.u0, CROSS.v1, CROSS.u1, CROSS.v1, 0, 1, EAVE, (w) => { door(w, w.len / 2, 1.6, 2.6, STONE); arched(w, w.len / 2, 4.2, 1.4, 2.2); oculus(w, w.len / 2, EAVE + 2.2, 0.7); });
    wall(CROSS.u1, CROSS.v0, CROSS.u0, CROSS.v0, 0, -1, EAVE, (w) => { door(w, w.len / 2, 1.6, 2.6, STONE); arched(w, w.len / 2, 4.2, 1.4, 2.2); oculus(w, w.len / 2, EAVE + 2.2, 0.7); });
    for (const [v0, v1] of [[CROSS.v1, NAVE.v1], [NAVE.v0, CROSS.v0]]) wall(CROSS.u0, v0, CROSS.u0, v1, -1, 0, EAVE, (w) => arched(w, w.len / 2, 2.1, 1.6, 3.1));
    for (const [v0, v1] of [[CROSS.v0, CHOIR.v0], [CHOIR.v1, CROSS.v1]]) wall(CROSS.u1, v0, CROSS.u1, v1, 1, 0, EAVE, (w) => arched(w, w.len / 2, 2.1, 1.6, 3.1));

    // the choir: lower, a small arched window each side
    wall(CHOIR.u0, CHOIR.v1, CHOIR.u1, CHOIR.v1, 0, 1, CHOIR_EAVE, (w) => arched(w, w.len / 2, 2.2, 1.1, 1.9));
    wall(CHOIR.u1, CHOIR.v0, CHOIR.u0, CHOIR.v0, 0, -1, CHOIR_EAVE, (w) => arched(w, w.len / 2, 2.2, 1.1, 1.9));
    wall(CHOIR.u1, CHOIR.v1, CHOIR.u1, CHOIR.v0, 1, 0, CHOIR_EAVE);

    // the tower: the door in the west face, round windows and tall arched ones higher up, a cornice
    const towerFace = (w: CladWall, west: boolean) => {
        if (west) { door(w, w.len / 2, 1.5, 2.9, OCHRE); oculus(w, w.len / 2, 5.2, 0.4); oculus(w, w.len / 2, 8.4, 0.4); }
        else oculus(w, w.len / 2, 5.2, 0.4);
        arched(w, w.len / 2, 12.6, 1.5, 2.6);
    };
    wall(TOWER.u0, TOWER.v0, TOWER.u0, TOWER.v1, -1, 0, TOWER_TOP, (w) => towerFace(w, true));
    wall(TOWER.u0, TOWER.v1, TOWER.u1, TOWER.v1, 0, 1, TOWER_TOP, (w) => towerFace(w, false));
    wall(TOWER.u1, TOWER.v0, TOWER.u0, TOWER.v0, 0, -1, TOWER_TOP, (w) => towerFace(w, false));
    wall(TOWER.u1, TOWER.v1, TOWER.u1, TOWER.v0, 1, 0, TOWER_TOP, (w) => arched(w, w.len / 2, 12.6, 1.5, 2.6));
    const tu = (TOWER.u0 + TOWER.u1) / 2, tv = (TOWER.v0 + TOWER.v1) / 2, side = TOWER.u1 - TOWER.u0;
    frameBox(m, f, TOWER.u0 - 0.3, TOWER.u1 + 0.3, TOWER.v0 - 0.3, TOWER.v1 + 0.3, TOWER_TOP - 0.35, TOWER_TOP, TRIM);
    // the copper: a flared roof up to the belfry, the belfry with a clock on each face, a low cap, ball and cross
    frustum(m, f, tu, tv, side + 0.6, 6.4, TOWER_TOP, TOWER_TOP + 1.5, COPPER);
    const b0 = TOWER_TOP + 1.5, b1 = b0 + 5.2, half = 3.0;
    frameBox(m, f, tu - half, tu + half, tv - half, tv + half, b0, b1, BELFRY);
    for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const w = new CladWall(m, f, tu + nu * half - nv * half, tv + nv * half + nu * half, nv, -nu, nu, nv, 2 * half);
        for (const a of [0.9, 2.1, 3.9, 5.1]) w.block(a - 0.05, a + 0.05, b0, b1, 0, 0.05, COPPER);
        wallFan(w, half, b1 - 1.6, 0.85, 0, Math.PI * 2, 0.07, GOLD, 20);
        wallFan(w, half, b1 - 1.6, 0.75, 0, Math.PI * 2, 0.09, GLASS, 20);
        w.block(half - 0.03, half + 0.03, b1 - 1.6, b1 - 1.05, 0.1, 0.12, GOLD);
        w.block(half - 0.03, half + 0.45, b1 - 1.63, b1 - 1.57, 0.1, 0.12, GOLD);
    }
    frustum(m, f, tu, tv, 2 * half + 0.6, 2 * half + 0.6, b1, b1 + 0.25, COPPER);
    frustum(m, f, tu, tv, 2 * half + 0.6, 0.5, b1 + 0.25, b1 + 1.6, COPPER);
    frustum(m, f, tu, tv, 0.2, 0.55, b1 + 1.6, b1 + 1.9, GOLD);
    frustum(m, f, tu, tv, 0.55, 0.2, b1 + 1.9, b1 + 2.2, GOLD);
    frameBox(m, f, tu - 0.05, tu + 0.05, tv - 0.05, tv + 0.05, b1 + 2.2, b1 + 4, GOLD);
    frameBox(m, f, tu - 0.05, tu + 0.05, tv - 0.42, tv + 0.42, b1 + 3.2, b1 + 3.32, GOLD);

    // the roofs: red tiles, the transepts' and choir's ridges lower than the nave's
    const at = (u: number, v: number) => f.P(u, v, 0);
    const part = (b: Box, alongU: boolean, eave: number, rise: number, open: [boolean, boolean]) => {
        const [x, , z] = at((b.u0 + b.u1) / 2, (b.v0 + b.v1) / 2), len = alongU ? b.u1 - b.u0 : b.v1 - b.v0, W = (alongU ? b.v1 - b.v0 : b.u1 - b.u0) / 2;
        addGable(m, { cx: x, cz: z, angle: alongU ? ANGLE : ANGLE + Math.PI / 2, u0: -len / 2, u1: len / 2, W, h: rise, open }, f.base + eave,
            { roof: TILE, wall: RENDER, trim: TRIM, gutter: null, over: 0.35, gableOver: 0.15 });
    };
    part(NAVE, true, EAVE, NAVE_RISE, [true, true]);
    part(CROSS, false, EAVE, CROSS_RISE, [true, true]);
    part(CHOIR, true, CHOIR_EAVE, CHOIR_RISE, [false, true]);
});

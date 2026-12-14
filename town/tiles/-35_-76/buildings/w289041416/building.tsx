// Osby kyrka (OSM w289041416): white rendered stone, a wide nave of 1834-40 under red tiles, its
// transepts and the medieval choir east of it. Its square west tower with the copper belfry is the
// tile's landmark (../../landmark.ts), which draws it; what is solid of it is in the collider here.
// See refs.md.
import { Color } from 'three';
import { CladWall, LocalFrame, MeshBuilder, addGable, frameBox, type GenBuilding } from '@elmhood/town-kit';
import { CHURCH, TOWER, arched, door, oculus } from '../../landmark.ts';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const RENDER = new Color('#eeede7'), PLINTH = new Color('#9a978f'), TILE = new Color('#a6492e'), TRIM = new Color('#e4e2da');
const STONE = new Color('#b9b5ab');

/** The church's own frame: u east along the nave, v south across it, y above its base. */
const CX = CHURCH.x, CZ = CHURCH.z, ANGLE = CHURCH.angle;
type Box = { u0: number; u1: number; v0: number; v1: number };
const NAVE: Box = { u0: -22.6, u1: 6.3, v0: -9.7, v1: 10.3 };
const CROSS: Box = { u0: 6.3, u1: 17.95, v0: -14.4, v1: 16.6 };
const CHOIR: Box = { u0: 17.95, u1: 24.5, v0: -2.9, v1: 4.4 };
const EAVE = 8, NAVE_RISE = 7, CROSS_RISE = 5, CHOIR_EAVE = 6.2, CHOIR_RISE = 3;

const frameOf = (g: GenBuilding) => new LocalFrame(CX, CZ, ANGLE, g.base);

export function collider(g: GenBuilding) {
    const m = new MeshBuilder(), f = frameOf(g), c = new Color(0, 0, 0);
    for (const [b, top] of [[NAVE, EAVE + NAVE_RISE / 2], [CROSS, EAVE + CROSS_RISE / 2], [CHOIR, CHOIR_EAVE + 1], [TOWER, 31]] as const)
        frameBox(m, f, b.u0, b.u1, b.v0, b.v1, -2, top, c);
    return m.trimesh();
}

// the nave: three tall arched windows on each long side, a smaller one and a round one by the tower
const naveSide = (w: CladWall, east: (u: number) => number) => {
    for (const u of [-12.5, -4.2, 3.2]) arched(w, east(u), 2.1, 2.0, 3.5);
    arched(w, east(-19.6), 2.4, 1.2, 1.9);
    oculus(w, east(-19.6), 6.6, 0.45);
};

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

    // the tower is the tile's landmark (../../landmark.ts), drawn near and far alike: not here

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

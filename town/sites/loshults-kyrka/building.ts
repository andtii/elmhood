// Loshults kyrka (OSM w1091653494): white render on a grey plinth under a dark grey standing-seam roof, a nave
// with five tall round-arched windows on each long side, cross arms at its east end with a round window high
// in each gable and an arched window under it, and the tower of 1861-63 at the west end: round-arched louvred
// openings, two on each face near the top, a low hipped roof, a pale lantern with arched windows and a clock
// on each face, a dark spire, a gilded ball and cross. Sizes are estimates: refs.md.
import { Color, Mesh } from 'three';
import { CladWall, LocalFrame, MeshBuilder, addGable, archWindow, createBuildingMaterial, frameBox, frustum, wallFan } from '@elmhood/town-kit';
import type { SiteContext, SiteMade } from '../../../apps/client/src/world/light/siteBuild.ts';
import { ARMS, CHURCH, EAVE, NAVE, RISE, TOWER, TOWER_TOP } from './church.ts';

const RENDER = new Color('#efeee8'), PLINTH = new Color('#9c9a94'), TRIM = new Color('#e4e2da'), SASH = new Color('#f3f2ee'), GLASS = new Color('#2c3640');
const ROOF = new Color('#3d4246'), LOUVRE = new Color('#55595c'), LANTERN = new Color('#d9dbd8'), GOLD = new Color('#c9a227'), CLOCK = new Color('#1d1f22');
const DOOR = new Color('#e6e3da');
const LOW = -1;

const arched = (w: CladWall, a: number, sill: number, wd: number, h: number, fill = SASH, panes = true) =>
    archWindow(w, a, sill, wd, h, { casing: TRIM, sash: fill, sashes: panes ? 2 : 1, grid: [1, Math.max(1, Math.round(h / 0.5) - 1)], recess: 0.18, transom: null }, TRIM, panes ? GLASS : fill);
const round = (w: CladWall, a: number, y: number, r: number) => { wallFan(w, a, y, r + 0.12, 0, Math.PI * 2, 0.03, TRIM, 16); wallFan(w, a, y, r, 0, Math.PI * 2, 0.05, GLASS, 16); };

type Open = (w: CladWall) => void;

function church(y: number): MeshBuilder {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, y);
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, top: number, open?: Open) => {
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open?.(w);
        w.plain(0, L, LOW, 0.5, PLINTH);
        w.plain(0, L, 0.5, top, RENDER);
        w.done();
    };
    // the nave: five windows on each long side
    const N = NAVE, A = ARMS, T = TOWER, step = (N.u1 - N.u0) / 5;
    const side: Open = (w) => { for (let i = 0; i < 5; i++) arched(w, step * (i + 0.5), 1.6, 1.4, 3.3); };
    wall(N.u0, N.v1, N.u1, N.v1, 0, 1, EAVE, side);
    wall(N.u1, N.v0, N.u0, N.v0, 0, -1, EAVE, side);
    wall(N.u0, N.v0, N.u0, N.v1, -1, 0, EAVE);              // the west gable, the tower against it
    // the cross arms: a gable at each end with a round window high up and an arched window under it; the east wall
    const gable: Open = (w) => { round(w, w.len / 2, EAVE + 1.2, 0.55); arched(w, w.len / 2, 1.6, 1.4, 3.3); };
    wall(A.u0, A.v1, A.u1, A.v1, 0, 1, EAVE, gable);
    wall(A.u1, A.v0, A.u0, A.v0, 0, -1, EAVE, gable);
    wall(A.u1, A.v1, A.u1, A.v0, 1, 0, EAVE, (w) => { arched(w, w.len * 0.3, 1.6, 1.4, 3.3); arched(w, w.len * 0.7, 1.6, 1.4, 3.3); });
    wall(A.u0, N.v1, A.u0, A.v1, -1, 0, EAVE);
    wall(A.u0, A.v0, A.u0, N.v0, -1, 0, EAVE);
    // the roofs: the nave's ridge runs into the cross arms' at the same height
    const roof = (cu: number, cv: number, alongU: boolean, len: number, W: number, open: [boolean, boolean]) => {
        const [x, , z] = f.P(cu, cv, 0);
        addGable(m, { cx: x, cz: z, angle: alongU ? CHURCH.angle : CHURCH.angle + Math.PI / 2, u0: -len / 2, u1: len / 2, W, h: RISE, open }, y + EAVE,
            { roof: ROOF, wall: RENDER, trim: TRIM, gutter: null, over: 0.4, gableOver: 0.25 });
    };
    const mid = (A.u0 + A.u1) / 2;
    roof((N.u0 + mid) / 2, 0, true, mid - N.u0, (N.v1 - N.v0) / 2, [true, false]);
    roof(mid, 0, false, A.v1 - A.v0, (A.u1 - A.u0) / 2, [true, true]);
    return m;
}

/** The tower: its body, the louvres and the door, the low roof, the lantern, the spire, the ball and the cross. */
function tower(m: MeshBuilder, y: number) {
    const f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, y), T = TOWER;
    const top: Open = (w) => { for (const a of [w.len * 0.32, w.len * 0.68]) arched(w, a, TOWER_TOP - 4.2, 0.9, 2.1, LOUVRE, false); };
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, open: Open) => {
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open(w);
        w.plain(0, L, LOW, 0.5, PLINTH);
        w.plain(0, L, 0.5, TOWER_TOP, RENDER);
        w.done();
    };
    // the west face: the door, a round window over it; the long sides a round window part way up
    wall(T.u0, T.v0, T.u0, T.v1, -1, 0, (w) => {
        const a = w.len / 2;
        w.door(a, 0, 1.6, 2.8, { colour: DOOR, casing: TRIM, casingW: 0.18, crown: false });
        wallFan(w, a, 2.8, 0.95, 0, Math.PI, 0.03, TRIM, 12);
        round(w, a, 6.5, 0.5);
        top(w);
    });
    wall(T.u1, T.v0, T.u0, T.v0, 0, -1, (w) => { round(w, w.len / 2, 6.5, 0.45); top(w); });
    wall(T.u0, T.v1, T.u1, T.v1, 0, 1, (w) => { round(w, w.len / 2, 6.5, 0.45); top(w); });
    wall(T.u1, T.v1, T.u1, T.v0, 1, 0, top);                 // over the nave's roof
    const tu = (T.u0 + T.u1) / 2, tv = (T.v0 + T.v1) / 2, side = T.u1 - T.u0;
    frameBox(m, f, T.u0 - 0.3, T.u1 + 0.3, T.v0 - 0.3, T.v1 + 0.3, TOWER_TOP - 0.4, TOWER_TOP, TRIM);
    // the low hipped roof, the lantern on it (pale, two arched windows and a clock on each face)
    const L0 = TOWER_TOP + 1.6, L1 = L0 + 4.2, H = 1.9;
    frustum(m, f, tu, tv, side + 1.0, 2 * H + 0.4, TOWER_TOP, L0, ROOF);
    frameBox(m, f, tu - H, tu + H, tv - H, tv + H, L0, L1, LANTERN);
    for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const w = new CladWall(m, f, tu + nu * H - nv * H, tv + nv * H + nu * H, nv, -nu, nu, nv, 2 * H);
        for (const a of [H - 0.55, H + 0.55]) arched(w, a, L0 + 0.4, 0.6, 1.8, GLASS, false);
        wallFan(w, H, L1 - 0.9, 0.5, 0, Math.PI * 2, 0.06, GOLD, 20);
        wallFan(w, H, L1 - 0.9, 0.43, 0, Math.PI * 2, 0.08, CLOCK, 20);
    }
    frameBox(m, f, tu - H - 0.2, tu + H + 0.2, tv - H - 0.2, tv + H + 0.2, L1 - 0.2, L1, ROOF);
    // the spire, the gilded ball and the cross
    const S1 = L1 + 8;
    frustum(m, f, tu, tv, 2 * H + 0.3, 0.2, L1, S1, ROOF);
    frustum(m, f, tu, tv, 0.2, 0.6, S1, S1 + 0.35, GOLD);
    frustum(m, f, tu, tv, 0.6, 0.15, S1 + 0.35, S1 + 0.7, GOLD);
    frameBox(m, f, tu - 0.05, tu + 0.05, tv - 0.05, tv + 0.05, S1 + 0.7, S1 + 2.2, GOLD);
    frameBox(m, f, tu - 0.05, tu + 0.05, tv - 0.4, tv + 0.4, S1 + 1.6, S1 + 1.72, GOLD);
}

/** What is solid of it all. */
function collider(y: number) {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, y), c = new Color(0, 0, 0);
    for (const [b, top] of [[NAVE, EAVE + RISE / 2], [ARMS, EAVE + RISE / 2], [TOWER, TOWER_TOP + 8]] as const)
        frameBox(m, f, b.u0, b.u1, b.v0, b.v1, LOW, top, c);
    return m.trimesh();
}

export function build(c: SiteContext): SiteMade {
    const m = church(c.y);
    tower(m, c.y);
    const solid = collider(c.y), geo = m.geometry(), mat = createBuildingMaterial(), object = new Mesh(geo, mat);
    object.castShadow = object.receiveShadow = true;
    return { object, collider: solid, dispose() { geo.dispose(); mat.dispose(); } };
}

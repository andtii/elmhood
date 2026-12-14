// Osby kyrka's west tower: 22 m of white render, its copper belfry with a clock on each face, the
// low copper cap, the gilded ball and cross. Seen over the roofs from much of Osby, so a landmark
// (AGENTS.md section 6): drawn here, near and far, and never by the church's building.tsx, which
// draws the rest of the church and has what is solid of the tower in its collider. See
// buildings/w289041416/refs.md.
import { Color, Group, Mesh } from 'three';
import { CladWall, LocalFrame, MeshBuilder, archWindow, createBuildingMaterial, frameBox, frustum, wallFan } from '@elmhood/town-kit';
import type { Landmark } from '../../../apps/client/src/world/landmark.ts';

/** The church's own frame (buildings/w289041416/building.tsx): u east along the nave, v south across it. */
export const CHURCH = { x: -8615.4, z: 18838.4, angle: Math.atan2(5.2, 28.2) };
/** The church's base (its tile.gen.json), written down: the landmark is drawn before its tile is there. */
const BASE = 76.7;
/** The tower in that frame; where its walls start, below the base; the top of its render. */
export const TOWER = { u0: -28.1, u1: -18.7, v0: -4.7, v1: 4.75 };
const LOW = -1, TOWER_TOP = 22.4;

const RENDER = new Color('#eeede7'), PLINTH = new Color('#9a978f'), TRIM = new Color('#e4e2da'), GLASS = new Color('#2c3640');
const COPPER = new Color('#4f7f6c'), BELFRY = new Color('#2f4c43'), GOLD = new Color('#c9a227');
const SASH = new Color('#f2f1ec'), DOOR = new Color('#5a3b26'), OCHRE = new Color('#d9b45a');

/** The church's openings, shared with its building.tsx: a round-arched window, a round one, a double door under an arch. */
export const arched = (w: CladWall, a: number, sill: number, wd: number, h: number) =>
    archWindow(w, a, sill, wd, h, { casing: TRIM, sash: SASH, sashes: 2, grid: [1, Math.max(1, Math.round(h / 0.6) - 1)], recess: 0.18, transom: null }, TRIM, GLASS);
export const oculus = (w: CladWall, a: number, y: number, r: number) => { wallFan(w, a, y, r + 0.1, 0, Math.PI * 2, 0.02, TRIM, 16); wallFan(w, a, y, r, 0, Math.PI * 2, 0.04, GLASS, 16); };
export const door = (w: CladWall, a: number, wd: number, h: number, surround: Color) => {
    w.door(a, 0, wd, h, { colour: DOOR, casing: surround, casingW: 0.22, double: true, crown: false });
    wallFan(w, a, h, wd / 2 + 0.22, 0, Math.PI, 0.03, surround, 12);
    wallFan(w, a, h, wd / 2, 0, Math.PI, 0.05, DOOR, 12);
};

// the door in the west face under two round windows, round windows and tall arched ones higher up
const face = (w: CladWall, west: boolean) => {
    if (west) {
        const a = w.len / 2;
        door(w, a, 1.5, 2.9, OCHRE);
        oculus(w, a, 5.2, 0.4);
        oculus(w, a, 8.4, 0.4);
    } else oculus(w, w.len / 2, 5.2, 0.4);
    arched(w, w.len / 2, 12.6, 1.5, 2.6);
};

function tower() {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, BASE);
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, open: (w: CladWall) => void) => {
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open(w);
        w.plain(0, L, LOW, 0.4, PLINTH);
        w.plain(0, L, 0.4, TOWER_TOP, RENDER);
        w.done();
    };

    const T = TOWER;
    wall(T.u0, T.v0, T.u0, T.v1, -1, 0, (w) => face(w, true));
    wall(T.u0, T.v1, T.u1, T.v1, 0, 1, (w) => face(w, false));
    wall(T.u1, T.v0, T.u0, T.v0, 0, -1, (w) => face(w, false));
    wall(T.u1, T.v1, T.u1, T.v0, 1, 0, (w) => arched(w, w.len / 2, 12.6, 1.5, 2.6));   // over the nave's roof
    const tu = (T.u0 + T.u1) / 2, tv = (T.v0 + T.v1) / 2, side = T.u1 - T.u0;
    frameBox(m, f, T.u0 - 0.3, T.u1 + 0.3, T.v0 - 0.3, T.v1 + 0.3, TOWER_TOP - 0.35, TOWER_TOP, TRIM);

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
    return m;
}

/** Where the tower stands (world), and the ground there. */
const C = Math.cos(CHURCH.angle), S = Math.sin(CHURCH.angle), TU = (TOWER.u0 + TOWER.u1) / 2, TV = (TOWER.v0 + TOWER.v1) / 2;
const AT = { x: CHURCH.x + TU * C - TV * S, y: BASE, z: CHURCH.z + TU * S + TV * C };

function build() {
    const geo = tower().geometry(), mat = createBuildingMaterial(), mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const object = new Group();
    object.name = 'osby-kyrka';
    object.add(mesh);
    return { object, dispose() { geo.dispose(); mat.dispose(); } };
}

export const landmark: Landmark = { ...AT, build };

// Stenbrohults kyrka's tower, at the east end: white render, a round-arched louvred opening on each face
// near the top, a flared green hipped roof, a white lantern with arched openings and a clock on each face
// under its own green roof, a gilded ball and cross. Seen from the road and the line, so a landmark
// (AGENTS.md section 6, 44): drawn here, near and far, and never by building.ts, which draws the rest of
// the church and has what is solid of the tower. Sizes are estimates: refs.md.
import { Color, Group, Mesh } from 'three';
import { CladWall, LocalFrame, MeshBuilder, archWindow, createBuildingMaterial, frameBox, frustum, wallFan } from '@elmhood/town-kit';
import type { Landmark } from '../../../apps/client/src/world/landmark.ts';
import { BASE, CHURCH, TOWER, TOWER_TOP } from './church.ts';

const RENDER = new Color('#efeee8'), PLINTH = new Color('#a29f97'), TRIM = new Color('#e6e4dc'), LOUVRE = new Color('#8d9091');
const COPPER = new Color('#5f8a76'), GOLD = new Color('#c9a227'), CLOCK = new Color('#1d1f22'), GLASS = new Color('#2c3640');
const DOOR = new Color('#e9e7df'), PLAQUE = new Color('#1c1c1c');

/** Where the tower's walls start below the base; the lantern's half width, its foot and its top. */
const LOW = -1, HALF = 1.7, L0 = TOWER_TOP + 3, L1 = L0 + 3.4;

/** Round-arched opening on a wall: a louvre (or glass), with a trim round it. */
const opening = (w: CladWall, a: number, sill: number, wd: number, h: number, fill: Color) =>
    archWindow(w, a, sill, wd, h, { casing: TRIM, sash: fill, sashes: 1, grid: [1, Math.max(1, Math.round(h / 0.25))], recess: 0.15, transom: null }, TRIM, fill);

export function tower(): MeshBuilder {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, BASE), T = TOWER;
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, open: (w: CladWall) => void) => {
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open(w);
        w.plain(0, L, LOW, 0.35, PLINTH);
        w.plain(0, L, 0.35, TOWER_TOP, RENDER);
        w.done();
    };
    const top = (w: CladWall) => opening(w, w.len / 2, TOWER_TOP - 3.4, 1.1, 1.8, LOUVRE);
    // south face (the photo's): the door with a half-round window over it, a black plaque above, the louvre
    wall(T.u0, T.v1, T.u1, T.v1, 0, 1, (w) => {
        const a = w.len / 2;
        w.door(a, 0, 1.4, 2.3, { colour: DOOR, casing: TRIM, casingW: 0.15, crown: false });
        wallFan(w, a, 2.3, 0.85, 0, Math.PI, 0.03, TRIM, 12);
        wallFan(w, a, 2.3, 0.7, 0, Math.PI, 0.05, GLASS, 12);
        w.block(a - 0.45, a + 0.45, 3.6, 4.9, 0, 0.05, PLAQUE);
        top(w);
    });
    wall(T.u1, T.v1, T.u1, T.v0, 1, 0, top);
    wall(T.u1, T.v0, T.u0, T.v0, 0, -1, top);
    wall(T.u0, T.v0, T.u0, T.v1, -1, 0, top);    // over the nave's roof
    const tu = (T.u0 + T.u1) / 2, tv = (T.v0 + T.v1) / 2, su = T.u1 - T.u0, sv = T.v1 - T.v0;
    frameBox(m, f, T.u0 - 0.25, T.u1 + 0.25, T.v0 - 0.25, T.v1 + 0.25, TOWER_TOP - 0.3, TOWER_TOP, TRIM);

    // the flared copper roof up to the lantern
    frustum(m, f, tu, tv, su + 0.8, sv + 0.8, TOWER_TOP, TOWER_TOP + 0.4, COPPER);
    frustum(m, f, tu, tv, su + 0.8, 2 * HALF + 0.3, TOWER_TOP + 0.4, L0, COPPER);
    // the lantern: white, an arched opening and a clock on each face
    frameBox(m, f, tu - HALF, tu + HALF, tv - HALF, tv + HALF, L0, L1, RENDER);
    for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const w = new CladWall(m, f, tu + nu * HALF - nv * HALF, tv + nv * HALF + nu * HALF, nv, -nu, nu, nv, 2 * HALF);
        opening(w, HALF, L0 + 0.2, 0.9, 1.1, GLASS);
        wallFan(w, HALF, L1 - 0.95, 0.55, 0, Math.PI * 2, 0.06, GOLD, 20);
        wallFan(w, HALF, L1 - 0.95, 0.48, 0, Math.PI * 2, 0.08, CLOCK, 20);
        w.block(HALF - 0.03, HALF + 0.03, L1 - 0.95, L1 - 0.6, 0.09, 0.1, GOLD);
    }
    frameBox(m, f, tu - HALF - 0.15, tu + HALF + 0.15, tv - HALF - 0.15, tv + HALF + 0.15, L1 - 0.15, L1, TRIM);
    // its own small copper roof, the gilded ball and the cross
    frustum(m, f, tu, tv, 2 * HALF + 0.5, 0.35, L1, L1 + 1.3, COPPER);
    frustum(m, f, tu, tv, 0.2, 0.6, L1 + 1.3, L1 + 1.65, GOLD);
    frustum(m, f, tu, tv, 0.6, 0.2, L1 + 1.65, L1 + 2.0, GOLD);
    frameBox(m, f, tu - 0.05, tu + 0.05, tv - 0.05, tv + 0.05, L1 + 2.0, L1 + 3.6, GOLD);
    frameBox(m, f, tu - 0.05, tu + 0.05, tv - 0.4, tv + 0.4, L1 + 2.9, L1 + 3.02, GOLD);
    return m;
}

/** Where the tower stands (world), and the ground there. */
const C = Math.cos(CHURCH.angle), S = Math.sin(CHURCH.angle), TU = (TOWER.u0 + TOWER.u1) / 2, TV = (TOWER.v0 + TOWER.v1) / 2;
const AT = { x: CHURCH.x + TU * C - TV * S, y: BASE, z: CHURCH.z + TU * S + TV * C };

function build() {
    const geo = tower().geometry(), mat = createBuildingMaterial(), mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const object = new Group();
    object.name = 'stenbrohults-kyrka';
    object.add(mesh);
    return { object, dispose() { geo.dispose(); mat.dispose(); } };
}

export const landmark: Landmark = { ...AT, build };

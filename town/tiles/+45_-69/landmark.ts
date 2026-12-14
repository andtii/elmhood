// Örkeneds kyrka's west tower (OSM w41841061), Lönsboda: white render to a dark timber cornice, the
// main door, clocks, sound openings, a flared copper skirt, a timber lantern with a pediment and urns
// on each face, a dark copper dome, ball and cross. Seen over the roofs from much of Lönsboda, so a
// landmark (AGENTS.md section 6): drawn here, near and far, and never by the church's building.tsx,
// which draws the rest and has what is solid of the tower in its collider. See buildings/w41841061/refs.md.
import { Color, Group, Mesh } from 'three';
import { CladWall, LocalFrame, MeshBuilder, archWindow, createBuildingMaterial, frameBox, frustum, lathe, wallFan } from '@elmhood/town-kit';
import type { Landmark } from '../../../apps/client/src/world/landmark.ts';

/** The church's own frame (buildings/w41841061/building.tsx): u east along the nave, v south across it. */
export const CHURCH = { x: 11325.08, z: 17157.51, angle: 0.0046 };
/** The church's base (its tile.gen.json), written down: the landmark is drawn before its tile is there. */
const BASE = 141.3;
// the footprint's tower is 10.2 m across, the photos show it about as wide as it is deep: see refs.md
export const TOWER = { u0: -28.9, u1: -20.3, v0: -4.6, v1: 3.6 };
/** Where its walls start, below the base; the top of its render. */
const LOW = -1, TOWER_TOP = 17.5;

const RENDER = new Color('#f1f0ea'), PLINTH = new Color('#c9c7bf');
const DARK = new Color('#4a4641'), TIMBER = new Color('#4e3d31'), GLASS = new Color('#262d33'), SASH = new Color('#7a5536');
const DOOR = new Color('#8a5532'), STONE = new Color('#bdb9ae'), DIAL = new Color('#2e3f73'), GOLD = new Color('#c9a227');

/** A round-arched window of the church, shared with its building.tsx. */
export const arched = (w: CladWall, a: number, sill: number, wd: number, h: number) =>
    archWindow(w, a, sill, wd, h, { casing: RENDER, sash: SASH, sashes: 2, grid: [wd > 1.5 ? 2 : 1, Math.max(1, Math.round(h / 0.55) - 1)], recess: 0.3, transom: null }, RENDER, GLASS);
/** a round-headed sound opening with louvres */
const louvre = (w: CladWall, a: number, sill: number, wd: number, h: number) => {
    w.block(a - wd / 2, a + wd / 2, sill, sill + h, 0, 0.02, GLASS);
    wallFan(w, a, sill + h, wd / 2, 0, Math.PI, 0.02, GLASS, 10);
    for (let y = sill + 0.3; y < sill + h; y += 0.35) w.block(a - wd / 2, a + wd / 2, y, y + 0.08, 0.02, 0.05, TIMBER);
};
const clock = (w: CladWall, a: number, y: number) => {
    wallFan(w, a, y, 0.62, 0, Math.PI * 2, 0.03, GOLD, 18);
    wallFan(w, a, y, 0.55, 0, Math.PI * 2, 0.05, DIAL, 18);
    w.block(a - 0.03, a + 0.03, y, y + 0.42, 0.06, 0.08, GOLD);
    w.block(a, a + 0.3, y - 0.03, y + 0.03, 0.06, 0.08, GOLD);
};

// the tower: the arched west door under a plaque, slits, a clock on three faces, a sound opening on each
const towerFace = (w: CladWall, west: boolean, face: boolean) => {
    const a = w.len / 2;
    if (west) {
        w.door(a, 0, 1.6, 2.5, { colour: DOOR, casing: RENDER, casingW: 0.3, double: true, crown: false });
        wallFan(w, a, 2.49, 1.1, 0, Math.PI, 0.02, RENDER, 12);
        wallFan(w, a, 2.49, 0.8, 0, Math.PI, 0.05, DOOR, 12);
        w.block(a - 0.85, a + 0.85, 4.4, 5.3, 0, 0.06, STONE);
    }
    for (const y of [7, 11.2]) for (const d of [-2.3, 2.3]) w.block(a + d - 0.06, a + d + 0.06, y, y + 0.7, 0, 0.02, GLASS);
    if (face) clock(w, a, 11.6);
    louvre(w, a, 13.0, 1.6, 2.4);
};

function tower() {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, BASE);
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, top: number, open?: (w: CladWall) => void) => {
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open?.(w);
        w.plain(0, L, LOW, 0.3, PLINTH);
        w.plain(0, L, 0.3, top, RENDER);
        w.done();
        return w;
    };
    wall(TOWER.u0, TOWER.v0, TOWER.u0, TOWER.v1, -1, 0, TOWER_TOP, (w) => towerFace(w, true, true));
    wall(TOWER.u0, TOWER.v1, TOWER.u1, TOWER.v1, 0, 1, TOWER_TOP, (w) => { arched(w, w.len / 2, 1.6, 1.1, 1.9); towerFace(w, false, true); });
    wall(TOWER.u1, TOWER.v0, TOWER.u0, TOWER.v0, 0, -1, TOWER_TOP, (w) => towerFace(w, false, true));
    wall(TOWER.u1, TOWER.v1, TOWER.u1, TOWER.v0, 1, 0, TOWER_TOP, (w) => louvre(w, w.len / 2, 13.0, 1.6, 2.4));
    const tu = (TOWER.u0 + TOWER.u1) / 2, tv = (TOWER.v0 + TOWER.v1) / 2, side = TOWER.u1 - TOWER.u0;
    frameBox(m, f, TOWER.u0 - 0.25, TOWER.u1 + 0.25, TOWER.v0 - 0.25, TOWER.v1 + 0.25, TOWER_TOP - 0.3, TOWER_TOP, TIMBER);

    // the copper skirt, the timber lantern with a pediment and urns, the dome, ball and cross
    frustum(m, f, tu, tv, side + 1.3, 7.2, TOWER_TOP, TOWER_TOP + 0.7, DARK);
    const l0 = TOWER_TOP + 0.7, l1 = l0 + 2.9, half = 3.3;
    frameBox(m, f, tu - half, tu + half, tv - half, tv + half, l0, l1, TIMBER);
    for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const w = new CladWall(m, f, tu + nu * half - nv * half, tv + nv * half + nu * half, nv, -nu, nu, nv, 2 * half);
        for (const a of [0.15, 2 * half - 0.15]) w.block(a - 0.12, a + 0.12, l0, l1, 0, 0.08, TIMBER);
        for (const [a, r] of [[half - 1.9, 0.3], [half, 0.4], [half + 1.9, 0.3]]) {
            w.block(a - r, a + r, l0 + 0.6, l0 + 2.0, 0, 0.02, GLASS);
            wallFan(w, a, l0 + 2.0, r, 0, Math.PI, 0.02, GLASS, 8);
        }
        // the pediment over the middle, standing on the lantern's cornice
        const A = (a: number, y: number, o: number) => f.P(tu + nu * (half + o) - nv * (a - half), tv + nv * (half + o) + nu * (a - half), y);
        const p0 = A(half - 1.9, l1, 0.12), p1 = A(half + 1.9, l1, 0.12), p2 = A(half, l1 + 1.2, 0.12);
        m.tri(p0, p1, p2, TIMBER, f.N(nu, nv, 0));
        m.quad(A(half - 1.9, l1, 0.12), A(half - 1.9, l1, -0.5), A(half, l1 + 1.2, -0.5), A(half, l1 + 1.2, 0.12), DARK, f.N(-nv * 0.8 + nu * 0.1, nu * 0.8 + nv * 0.1, 1.6));
        m.quad(A(half + 1.9, l1, -0.5), A(half + 1.9, l1, 0.12), A(half, l1 + 1.2, 0.12), A(half, l1 + 1.2, -0.5), DARK, f.N(nv * 0.8 + nu * 0.1, -nu * 0.8 + nv * 0.1, 1.6));
    }
    frameBox(m, f, tu - half - 0.25, tu + half + 0.25, tv - half - 0.25, tv + half + 0.25, l1, l1 + 0.25, TIMBER);
    for (const [du, dv] of [[-1, -1], [-1, 1], [1, -1], [1, 1]])
        lathe(m, f, tu + du * (half + 0.05), tv + dv * (half + 0.05), [[0.2, l1 + 0.25], [0.25, l1 + 0.45], [0.12, l1 + 0.7], [0.18, l1 + 1.25], [0, l1 + 1.0]], DARK, 6);
    const d0 = l1 + 0.25;
    lathe(m, f, tu, tv, [[3.0, d0], [3.0, d0 + 0.4], [2.9, d0 + 1.5], [2.55, d0 + 2.6], [1.9, d0 + 3.5], [1.0, d0 + 4.1], [0.35, d0 + 4.3], [0.35, d0 + 4.8], [0.45, d0 + 4.9], [0, d0 + 4.95]], DARK, 16);
    // the dome's standing seams
    for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
        for (const [r0, y0, r1, y1] of [[3.02, 0.4, 2.92, 1.5], [2.92, 1.5, 2.57, 2.6], [2.57, 2.6, 1.92, 3.5], [1.92, 3.5, 1.02, 4.1]])
            m.quad(f.P(tu + c * r0 - sn * 0.04, tv + sn * r0 + c * 0.04, d0 + y0), f.P(tu + c * r0 + sn * 0.04, tv + sn * r0 - c * 0.04, d0 + y0), f.P(tu + c * r1 + sn * 0.04, tv + sn * r1 - c * 0.04, d0 + y1), f.P(tu + c * r1 - sn * 0.04, tv + sn * r1 + c * 0.04, d0 + y1), TIMBER, f.N(c, sn, 0.5)); }
    const b = d0 + 4.95;
    lathe(m, f, tu, tv, [[0, b], [0.3, b + 0.1], [0.42, b + 0.4], [0.3, b + 0.7], [0, b + 0.8]], DARK, 10);
    frameBox(m, f, tu - 0.05, tu + 0.05, tv - 0.05, tv + 0.05, b + 0.8, b + 2.4, DARK);
    frameBox(m, f, tu - 0.05, tu + 0.05, tv - 0.4, tv + 0.4, b + 1.75, b + 1.87, DARK);

    return m;
}

/** Where the tower stands (world), and the ground there. */
const C = Math.cos(CHURCH.angle), S = Math.sin(CHURCH.angle), TU = (TOWER.u0 + TOWER.u1) / 2, TV = (TOWER.v0 + TOWER.v1) / 2;
const AT = { x: CHURCH.x + TU * C - TV * S, y: BASE, z: CHURCH.z + TU * S + TV * C };

function build() {
    const geo = tower().geometry(), mat = createBuildingMaterial(), mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const object = new Group();
    object.name = 'orkeneds-kyrka';
    object.add(mesh);
    return { object, dispose() { geo.dispose(); mat.dispose(); } };
}

export const landmark: Landmark = { ...AT, build };

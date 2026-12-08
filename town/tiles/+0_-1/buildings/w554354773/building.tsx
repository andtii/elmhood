// Rikets sal (Knutsgatan 12): a long, low single-storey meeting hall beside Knutsgatan, just
// south of the railway viaduct. Dark red-brown brick on a dark blue-grey plinth, dark grey vertical
// boards above the brick and in the gables, a low-pitch dark grey gable roof with its ridge along
// the street, a row of tall narrow white windows (each in a strip of boards) along the street side,
// and a plain blue sign on the north gable. The footprint is an L: the main hall (12 m wide) along
// the street and a lower wing (7 m) on the parking side, under its own parallel gable roof.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Wall, createBuildingMaterial, frameBox, gableRoof, type GableRoofOptions, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    brick: new Color('#8a4234'),
    plinth: new Color('#3b4352'),
    boards: new Color('#4c525a'),
    roof: new Color('#3c4047'),
    trim: new Color('#454b53'),
    white: new Color('#eceae4'),
    sash: new Color('#dcdad4'),
    door: new Color('#3a3f47'),
    step: new Color('#9a9892'),
    sign: new Color('#2d5ea6'),
    signText: new Color('#f3f5f8'),
};

// heights above the building base (m), read off the reference with the ~12 m gable as scale
const PLINTH = 0.55;
const BRICK = 2.6;                  // top of the brick, boards above
const EAVE_M = 3.4, EAVE_W = 3.0;   // roof top surface at the wall line: main hall, wing
const PITCH = 0.32;                 // rise per metre (about 18°)
const T = 0.16;                     // roof thickness

// the footprint in the frame (u runs south along Knutsgatan, v west, away from the street)
const U0 = -11.43, U1 = 11.42;      // north and south ends
const UW = -1.72;                   // north end of the wing
const V0 = -9.52, VM = 2.45, V1 = 9.52; // street wall, hall / wing junction, wing's west wall

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const low = (g.ground ?? g.base) - g.base - 0.3;

    /** A wall at (ou, ov) facing (nu, nv); a runs left to right seen from outside. */
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => new Wall(body, f, ou, ov, nv, -nu, nu, nv, len);

    // ---- roofs -------------------------------------------------------------------------------
    const Wm = (VM - V0) / 2, Ww = (V1 - VM) / 2;
    const hall: GableRoofOptions = {
        u0: U0, u1: U1, W: Wm, eave: EAVE_M, ridge: EAVE_M + Wm * PITCH, over: 0.45, gableOver: [0.4, 0.4],
        thick: T, colour: C.roof, under: C.trim, fascia: C.trim,
    };
    gableRoof(body, f.sub(0, (V0 + VM) / 2, 0), hall);
    const wing: GableRoofOptions = {
        u0: UW, u1: U1, W: Ww, eave: EAVE_W, ridge: EAVE_W + Ww * PITCH, over: 0.35, gableOver: [0.35, 0.4],
        thick: T, colour: C.roof, under: C.trim, fascia: C.trim,
    };
    gableRoof(body, f.sub(0, (VM + V1) / 2, 0), wing);

    // ---- walls -------------------------------------------------------------------------------
    const topM = EAVE_M - T, topW = EAVE_W - T;
    const street = wall(U1, V0, 0, -1, U1 - U0);      // east, on Knutsgatan: a = 0 at the south end
    const north = wall(U0, V0, -1, 0, VM - V0);       // north gable, towards the viaduct
    const hallWest = wall(U0, VM, 0, 1, UW - U0);     // west wall of the hall, north of the wing
    const wingNorth = wall(UW, VM, -1, 0, V1 - VM);   // wing gable
    const wingWest = wall(UW, V1, 0, 1, U1 - UW);     // wing, on the parking side
    const south = wall(U1, V1, 1, 0, V1 - V0);        // south end: wing gable then hall gable

    // brick below, boards above; `slots` are strips of boards from the plinth up (windows, doors)
    const masonry = (w: Wall, a0: number, a1: number, top: number, slots: [number, number][] = []) => {
        let a = a0;
        for (const [s0, s1] of [...slots].sort((p, q) => p[0] - q[0])) {
            if (s0 > a) w.plain(a, s0, PLINTH, BRICK, C.brick);
            w.boards(s0, s1, PLINTH, BRICK, C.boards, 0.39);
            a = s1;
        }
        if (a1 > a) w.plain(a, a1, PLINTH, BRICK, C.brick);
        w.boards(a0, a1, BRICK, top, C.boards, 0.4);
        w.block(a0, a1, BRICK - 0.06, BRICK, 0, 0.05, C.trim);                 // flashing over the brick
    };
    const strip = (as: number[], half = 0.5) => as.map((a) => [a - half, a + half] as [number, number]);
    const win: WindowOptions = { casing: C.white, sash: C.sash, casingW: 0.09, transom: null, sashes: 1, crown: false };
    // windows: tall and narrow, white, each in a strip of boards. On the street side a row along
    // the southern two thirds; the north end is plain brick.
    const W_STREET = Array.from({ length: 9 }, (_, i) => 1.6 + i * 1.65);
    const W_HALLWEST = [2.2, 4.3], W_WINGWEST = [2.4, 4.2, 9.0, 11.4], W_SOUTH = [2 * Ww + 3.3, 2 * Ww + 8.6];
    const DOOR = 6.6;
    for (const [w, as] of [[street, W_STREET], [hallWest, W_HALLWEST], [wingWest, W_WINGWEST], [south, W_SOUTH]] as const) {
        for (const a of as) w.window(a, 0.95, 0.5, 1.75, win);
    }

    masonry(street, 0, street.len, topM, strip(W_STREET));
    masonry(north, 0, north.len, topM);
    north.gable(0, north.len, topM, Wm, hall.ridge - T, C.boards, 0.41);
    masonry(hallWest, 0, hallWest.len, topM, strip(W_HALLWEST));
    masonry(wingNorth, 0, wingNorth.len, topW);
    wingNorth.gable(0, wingNorth.len, topW, Ww, wing.ridge - T, C.boards, 0.42);
    masonry(wingWest, 0, wingWest.len, topW, [...strip(W_WINGWEST), [DOOR - 1.0, DOOR + 1.0]]);
    masonry(south, 0, 2 * Ww, topW);
    south.gable(0, 2 * Ww, topW, Ww, wing.ridge - T, C.boards, 0.43);
    masonry(south, 2 * Ww, south.len, topM, strip(W_SOUTH));
    south.gable(2 * Ww, south.len, topM, 2 * Ww + Wm, hall.ridge - T, C.boards, 0.44);

    // plinth all round, down to the lowest ground
    frameBox(body, f, U0 - 0.04, U1 + 0.04, V0 - 0.04, VM + 0.04, low, PLINTH, C.plinth);
    frameBox(body, f, UW - 0.04, U1 + 0.04, VM - 0.04, V1 + 0.04, low, PLINTH, C.plinth);

    // ---- entrance on the parking side: glazed double door under a small canopy ----------------
    const da = DOOR;
    wingWest.door(da, PLINTH, 1.5, 2.1, { colour: C.door, casing: C.white, double: true, glazed: 0.7, sash: C.white, crown: false });
    wingWest.block(da - 1.3, da + 1.3, 2.55, 2.68, 0, 1.2, C.trim);
    // a landing at the door, then steps down to the ground (it falls away on this side)
    const [gu, gv] = wingWest.uv(da, 1.6);
    const [gx, , gz] = f.P(gu, gv, 0);
    const drop = PLINTH - 0.03 - (ctx.props.heightAt(gx, gz) - g.base), nSteps = Math.max(1, Math.round(drop / 0.17));
    wingWest.block(da - 1.2, da + 1.2, low, PLINTH - 0.03, 0, 1.3, C.step);
    for (let i = 1; i < nSteps; i++) {
        wingWest.block(da - 1.0, da + 1.0, low, PLINTH - 0.03 - (i * drop) / nSteps, 1.3, 1.3 + 0.3 * i, C.step);
    }

    // ---- sign on the north gable (plain: a blue board with white lettering stripes) -----------
    const sa = Wm, sy = topM + 0.35;
    north.block(sa - 1.15, sa + 1.15, sy, sy + 0.62, 0, 0.05, C.sign);
    north.block(sa - 0.95, sa + 0.45, sy + 0.36, sy + 0.46, 0.05, 0.06, C.signText);
    north.block(sa - 0.95, sa + 0.15, sy + 0.16, sy + 0.24, 0.05, 0.06, C.signText);
    north.block(sa + 0.62, sa + 0.98, sy + 0.12, sy + 0.5, 0.05, 0.06, C.signText);
    north.block(sa + 0.67, sa + 0.93, sy + 0.17, sy + 0.45, 0.06, 0.065, C.sign);

    // ---- corners, gutters, downpipes ---------------------------------------------------------
    for (const [w, top] of [[street, topM], [north, topM], [wingWest, topW], [south, topM]] as const) {
        w.block(0, 0.12, BRICK, top, 0, 0.03, C.trim);
        w.block(w.len - 0.12, w.len, BRICK, top, 0, 0.03, C.trim);
    }
    const gutter = (cv: number, r: GableRoofOptions, u0: number, u1: number) => {
        const over = r.over ?? 0.5, ye = r.eave - over * PITCH - T;
        for (const s of [-1, 1]) {
            const v = cv + s * (r.W + over + 0.07);
            frameBox(body, f, u0, u1, v - 0.07, v + 0.07, ye - 0.12, ye + 0.02, C.trim);
        }
    };
    gutter((V0 + VM) / 2, hall, U0 - 0.4, U1 + 0.4);
    gutter((VM + V1) / 2, wing, UW - 0.35, U1 + 0.4);
    for (const [w, a, top] of [[street, 0.3, topM], [street, street.len - 0.3, topM], [wingWest, 0.3, topW], [wingWest, wingWest.len - 0.3, topW]] as const) {
        w.block(a - 0.05, a + 0.05, 0.1, top + 0.1, 0.12, 0.22, C.trim);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of [street, north, hallWest, wingNorth, wingWest, south]) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Rikets sal';
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});

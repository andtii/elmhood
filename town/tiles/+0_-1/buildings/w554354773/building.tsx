// Rikets sal (Knutsgatan 12): a long, low single-storey meeting hall beside Knutsgatan, just
// south of the railway viaduct. Dark brown brick with light joints on a dark blue-grey plinth, a dark band of boards
// under the eaves, dark grey concrete tiles on a low-pitch gable roof with its ridge along the
// street, and along the street a row of wide white two-light windows, each over a panel of grey
// horizontal boards. The footprint is an L: the hall (12 m) along the street and the meeting room
// (the wing, 7 m by 13 m) on the parking side, under a steeper cross gable whose east gable stands
// just over the hall's ridge (seen from the street). A plain blue sign on the north gable.
// The terrace, its retaining wall and trees in front of the north gable are in the tile
// (riketssal.ts). See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Wall, createBuildingMaterial, frameBox, gableRoof, type GableRoofOptions, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    brick: new Color('#5f4a40'),
    plinth: new Color('#3b4352'),
    boards: new Color('#4c525a'),
    panel: new Color('#6c737c'),
    roof: new Color('#3e4248'),
    trim: new Color('#454b53'),
    white: new Color('#eceae4'),
    sash: new Color('#e2e0da'),
    door: new Color('#3a3f47'),
    step: new Color('#9a9892'),
    sign: new Color('#2d5ea6'),
    hatch: new Color('#6e7176'),
    signText: new Color('#f3f5f8'),
    plate: new Color('#e9e8e2'),
};

// heights above the building base (m), read off the references with the 12 m gable and the
// windows (about 1.2 m wide) as scale
const PLINTH = 0.55;
const BRICK = 2.6;                  // top of the brick, the dark band of boards above
const EAVE = 3.4;                   // roof top surface at the wall line
const PITCH = 0.32;                 // the hall: rise per metre (about 18°)
const PITCH_X = 0.41;               // the meeting room's cross gable (about 22°)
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
    const Wm = (VM - V0) / 2, VR = (V0 + VM) / 2;   // the hall's half width and its ridge line
    const hall: GableRoofOptions = {
        u0: U0, u1: U1, W: Wm, eave: EAVE, ridge: EAVE + Wm * PITCH, over: 0.45, gableOver: [0.4, 0.4],
        thick: T, colour: C.roof, under: C.trim, fascia: C.trim, steps: 0.34,
    };
    gableRoof(body, f.sub(0, VR, 0), hall);
    // the cross gable over the wing: its ridge runs across (along v) from the hall's ridge line to
    // the wing's west gable; turned a quarter, so its u is this frame's v. Over the wing a whole
    // roof; over the hall only what stands above the hall's roof, down to the valleys between them.
    const Wx = (U1 - UW) / 2, UX = (UW + U1) / 2;
    const cross: GableRoofOptions = {
        u0: 0, u1: V1 - VM, W: Wx, eave: EAVE, ridge: EAVE + Wx * PITCH_X, over: 0.4, gableOver: [0, 0.4],
        thick: T, colour: C.roof, under: C.trim, fascia: C.trim, steps: 0.34,
    };
    const xf = f.sub(UX, VM, Math.PI / 2);
    gableRoof(body, xf, cross);
    {
        // in xf: u = v - VM (negative over the hall), v = UX - u; the valley meets the hall's ridge
        // line where the two roofs are as high
        const dv = VR - VM, dHall = (cross.ridge - hall.ridge) / PITCH_X, P = xf.P;
        for (const s of [-1, 1]) {
            body.quad(P(dv, 0, cross.ridge), P(0, 0, cross.ridge), P(0, s * Wx, cross.eave), P(dv, s * dHall, hall.ridge), C.roof, xf.N(0, s * PITCH_X, 1));
            // the barge board on the east gable, over the hall's ridge
            body.quad(P(dv - 0.04, 0, cross.ridge + 0.02), P(dv - 0.04, s * dHall, hall.ridge + 0.02), P(dv - 0.04, s * dHall, hall.ridge - 0.2), P(dv - 0.04, 0, cross.ridge - 0.2), C.trim, xf.N(-1, 0, 0));
        }
        frameBox(body, xf, dv, 0, -0.12, 0.12, cross.ridge - 0.02, cross.ridge + 0.06, C.roof.clone().multiplyScalar(0.85));
    }

    // ---- walls -------------------------------------------------------------------------------
    const top = EAVE - T;
    const street = wall(U1, V0, 0, -1, U1 - U0);      // east, on Knutsgatan: a = 0 at the south end
    const north = wall(U0, V0, -1, 0, VM - V0);       // north gable, towards the viaduct
    const hallWest = wall(U0, VM, 0, 1, UW - U0);     // west wall of the hall, north of the wing
    const wingNorth = wall(UW, VM, -1, 0, V1 - VM);   // the wing's north wall (eaves)
    const wingWest = wall(UW, V1, 0, 1, U1 - UW);     // the wing's west gable, on the parking side
    const south = wall(U1, V1, 1, 0, V1 - V0);        // south end: the wing's eave wall, then the hall's gable
    // the cross gable's east end, over the hall's ridge (its lower part is inside the hall's roof)
    const crossEast = wall(U1, VR, 0, -1, U1 - UW);

    // brick between the plinth and the band of boards; under each window a panel of grey boards
    const masonry = (w: Wall, a0: number, a1: number, panels: [number, number][] = []) => {
        let a = a0;
        // where the ground falls away (the car park side) the brick goes on down under the plinth band
        if (low < PLINTH - 0.5) w.brick(a0, a1, low, PLINTH - 0.45, C.brick, 0.3);
        for (const [s0, s1] of [...panels].sort((p, q) => p[0] - q[0])) {
            if (s0 > a) w.brick(a, s0, PLINTH, BRICK, C.brick, 0.3);
            w.panels(s0, s1, PLINTH, SILL - 0.08, C.panel, 12, 0.16);
            w.brick(s0, s1, SILL - 0.08, BRICK, C.brick, 0.3);
            a = s1;
        }
        if (a1 > a) w.brick(a, a1, PLINTH, BRICK, C.brick, 0.3);
        w.boards(a0, a1, BRICK, top, C.boards, 0.4);
        w.block(a0, a1, BRICK - 0.06, BRICK, 0, 0.05, C.trim);                 // flashing over the brick
    };
    // windows: wide, white, two lights, their heads just under the band of boards
    const SILL = 1.35, WW = 1.2, WH = 1.1;
    const under = (as: number[]) => as.map((a) => [a - WW / 2 - 0.1, a + WW / 2 + 0.1] as [number, number]);
    const win: WindowOptions = { casing: C.white, sash: C.sash, casingW: 0.08, transom: null, sashes: 2, crown: false, recess: 0.09 };
    // along the street every 3 m or so (the Street View pictures show them all along)
    const W_STREET = Array.from({ length: 7 }, (_, i) => 2.1 + i * 3.1);
    // the other sides are guessed in the same style
    const W_HALLWEST = [2.6, 6.2], W_WINGWEST = [2.4, 9.0], W_SOUTH = [1.3, 3.55, 5.8, 2 * (V1 - VM) / 2 + 3.6, 2 * (V1 - VM) / 2 + 8.4];
    const DOOR = 6.6;
    for (const [w, as] of [[street, W_STREET], [hallWest, W_HALLWEST], [wingWest, W_WINGWEST], [south, W_SOUTH]] as const) {
        for (const a of as) w.window(a, SILL, WW, WH, win);
    }

    const Ww = V1 - VM;                                // the wing's width along the south wall
    masonry(street, 0, street.len, under(W_STREET));
    masonry(north, 0, north.len);
    north.gable(0, north.len, top, Wm, hall.ridge - T, C.boards, 0.41);
    masonry(hallWest, 0, hallWest.len, under(W_HALLWEST));
    masonry(wingNorth, 0, wingNorth.len);
    masonry(wingWest, 0, wingWest.len, [...under(W_WINGWEST), [DOOR - 1.0, DOOR + 1.0]]);
    wingWest.gable(0, wingWest.len, top, Wx, cross.ridge - T, C.boards, 0.42);
    masonry(south, 0, south.len, under(W_SOUTH));
    south.gable(Ww, south.len, top, Ww + Wm, hall.ridge - T, C.boards, 0.44);
    crossEast.gable(0, crossEast.len, top, Wx, cross.ridge, C.boards, 0.43);

    // a band of plinth all round under the brick (below it the brick goes on to the ground)
    frameBox(body, f, U0 - 0.04, U1 + 0.04, V0 - 0.04, VM + 0.04, PLINTH - 0.45, PLINTH, C.plinth);
    frameBox(body, f, UW - 0.04, U1 + 0.04, VM - 0.04, V1 + 0.04, PLINTH - 0.45, PLINTH, C.plinth);

    // the house number by the south end of the street side
    street.block(0.55, 0.95, 2.05, 2.33, 0, 0.02, C.plate);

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

    // ---- by the parking bays at the south end of the west gable: a small grey steel door, a
    // vent beside it and a blue disabled-parking sign over it (seen on the dashcam films)
    const ha = wingWest.len - 1.9;
    const [hu, hv] = wingWest.uv(ha, 0.4), [hx, , hz] = f.P(hu, hv, 0);
    const hy = Math.max(low + 0.3, ctx.props.heightAt(hx, hz) - g.base + 0.03);   // its sill on the ground
    wingWest.block(ha - 0.5, ha + 0.5, hy, hy + 2.0, 0, 0.06, C.trim);
    wingWest.block(ha - 0.44, ha + 0.44, hy + 0.03, hy + 1.95, 0.06, 0.075, C.hatch);
    wingWest.block(ha + 0.22, ha + 0.34, hy + 1.0, hy + 1.05, 0.075, 0.11, C.white);
    wingWest.block(ha + 0.85, ha + 1.1, hy + 1.55, hy + 1.75, 0.04, 0.07, C.trim);
    const sy0 = Math.min(hy + 2.35, BRICK - 0.75);
    wingWest.block(ha - 0.3, ha + 0.3, sy0, sy0 + 0.6, 0, 0.03, C.sign);
    wingWest.block(ha - 0.05, ha + 0.05, sy0 + 0.38, sy0 + 0.48, 0.03, 0.035, C.signText);
    wingWest.block(ha - 0.04, ha + 0.03, sy0 + 0.17, sy0 + 0.36, 0.03, 0.035, C.signText);
    wingWest.block(ha - 0.16, ha + 0.14, sy0 + 0.1, sy0 + 0.15, 0.03, 0.035, C.signText);

    // ---- sign on the north gable (plain: a blue board with white lettering stripes) -----------
    const sa = Wm, sy = top + 0.35;
    north.block(sa - 1.15, sa + 1.15, sy, sy + 0.62, 0, 0.05, C.sign);
    north.block(sa - 0.95, sa + 0.45, sy + 0.36, sy + 0.46, 0.05, 0.06, C.signText);
    north.block(sa - 0.95, sa + 0.15, sy + 0.16, sy + 0.24, 0.05, 0.06, C.signText);
    north.block(sa + 0.62, sa + 0.98, sy + 0.12, sy + 0.5, 0.05, 0.06, C.signText);
    north.block(sa + 0.67, sa + 0.93, sy + 0.17, sy + 0.45, 0.06, 0.065, C.sign);

    // ---- corners, gutters, downpipes ---------------------------------------------------------
    for (const w of [street, north, wingWest, south]) {
        w.block(0, 0.12, BRICK, top, 0, 0.03, C.trim);
        w.block(w.len - 0.12, w.len, BRICK, top, 0, 0.03, C.trim);
    }
    const gutter = (rf: LocalFrame, r: GableRoofOptions, u0: number, u1: number, sides: number[]) => {
        const over = r.over ?? 0.5, k = (r.ridge - r.eave) / r.W, ye = r.eave - over * k - T;
        for (const s of sides) {
            const v = s * (r.W + over + 0.07);
            frameBox(body, rf, u0, u1, v - 0.07, v + 0.07, ye - 0.12, ye + 0.02, C.trim);
        }
    };
    gutter(f.sub(0, VR, 0), hall, U0 - 0.4, U1 + 0.4, [-1]);
    gutter(f.sub(0, VR, 0), hall, U0 - 0.4, UW - 0.4, [1]);
    gutter(xf, cross, 0, V1 - VM + 0.4, [-1, 1]);
    for (const [w, a] of [[street, 0.3], [street, street.len - 0.3], [wingWest, 0.3], [wingWest, wingWest.len - 0.3]] as const) {
        w.block(a - 0.05, a + 0.05, 0.1, top + 0.1, 0.12, 0.22, C.trim);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of [street, north, hallWest, wingNorth, wingWest, south, crossEast]) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Rikets sal';
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});

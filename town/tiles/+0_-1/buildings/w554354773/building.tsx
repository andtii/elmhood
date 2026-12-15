// Rikets sal (Knutsgatan 12): a long, low single-storey meeting hall beside Knutsgatan, just
// south of the railway viaduct. Brown brick with light joints, a dark plinth band, dark grey boards
// under the eaves and in the gables, dark grey concrete tiles on a low-pitch gable roof with its
// ridge along the street. Along the street a row of tall white two-light windows, each over a panel
// of grey boards. The footprint is an L: the hall (12 m) along the street and the wing (7 m by
// 13 m) on the car park side under a steeper cross gable whose east gable stands just over the
// hall's ridge. On the car park side no windows, white doors with round lamps; at the south end the
// entrance under a canopy (riketssal.ts). The gravel bed, steps and forecourt are in the tile
// (riketssal.ts). See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Wall, bar, createBuildingMaterial, frameBox, gableRoof, type GableRoofOptions, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    brick: new Color('#674538'),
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
    hatch: new Color('#5a3e33'),
    cabinet: new Color('#8a8e92'),
    steel: new Color('#b9bcbf'),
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
const COURT = 0.35;                 // the doors' sills on the car park side: the gravel bed's and the steps' top (riketssal.ts)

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
        w.brick(a0, a1, low, PLINTH, C.brick, 0.3);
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
    const SILL = 1.05, WW = 1.2, WH = 1.4;
    const under = (as: number[]) => as.map((a) => [a - WW / 2 - 0.1, a + WW / 2 + 0.1] as [number, number]);
    const win: WindowOptions = { casing: C.white, sash: C.sash, casingW: 0.08, transom: null, sashes: 2, crown: false, recess: 0.09 };
    // along the street every 3 m or so; on the car park side none (photos), two in the wing's
    // south wall beside the entrance
    const W_STREET = Array.from({ length: 7 }, (_, i) => 2.1 + i * 3.1);
    const W_SOUTH = [1.6, 3.6];
    for (const [w, as] of [[street, W_STREET], [south, W_SOUTH]] as const) {
        for (const a of as) w.window(a, SILL, WW, WH, win);
    }
    // one small window high in the hall's west wall, by the north corner
    hallWest.window(1.2, 1.55, 0.6, 0.85, { ...win, sashes: 1 });

    const Ww = V1 - VM;                                // the wing's width along the south wall
    masonry(street, 0, street.len, under(W_STREET));
    masonry(north, 0, north.len);
    north.gable(0, north.len, top, Wm, hall.ridge - T, C.boards, 0.41);
    masonry(hallWest, 0, hallWest.len);
    masonry(wingNorth, 0, wingNorth.len);
    masonry(wingWest, 0, wingWest.len);
    wingWest.gable(0, wingWest.len, top, Wx, cross.ridge - T, C.boards, 0.42);
    masonry(south, 0, south.len, under(W_SOUTH));
    south.gable(Ww, south.len, top, Ww + Wm, hall.ridge - T, C.boards, 0.44);
    crossEast.gable(0, crossEast.len, top, Wx, cross.ridge, C.boards, 0.43);

    // a band of dark plinth along the foot of each wall: on the street side up to the panels, on
    // the car park side, where the ground falls away, at the ground under brick down to it (photos)
    for (const w of [street, north, hallWest, wingNorth, wingWest, south]) {
        let gnd = Infinity;
        for (let i = 0; i <= 8; i++) {
            const [u, v] = w.uv((w.len * i) / 8, 0.3);
            gnd = Math.min(gnd, ctx.props.heightAt(...xz(f, u, v)) - g.base);
        }
        w.block(-0.04, w.len + 0.04, low, Math.min(PLINTH, Math.max(low + 0.3, gnd + 0.35)), 0, 0.04, C.plinth);
    }

    // the house number by the south end of the street side
    street.block(0.55, 0.95, 2.05, 2.33, 0, 0.02, C.plate);

    // ---- doors (photos): white single doors with a round lamp beside them --------------------
    const plain = { colour: C.white, casing: C.white, crown: false } as const;
    const lamp = (w: Wall, a: number, y: number) => w.block(a - 0.13, a + 0.13, y - 0.13, y + 0.13, 0, 0.12, C.white);
    // in the hall's west wall, onto the gravel bed in the corner
    hallWest.door(4.6, COURT, 1.0, 2.1, plain);
    lamp(hallWest, 5.55, COURT + 1.95);
    // in the wing's north wall, at the top of the steps up from the car park (riketssal.ts), a
    // handrail on the wall beside the steps and a grey cabinet by the door
    const dn = V1 - 3.3 - VM;
    wingNorth.door(dn, COURT, 1.0, 2.1, plain);
    lamp(wingNorth, dn - 0.95, COURT + 1.95);
    wingNorth.block(dn - 2.1, dn - 1.4, COURT, COURT + 1.15, 0, 0.4, C.cabinet);
    {
        const [u0, v0] = wingNorth.uv(dn + 0.6, 0.06), [u1, v1] = wingNorth.uv(wingNorth.len + 0.3, 0.06);
        const g1 = ctx.props.heightAt(...xz(f, u1, v1 - 0.0)) - g.base;
        bar(body, f.P(u0, v0, COURT + 0.9), f.P(u1, v1, g1 + 0.9), 0.025, C.steel, 6);
    }
    // the entrance, in the south wall by the corner where the hall's gable stands out, under the
    // canopy (riketssal.ts)
    south.door(Ww - 0.7, COURT, 1.0, 2.1, plain);
    south.block(Ww + 0.25, Ww + 0.75, 1.4, 1.75, 0, 0.02, C.plate);
    // plain plates on the gables, the lettering left out
    wingWest.block(wingWest.len / 2 - 0.9, wingWest.len / 2 + 0.3, top + 0.45, top + 0.85, 0, 0.04, C.plate);
    wingWest.block(wingWest.len / 2 + 0.35, wingWest.len / 2 + 0.75, top + 0.45, top + 0.85, 0, 0.04, C.sign);
    south.block(Ww + Wm + 0.6, Ww + Wm + 1.6, top + 0.3, top + 1.3, 0, 0.04, C.sign);

    // ---- by the parking bays at the south end of the west gable: a small grey steel door, a
    // vent beside it and a blue disabled-parking sign over it (seen on the dashcam films)
    const ha = wingWest.len - 1.9;
    const [hu, hv] = wingWest.uv(ha, 0.4), [hx, , hz] = f.P(hu, hv, 0);
    const hy = Math.max(low + 0.3, ctx.props.heightAt(hx, hz) - g.base + 0.03);   // its sill on the ground
    wingWest.block(ha - 0.5, ha + 0.5, hy + 1.38, hy + 1.46, 0, 0.1, C.trim);              // its flashing
    wingWest.block(ha - 0.45, ha + 0.45, hy, hy + 1.38, 0, 0.03, C.hatch);
    wingWest.block(ha - 0.36, ha - 0.24, hy + 0.7, hy + 0.74, 0.03, 0.07, C.white);
    wingWest.block(ha + 0.85, ha + 1.1, hy + 1.0, hy + 1.18, 0, 0.03, C.trim);              // the vent
    // the sign: a wheelchair, roughly
    const sy0 = hy + 1.85, sa0 = ha - 0.15;
    wingWest.block(sa0 - 0.3, sa0 + 0.3, sy0, sy0 + 0.6, 0, 0.03, C.sign);
    const px = (a0: number, a1: number, y0: number, y1: number) => wingWest.block(sa0 + a0, sa0 + a1, sy0 + y0, sy0 + y1, 0.03, 0.035, C.signText);
    px(-0.1, -0.03, 0.44, 0.51);                                     // head
    px(-0.1, -0.05, 0.25, 0.42);                                     // back
    px(-0.1, 0.08, 0.25, 0.29);                                      // seat
    px(0.06, 0.1, 0.1, 0.29);                                        // shin
    px(-0.17, 0.05, 0.08, 0.11); px(-0.17, 0.05, 0.25 - 0.02, 0.25); // the wheel, a square ring
    px(-0.17, -0.14, 0.08, 0.25); px(0.02, 0.05, 0.08, 0.18);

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

const xz = (f: LocalFrame, u: number, v: number): [number, number] => { const [x, , z] = f.P(u, v, 0); return [x, z]; };

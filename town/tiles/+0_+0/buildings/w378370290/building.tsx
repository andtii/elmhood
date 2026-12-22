// Stinsahuset (Stortorget 2): the old station master's house beside the station. A two-storey
// ochre board-and-batten house from the railway era: main block with a gable roof and a centred
// dormer, a lower two-storey wing at the east end (towards S:a Torggatan) with a double door,
// a tall open veranda with white fretwork in front of the main door, white window casings with
// crown boards, a belt between the floors, dark tile-profile sheet roof, brick chimneys.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import {
    LocalFrame, MeshBuilder, Wall, createBuildingMaterial, dormer, frameBox, gableRoof,
    type GableRoofOptions, type WindowOptions,
} from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    ochre: new Color('#d6a048'),
    casing: new Color('#f1ebdb'),
    sash: new Color('#3a3c36'),
    roof: new Color('#4a4642'),
    plinth: new Color('#6f6c66'),
    brick: new Color('#8b4535'),
    white: new Color('#eeeae0'),
    deck: new Color('#b8b2a5'),
    doorWing: new Color('#5a3a24'),
    doorMain: new Color('#2c211a'),
};

// heights above the building base (m), read off Street View with the 17.6 m facade as scale
const PLINTH = 0.3;
const BELT = 3.4;
const EAVE_M = 7.3, EAVE_W = 6.0;     // roof top surface at the wall line: main block, east wing
const PITCH_M = 0.6, PITCH_W = 0.36;  // rise per metre
const WING = 2.45;                    // east wing length along the facade
const T = 0.16;                       // roof thickness

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);       // u east (along the long side), v south, y up
    const L = g.obb.len / 2, W = g.obb.wid / 2;
    const ue = L - WING;              // main block / wing junction
    const body = new MeshBuilder();
    // ground relative to the floor (base = highest ground along the footprint)
    const low = (g.ground ?? g.base) - g.base - 0.3;
    const groundAt = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };

    const win: WindowOptions = { casing: C.casing, sash: C.sash, casingW: 0.12, transom: 0.68 };
    const wallTopM = EAVE_M - T, wallTopW = EAVE_W - T;

    // ---- roofs -------------------------------------------------------------------------------
    const mainRoof: GableRoofOptions = {
        u0: -L, u1: ue, W, eave: EAVE_M, ridge: EAVE_M + W * PITCH_M, over: 0.55, gableOver: [0.55, 0.55],
        thick: T, colour: C.roof, under: C.ochre, fascia: C.ochre, steps: 0.37,
    };
    gableRoof(body, f, mainRoof);
    const wingRoof: GableRoofOptions = {
        u0: ue, u1: L, W, eave: EAVE_W, ridge: EAVE_W + W * PITCH_W, over: 0.45, gableOver: [0, 0.6],
        thick: T, colour: C.roof, under: C.ochre, fascia: C.ochre, steps: 0.37,
    };
    gableRoof(body, f, wingRoof);

    // ---- walls (a runs left to right seen from outside) ---------------------------------------
    const north = new Wall(body, f, L, -W, -1, 0, 0, -1, 2 * L);           // a = 0 at the east corner
    const south = new Wall(body, f, -L, W, 1, 0, 0, 1, 2 * L);             // a = 0 at the west corner
    const east = new Wall(body, f, L, W, 0, -1, 1, 0, 2 * W);              // wing gable, a = 0 at the south corner
    const eastMain = new Wall(body, f, ue, W, 0, -1, 1, 0, 2 * W);         // main gable above the wing roof
    const west = new Wall(body, f, -L, -W, 0, 1, -1, 0, 2 * W);            // a = 0 at the north corner

    north.boards(0, WING, PLINTH, wallTopW, C.ochre, 0.31);
    north.boards(WING, 2 * L, PLINTH, wallTopM, C.ochre, 0.32);
    south.boards(0, 2 * L - WING, PLINTH, wallTopM, C.ochre, 0.33);
    south.boards(2 * L - WING, 2 * L, PLINTH, wallTopW, C.ochre, 0.34);
    east.boards(0, 2 * W, PLINTH, wallTopW, C.ochre, 0.35);
    east.gable(0, 2 * W, wallTopW, W, wingRoof.ridge - T, C.ochre, 0.35);
    eastMain.boards(0, 2 * W, wallTopW - 0.4, wallTopM, C.ochre, 0.36);
    eastMain.gable(0, 2 * W, wallTopM, W, mainRoof.ridge - T, C.ochre, 0.36);
    west.boards(0, 2 * W, PLINTH, wallTopM, C.ochre, 0.37);
    west.gable(0, 2 * W, wallTopM, W, mainRoof.ridge - T, C.ochre, 0.37);

    // corner boards, the belt between the floors, a frieze board under the eaves
    for (const [w, top] of [[north, wallTopM], [south, wallTopM], [east, wallTopW], [west, wallTopM]] as const) {
        w.block(0, 0.15, PLINTH, top, 0, 0.03, C.ochre);
        w.block(w.len - 0.15, w.len, PLINTH, top, 0, 0.03, C.ochre);
        w.belt(0, w.len, BELT, 0.16, C.ochre);
    }
    north.block(WING - 0.08, WING + 0.08, PLINTH, wallTopW, 0, 0.03, C.ochre);
    south.block(2 * L - WING - 0.08, 2 * L - WING + 0.08, PLINTH, wallTopW, 0, 0.03, C.ochre);
    for (const [w, a0, a1, top] of [
        [north, WING, 2 * L, wallTopM], [north, 0, WING, wallTopW], [south, 0, 2 * L - WING, wallTopM],
        [south, 2 * L - WING, 2 * L, wallTopW], [east, 0, 2 * W, wallTopW], [west, 0, 2 * W, wallTopM],
    ] as const) w.block(a0, a1, top - 0.32, top - 0.02, 0, 0.025, C.ochre);    // behind the windows' crowns
    frameBox(body, f, -L - 0.04, L + 0.04, -W - 0.04, W + 0.04, low, PLINTH, C.plinth);

    // ---- north facade (towards Stortorget / the station square) -------------------------------
    const am = WING + (2 * L - WING) / 2; // centre of the main block
    const G0 = 0.75, GH = 2.05, U0 = 4.3, UH = 1.6;
    for (const [d, w] of [[-5.1, 1.2], [-1.8, 0.8], [0, 1.25], [1.85, 0.85], [5.1, 1.2]] as const) north.window(am + d, U0, w, UH, win);
    north.window(am - 5.1, G0, 1.2, GH, win);
    north.window(am - 1.8, G0, 0.8, GH, win);
    north.window(am + 1.9, G0, 0.8, GH, win);
    north.window(am + 3.75, G0 + 0.05, 0.95, GH - 0.1, { ...win, transom: null, grid: [2, 4] });
    north.window(am + 5.6, G0, 1.2, GH, win);
    north.door(am + 0.45, 0.38, 1.05, 2.45, { colour: C.doorMain, casing: C.casing, double: true, glazed: 0.35, sash: C.sash });
    north.door(1.3, 0.2, 1.4, 2.3, { colour: C.doorWing, casing: C.casing, double: true });
    frameBox(body, f, L - 2.05, L - 0.55, -W - 0.45, -W, low, 0.2, C.plinth); // stone step at the wing door

    // veranda: raised deck, four tall white posts, fretwork brackets, shed roof, balustrades
    const posts = [am - 2.55, am - 0.17, am + 2.05, am + 4.37];
    const vf = 0.38, vd = 2.05, vt = 3.95;
    north.block(posts[0] - 0.25, posts[3] + 0.25, low, vf, 0, vd + 0.08, C.deck);
    for (const a of posts) north.block(a - 0.075, a + 0.075, vf, vt, vd - 0.15, vd, C.white);
    north.block(posts[0] - 0.3, posts[3] + 0.3, vt - 0.22, vt, vd - 0.17, vd + 0.02, C.white);           // beam
    north.block(posts[0] - 0.3, posts[3] + 0.3, vt - 0.3, vt - 0.22, vd - 0.12, vd - 0.03, C.white);     // drop board
    {
        // shed roof from the wall down to the front, with an overhang
        const a0 = posts[0] - 0.6, a1 = posts[3] + 0.6, yw = vt + 0.35, yf = vt - 0.02, of = vd + 0.3;
        const k = (yw - yf) / of;
        const n = f.N(0, -1, 1 / k);
        body.quad(north.at(a0, yw, 0), north.at(a1, yw, 0), north.at(a1, yf, of), north.at(a0, yf, of), C.roof, n);
        body.quad(north.at(a0, yw - 0.1, 0), north.at(a1, yw - 0.1, 0), north.at(a1, yf - 0.1, of), north.at(a0, yf - 0.1, of), C.white, [0, -1, 0]);
        north.block(a0, a1, yf - 0.16, yf + 0.02, of - 0.03, of, C.white);
        body.quad(north.at(a0, yw, 0), north.at(a0, yf, of), north.at(a0, yf - 0.16, of), north.at(a0, yw - 0.1, 0), C.white, f.N(1, 0, 0));
        body.quad(north.at(a1, yw, 0), north.at(a1, yf, of), north.at(a1, yf - 0.16, of), north.at(a1, yw - 0.1, 0), C.white, f.N(-1, 0, 0));
    }
    // fretwork: pairs of brackets under the beam at every post, a small one towards the wall
    for (const a of posts) {
        for (const s of [-1, 1]) {
            const o = vd - 0.075;
            const e = a + s * 0.42, y0 = vt - 0.3;
            for (const out of [o - 0.03, o + 0.03]) {
                body.tri(north.at(a + s * 0.07, y0, out), north.at(e, y0, out), north.at(a + s * 0.07, y0 - 0.42, out), C.white, f.N(0, out < o ? 1 : -1, 0));
            }
        }
        // little pendant drop under the beam between brackets
        north.block(a - 0.04, a + 0.04, vt - 0.55, vt - 0.3, vd - 0.12, vd - 0.04, C.white);
    }
    // balustrades in the outer bays and along the ends, open middle bay with steps
    const rail = (a0: number, a1: number) => {
        north.block(a0, a1, vf + 0.08, vf + 0.15, vd - 0.12, vd - 0.04, C.white);
        north.block(a0, a1, vf + 0.6, vf + 0.7, vd - 0.14, vd - 0.02, C.white);
        for (let a = a0 + 0.06; a < a1 - 0.04; a += 0.11) north.block(a, a + 0.07, vf + 0.15, vf + 0.6, vd - 0.1, vd - 0.07, C.white);
    };
    rail(posts[0] + 0.075, posts[1] - 0.075);
    rail(posts[2] + 0.075, posts[3] - 0.075);
    for (const a of [posts[0], posts[3]]) {
        const side = new Wall(body, f, L - a, -W, 0, -1, a === posts[0] ? 1 : -1, 0, vd);
        side.block(0.05, vd - 0.1, vf + 0.6, vf + 0.7, -0.06, 0.06, C.white);
        side.block(0.05, vd - 0.1, vf + 0.08, vf + 0.15, -0.04, 0.04, C.white);
        for (let a2 = 0.1; a2 < vd - 0.15; a2 += 0.11) side.block(a2, a2 + 0.07, vf + 0.15, vf + 0.6, -0.02, 0.02, C.white);
    }
    // steps from the deck down to the ground in front of the middle bay
    const [su, sv] = north.uv((posts[1] + posts[2]) / 2, vd + 0.6);
    const drop = vf - groundAt(su, sv), nSteps = Math.max(2, Math.round(drop / 0.17));
    for (let i = 0; i < nSteps - 1; i++) {
        const top = vf - ((i + 1) * drop) / nSteps;
        north.block(posts[1] + 0.1, posts[2] - 0.1, low, top, vd + 0.08, vd + 0.08 + 0.3 * (i + 1), C.deck);
    }

    // dormers (north from Street View; the south one is assumed symmetric)
    for (const side of [-1, 1] as const) {
        const front = dormer(body, f, mainRoof, {
            u: side < 0 ? L - am : -L + (2 * L - WING) / 2, side, halfWidth: 1.25, eave: 7.6, ridge: 9.7, over: 0.55, front: 0.3,
            colour: C.roof, under: C.ochre, wall: C.ochre, seed: 0.5,
        });
        for (const d of [-0.42, 0.42]) front.window(1.25 + d, 7.5, 0.62, 0.85, { ...win, crown: false, transom: null, casingW: 0.1 });
        front.done();
    }

    // ---- east end (wing gable towards S:a Torggatan) and the main gable above it -------------
    for (const [sill, h] of [[0.8, 2.0], [4.15, 1.3]] as const) {
        east.window(3.3 - 0.45, sill, 0.7, h, win);
        east.window(3.3 + 0.45, sill, 0.7, h, win);
        east.window(7.7, sill, 0.8, h, win);
    }
    east.window(W, wallTopW + 0.25, 0.5, 0.7, { ...win, transom: null, crown: false, casingW: 0.1 });
    eastMain.window(W + 0.6, 8.15, 0.55, 0.85, { ...win, transom: null, crown: false, casingW: 0.1 });

    // ---- south and west (not seen in the reference: plausible, mirrored from the north) -------
    const amS = (2 * L - WING) / 2;
    for (const [d, w] of [[-5.1, 1.2], [-1.8, 0.8], [0, 1.25], [1.85, 0.85], [5.1, 1.2]] as const) {
        south.window(amS + d, U0, w, UH, win);
        if (d !== 0) south.window(amS + d, G0, w, GH, win);
    }
    south.door(amS, 0.2, 1.0, 2.3, { colour: C.doorWing, casing: C.casing, glazed: 0.3, sash: C.sash });
    south.window(2 * L - WING / 2, G0, 0.8, GH, win);
    south.window(2 * L - WING / 2, 4.15, 0.8, 1.3, win);
    for (const a of [W - 2.3, W + 2.3]) {
        west.window(a, G0, 1.1, GH, win);
        west.window(a, U0, 1.1, UH, win);
    }
    west.window(W, 8.1, 0.6, 0.95, { ...win, transom: null, crown: false, casingW: 0.1 });

    // ---- chimneys, gutters, downpipes --------------------------------------------------------
    for (const u of [L - am + 3.3, L - am - 1.0]) {
        frameBox(body, f, u - 0.3, u + 0.3, -0.35, 0.35, mainRoof.ridge - 1.2, mainRoof.ridge + 0.95, C.brick);
        frameBox(body, f, u - 0.36, u + 0.36, -0.41, 0.41, mainRoof.ridge + 0.95, mainRoof.ridge + 1.05, C.plinth);
    }
    for (const [r, u0, u1] of [[mainRoof, -L - 0.55, ue], [wingRoof, ue, L + 0.6]] as const) {
        const over = r.over ?? 0.5, ye = r.eave - over * PITCH_M - T;
        for (const s of [-1, 1]) {
            const v = s * (r.W + over + 0.07);
            frameBox(body, f, u0, u1, v - 0.07, v + 0.07, ye - 0.12, ye + 0.02, C.ochre);
        }
    }
    for (const [w, a, top] of [[north, WING + 0.12, wallTopM], [north, 2 * L - 0.12, wallTopM], [south, 0.12, wallTopM], [south, 2 * L - WING - 0.12, wallTopM], [east, 0.12, wallTopW], [east, 2 * W - 0.12, wallTopW]] as const) {
        w.block(a - 0.05, a + 0.05, 0.15, top + 0.1, 0.12, 0.22, C.ochre);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of [north, south, east, eastMain, west]) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Stinsahuset';
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});

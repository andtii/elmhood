// Handverksgatan 9 (OSM w1408945087): the block between Eriksgatan and Hantverksgatan north of the
// MUFF / Thai Palace houses. In OSM it is one footprint, an "H" of three parts:
//   - the Hantverksgatan wing, along the street.
//       - Its northern two thirds are three storeys and an attic under a steep dark roof, with a
//         row of gable dormers facing the street, Juliet balconies, and glazed offices on the
//         ground floor.
//       - The southern third is two storeys under a low roof: a dark grey ground floor with a
//         garage door and steel doors, and a beige upper floor.
//       - The north gable is tall and plain.
//   - the west block: two storeys of beige render under a low grey gable roof. A red-tiled
//     single-storey lean-to (Studio 19, Punkan) stands along its west side, by the garden café.
//   - a two-storey link between the two, with open yards north and south of it.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Wall, createBuildingMaterial, frameBox, gableRoof, type GableRoofOptions, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { TileWall } from '../../wall.ts';

const C = {
    render: new Color('#ddd3bf'),
    renderW: new Color('#d6cdb9'),
    band: new Color('#4a4d52'),
    roof: new Color('#33363a'),
    roofW: new Color('#6b6e70'),
    tiles: new Color('#9a4a32'),
    soffit: new Color('#e2ded6'),
    white: new Color('#efeee9'),
    frame: new Color('#c8ccd0'),
    steel: new Color('#c4c6c4'),
    garage: new Color('#3b4046'),
    rail: new Color('#d8dadb'),
    lean: new Color('#e3dccb'),
    metal: new Color('#9ea3a8'),
};

// frame: u runs south along Hantverksgatan, v west (v = VE is the street wall)
const UN = -18.16, US = 18.17;              // north and south ends
const VE = -13.79, VEW = -5.9;              // Hantverksgatan wall, back wall of the wing
const VWE = -1.5, VWW = 13.0, VL = 9.9;     // west block: east and west walls, lean-to line
const UL0 = 2.3, UL1 = 6.4;                 // the link
const USPLIT = 4.0;                         // three storeys north of this, two south of it

// heights above each part's zero (set from the terrain)
const GF = 3.3, F2 = 6.15, EAVE3 = 9.35, PITCH3 = 1.0;   // tall part of the wing
const EAVE2 = 6.5, PITCH2 = 0.22;                        // low part of the wing
const EAVEW = 6.4, PITCHW = 0.32;                        // west block
const T = 0.16;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const low = (g.ground ?? g.base) - g.base - 0.3;
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    // Hantverksgatan is the high side; the west block stands on the lower ground towards Eriksgatan
    const ze = ground(-4, VE - 1.5) + 0.05;
    const zs = ground(12, VE - 1.5) + 0.05;
    const zw = Math.min(ze, ground(0, (VWE + VWW) / 2) + 0.4);

    const walls: Wall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.07, transom: null, sashes: 2, crown: false, recess: 0.14 };
    const win1: WindowOptions = { ...win, sashes: 1 };
    const sill = (w: Wall, a0: number, a1: number, y: number) => w.block(a0, a1, y - 0.06, y, -0.02, 0.09, C.metal);
    /** a French window with a Juliet balcony rail in front */
    const juliet = (w: Wall, a: number, y0: number, h: number) => {
        w.window(a, y0, 0.9, h, win1);
        w.block(a - 0.6, a + 0.6, y0 + 0.95, y0 + 1.0, 0.05, 0.3, C.rail);
        for (let i = 0; i <= 8; i++) w.block(a - 0.6 + i * 0.15 - 0.012, a - 0.6 + i * 0.15 + 0.012, y0 + 0.05, y0 + 0.95, 0.27, 0.3, C.rail);
        w.block(a - 0.6, a + 0.6, y0 + 0.05, y0 + 0.08, 0.05, 0.3, C.rail);
    };

    const shown = new Group();
    const made: { dispose(): void }[] = [];
    ctx.onUnmounted(() => { for (const d of made) d.dispose(); });
    // built a part a frame (world/steps.ts): it is a lot for one
    void inParts(ctx, shown, (function* () {
        // =============================== Hantverksgatan wing ===============================
        const We = (VEW - VE) / 2, VC = (VE + VEW) / 2;
        const y3 = (h: number) => ze + h, y2 = (h: number) => zs + h;
        const eave3 = y3(EAVE3), ridge3 = eave3 + We * PITCH3, top3 = eave3 - T;
        const eave2 = y2(EAVE2), ridge2 = eave2 + We * PITCH2, top2 = eave2 - T;

        // facing east (v < 0 side): (nu, nv) = (0, -1), a runs from south to north seen from outside
        const sT = wall(USPLIT, VE, 0, -1, USPLIT - UN);       // tall part, a = 0 at USPLIT (south end)
        const sL = wall(US, VE, 0, -1, US - USPLIT);           // low part, a = 0 at the south end
        const nG = wall(UN, VE, -1, 0, VEW - VE);              // north gable, a = 0 at the street corner
        const bT = wall(UN, VEW, 0, 1, UL0 - UN);              // back of the tall part, facing the north yard
        const bL = wall(UL1, VEW, 0, 1, US - UL1);             // back of the low part, facing the south yard
        const sE = wall(US, VEW, 1, 0, VEW - VE);               // south end (meets the Thai Palace block)
        // tall/low step: the tall part's gable end shows above the low roof, facing south
        const step = wall(USPLIT, VEW, 1, 0, VEW - VE);

        // render above a dark grey ground floor band
        for (const w of [sT, nG, bT]) { w.plain(0, w.len, low, y3(GF), C.band); w.plain(0, w.len, y3(GF), top3, C.render); }
        for (const w of [sL, bL, sE]) { w.plain(0, w.len, low, y2(GF), C.band); w.plain(0, w.len, y2(GF), top2, C.render); }
        step.plain(0, step.len, top2 + T, top3, C.render);
        body.tri(nG.at(0, top3), nG.at(nG.len, top3), nG.at(We, ridge3 - T), C.render, nG.n);
        body.tri(step.at(0, top3), step.at(step.len, top3), step.at(We, ridge3 - T), C.render, step.n);
        body.tri(sE.at(0, top2), sE.at(sE.len, top2), sE.at(We, ridge2 - T), C.render, sE.n);
        for (const w of [sT, nG, bT]) w.block(0, w.len, y3(GF) - 0.05, y3(GF) + 0.06, 0, 0.1, C.metal);
        for (const w of [sL, bL, sE]) w.block(0, w.len, y2(GF) - 0.05, y2(GF) + 0.06, 0, 0.1, C.metal);

        // ground floor, tall part: office glazing in light frames, the entrance (No. 9) at the south end
        {
            const a0 = 2.2, a1 = sT.len - 0.4, n = Math.round((a1 - a0) / 1.6), b = (a1 - a0) / n;
            for (let i = 0; i < n; i++) {
                const g0 = a0 + i * b + 0.05, g1 = a0 + (i + 1) * b - 0.05;
                sT.holes.push([g0, g1, y3(0.25), y3(GF - 0.35)]);
                sT.pane(g0, g1, y3(0.25), y3(GF - 0.35), -0.1, 0.15 + (i % 5) * 0.17);
                sT.block(g1, g1 + 0.1, y3(0.25), y3(GF - 0.35), -0.1, 0.02, C.frame);
            }
            sT.block(a0, a1, y3(GF - 0.35), y3(GF - 0.27), -0.1, 0.02, C.frame);
            sT.block(a0, a1, y3(0.17), y3(0.25), -0.1, 0.02, C.frame);
            sT.block(a0 - 0.1, a0, y3(0.25), y3(GF - 0.35), -0.1, 0.02, C.frame);
            sT.door(1.0, y3(0.05), 1.15, 2.3, { colour: C.frame, casing: C.frame, glazed: 0.85, sash: C.frame, fanlight: 0.5, crown: false });
        }
        // upper floors, tall part: pairs of windows and Juliet balconies in bays of 4.4 m
        {
            const bays = Math.floor((sT.len - 1.0) / 4.4);
            for (let i = 0; i < bays; i++) {
                const a = 1.6 + i * 4.4;
                for (const yy of [y3(GF + 0.95), y3(F2 + 0.9)]) {
                    sT.window(a, yy, 1.0, 1.3, win); sill(sT, a - 0.6, a + 0.6, yy);
                    sT.window(a + 1.35, yy, 1.0, 1.3, win); sill(sT, a + 0.75, a + 1.95, yy);
                    juliet(sT, a + 2.9, yy - 0.75, 2.05);
                }
            }
            for (const yy of [y3(GF + 0.95), y3(F2 + 0.9)]) for (const a of [1.5, 4.5]) { bT.window(a + 2, yy, 1.0, 1.3, win); bT.window(a + 10, yy, 1.0, 1.3, win); }
        }
        // ground floor, low part: steel doors, a garage door, small vents; upper floor windows
        sL.door(1.6, y2(0.05), 1.0, 2.15, { colour: C.steel, casing: C.steel, glazed: 0, crown: false });
        sL.door(5.0, y2(0.05), 1.0, 2.15, { colour: C.steel, casing: C.steel, glazed: 0, crown: false });
        {
            const ga = 9.2, gw = 3.0;
            sL.holes.push([ga - gw / 2, ga + gw / 2, y2(0.02), y2(2.75)]);
            sL.rect(ga - gw / 2, ga + gw / 2, y2(0.02), y2(2.75), -0.12, C.garage);
            for (let i = 1; i < 12; i++) sL.block(ga - gw / 2, ga + gw / 2, y2(i * 0.23) - 0.01, y2(i * 0.23) + 0.01, -0.12, -0.1, C.band);
            sL.block(ga - gw / 2 - 0.08, ga + gw / 2 + 0.08, y2(2.75), y2(2.85), 0, 0.04, C.metal);
            sL.block(3.2, 4.0, y2(2.5), y2(2.85), 0, 0.03, C.metal);
        }
        for (const a of [1.8, 4.2, 6.6]) { sL.window(a, y2(GF + 0.95), 1.0, 1.3, win); sill(sL, a - 0.6, a + 0.6, y2(GF + 0.95)); }
        juliet(sL, 9.0, y2(GF + 0.2), 2.05);
        for (const a of [10.6, 12.4]) { sL.window(a, y2(GF + 0.95), 1.0, 1.3, win); sill(sL, a - 0.6, a + 0.6, y2(GF + 0.95)); }
        for (const a of [2.5, 6.5, 10]) bL.window(a, y2(GF + 0.95), 1.0, 1.3, win);

        // roofs: steep dark roof over the tall part, a low metal roof over the low part
        const roofT: GableRoofOptions = { u0: UN, u1: USPLIT, W: We, eave: eave3, ridge: ridge3, over: 0.45, gableOver: [0.15, 0.15], thick: T, colour: C.roof, under: C.soffit, fascia: C.white };
        gableRoof(body, f.sub(0, VC, 0), roofT);
        gableRoof(body, f.sub(0, VC, 0), { u0: USPLIT, u1: US, W: We, eave: eave2, ridge: ridge2, over: 0.35, gableOver: [0, 0.1], thick: T, colour: C.roofW, under: C.soffit, fascia: C.white });
        // gable dormers on the street side, standing a little behind the wall line
        const k = PITCH3;
        const DORMERS = [3.3, 7.7, 12.1, 16.5].filter((a) => a < sT.len - 1.5);
        for (const a of DORMERS) {
            const u = USPLIT - a, hw = 0.95, inset = 0.5, vf = VE + inset;
            const yb = eave3 + inset * k, wallTop = yb + 2.3, dr = wallTop + T + hw * 0.9;
            const front = new TileWall(body, f, u + hw, vf, -1, 0, 0, -1, 2 * hw);
            walls.push(front);
            front.plain(0, 2 * hw, yb - 0.1, wallTop, C.render);
            juliet(front, hw, yb + 0.1, 2.0);
            body.tri(front.at(0, wallTop), front.at(2 * hw, wallTop), front.at(hw, dr - T), C.render, front.n);
            const back = (dr - eave3) / k + 0.3 - inset;
            gableRoof(body, f.sub(u, vf, Math.PI / 2), { u0: 0, u1: back, W: hw, eave: wallTop + T, ridge: dr, over: 0.25, gableOver: [0.3, 0], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
            for (const s of [-1, 1]) {
                const cu = u + s * hw, d = (wallTop - yb) / k;
                body.tri(f.P(cu, vf, yb), f.P(cu, vf, wallTop), f.P(cu, vf + d, wallTop), C.render, f.N(s, 0, 0));
            }
        }
        // gutters and downpipes on the street side
        frameBox(body, f, UN - 0.15, USPLIT, VE - 0.52, VE - 0.38, eave3 - 0.45 * k - T - 0.12, eave3 - 0.45 * k - T + 0.02, C.metal);
        frameBox(body, f, USPLIT, US, VE - 0.42, VE - 0.28, eave2 - 0.35 * PITCH2 - T - 0.12, eave2 - 0.35 * PITCH2 - T + 0.02, C.metal);
        for (const a of [0.3, 8.9, sT.len - 0.3]) sT.block(a - 0.05, a + 0.05, y3(GF + 0.1), top3, 0.36, 0.46, C.metal);
        for (const a of [0.3, sL.len - 0.3]) sL.block(a - 0.05, a + 0.05, y2(GF + 0.1), top2, 0.26, 0.36, C.metal);

        yield;
        // =============================== west block, link, lean-to ===============================
        const yw = (h: number) => zw + h;
        const Ww = (VL - VWE) / 2, VCW = (VWE + VL) / 2;
        const eaveW = yw(EAVEW), ridgeW = eaveW + Ww * PITCHW, topW = eaveW - T;
        const wEn = wall(UL0, VWE, 0, -1, UL0 - UN);           // east wall facing the north yard
        const wEs = wall(US, VWE, 0, -1, US - UL1);            // east wall facing the south yard
        const wN = wall(UN, VWE, -1, 0, VL - VWE);              // north wall
        const wS = wall(US, VL, 1, 0, VL - VWE);              // south wall (towards the MUFF garden)
        for (const w of [wEn, wEs, wN, wS]) { w.plain(0, w.len, low, yw(2.9), C.band); w.plain(0, w.len, yw(2.9), topW, C.renderW); }
        body.tri(wN.at(0, topW), wN.at(wN.len, topW), wN.at(Ww, ridgeW - T), C.renderW, wN.n);
        body.tri(wS.at(0, topW), wS.at(wS.len, topW), wS.at(Ww, ridgeW - T), C.renderW, wS.n);
        for (const w of [wEn, wEs]) for (let a = 1.6; a < w.len - 0.8; a += 3.2) { w.window(a, yw(1.0), 1.0, 1.3, win); w.window(a, yw(3.9), 1.0, 1.3, win); }
        for (const a of [2.6, 7.0]) { wS.window(a, yw(3.9), 1.0, 1.3, win); wS.window(a, yw(1.0), 1.0, 1.3, win); }
        wN.door(3.0, yw(0.05), 1.0, 2.15, { colour: C.steel, casing: C.steel, glazed: 0, crown: false });
        gableRoof(body, f.sub(0, VCW, 0), { u0: UN, u1: US, W: Ww, eave: eaveW, ridge: ridgeW, over: 0.4, gableOver: [0.2, 0.2], thick: T, colour: C.roofW, under: C.soffit, fascia: C.white });
        frameBox(body, f, -6, -3.6, VCW - 1.2, VCW + 1.2, ridgeW - 0.4, ridgeW + 0.7, C.metal);   // fan housing on the roof
        // the link between wing and block: two storeys, flat roof
        {
            const lN = wall(UL0, VEW, -1, 0, VWE - VEW);       // facing the north yard: a from west to east
            const lS = wall(UL1, VWE, 1, 0, VWE - VEW);
            for (const w of [lN, lS]) { w.plain(0, w.len, low, yw(2.9), C.band); w.plain(0, w.len, yw(2.9), yw(EAVEW), C.renderW); w.window(w.len / 2, yw(3.9), 1.0, 1.3, win); w.block(0, w.len, yw(EAVEW) - 0.04, yw(EAVEW) + 0.08, 0, 0.1, C.metal); }
            frameBox(body, f, UL0, UL1, VEW, VWE, yw(EAVEW) - 0.1, yw(EAVEW), C.roofW);
        }
        // lean-to on the west side (Studio 19, Punkan): one storey, red tiles sloping west
        {
            const yl = (h: number) => zw + h - 0.3;
            const lw = wall(UN + 0.6, VWW, 0, 1, US - (UN + 0.6));    // west wall facing the garden, a from north to south
            const ln = wall(UN + 0.6, VL, -1, 0, VWW - VL);
            const ls = wall(US, VWW, 1, 0, VWW - VL);
            const hiY = yl(3.6), loY = yl(2.7);
            lw.plain(0, lw.len, low, loY, C.lean);
            for (let a = 2.0; a < lw.len - 1; a += 3.4) lw.window(a, yl(0.9), 1.2, 1.3, { ...win, casing: C.white });
            lw.door(lw.len - 6.2, yl(0.05), 1.0, 2.1, { colour: C.white, casing: C.white, glazed: 0.5, sash: C.white, crown: false });
            lw.door(9.5, yl(0.05), 1.0, 2.1, { colour: C.white, casing: C.white, glazed: 0.5, sash: C.white, crown: false });
            for (const w of [ln, ls]) {
                w.plain(0, w.len, low, loY, C.lean);
                const hi = w === ln ? 0 : w.len;   // high side against the block
                body.tri(w.at(0, loY), w.at(w.len, loY), w.at(hi, hiY), C.lean, w.n);
            }
            // pent roof from the block's wall down to the west wall
            const ov = 0.4, k2 = (hiY - loY) / (VWW - VL);
            const A = f.P(US + 0.3, VL, hiY + 0.05), B = f.P(UN + 0.3, VL, hiY + 0.05), Cc = f.P(UN + 0.3, VWW + ov, loY - ov * k2), D = f.P(US + 0.3, VWW + ov, loY - ov * k2);
            body.quad(A, B, Cc, D, C.tiles, f.N(0, k2, 1));
            body.quad(D, Cc, [Cc[0], Cc[1] - 0.12, Cc[2]], [D[0], D[1] - 0.12, D[2]], C.white, f.N(0, 1, 0));
            for (let d = 0.35; d < VWW + ov - VL; d += 0.35) {
                const y = hiY + 0.05 - d * k2;
                body.quad(f.P(US + 0.3, VL + d, y), f.P(UN + 0.3, VL + d, y), f.P(UN + 0.3, VL + d, y + 0.03), f.P(US + 0.3, VL + d, y + 0.03), C.tiles.clone().multiplyScalar(0.8), f.N(0, 1, 0.3));
            }
        }

        yield;
        // ---- assemble ----------------------------------------------------------------------------
        for (const w of walls) w.done();
        const geo = body.geometry();
        const mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'Handverksgatan 9';
        shown.add(mesh);
        made.push({ dispose: () => { geo.dispose(); mat.dispose(); } });
    })(), 'w1408945087').catch((e: unknown) => console.warn('w1408945087: not built', e));
    return () => <primitive object={shown} />;
});

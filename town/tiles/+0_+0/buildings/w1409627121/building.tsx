// Norra Torggatan 7–9 and Hantverksgatan 4 (OSM w1409627121, "Norra Torggatan 9"): OSM draws one
// footprint, but on the street it is three buildings wall to wall, west to east:
//   - A (Hantverksgatan): a two-storey wooden house, dark green vertical boards on a granite rubble
//     ground floor, white trim, red-brown sashes, a dark gable roof along the street.
//   - B (Norra Torggatan 7, the Hantverksgatan corner): green render, three storeys and a copper
//     mansard with dormers. A cut corner with an oriel bay above it, and on the ground floor a shop
//     in dark stone panels and big windows under a long flat steel-and-glass canopy round the corner.
//   - C (Norra Torggatan 9, the Norra Esplanaden corner): beige render on a dark plinth, shops up a
//     few steps with blue awnings, an iron balcony, a green standing-seam mansard storey with box
//     dormers, and a corner tower over the entrance with a green copper bell cap and finial.
// See refs.md. The generated massing stays as the physics collider.
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import {
    LocalFrame, MeshBuilder, Signs, TileWall, boxDormer, createBuildingMaterial, downpipe, flatRoof, frameBox, frustum, gableRoof, latticeRail,
    mansardFace, shopfront, steps, wallMaker, windowWithSill, type WindowOptions,
} from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    beige: new Color('#cfc2ab'),
    sage: new Color('#a3ae86'),
    boards: new Color('#3f6a48'),
    white: new Color('#efeee9'),
    red: new Color('#8a3b2e'),
    granite: new Color('#9a8f86'),
    stoneDark: new Color('#6f6760'),
    plinth: new Color('#4c4e50'),
    copper: new Color('#5e8c73'),
    seam: new Color('#4f7a63'),
    roof: new Color('#3a3c3f'),
    frame: new Color('#2c2e30'),
    panel: new Color('#2f3133'),
    awning: new Color('#2a59a8'),
    iron: new Color('#1e1f21'),
    door: new Color('#2d2f31'),
    glass: new Color('#59656d'),
};

// frame: u runs east, v south; Norra Torggatan is the south side (v = VS)
const VS = 15.8;
// A: the wooden house
const AU0 = -26.13, AU1 = -15.8, AV0 = -15.8, AV1 = 3.71;
// B: the green corner house
const BU0 = -20.8, BU1 = -8.8, BV0 = 1.2, CB = 2.5;                 // CB: the cut corner's legs
// C: Norra Torggatan 9
const CU0 = -8.8, CU1 = 26.12, CT = 3.0;                             // CT: the tower corner's legs

export default component<BuildingDetailProps>((ctx) => {
    const group = new Group();
    const made: { dispose(): void }[] = [];
    ctx.onUnmounted(() => { for (const d of made) d.dispose(); });
    // built a part a frame (world/steps.ts): it is a lot for one
    void inParts(ctx, group, (function* () {
        const g = ctx.props.gen;
        const f = LocalFrame.of(g);
        const body = new MeshBuilder();
        const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
        const low = Math.min(ground(AU0, AV0), ground(AU0, AV1), ground(CU1, VS), ground(CU1, -1.75), ground(BU0, VS)) - 0.3;
        const { walls, wall } = wallMaker(body, f);
        const signs = new Signs();
        const win = (sashes: number, casing = C.white, sash = C.white): WindowOptions => ({ casing, sash, casingW: 0.08, transom: null, sashes, crown: false, recess: 0.14 });

        yield;
        // ================================ C: Norra Torggatan 9 ================================
        {
            const z0 = ground(10, VS + 1.5), y = (h: number) => z0 + h;
            const PL = 0.9, G = 3.4, F = 3.0, eave = y(PL + G + F + 0.35), mt = eave + 2.7, inset = 0.85;
            const cA: [number, number] = [CU1 - CT, VS], cB: [number, number] = [CU1, VS - CT];
            const south = wall(CU0, VS, 0, 1, cA[0] - CU0);
            const tl = Math.hypot(CT, CT);
            const tower = new TileWall(body, f, cA[0], cA[1], Math.SQRT1_2, -Math.SQRT1_2, Math.SQRT1_2, Math.SQRT1_2, tl);
            walls.push(tower);
            const east = wall(CU1, cB[1], 1, 0, cB[1] + 1.75);
            const yard = [wall(CU0, -3.45, -1, 0, 4.65), wall(CU1, -1.75, 0, -1, CU1 - 13.87), wall(13.87, -1.75, -1, 0, 6.9), wall(13.87, 5.15, 0, -1, 8.12), wall(5.75, 5.15, 1, 0, 8.64), wall(5.73, -3.47, 0, -1, 14.53)];
            const street = [south, tower, east];
            for (const w of street) {
                w.plain(0, w.len, y(PL), eave, C.beige);
                w.plain(0, w.len, low, y(PL), C.plinth);
                w.block(0, w.len, eave - 0.3, eave, 0, 0.18, C.white);                 // cornice
                w.block(0, w.len, y(PL + G) - 0.1, y(PL + G) + 0.05, 0, 0.06, C.beige.clone().multiplyScalar(0.92));
            }
            for (const w of yard) { w.plain(0, w.len, y(PL), mt, C.beige); w.plain(0, w.len, low, y(PL), C.plinth); }
            // the street front: shop windows up the steps with blue awnings, doors, the balcony, windows
            const yG = y(PL + 0.5), y2 = y(PL + G + 0.75);
            const shopWin = (w: TileWall, a: number, wd: number) => {
                w.window(a, yG, wd, 1.75, { ...win(1, C.white, C.frame), casingW: 0.12 });
                w.block(a - wd / 2 - 0.1, a + wd / 2 + 0.1, yG + 1.95, yG + 2.05, 0, 0.9, C.awning);
                const P = (aa: number, o: number, yy: number) => w.at(aa, yy, o);
                body.quad(P(a - wd / 2 - 0.1, 0.02, yG + 2.3), P(a + wd / 2 + 0.1, 0.02, yG + 2.3), P(a + wd / 2 + 0.1, 0.9, yG + 2.0), P(a - wd / 2 - 0.1, 0.9, yG + 2.0), C.awning, w.n);
            };
            for (const a of [1.6, 9.0, 12.4, 22.0, 28.4]) shopWin(south, a, a === 1.6 ? 1.3 : 1.9);
            for (const [a, wd] of [[5.4, 1.1], [17.3, 1.6]] as const) {
                south.door(a, y(PL), wd, 2.5, { colour: C.door, casing: C.white, glazed: a === 5.4 ? 0.55 : 0, sash: C.white, crown: false });
                steps(south, a - wd / 2 - 0.6, a + wd / 2 + 0.6, ground(CU0 + a, VS + 1), y(PL) - 0.02, C.stoneDark, 0.3);
                for (const s of [-1, 1]) {
                    const r = a + s * (wd / 2 + 0.55);
                    south.block(r - 0.025, r + 0.025, y(PL) + 0.9, y(PL) + 0.95, 0.2, 1.5, C.iron);
                    for (const o of [0.25, 1.45]) south.block(r - 0.02, r + 0.02, y(PL) - (o > 1 ? 0.8 : 0), y(PL) + 0.9, o - 0.02, o + 0.02, C.iron);
                }
            }
            for (const a of [3.4, 7.05, 10.6]) south.window(a, y(0.2), 0.9, 0.45, win(1, C.white, C.glass));
            south.window(27.6, y(0.15), 1.6, 0.6, { ...win(1, C.white, C.white), casingW: 0.04 });    // glass blocks
            for (const a of [1.6, 5.2, 9.0, 12.4, 16.0, 19.8, 23.4, 27.0, 30.0]) windowWithSill(south, a, y2, 1.05, 1.4, win(2, C.white, C.frame), C.white);
            // the iron balcony at the east end of the first floor
            {
                const a0 = 22.2, a1 = 29.6, yb = y(PL + G), D = 1.3;
                south.block(a0, a1, yb - 0.25, yb, 0, D, C.beige.clone().multiplyScalar(0.85));
                south.door(25.9, yb + 0.05, 1.3, 2.3, { colour: C.white, casing: C.white, glazed: 0.8, sash: C.frame, crown: false });
                latticeRail(body, south, (a0 + a1) / 2, yb, a1 - a0, 0.95, C.iron, D);
                for (const e of [a0, a1]) latticeRail(body, new TileWall(body, f, ...south.uv(e, D), e === a0 ? -south.nu : south.nu, e === a0 ? -south.nv : south.nv, south.tu * (e === a0 ? 1 : -1), south.tv * (e === a0 ? 1 : -1), D), D / 2, yb, D, 0.95, C.iron, 0);
            }
            // the east side (Norra Esplanaden): shops, windows
            for (const a of [2.0, 6.0, 10.4]) shopWin(east, a, 1.8);
            for (const a of [2.0, 4.6, 7.2, 10.4, 13.0]) windowWithSill(east, a, y2, 1.05, 1.4, win(2, C.white, C.frame), C.white);
            for (const w of yard) for (let a = 1.5; a < w.len - 0.8; a += 2.9) { windowWithSill(w, a, y2, 1.0, 1.3, win(2), C.white); windowWithSill(w, a, y(PL + 0.9), 1.0, 1.3, win(2), C.white); windowWithSill(w, a, eave + 0.6, 1.0, 1.2, win(2), C.white); }
            // the tower over the entrance: double doors, windows, then it rises above the mansard with the copper bell
            {
                const ta = tl / 2;
                tower.door(ta, y(PL), 1.6, 2.6, { colour: C.door, casing: C.white, glazed: 0.25, sash: C.white, fanlight: 0.4 });
                steps(tower, ta - 1.4, ta + 1.4, ground(CU1 + 1, VS + 1), y(PL) - 0.02, C.stoneDark, 0.33);
                tower.block(ta - 1.3, ta + 1.3, y(PL + 3.0), y(PL + 3.15), 0, 0.5, C.white);
                windowWithSill(tower, ta, y2, 1.1, 1.5, win(2, C.white, C.frame), C.white);
                const back: [number, number] = [-Math.SQRT1_2 * 3.0, -Math.SQRT1_2 * 3.0];
                const corners: [number, number][] = [cA, cB, [cB[0] + back[0], cB[1] + back[1]], [cA[0] + back[0], cA[1] + back[1]]];
                const tTop = mt + 2.2;
                const tw = [new TileWall(body, f, ...corners[0], Math.SQRT1_2, -Math.SQRT1_2, Math.SQRT1_2, Math.SQRT1_2, tl),
                    new TileWall(body, f, ...corners[1], -Math.SQRT1_2, -Math.SQRT1_2, Math.SQRT1_2, -Math.SQRT1_2, 3.0),
                    new TileWall(body, f, ...corners[3], Math.SQRT1_2, Math.SQRT1_2, -Math.SQRT1_2, Math.SQRT1_2, 3.0)];
                walls.push(...tw);
                for (const w of tw) { w.plain(0, w.len, eave, tTop, C.beige); w.block(0, w.len, tTop - 0.3, tTop, 0, 0.15, C.white); }
                windowWithSill(tw[0], ta, eave + 0.4, 1.0, 1.5, win(2, C.white, C.frame), C.white);
                windowWithSill(tw[0], ta, mt + 0.3, 0.9, 1.2, win(2, C.white, C.frame), C.white);
                for (const w of tw.slice(1)) windowWithSill(w, 1.5, mt + 0.3, 0.7, 1.1, win(1, C.white, C.frame), C.white);
                // the bell: a flared base, a waist, the bell, a lantern and the finial
                const cu = (cA[0] + cB[0]) / 2 + back[0] / 2, cv = (cA[1] + cB[1]) / 2 + back[1] / 2, s = 3.0, tr = Math.PI / 4;
                frustum(body, f, cu, cv, s + 0.3, s + 0.3, tTop, tTop + 0.12, C.white, tr);
                frustum(body, f, cu, cv, s + 0.2, s - 0.4, tTop + 0.12, tTop + 0.7, C.copper, tr);
                frustum(body, f, cu, cv, s - 0.4, s - 0.1, tTop + 0.7, tTop + 1.3, C.copper, tr);
                frustum(body, f, cu, cv, s - 0.1, 0.9, tTop + 1.3, tTop + 2.4, C.copper, tr);
                frustum(body, f, cu, cv, 0.9, 0.7, tTop + 2.4, tTop + 3.0, C.copper, tr);
                frustum(body, f, cu, cv, 0.7, 0.05, tTop + 3.0, tTop + 3.6, C.copper, tr);
                frameBox(body, f, cu - 0.03, cu + 0.03, cv - 0.03, cv + 0.03, tTop + 3.6, tTop + 4.4, C.copper);
                frameBox(body, f, cu - 0.12, cu + 0.12, cv - 0.12, cv + 0.12, tTop + 3.95, tTop + 4.15, C.copper);
            }
            // the mansard storey along the street front and the east side, with box dormers
            const k = 2.7 / inset;
            const pS0: [number, number] = [CU0, VS], pS1 = cA, pE0 = cB, pE1: [number, number] = [CU1, -1.75];
            mansardFace(body, f, pS0, pS1, [CU0, VS - inset], [cA[0] - inset * 0.41, VS - inset], eave, mt, C.copper, C.seam);
            mansardFace(body, f, pE0, pE1, [CU1 - inset, cB[1] - inset * 0.41], [CU1 - inset, -1.75], eave, mt, C.copper, C.seam);
            for (let a = 1.6; a < south.len - 1.5; a += 3.6) {
                const d = boxDormer(body, f, south, a, 1.35, eave + 0.1, 1.9, k, 0.15, C.copper, C.copper);
                walls.push(d);
                d.window(0.675, eave + 0.35, 0.95, 1.3, win(2, C.white, C.frame));
            }
            for (const a of [2.6, 7.0, 11.0]) { const d = boxDormer(body, f, east, a, 1.35, eave + 0.1, 1.9, k, 0.15, C.copper, C.copper); walls.push(d); d.window(0.675, eave + 0.35, 0.95, 1.3, win(2, C.white, C.frame)); }
            flatRoof(body, f, [[CU0, VS - inset], [CU0, -3.47], [5.73, -3.47], [5.75, 5.15], [13.87, 5.15], [13.87, -1.75], [CU1 - inset, -1.75], [CU1 - inset, cB[1] - inset * 0.41], [cA[0] - inset * 0.41, VS - inset]], mt, 0.05, 0.2, C.roof, C.white, C.white);
            frameBox(body, f, 2, 2.8, 4, 4.8, mt, mt + 1.2, C.stoneDark);
            frameBox(body, f, 17, 17.8, 2, 2.8, mt, mt + 1.2, C.stoneDark);
            for (const a of [0.3]) downpipe(south, a, low + 0.3, eave - 0.02, C.roof);
        }

        yield;
        // ================================ B: the green corner house ================================
        {
            const z0 = ground(BU0 - 1, VS + 1), y = (h: number) => z0 + h;
            const G = 3.5, F = 3.0, eave = y(G + 2 * F + 0.3), inset = 0.9, mt = eave + 2.4;
            const cA: [number, number] = [BU0, VS - CB], cB: [number, number] = [BU0 + CB, VS];
            const west = wall(BU0, AV1, -1, 0, cA[1] - AV1);
            const cl = Math.hypot(CB, CB);
            const corner = new TileWall(body, f, cA[0], cA[1], Math.SQRT1_2, Math.SQRT1_2, -Math.SQRT1_2, Math.SQRT1_2, cl);
            walls.push(corner);
            const south = wall(cB[0], VS, 0, 1, BU1 - cB[0]);
            const north = wall(BU1, BV0, 0, -1, BU1 - AU1);
            const sides = [west, corner, south];
            for (const w of sides) {
                w.plain(0, w.len, y(G), eave, C.sage);
                w.plain(0, w.len, low, y(0.6), C.granite);
                w.block(0, w.len, eave - 0.35, eave, 0, 0.2, C.white);
                w.block(0, w.len, y(G + F) - 0.08, y(G + F) + 0.06, 0, 0.08, C.white);
                w.block(0, w.len, y(G) - 0.12, y(G), 0, 0.1, C.sage.clone().multiplyScalar(0.85));
            }
            north.plain(0, north.len, low, mt, C.sage);
            // the shop: dark stone panels and big windows under the long canopy
            const shop = { y0: y(0.6), glassTop: y(2.9), band0: y(3.0), band1: y(3.4), frame: C.frame, band: C.panel, panel: C.panel, bay: 2.8, pilaster: { width: 0.25, colour: C.panel }, bandOut: 0.05 };
            shopfront(body, south, 0, south.len, { ...shop, doors: [south.len - 1.4] });
            shopfront(body, corner, 0, corner.len, shop);
            shopfront(body, west, west.len - 5.0, west.len, shop);
            west.plain(0, west.len - 5.0, y(0.6), y(G), C.panel);
            for (const a of [3.0, 6.5]) west.window(a, y(0.05), 0.9, 0.42, win(1, C.white, C.glass));
            // the canopy: a flat steel frame with glass, on thin posts, round the corner
            {
                const yc = y(3.05), D = 1.9;
                for (const [w, a0, a1] of [[south, 0, south.len], [corner, 0, corner.len], [west, west.len - 6.0, west.len]] as const) {
                    w.block(a0, a1, yc, yc + 0.22, 0, D, C.frame);
                    w.block(a0, a1, yc + 0.22, yc + 0.25, 0.1, D - 0.1, C.glass);
                }
                for (const [w, a] of [[south, south.len - 0.3], [south, 4.0], [west, west.len - 5.6]] as const) w.block(a - 0.04, a + 0.04, low + 0.3, yc, D - 0.12, D - 0.04, C.frame);
            }
            signs.add([west.at(west.len - 4.6, y(3.45), 0.06), west.at(west.len - 3.4, y(3.45), 0.06)], 0.22, { bg: '#f2f2ef', fg: '#2a2a2a', weight: '600', lines: [{ text: 'N. Torggatan' }] });
            // upper floors: windows, the oriel over the corner
            const upper = (w: TileWall, a: number, wd = 1.2) => { for (let lv = 0; lv < 2; lv++) windowWithSill(w, a, y(G + 0.8 + lv * F), wd, 1.45, win(2, C.white, C.frame), C.white); };
            for (const a of [2.6, 5.4, 8.6]) upper(south, a);
            for (const a of [2.0, 5.2, 8.0]) upper(west, a);
            {
                const ca = cl / 2, o = 0.7, y0 = y(G + 0.2), y1 = eave - 0.35;
                for (const e of [ca - 1.5, ca + 1.42]) corner.block(e, e + 0.08, y0, y1, 0, o, C.sage);
                corner.block(ca - 1.6, ca + 1.6, y0 - 0.25, y0, 0, o + 0.1, C.white);
                corner.block(ca - 1.6, ca + 1.6, y1 - 0.05, y1 + 0.15, 0, o + 0.12, C.white);
                const ow = new TileWall(body, f, ...corner.uv(ca - 1.5, o + 0.002), corner.tu, corner.tv, corner.nu, corner.nv, 3.0);
                walls.push(ow);
                ow.plain(0, 3.0, y0, y1, C.sage);
                for (let lv = 0; lv < 2; lv++) ow.window(1.5, y(G + 0.8 + lv * F), 1.3, 1.45, win(2, C.white, C.frame));
            }
            // the copper mansard with dormers, round the street sides
            const k = 2.4 / inset;
            mansardFace(body, f, [BU0, AV1], cA, [BU0 + inset, AV1], [BU0 + inset, cA[1] - inset * 0.41], eave, mt, C.copper, C.seam);
            mansardFace(body, f, cA, cB, [BU0 + inset, cA[1] - inset * 0.41], [cB[0] - inset * 0.41, VS - inset], eave, mt, C.copper, C.seam);
            mansardFace(body, f, cB, [BU1, VS], [cB[0] - inset * 0.41, VS - inset], [BU1, VS - inset], eave, mt, C.copper, C.seam);
            for (const [w, a] of [[south, 2.6], [south, 5.4], [south, 8.6], [west, 2.0], [west, 6.0], [corner, cl / 2]] as const) {
                const d = boxDormer(body, f, w, a, 1.3, eave + 0.1, 1.7, k, 0.2, C.sage, C.copper);
                walls.push(d);
                d.window(0.65, eave + 0.35, 0.9, 1.1, win(2, C.white, C.frame));
                d.block(-0.1, 1.4, eave + 1.8, eave + 1.95, 0, 0.18, C.white);
            }
            flatRoof(body, f, [[BU0 + inset, AV1], [BU0 + inset, cA[1] - inset * 0.41], [cB[0] - inset * 0.41, VS - inset], [BU1, VS - inset], [BU1, BV0], [AU1, BV0], [AU1, AV1]], mt, 0.05, 0.2, C.copper, C.white, C.white);
            frameBox(body, f, -14.5, -13.8, 8, 8.7, mt, mt + 1.4, C.stoneDark);
            downpipe(south, south.len - 0.15, low + 0.3, eave - 0.02, C.roof);
        }

        yield;
        // ================================ A: the wooden house ================================
        {
            const z0 = ground(AU0 - 1, -6), y = (h: number) => z0 + h;
            const G = 3.0, eave = y(G + 2.9), W = (AU1 - AU0) / 2, ridge = eave + W * 0.75;
            const front = wall(AU0, AV0, -1, 0, AV1 - AV0);          // Hantverksgatan, a = 0 at the north end
            const north = wall(AU1, AV0, 0, -1, AU1 - AU0);
            const southA = wall(AU0, AV1, 0, 1, BU0 - AU0);
            const backA = wall(AU1, BV0, 1, 0, BV0 - AV0);           // the yard side, the low part before it below
            for (const w of [front, north, southA, backA]) {
                w.plain(0, w.len, low, y(G), C.granite);
                w.boards(0, w.len, y(G), eave, C.boards, 0.3);
                w.block(0, w.len, y(G) - 0.05, y(G) + 0.12, 0, 0.12, C.white);
                w.block(0, 0.15, y(G), eave, 0, 0.06, C.white);
                w.block(w.len - 0.15, w.len, y(G), eave, 0, 0.06, C.white);
            }
            const wA: WindowOptions = { casing: C.white, sash: C.red, casingW: 0.1, transom: null, sashes: 2, crown: true, recess: 0.1 };
            for (const a of [2.4, 6.4, 10.4, 14.4, 17.6]) windowWithSill(front, a, y(G + 0.75), 1.0, 1.4, wA, C.white);
            for (const a of [4.0, 12.0]) windowWithSill(front, a, y(0.9), 1.1, 1.2, { ...wA, crown: false }, C.white);
            front.door(8.4, y(0.05), 1.0, 2.2, { colour: C.red, casing: C.white, glazed: 0.3, sash: C.white, crown: false });
            // the low part along the yard, in two steps out: granite under a flat roof
            for (const [u, v0, v1] of [[-12.7, -11, -2.8], [-14.4, -2.8, BV0]] as const) {
                const out = wall(u, v1, 1, 0, v1 - v0), top = y(G) - 0.1;
                const ends = [wall(u, v0, 0, -1, u - AU1), ...(v1 < BV0 ? [wall(AU1, v1, 0, 1, u - AU1)] : [])];
                for (const w of [out, ...ends]) w.plain(0, w.len, low, top, C.granite);
                frameBox(body, f, AU1, u + 0.15, v0 - 0.15, v1 + (v1 < BV0 ? 0.15 : 0), top, top + 0.14, C.roof);
                windowWithSill(out, out.len / 2, y(0.9), 1.1, 1.2, { ...wA, crown: false }, C.white);
            }
            for (const a of [3.4, 7.4, 13.0]) windowWithSill(backA, a, y(G + 0.75), 1.0, 1.4, wA, C.white);
            for (const a of [2.2, 5.2, 8.2]) windowWithSill(north, a, y(G + 0.75), 1.0, 1.4, wA, C.white);
            windowWithSill(southA, 2.6, y(G + 0.75), 1.0, 1.4, wA, C.white);
            gableRoof(body, f.sub((AU0 + AU1) / 2, (AV0 + AV1) / 2, Math.PI / 2), { u0: -(AV1 - AV0) / 2, u1: (AV1 - AV0) / 2, W, eave, ridge, over: 0.45, gableOver: [0.35, 0.2], thick: 0.16, colour: C.roof, under: C.white, fascia: C.white, steps: 0.35 });
            for (const w of [north]) w.gable(0, w.len, eave - 0.16, w.len / 2, ridge - 0.16, C.boards, 0.3);
            frameBox(body, f, (AU0 + AU1) / 2 - 0.3, (AU0 + AU1) / 2 + 0.3, -8, -7.4, ridge - 0.8, ridge + 0.8, C.red.clone().multiplyScalar(0.8));
            downpipe(front, 0.2, low + 0.3, eave - 0.02, C.white);
        }

        yield;
        // ---- assemble ----------------------------------------------------------------------------
        for (const w of walls) w.done();
        const geo = body.geometry();
        const mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'Norra Torggatan 7–9';
        group.add(mesh, ...signs.meshes);
        made.push({ dispose: () => { geo.dispose(); mat.dispose(); signs.dispose(); } });

    })(), 'w1409627121').catch((e: unknown) => console.warn('w1409627121: not built', e));
    return () => <primitive object={group} />;
});

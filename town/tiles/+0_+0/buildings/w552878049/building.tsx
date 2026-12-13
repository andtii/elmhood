// Holmbergs Hörna, Norra Esplanaden 2 / Norra Parkgatan (OSM w552878049): a three-storey brown
// brick block of shops and flats on the corner opposite Kommunhuset.
//   - Ground floor: shops behind dark-framed glazing, brown wooden lattice panels between the bays,
//     under a black fascia band with the shop names (JEANSBOLAGET, SCORETT).
//   - The cut-off corner carries a stack of signs: a red LED temperature display, the black
//     "h / Holmbergs Hörna" panel, a SCORETT panel and two poster frames.
//   - The square side: windows and open balconies with white sides and grey lattice fronts.
//   - Norra Parkgatan side: white-framed glazed balconies stacked over the shops.
//   - A flat roof with a thin dark eave.
// See refs.md. The generated massing stays as the physics collider.
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, TileWall, downpipe, flatRoof, footprintUV, latticeRail, shopfront, wallMaker, windowWithSill } from '../../kit.ts';

const C = {
    brick: new Color('#8f6f45'),
    white: new Color('#efeee9'),
    frame: new Color('#2b2b2c'),
    band: new Color('#1d1d1e'),
    panel: new Color('#3a3a3b'),
    wood: new Color('#7a5536'),
    lattice: new Color('#8a6a49'),
    grey: new Color('#8f9396'),
    roof: new Color('#3e4043'),
    plinth: new Color('#6f6d69'),
    glass: new Color('#59656d'),
};

// frame: u runs south, v west. The square side is v = VW, Norra Parkgatan is u = US.
const UN = -14.62, US = 14.61, VW = 13.6, VE = -13.71, UJ = 2.45, VJ = -4.14;
const CA = [8.03, 13.33] as const, CB = [14.61, 6.45] as const;          // the cut-off corner
const SHOP = 3.75, F = 2.9, TOP = SHOP + 2 * F + 0.2;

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
        const z0 = Math.max(ground(CA[0] + 1, CA[1] + 1), ground(0, VW + 1.5)) + 0.08;
        const low = Math.min(ground(UN, VW), ground(US, VE), ground(UN, VJ), ground(US, 0), z0) - 0.3;
        const y = (h: number) => z0 + h;
        const top = y(TOP);
        const { walls, wall } = wallMaker(body, f);
        const signs = new Signs();

        // the walls, anticlockwise from the square side; the corner is its own wall
        const west = wall(UN, VW, 0, 1, CA[0] - UN);
        const cl = Math.hypot(CB[0] - CA[0], CB[1] - CA[1]), ct = [(CB[0] - CA[0]) / cl, (CB[1] - CA[1]) / cl] as const;
        const corner = new TileWall(body, f, CA[0], CA[1], ct[0], ct[1], -ct[1], ct[0], cl);
        walls.push(corner);
        const south = wall(US, CB[1], 1, 0, CB[1] - VE);
        const eastS = wall(US, VE, 0, -1, US - UJ);
        const step = wall(UJ, VE, -1, 0, VJ - VE);
        const eastN = wall(UJ, VJ, 0, -1, UJ - UN);
        const north = wall(UN, VJ, -1, 0, VW - VJ);
        for (const w of walls) {
            w.plain(0, w.len, y(SHOP), top, C.brick);
            w.plain(0, w.len, low, y(SHOP), C.brick);
            w.block(0, w.len, low, y(0.02), 0, 0.04, C.plinth);
        }

        yield;
        // ---- shopfronts on the square side, the corner and Norra Parkgatan ----
        const shop = { y0: y(0), glassTop: y(2.75), band0: y(2.95), band1: y(3.7), frame: C.frame, band: C.band, panel: C.panel, pilaster: { width: 0.55, colour: C.wood, lattice: C.lattice }, bandOut: 0.9 };
        shopfront(body, west, 4.0, west.len, { ...shop, bay: 2.6, doors: [11.6, 19.0] });
        shopfront(body, corner, 0, corner.len, { ...shop, bay: 2.4, doors: [corner.len / 2] });
        shopfront(body, south, 0, 14.5, { ...shop, bay: 2.4, doors: [7.2] });
        shopfront(body, west, 0.2, 4.0, { ...shop, bay: 3.8, pilaster: { width: 0.2, colour: C.wood } });
        const bandSign = (w: TileWall, a0: number, a1: number, text: string, size = 0.55) =>
            signs.add([w.at(a0, y(3.05), 0.92), w.at(a1, y(3.05), 0.92)], size, { bg: null, fg: '#f1f1ee', font: '"Arial Black", Impact, sans-serif', weight: '800', spacing: 0.04, lines: [{ text }] });
        bandSign(corner, 0.8, corner.len - 0.8, 'JEANSBOLAGET');
        bandSign(west, 12.5, 18.0, 'SCORETT');
        bandSign(west, 5.0, 9.5, 'h:mode', 0.45);
        bandSign(south, 9.5, 13.5, 'SCORETT');

        yield;
        // ---- the corner's sign stack ----
        {
            const ca = corner.len / 2, out = 0.12;
            const panel = (y0: number, h: number, wd: number, col: Color) => corner.block(ca - wd / 2, ca + wd / 2, y0, y0 + h, 0, out, col);
            panel(y(TOP - 0.95), 0.62, 1.7, C.band);                          // LED temperature
            signs.add([corner.at(ca - 0.75, y(TOP - 0.9), out + 0.01), corner.at(ca + 0.75, y(TOP - 0.9), out + 0.01)], 0.52, { bg: null, fg: '#e0262b', font: '"Courier New", monospace', weight: '700', lines: [{ text: '11°' }] });
            panel(y(SHOP + 3.0), 2.1, 2.2, C.band);                           // the h panel
            signs.add([corner.at(ca - 1.0, y(SHOP + 3.55), out + 0.01), corner.at(ca + 1.0, y(SHOP + 3.55), out + 0.01)], 1.5, { bg: null, fg: '#f4f4f2', font: 'Georgia, serif', weight: '700', lines: [{ text: 'h', size: 3.2 }, { text: 'Holmbergs Hörna', size: 1 }] });
            signs.add([corner.at(ca + 0.15, y(SHOP + 4.6), out + 0.02), corner.at(ca + 0.45, y(SHOP + 4.6), out + 0.02)], 0.3, { bg: null, fg: '#d6262b', weight: '700', lines: [{ text: '●' }] });
            panel(y(SHOP + 2.15), 0.65, 2.2, C.band);                         // SCORETT
            signs.add([corner.at(ca - 1.0, y(SHOP + 2.22), out + 0.01), corner.at(ca + 1.0, y(SHOP + 2.22), out + 0.01)], 0.5, { bg: null, fg: '#f4f4f2', font: '"Arial Black", sans-serif', weight: '800', lines: [{ text: 'SCORETT' }] });
            for (const [a, hue] of [[ca - 0.56, '#c9a58f'], [ca + 0.56, '#9a8a7c']] as const) {
                corner.block(a - 0.5, a + 0.5, y(SHOP + 0.15), y(SHOP + 1.95), 0, out, C.band);
                corner.block(a - 0.42, a + 0.42, y(SHOP + 0.23), y(SHOP + 1.87), out, out + 0.01, new Color(hue));
            }
            for (const a of [0.9, corner.len - 0.9]) for (let lv = 0; lv < 2; lv++) windowWithSill(corner, a, y(SHOP + 0.7 + lv * F), 0.75, 1.4, win(1), C.white);
        }

        yield;
        // ---- upper floors ----
        function win(sashes: number): WindowOptions { return { casing: C.white, sash: C.white, casingW: 0.07, transom: null, sashes, crown: false, recess: 0.14 }; }
        const up = (w: TileWall, a: number, wd = 1.15, h = 1.35) => { for (let lv = 0; lv < 2; lv++) windowWithSill(w, a, y(SHOP + 0.75 + lv * F), wd, h, win(wd > 1.3 ? 3 : 2), C.white); };
        // the square side: windows, two stacks of open balconies
        for (const a of [1.6, 4.4, 10.8, 13.4, 19.6]) up(west, a);
        for (const [a0, a1] of [[6.0, 9.0], [15.0, 18.0]] as const) {
            for (let lv = 0; lv < 2; lv++) {
                const yb = y(SHOP + lv * F), D = 1.1;
                west.door(a0 + 0.75, yb + 0.05, 0.85, 2.15, { colour: C.white, casing: C.white, glazed: 0.7, sash: C.white, crown: false });
                windowWithSill(west, a1 - 0.85, yb + 0.85, 1.0, 1.3, win(2), C.white);
                west.block(a0, a1, yb - 0.18, yb, 0, D, C.white);
                west.block(a0, a0 + 0.1, yb, yb + 1.05, 0, D, C.white);
                west.block(a1 - 0.1, a1, yb, yb + 1.05, 0, D, C.white);
                west.block(a0, a1, yb + 0.95, yb + 1.05, D - 0.06, D, C.white);
                latticeRail(body, west, (a0 + a1) / 2, yb, a1 - a0 - 0.2, 0.95, C.grey, D - 0.03);
            }
        }
        // Norra Parkgatan: stacked glazed balconies over the shops
        for (const [a0, a1] of [[1.0, 4.2], [7.0, 10.2], [12.6, 15.8]] as const) {
            for (let lv = 0; lv < 2; lv++) {
                const yb = y(SHOP + lv * F), D = 1.3, yt = yb + F;
                south.block(a0, a1, yb - 0.2, yb, 0, D, C.white);
                south.block(a0, a1, yb, yb + 0.95, D - 0.08, D, C.white);
                south.block(a0 + 0.02, a1 - 0.02, yb + 0.95, yt - 0.25, D - 0.05, D - 0.04, C.glass);
                for (let k = 0; k <= 3; k++) { const a = a0 + ((a1 - a0) * k) / 3; south.block(a - 0.04, a + 0.04, yb + 0.95, yt - 0.2, D - 0.08, D, C.white); }
                south.block(a0, a1, yt - 0.25, yt - 0.18, 0, D, C.white);
                for (const e of [a0, a1 - 0.05]) south.block(e, e + 0.05, yb, yt - 0.2, 0.02, D, C.white);
                south.door((a0 + a1) / 2, yb + 0.05, 0.85, 2.15, { colour: C.white, casing: C.white, glazed: 0.7, sash: C.white, crown: false });
            }
            south.block(a0, a1, y(SHOP + 2 * F) - 0.2, y(SHOP + 2 * F) - 0.05, 0, 1.35, C.white);
        }
        for (const a of [5.6, 11.4, 17.0, 19.0]) up(south, a, 1.0);
        // the back and north sides: plain windows, and the shops' back doors
        for (const w of [eastS, eastN, north, step]) {
            for (let a = 1.5; a < w.len - 0.8; a += 2.9) {
                up(w, a, 1.0, 1.3);
                windowWithSill(w, a, y(1.1), 1.0, 1.0, win(2), C.white);
            }
        }
        eastN.door(eastN.len - 2.0, y(0), 1.0, 2.2, { colour: C.panel, casing: C.white, glazed: 0, crown: false });
        for (const [w, a] of [[west, 0.3], [south, south.len - 0.3], [eastS, 0.3]] as const) downpipe(w, a, y(SHOP), top, C.roof);

        yield;
        // ---- the flat roof ----
        flatRoof(body, f, footprintUV(g as never), top, 0.35, 0.22, C.roof, C.white, C.roof);
        frameBox(body, f, -6, -4.8, 2, 3.2, top + 0.2, top + 1.2, C.grey);
        frameBox(body, f, 6, 7.2, -8, -6.8, top + 0.2, top + 1.0, C.grey);

        yield;
        // ---- assemble ----------------------------------------------------------------------------
        for (const w of walls) w.done();
        const geo = body.geometry();
        const mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'Holmbergs Hörna';
        group.add(mesh, ...signs.meshes);
        made.push({ dispose: () => { geo.dispose(); mat.dispose(); signs.dispose(); } });

    })(), 'w552878049').catch((e: unknown) => console.warn('w552878049: not built', e));
    return () => <primitive object={group} />;
});

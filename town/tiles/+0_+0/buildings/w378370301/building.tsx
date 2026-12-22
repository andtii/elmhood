// Hantverksgatan 1 (OSM w378370301): a three-storey L on the corner of Norra Torggatan and
// Hantverksgatan.
//   - Walls: ochre render above a grey concrete ground floor, with dark green window frames.
//   - Roof: a low pitched metal roof with dark eaves, hipped over the Norra Torggatan wing, and an
//     oval window in the north gable of the Hantverksgatan wing.
//   - Norra Torggatan front, ground floor: the Outlet shop under two grey awnings, the entrance up
//     steps, and Café Kagan on the corner under a beige awning, with its terrace behind a fence.
//     A long corrugated canopy runs over all of it.
//   - Upper floors: iron balconies on the Norra Torggatan front.
//   - Hantverksgatan side: the café's corner windows, then a shop door and the stair windows.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import {
    lowestRound, LocalFrame, MeshBuilder, Signs, TileWall, awning, canopy, createBuildingMaterial, downpipe, footprintUV, gableRoof, hipRoof, ringWalls, shopfront,
    steps, wallFan, windowWithSill, type WindowOptions,
} from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    ochre: new Color('#dcb56e'),
    concrete: new Color('#9c9a94'),
    green: new Color('#2f4b3b'),
    white: new Color('#efeee9'),
    frame: new Color('#2b2d2f'),
    metal: new Color('#4b4e52'),
    rib: new Color('#64686d'),
    awningGrey: new Color('#8c8c88'),
    awningBeige: new Color('#cfc3a6'),
    iron: new Color('#1e1f21'),
    terrace: new Color('#2e3f52'),
};

// frame: u runs east, v south; Norra Torggatan is the south side (v = VS), Hantverksgatan the east (u = UE)
const UW = -12.23, UE = 12.23, UJ = 0.76, VN = -10.81, VJ = -0.56, VS = 10.81;
const G = 3.3, F = 2.9, EAVE = G + 2 * F + 0.35;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VS + 1.5) + 0.1, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = lowestRound(ring, ground) - 0.3;
    const walls = ringWalls(body, f, ring);
    const e = y(EAVE);
    for (const w of walls) {
        w.plain(0, w.len, low, y(G), C.concrete);
        w.plain(0, w.len, y(G), e, C.ochre);
        w.block(0, w.len, y(G) - 0.06, y(G) + 0.04, 0, 0.05, C.concrete);
    }
    const wallAt = (u: number, v: number) => walls.find((w) => { const a = (u - w.ou) * w.tu + (v - w.ov) * w.tv, o = (u - w.ou) * w.nu + (v - w.ov) * w.nv; return Math.abs(o) < 0.3 && a > -0.01 && a < w.len + 0.01; })!;
    const south = wallAt(0, VS), east = wallAt(UE, 0);
    const sa = (u: number) => (u - south.ou) * south.tu + (0 - 0) * 0;                // along the south front (it runs east)
    const ea = (v: number) => (v - east.ov) * east.tv;                                 // along the east side (it runs north)
    const win = (sashes: number): WindowOptions => ({ casing: C.green, sash: C.green, casingW: 0.08, transom: null, sashes, crown: false, recess: 0.14 });

    // ---- Norra Torggatan, ground floor ----
    const shop = { y0: y(0.25), glassTop: y(2.65), band0: y(2.75), band1: y(2.95), frame: C.frame, band: C.concrete, panel: C.concrete, pilaster: { width: 0.45, colour: C.concrete }, bandOut: 0.04 };
    shopfront(body, south, sa(UW + 0.4), sa(-3.8), { ...shop, bay: 2.8 });
    for (const u of [UW + 2.4, -6.0]) awning(body, south, sa(u), 3.6, y(2.95), C.awningGrey, 1.1, 0.45, 0.2);
    for (const u of [UW + 1.6, UW + 3.4, -6.8, -5.0]) signs.add([south.at(sa(u) - 0.6, y(1.15), 0.02), south.at(sa(u) + 0.6, y(1.15), 0.02)], 0.32, { bg: null, fg: '#2a2a2a', font: 'Georgia, serif', weight: '700', italic: true, lines: [{ text: 'Outlet' }] });
    south.door(sa(-2.4), y(0.55), 1.6, 2.2, { colour: C.frame, casing: C.concrete, glazed: 0.75, sash: C.frame, crown: false });
    steps(south, sa(-3.4), sa(-1.4), ground(-2.4, VS + 0.8), y(0.55) - 0.02, C.concrete, 0.32);
    shopfront(body, south, sa(-0.8), sa(UE - 0.2), { ...shop, bay: 3.1, doors: [sa(0.6)] });
    awning(body, south, sa(5.6), 6.4, y(2.95), C.awningBeige, 1.3, 0.5, 0.22);
    for (const u of [3.4, 8.6]) signs.add([south.at(sa(u) - 0.7, y(0.75), 0.02), south.at(sa(u) + 0.7, y(0.75), 0.02)], 0.6, { bg: '#e7dcc4', fg: '#2a2a2a', font: 'Georgia, serif', weight: '700', lines: [{ text: 'Café', size: 0.6 }, { text: 'KAGAN', size: 1 }] });
    canopy(body, south, 0, south.len, y(3.15), 2.0, C.metal, C.rib);
    // the café terrace: a low dark fence with chairs behind it, along the east half of the front
    {
        const D = 3.2, a0 = sa(1.0), a1 = sa(UE - 0.3);
        south.block(a0, a1, y(0.0), y(0.95), D, D + 0.06, C.terrace);
        for (const a of [a0, a1 - 0.06]) south.block(a, a + 0.06, y(0.0), y(0.95), 1.4, D, C.terrace);
        for (let a = a0 + 0.8; a < a1 - 0.5; a += 1.4) south.block(a - 0.25, a + 0.25, y(0.45), y(0.95), 2.2, 2.6, new Color('#4b3b2c'));
    }

    // ---- Norra Torggatan, upper floors: windows and the iron balconies ----
    const balconies: [number, number][] = [[UW + 1.8, 2], [6.2, 1]];
    for (let lv = 0; lv < 2; lv++) {
        const yw = y(G + 0.8 + lv * F);
        for (const u of [UW + 1.8, UW + 5.4, -2.6, 1.4, 6.2, 10.2]) {
            if (balconies.some(([bu, bl]) => bu === u && bl === lv + 1)) continue;
            windowWithSill(south, sa(u), yw, 1.6, 1.35, win(3), C.white);
        }
    }
    for (const [u, lv] of balconies) {
        const yb = y(G + (lv - 1) * F) + 0.1, a = sa(u), D = 1.1;
        south.door(a - 0.5, yb + 0.05, 0.85, 2.15, { colour: C.green, casing: C.green, glazed: 0.7, sash: C.green, crown: false });
        windowWithSill(south, a + 0.7, yb + 0.85, 1.0, 1.3, win(2), C.white);
        south.block(a - 1.4, a + 1.4, yb - 0.16, yb, 0, D, C.concrete);
        for (let k = 0; k <= 14; k++) south.block(a - 1.4 + k * 0.2 - 0.012, a - 1.4 + k * 0.2 + 0.012, yb, yb + 1.0, D - 0.05, D - 0.02, C.iron);
        south.block(a - 1.4, a + 1.4, yb + 0.96, yb + 1.02, D - 0.08, D, C.iron);
        for (const s of [-1.4, 1.38]) south.block(a + s, a + s + 0.02, yb, yb + 1.0, 0.05, D, C.iron);
    }

    // ---- Hantverksgatan side ----
    {
        // the café's corner windows, a shop door, the stair window column, upper windows
        shopfront(body, east, ea(VS - 0.2), ea(4.0), { ...shop, bay: 3.0 });
        canopy(body, east, ea(VS), ea(-2.0), y(3.15), 1.6, C.metal, C.rib);
        // (the pavement climbs along the street: there a door stands on it)
        const sill = (v: number) => Math.max(y(0.25), ground(UE + 0.4, v) + 0.05);
        east.door(ea(1.0), sill(1.0), 1.2, 2.3, { colour: C.frame, casing: C.concrete, glazed: 0.7, sash: C.frame, crown: false });
        east.door(ea(-6.0), sill(-6.0), 1.0, 2.2, { colour: C.green, casing: C.concrete, glazed: 0.4, sash: C.green, crown: false });
        for (const v of [-3.0, -8.6]) windowWithSill(east, ea(v), y(1.0), 1.3, 1.2, win(2), C.white);
        for (let lv = 0; lv < 2; lv++) for (const v of [8.6, 5.0, 1.4, -2.2, -5.8, -9.2]) windowWithSill(east, ea(v), y(G + 0.8 + lv * F), 1.35, 1.35, win(2), C.white);
        downpipe(east, ea(VS - 0.2), low + 0.3, e, C.metal);
    }
    // ---- the north and west sides: windows ----
    for (const w of walls) {
        if (w === south || w === east) continue;
        for (let a = 1.6; a < w.len - 1; a += 3.0) {
            windowWithSill(w, a, y(1.0), 1.2, 1.2, win(2), C.white);
            for (let lv = 0; lv < 2; lv++) windowWithSill(w, a, y(G + 0.8 + lv * F), 1.35, 1.35, win(2), C.white);
        }
    }

    // ---- the roofs: a low gable over each wing, the oval window in the north gable ----
    {
        const k = 0.36;
        const We = (UE - UJ) / 2, ridgeE = e + We * k;
        gableRoof(body, f.sub((UJ + UE) / 2, 0, Math.PI / 2), { u0: VN, u1: (VJ + VS) / 2, W: We, eave: e, ridge: ridgeE, over: 0.5, gableOver: [0.35, 0], thick: 0.18, colour: C.metal, under: C.white, fascia: C.metal });
        const Ws = (VS - VJ) / 2, ridgeS = e + Ws * k;
        hipRoof(body, f.sub(0, (VJ + VS) / 2, 0), { u0: UW, u1: UE, W: Ws, eave: e, ridge: ridgeS, over: 0.5, thick: 0.18, colour: C.metal, under: C.white, fascia: C.metal });
        // the north gable end of the east wing
        const nw = wallAt((UJ + UE) / 2, VN);
        const gl = (w: TileWall, ridge: number) => {
            const P = (a: number, yy: number) => w.at(a, yy, 0.002);
            body.tri(P(0, e), P(w.len, e), P(w.len / 2, ridge), C.ochre, w.n);
        };
        gl(nw, ridgeE);
        wallFan(nw, nw.len / 2, e + 0.85, 0.42, 0, Math.PI * 2, 0.02, C.white, 16);
        wallFan(nw, nw.len / 2, e + 0.85, 0.32, 0, Math.PI * 2, 0.03, new Color('#5d6870'), 16);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Hantverksgatan 1';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

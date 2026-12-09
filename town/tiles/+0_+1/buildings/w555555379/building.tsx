// Köpmangatan, north side at Hantverksgatan (OSM w555555379, no address in OSM): the Thai Palace
// building. It stands wall to wall with the red MUFF house (w1421578305) to the west.
//   - West part: two storeys in cream render under a grey pitched roof, ridge along the street,
//     with a small gable dormer. The restaurant's glazed winter garden runs along its ground floor
//     under a green awning.
//   - East part: a flat-roofed block with a rounded corner onto Hantverksgatan. Beige render
//     upstairs behind a metal-capped edge, a grey metal canopy band between the floors, and dark
//     grey panels and shop glazing below. The "THAIPALACE" sign follows the curve under the canopy.
//   - The Hantverksgatan side: dark panels with service doors below, windows above.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Wall, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';
import { Signs, badge } from '../../signs.ts';

const C = {
    cream: new Color('#ead9b8'),
    beige: new Color('#ddd3bf'),
    white: new Color('#ecebe5'),
    panel: new Color('#4b4e53'),
    metal: new Color('#9ea3a8'),
    frame: new Color('#5a5e63'),
    roof: new Color('#5b5f63'),
    flat: new Color('#3d3f42'),
    green: new Color('#4f6e52'),
    plinth: new Color('#8e8c86'),
};

// frame: u runs east along Köpmangatan, v south (v = VS is the street wall, u = UE Hantverksgatan)
const UW = -13.22, UM = 3.4, UE = 13.22, VS = 5.81, VN = -5.81;
const R = 3.4;                                   // radius of the rounded corner
const SHOP = 2.95, BAND = 3.55, TOP = 6.6, EDGE = 6.95, PITCH = 0.62, T = 0.16;
const WG0 = -6.4, WG1 = UM - 0.1;                // the winter garden along the cream part

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const zt = Math.max(ground(UE + 1, 0), ground(UM, VS + 1)) + 0.05;
    const low = Math.min(ground(UW, VS), ground(UE, VS), ground(UW, VN), ground(UE, VN), zt) - 0.3;
    const t = (h: number) => zt + h;

    const walls: Wall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const signs = new Signs();
    const flat = (w: Wall, a: number, y0: number, wd: number, h: number, style: Parameters<Signs['add']>[2], out = 0.03) =>
        signs.add([w.at(a - wd / 2, y0, out), w.at(a + wd / 2, y0, out)], h, style);
    const winT: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.06, transom: null, sashes: 1, crown: false, recess: 0.12 };
    const win2: WindowOptions = { ...winT, sashes: 2, casingW: 0.08 };

    // ============================ the cream part, pitched roof ============================
    const W = (VS - VN) / 2, VC = 0, eave = t(TOP), ridge = eave + W * PITCH, top = eave - T;
    const cS = wall(UW, VS, 0, 1, UM - UW);           // street, a = 0 at the party wall
    const cN = wall(UM, VN, 0, -1, UM - UW);          // garden side, a = 0 at its east end
    const cW = wall(UW, VN, -1, 0, VS - VN);          // the party wall with the red house (mostly hidden)
    const cE = wall(UM, VS, 1, 0, VS - VN);           // its east gable, above the flat block's roof
    for (const w of [cS, cN, cW]) { w.plain(0, w.len, t(0.35), top, C.cream); w.plain(0, w.len, low, t(0.35), C.plinth); }
    cE.plain(0, cE.len, t(EDGE) - 0.3, top, C.cream);
    for (const w of [cW, cE]) body.tri(w.at(0, top), w.at(w.len, top), w.at(w.len / 2, ridge - T), C.cream, w.n);
    // upper windows, the winter garden, a door at the west end
    for (let a = 1.4; a < cS.len - 0.8; a += 2.45) cS.window(a, t(BAND + 0.8), 1.1, 1.35, win2);
    cS.door(2.2, t(0.05), 1.0, 2.2, { colour: C.frame, casing: C.white, glazed: 0.5, sash: C.white, crown: false });
    cS.window(4.6, t(0.9), 1.1, 1.35, win2);
    {
        // the winter garden: a glazed box under the green awning
        const a0 = WG0 - UW, a1 = WG1 - UW, D = 2.6, yt = t(SHOP - 0.4);
        cS.block(a0, a1, low, t(0.1), 0, D, C.plinth);
        cS.block(a0, a1, yt, yt + 0.12, 0, D, C.frame);
        const n = Math.round((a1 - a0) / 1.25);
        for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; cS.block(a - 0.04, a + 0.04, t(0.1), yt, D - 0.08, D, C.frame); }
        const P = (a: number, o: number, yy: number) => cS.at(a, yy, o);
        body.quad(P(a0, D - 0.04, t(0.1)), P(a1, D - 0.04, t(0.1)), P(a1, D - 0.04, yt), P(a0, D - 0.04, yt), C.frame.clone().multiplyScalar(0.55), cS.n);
        for (const [a, s] of [[a0, -1], [a1, 1]] as const) {
            const side = f.N(s, 0, 0);
            const q = [P(a, 0.02, t(0.1)), P(a, D, t(0.1)), P(a, D, yt), P(a, 0.02, yt)];
            if (s < 0) body.quad(q[1], q[0], q[3], q[2], C.frame.clone().multiplyScalar(0.55), side); else body.quad(q[0], q[1], q[2], q[3], C.frame.clone().multiplyScalar(0.55), side);
        }
        // the green awning, sloping out over the glass
        body.quad(P(a0 - 0.1, 0.02, t(SHOP + 0.15)), P(a1 + 0.1, 0.02, t(SHOP + 0.15)), P(a1 + 0.1, D + 0.25, yt + 0.12), P(a0 - 0.1, D + 0.25, yt + 0.12), C.green, f.N(0, 0.4, 1));
        cS.block(a0 - 0.1, a1 + 0.1, yt - 0.15, yt + 0.12, D + 0.2, D + 0.25, C.green);
    }
    for (let a = 1.6; a < cN.len - 0.8; a += 2.8) { cN.window(a, t(BAND + 0.8), 1.0, 1.3, win2); cN.window(a, t(0.9), 1.0, 1.3, win2); }
    for (const w of [cS, cN]) w.block(0, w.len, top - 0.25, top, 0, 0.08, C.white);
    gableRoof(body, f.sub((UW + UM) / 2, VC, 0), { u0: -(UM - UW) / 2, u1: (UM - UW) / 2, W, eave, ridge, over: 0.4, gableOver: [0, 0.25], thick: T, colour: C.roof, under: C.white, fascia: C.white });
    // a small gable dormer on the street slope
    {
        const du = -4.0, hw = 0.9, front = wall(du - hw, VS - 1.2, 0, 1, 2 * hw), k = PITCH;
        const yb = eave + (1.2 - 0.0) * k - 0.1, yt = yb + 1.3, dr = yt + hw * 0.9;
        front.plain(0, 2 * hw, yb, yt, C.cream);
        front.window(hw, yb + 0.2, 0.9, 0.95, win2);
        body.tri(front.at(0, yt), front.at(2 * hw, yt), front.at(hw, dr), C.cream, front.n);
        for (const s of [-1, 1]) {
            const cu = du + s * hw, back = (yt - yb) / k;
            body.tri(f.P(cu, VS - 1.2, yb), f.P(cu, VS - 1.2, yt), f.P(cu, VS - 1.2 - back, yt), C.cream, f.N(s, 0, 0));
        }
        gableRoof(body, f.sub(du, VS - 1.2, -Math.PI / 2), { u0: 0, u1: (dr - eave) / k + 0.6, W: hw, eave: yt, ridge: dr, over: 0.15, gableOver: [0.2, 0], thick: 0.1, colour: C.roof, under: C.white });
    }

    // ============================ Thai Palace: the flat-roofed corner block ============================
    const cu = UE - R, cv = VS - R;
    const southT = wall(UM, VS, 0, 1, cu - UM);
    const eastT = wall(UE, cv, 1, 0, cv - VN);
    const northT = wall(UE, VN, 0, -1, UE - UM);
    // the side walls' ground floors get their own wall objects: their openings must not cut the floor above
    const eastG = wall(UE, cv, 1, 0, cv - VN);
    const northG = wall(UE, VN, 0, -1, UE - UM);
    const arc: Wall[] = [];
    const N = 6;
    for (let i = 0; i < N; i++) {
        const a0 = Math.PI / 2 - (i * Math.PI) / 2 / N, a1 = Math.PI / 2 - ((i + 1) * Math.PI) / 2 / N, am = (a0 + a1) / 2;
        arc.push(Wall.between(body, f, cu + R * Math.cos(a0), cv + R * Math.sin(a0), cu + R * Math.cos(a1), cv + R * Math.sin(a1), Math.cos(am), Math.sin(am)));
    }
    walls.push(...arc);
    for (const w of [southT, ...arc, eastT, northT]) {
        w.plain(0, w.len, t(BAND), t(TOP), C.beige);
        w.block(0, w.len, t(TOP), t(EDGE), 0, 0.02, C.beige);
        w.block(0, w.len, t(EDGE) - 0.06, t(EDGE) + 0.04, -0.02, 0.12, C.metal);              // metal coping
        w.block(0, w.len, t(BAND), t(BAND) + 0.18, 0, 0.55, C.metal);                          // canopy band
        w.block(0, w.len, t(SHOP), t(BAND), 0, 0.03, C.beige);
    }
    const glazing = (w: Wall, a0: number, a1: number, bay = 2.2) => {
        const n = Math.max(1, Math.round((a1 - a0) / bay)), b = (a1 - a0) / n;
        for (let i = 0; i < n; i++) {
            const g0 = a0 + i * b + 0.06, g1 = a0 + (i + 1) * b - 0.06;
            w.holes.push([g0, g1, t(0.35), t(SHOP - 0.15)]);
            w.pane(g0, g1, t(0.35), t(SHOP - 0.15), -0.08, 0.2 + i * 0.13);
            w.block(g0 - 0.06, g0, t(0.35), t(SHOP - 0.15), -0.08, 0.02, C.frame);
            w.block(g1, g1 + 0.06, t(0.35), t(SHOP - 0.15), -0.08, 0.02, C.frame);
        }
        w.block(a0, a1, t(SHOP - 0.15), t(SHOP - 0.1), -0.08, 0.02, C.frame);
        w.block(a0, a1, low, t(0.35), 0, 0.03, C.panel);
    };
    const panelled = (w: Wall, a0: number, a1: number) => w.plain(a0, a1, low, t(SHOP), C.panel);
    // street front: the entrance glazing near the curve, a panelled part by the cream building
    panelled(southT, 0, 2.2);
    glazing(southT, 2.2, southT.len);
    for (const w of arc) glazing(w, 0, w.len, w.len);
    glazing(eastG, 0, 2.4);
    panelled(eastG, 2.4, eastG.len);
    eastG.door(4.4, t(0.05), 1.0, 2.2, { colour: C.panel, casing: C.frame, glazed: 0, crown: false });
    eastG.door(7.4, t(0.05), 1.0, 2.2, { colour: C.panel, casing: C.frame, glazed: 0, crown: false });
    eastG.window(5.9, t(1.6), 0.5, 0.4, { ...winT, casing: C.frame });
    panelled(northG, 0, northG.len);
    northG.door(3.0, t(0.05), 1.0, 2.2, { colour: C.panel, casing: C.frame, glazed: 0, crown: false });
    // upper floor windows
    for (const a of [1.0, 3.1]) southT.window(a, t(BAND + 0.85), 1.0, 1.3, winT);
    for (const i of [1, 3, 5]) arc[i].window(arc[i].len / 2, t(BAND + 0.75), Math.min(1.35, arc[i].len - 0.25), 1.4, winT);
    eastT.window(4.6, t(BAND + 0.85), 1.6, 1.3, win2);
    eastT.window(7.6, t(BAND + 0.85), 1.0, 1.3, winT);
    for (const a of [2.0, 5.0, 8.0]) northT.window(a, t(BAND + 0.85), 1.1, 1.2, winT);
    // the sign: dark red letters following the rounded corner, under the canopy
    {
        const path: [number, number, number][] = [];
        const ys = t(SHOP + 0.04);
        for (let i = 0; i <= 12; i++) {
            const a = Math.PI / 2 + 0.25 - (i / 12) * (Math.PI / 2 + 0.1);
            const rr = R + 0.06;
            path.push(f.P(cu + rr * Math.cos(a), cv + rr * Math.sin(a), ys));
        }
        path.unshift(f.P(cu - 1.6, VS + 0.06, ys));
        signs.add(path, BAND - SHOP - 0.1, { fg: '#8e1f2a', font: 'Papyrus, "Copperplate", Georgia, serif', weight: '700', spacing: 0.04, lines: [{ text: 'THAIPALACE' }] });
        const deco = badge('Thai', 'RESTAURANG THAI PALACE', '#b9b0e6');
        flat(southT, southT.len - 1.4, t(1.3), 1.15, 0.82, deco, 0.0);
        flat(eastG, 1.2, t(1.3), 1.15, 0.82, deco, 0.0);
        flat(eastG, 9.6, t(1.8), 0.6, 0.45, { bg: '#f2f2ee', fg: '#333333', weight: '600', lines: [{ text: 'Hantverksgatan' }] }, 0.03);
    }
    // flat roof with a raised edge, and a vent stack
    const roofPts: [number, number][] = [[UM, VN], [UM, VS]];
    for (let i = 0; i <= N; i++) { const a = Math.PI / 2 - (i * Math.PI) / 2 / N; roofPts.push([cu + R * Math.cos(a), cv + R * Math.sin(a)]); }
    roofPts.push([UE, VN]);
    const yr = t(EDGE) - 0.25;
    for (let i = 1; i + 1 < roofPts.length; i++) body.tri(f.P(...roofPts[0], yr), f.P(...roofPts[i + 1], yr), f.P(...roofPts[i], yr), C.flat, [0, 1, 0]);
    frameBox(body, f, 8.0, 8.5, -1.5, -1.0, yr, yr + 1.1, C.metal);
    frameBox(body, f, 5.0, 6.2, 0.5, 1.5, yr, yr + 0.6, C.metal);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Thai Palace (Köpmangatan × Hantverksgatan)';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

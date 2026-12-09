// The gabled wooden house on S:a Torggatan (OSM w378370289), at the east end of the long wooden
// house, with Klippcenter.
//   - Dark grey boards with white trim; a steep gable to the street with two round-headed windows.
//   - On the ground floor, the Klippcenter window and a door up steps, with the black blade sign
//     "KLIPPCENTER / Dam & Herr / DROP IN".
//   - Two windows upstairs, and a corner balcony on the east side.
//   - Black roof with a little finial.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, archWindow, barRail, footprintUV, ringWalls, steps, windowWithSill } from '../../kit.ts';

const C = {
    boards: new Color('#58595a'),
    white: new Color('#eeede8'),
    plinth: new Color('#85827c'),
    roof: new Color('#2a2b2d'),
    glass: new Color('#55616a'),
    black: new Color('#1b1b1c'),
    iron: new Color('#2a2724'),
    door: new Color('#8f969b'),
};

// frame: u runs south, v west; S:a Torggatan is the north end (the slanted gable wall)
const UN = -4.9, US = 4.7, VE = -3.9, VW = 3.95;
const PL = 0.45, G = 3.0, F = 2.6, EAVE = PL + G + F;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(UN - 1.5, 0) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const e = y(EAVE), W = (VW - VE) / 2, ridge = e + W * 1.0;
    const win = (sashes: number): WindowOptions => ({ casing: C.white, sash: C.white, casingW: 0.12, transom: null, sashes, crown: true, recess: 0.1 });
    for (const w of walls) {
        w.plain(0, w.len, low, y(PL), C.plinth);
        w.boards(0, w.len, y(PL), e, C.boards, 0.25);
        for (const a of [0, w.len - 0.18]) w.block(a, a + 0.18, y(PL), e, 0, 0.05, C.white);
        w.block(0, w.len, y(PL + G) - 0.05, y(PL + G) + 0.12, 0, 0.06, C.white);
    }
    const north = walls.reduce((b, w) => (w.nu < b.nu ? w : b));                         // the street gable, a runs west
    const east = walls.reduce((b, w) => (w.nv < b.nv ? w : b));                          // a runs north
    const south = walls.reduce((b, w) => (w.nu > b.nu ? w : b));

    // ---- the street gable ----
    {
        const L = north.len;
        north.gable(0, L, e, L / 2, ridge, C.boards, 0.25);
        north.block(0, L, e - 0.05, e + 0.12, 0, 0.07, C.white);
        north.window(1.3, y(PL + 0.45), 1.3, 2.0, { ...win(1), casingW: 0.14 });
        north.door(3.3, y(PL + 0.1), 1.0, 2.2, { colour: C.door, casing: C.white, glazed: 0.45, sash: C.door, crown: true });
        steps(north, 2.6, 4.0, ground(UN - 1.0, 0), y(PL + 0.1) - 0.02, C.plinth, 0.3);
        windowWithSill(north, 5.6, y(PL + 0.9), 1.0, 1.4, win(2), C.white);
        for (const a of [1.6, 4.2, 6.1]) windowWithSill(north, a, y(PL + G + 0.5), 1.0, 1.4, win(2), C.white);
        for (const s of [-1, 1]) archWindow(north, L / 2 + s * 0.6, e + 0.5, 0.7, 1.3, win(2), C.white, C.glass, C.white);
        // the Klippcenter blade sign, two-sided
        const a = 2.25, sy = y(PL + 2.35);
        north.block(a - 0.02, a + 0.02, sy + 0.8, sy + 0.84, 0, 1.05, C.black);
        north.block(a - 0.025, a + 0.025, sy, sy + 0.78, 0.25, 1.05, C.black);
        const style = { bg: null, fg: '#f4f2ec', font: 'Arial, sans-serif', weight: '700', lines: [{ text: 'KLIPPCENTER', size: 1 }, { text: 'Dam & Herr', size: 0.8 }, { text: 'DROP IN', size: 1.1 }] };
        signs.add([north.at(a - 0.03, sy + 0.04, 0.3), north.at(a - 0.03, sy + 0.04, 1.0)], 0.7, style);
        signs.add([north.at(a + 0.03, sy + 0.04, 1.0), north.at(a + 0.03, sy + 0.04, 0.3)], 0.7, style);
    }
    // ---- the east side: windows and the corner balcony at its north end ----
    {
        const L = east.len;
        for (const a of [2.0, 4.6]) { windowWithSill(east, a, y(PL + 0.9), 1.0, 1.4, win(2), C.white); windowWithSill(east, a, y(PL + G + 0.5), 1.0, 1.4, win(2), C.white); }
        const b0 = L - 2.8, b1 = L - 0.1, yb = y(PL + G);
        east.door(L - 1.2, yb, 0.9, 2.1, { colour: C.white, casing: C.white, glazed: 0.6, sash: C.white, crown: true });
        east.block(b0, b1, yb - 0.2, yb, 0, 1.3, C.boards);
        barRail(east, b0, b1, yb, 1.0, 1.3, C.iron, 0.1, 1.3);
    }
    for (const a of [1.8, 5.2]) windowWithSill(south, a, y(PL + G + 0.5), 1.0, 1.3, win(2), C.white);

    // ---- the roof and its finial ----
    gableRoof(body, f.sub((UN + US) / 2, (VE + VW) / 2, 0), { u0: -(US - UN) / 2, u1: (US - UN) / 2, W, eave: e, ridge, over: 0.35, gableOver: [0.35, 0.0], thick: 0.15, colour: C.roof, under: C.white, fascia: C.white });
    frameBox(body, f, UN + 0.1, UN + 0.4, -0.15, 0.15, ridge - 0.2, ridge + 0.9, C.roof);
    frameBox(body, f, 0.8, 1.4, -0.5, 0.1, ridge - 0.7, ridge + 0.6, C.roof);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'S:a Torggatan, Klippcenter';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

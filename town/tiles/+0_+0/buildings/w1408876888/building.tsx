// The kiosk pavilion on S:a Torggatan (OSM w1408876888), by the square: a one-storey grey wooden
// shop with Hannas Nail.
//   - Grey standing boards, with a glazed shopfront in maroon frames round the south-east corner.
//   - White "Hannas Nail" boards in the top lights.
//   - A notice case and a small window on the west part of the front, and a door up steps on the
//     east side.
//   - A deep white eave all round a flat roof, with two low black pyramid roofs rising from it,
//     each topped by a black vent stack.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, flatRoof, footprintUV, hipRoof, ringWalls, shopfront, steps, windowWithSill } from '../../kit.ts';

const C = {
    boards: new Color('#6f767c'),
    maroon: new Color('#6a2a26'),
    white: new Color('#efefea'),
    roof: new Color('#2b2c2e'),
    plinth: new Color('#85827c'),
    panel: new Color('#b9b5ab'),
    case: new Color('#26292b'),
};

// frame: u runs south, v west; S:a Torggatan is the south side (u = US)
const US = 5.4, EAVE = 3.0;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(US + 1.5, 0) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const e = y(EAVE);
    const win: WindowOptions = { casing: C.maroon, sash: C.maroon, casingW: 0.08, transom: null, sashes: 1, crown: false, recess: 0.1 };
    for (const w of walls) {
        w.plain(0, w.len, low, y(0.3), C.plinth);
        w.boards(0, w.len, y(0.3), e, C.boards, 0.6);
        for (const a of [0, w.len - 0.12]) w.block(a, a + 0.12, y(0.3), e, 0, 0.04, C.white);
    }
    const side = (nu: number, nv: number) => walls.find((w) => Math.abs(w.nu - nu) < 0.15 && Math.abs(w.nv - nv) < 0.15)!;
    const south = side(1, 0), east = side(0, -1), west = side(0, 1);
    const diag = walls.find((w) => w.nu < -0.4 && w.nv < -0.4);
    const north = walls.find((w) => w.nu < -0.9);
    const sf = { y0: y(0.3), glassTop: y(2.0), band0: y(2.05), band1: y(2.2), frame: C.maroon, band: C.maroon, panel: C.panel, bay: 1.6, bandOut: 0.03 };
    // the top lights over the shopfront: a row of short panes
    const topLights = (w: typeof south, a0: number, a1: number) => {
        const n = Math.max(1, Math.round((a1 - a0) / 1.6)), b = (a1 - a0) / n;
        for (let i = 0; i < n; i++) w.window(a0 + (i + 0.5) * b, y(2.25), b - 0.14, 0.5, win);
    };

    // ---- the front: notice case and small window to the west, the shopfront to the corner ----
    {
        const L = south.len;                                                       // a runs east
        south.block(0.9, 2.7, y(0.9), y(2.2), 0, 0.12, C.case);
        south.block(1.0, 2.6, y(1.0), y(2.1), 0.12, 0.13, new Color('#cfc8b4'));
        windowWithSill(south, 3.4, y(1.1), 0.8, 1.0, win, C.white);
        shopfront(body, south, 4.2, L, sf);
        topLights(south, 4.2, L);
        const sa = 6.1;
        south.block(sa - 0.55, sa + 0.55, y(2.22), y(2.78), -0.06, 0.02, C.white);
        signs.add([south.at(sa - 0.5, y(2.26), 0.03), south.at(sa + 0.5, y(2.26), 0.03)], 0.48, { bg: null, fg: '#3b3b3b', font: '"Brush Script MT", "Segoe Script", cursive', weight: '700', italic: true, lines: [{ text: 'Hannas' }, { text: 'Nail' }] });
    }
    // ---- the east side: shopfront round the corner, the door up its steps ----
    {
        const L = east.len;                                                        // a runs north
        shopfront(body, east, 0, L - 1.6, sf);
        topLights(east, 0, L - 1.6);
        east.door(L - 0.85, y(0.55), 0.95, 2.1, { colour: C.white, casing: C.maroon, glazed: 0.6, sash: C.white, crown: false });
        steps(east, L - 1.45, L - 0.25, ground(0, -6.2), y(0.55) - 0.02, C.plinth, 0.3);
        const sa = 1.6;
        east.block(sa - 0.55, sa + 0.55, y(2.22), y(2.78), -0.06, 0.02, C.white);
        signs.add([east.at(sa - 0.5, y(2.26), 0.03), east.at(sa + 0.5, y(2.26), 0.03)], 0.48, { bg: null, fg: '#3b3b3b', font: '"Brush Script MT", "Segoe Script", cursive', weight: '700', italic: true, lines: [{ text: 'Hannas' }, { text: 'Nail' }] });
    }
    // ---- the back ----
    if (diag) windowWithSill(diag, diag.len / 2, y(1.0), 1.0, 1.2, win, C.white);
    if (north) windowWithSill(north, north.len / 2, y(1.0), 1.0, 1.2, win, C.white);
    windowWithSill(west, west.len / 2, y(1.0), 1.0, 1.2, win, C.white);

    // ---- the roof: a deep white eave, two low pyramids with their vent stacks ----
    flatRoof(body, f, ring, e, 0.75, 0.3, C.roof, C.white, C.white);
    for (const [cu, cv] of [[0.2, 2.5], [2.6, -2.5]] as const) {
        const W = 2.45, top = e + 0.3 + W * 0.6;
        hipRoof(body, f.sub(cu, cv, 0), { u0: -W, u1: W, W, eave: e + 0.3, ridge: top, over: 0.1, thick: 0.1, colour: C.roof, under: C.roof, fascia: C.roof });
        frameBox(body, f, cu - 0.4, cu + 0.4, cv - 0.4, cv + 0.4, top - 0.4, top + 0.55, C.roof);
        frameBox(body, f, cu - 0.48, cu + 0.48, cv - 0.48, cv + 0.48, top + 0.55, top + 0.65, C.roof);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'S:a Torggatan kiosk';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

// Handverksgatan 11 (OSM w555555380): a small two-storey house on the west side of Hantverksgatan,
// between Handverksgatan 9 and 13. The street front is yellow-brown brick on a grey plinth, with
// four basement windows and two three-pane white windows per floor. The gables and the back are
// cream render. The entrance is at the back corner of the north gable, up steps with a railing.
// The gable roof has its ridge along the street, dark tiles and a white fascia. See refs.md.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';
import { Signs } from '../../signs.ts';

const C = {
    brick: new Color('#d4b27c'),
    render: new Color('#e6dfcd'),
    plinth: new Color('#85857f'),
    white: new Color('#f0efea'),
    roof: new Color('#3a3c3f'),
    soffit: new Color('#ebe9e3'),
    pipe: new Color('#e4e4e0'),
    metal: new Color('#9ea3a8'),
    rail: new Color('#3d4043'),
    basement: new Color('#2b2d30'),
};

// frame: u runs south along Hantverksgatan, v west (v = VE is the street wall)
const UN = -4.79, US = 4.79, VE = -4.0, VW = 4.01;
const PL = 0.55, F2 = 3.35, EAVE = 6.0, PITCH = 0.58, T = 0.16;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VE - 1.5) + 0.05;
    const low = Math.min(ground(UN, VW), ground(US, VW), ground(UN, VE), ground(US, VE), z0) - 0.3;
    const y = (h: number) => z0 + h;
    const W = (VW - VE) / 2, VC = (VW + VE) / 2, eave = y(EAVE), ridge = eave + W * PITCH, top = eave - T;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const signs = new Signs();
    const win3: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.07, transom: null, sashes: 3, crown: false, recess: 0.14 };
    const win1: WindowOptions = { ...win3, sashes: 1 };
    const cellar: WindowOptions = { casing: C.plinth, sash: C.basement, casingW: 0.05, transom: null, sashes: 1, crown: false, recess: 0.08 };
    const sill = (w: TileWall, a: number, wd: number, yy: number) => w.block(a - wd / 2 - 0.06, a + wd / 2 + 0.06, yy - 0.06, yy, -0.02, 0.09, C.metal);

    const street = wall(US, VE, 0, -1, US - UN);   // a = 0 at the south end (left, seen from the street)
    const north = wall(UN, VE, -1, 0, VW - VE);    // a = 0 at the street corner
    const back = wall(UN, VW, 0, 1, US - UN);      // a = 0 at the north end
    const south = wall(US, VW, 1, 0, VW - VE);     // a = 0 at the back corner
    street.plain(0, street.len, y(PL), top, C.brick);
    for (const w of [north, back, south]) w.plain(0, w.len, y(PL), top, C.render);
    for (const w of walls) w.plain(0, w.len, low, y(PL), C.plinth);
    for (const w of [north, south]) body.tri(w.at(0, top), w.at(w.len, top), w.at(w.len / 2, ridge - T), C.render, w.n);

    // street front: two three-pane windows per floor, four basement windows, the house number
    for (const a of [2.7, 7.0]) {
        for (const yy of [y(PL + 0.55), y(F2 + 0.6)]) { street.window(a, yy, 1.5, 1.05, win3); sill(street, a, 1.5, yy); }
        for (const d of [-0.75, 0.75]) street.window(a + d, y(0.1), 0.6, 0.3, cellar);
    }
    signs.add([street.at(4.2, y(2.0), 0.02), street.at(4.42, y(2.0), 0.02)], 0.2, { bg: '#1e2a44', fg: '#ffffff', weight: '700', lines: [{ text: '11' }] });
    for (const a of [0.15, street.len - 0.15]) street.block(a - 0.05, a + 0.05, low + 0.3, top, 0.1, 0.2, C.pipe);

    // north gable: a window per floor towards the street, the entrance at the back corner up steps
    north.window(2.3, y(PL + 0.55), 1.1, 1.05, { ...win3, sashes: 2 }); sill(north, 2.3, 1.1, y(PL + 0.55));
    north.window(2.3, y(F2 + 0.4), 0.6, 1.25, win1); sill(north, 2.3, 0.6, y(F2 + 0.4));
    {
        const a = 6.6, gd = ground(UN - 1.2, VE + a), yd = y(PL + 0.25);
        north.door(a, yd, 0.95, 2.1, { colour: C.white, casing: C.white, glazed: 0.45, sash: C.white, crown: false });
        north.window(a, y(F2 + 0.4), 0.6, 1.25, win1);
        const n = Math.max(1, Math.round((yd - gd) / 0.17));
        for (let i = 0; i < n; i++) north.block(a - 0.7, a + 0.9, gd, yd - (i * (yd - gd)) / n, 0, 1.25 - i * (1.0 / n), C.plinth);
        north.block(a + 0.88, a + 0.92, yd, yd + 0.95, 0, 1.25, C.rail);
        north.block(a + 0.88, a + 0.92, gd + 0.9, gd + 1.0, 1.15, 1.25, C.rail);
    }
    north.window(north.len / 2, top + 0.5, 0.5, 0.7, win1);
    // south gable and back: plain windows
    south.window(2.6, y(PL + 0.55), 1.1, 1.05, { ...win3, sashes: 2 });
    south.window(2.6, y(F2 + 0.6), 1.1, 1.05, { ...win3, sashes: 2 });
    south.window(south.len / 2, top + 0.5, 0.5, 0.7, win1);
    for (const a of [2.4, 7.2]) for (const yy of [y(PL + 0.55), y(F2 + 0.6)]) back.window(a, yy, 1.2, 1.05, { ...win3, sashes: 2 });

    // roof: dark tiles, white fascia and barge boards, gutters, a chimney
    gableRoof(body, f.sub(0, VC, 0), { u0: UN, u1: US, W, eave, ridge, over: 0.35, gableOver: [0.2, 0.2], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
    for (const s of [-1, 1]) frameBox(body, f, UN - 0.2, US + 0.2, VC + s * (W + 0.35) - 0.07, VC + s * (W + 0.35) + 0.07, eave - 0.35 * PITCH - T - 0.12, eave - 0.35 * PITCH - T + 0.02, C.pipe);
    frameBox(body, f, 0.8, 1.4, VC + 0.4, VC + 1.0, ridge - 1.2, ridge + 0.7, new Color('#5b4a3e'));

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Handverksgatan 11';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

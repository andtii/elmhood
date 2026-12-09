// The long dark grey wooden house on S:a Torggatan (OSM w378370287), on the south side of the
// street facing the square.
//   - Two storeys of dark grey boards with white trim, corner boards and a band between the floors.
//   - The ground floor, from the east:
//       - Harabas café: two windows full of posters, its name on the glass and on its round sign;
//       - the centre double door up steps, under an iron balcony;
//       - plain windows;
//       - a second door up steps at the west end.
//   - Upstairs: white-framed windows, and a wide triple window at the west end.
//   - Black gable roof with two chimneys.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, barRail, footprintUV, ringWalls, steps, wallFan, windowWithSill } from '../../kit.ts';

const C = {
    boards: new Color('#58595a'),
    white: new Color('#eeede8'),
    plinth: new Color('#85827c'),
    roof: new Color('#2a2b2d'),
    door: new Color('#8f969b'),
    iron: new Color('#1f2021'),
    poster: new Color('#e9d9b8'),
    chimney: new Color('#3a3b3d'),
};

// frame: u runs east, v south; S:a Torggatan is the north side (v = VN)
const UW = -9.1, UE = 7.8, VN = -4.5, VS = 4.48;
const PL = 0.45, G = 3.1, F = 2.8, EAVE = PL + G + F;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VN - 1.5) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const e = y(EAVE), W = (VS - VN) / 2, ridge = e + W * 0.7;
    const win = (sashes: number): WindowOptions => ({ casing: C.white, sash: C.white, casingW: 0.12, transom: null, sashes, crown: true, recess: 0.1 });
    for (const w of walls) {
        w.plain(0, w.len, low, y(PL), C.plinth);
        w.boards(0, w.len, y(PL), e, C.boards, 0.2);
        for (const a of [0, w.len - 0.18]) w.block(a, a + 0.18, y(PL), e, 0, 0.05, C.white);
        w.block(0, w.len, y(PL + G) - 0.05, y(PL + G) + 0.15, 0, 0.06, C.white);
        w.block(0, w.len, e - 0.25, e, 0, 0.06, C.white);
    }
    const north = walls.find((w) => Math.abs(w.nv + 1) < 0.05)!;                       // a runs west from the east end
    const west = walls.find((w) => w.nu < -0.95)!;
    const south = walls.find((w) => Math.abs(w.nv - 1) < 0.05)!;

    // ---- the ground floor ----
    for (const [a, wd] of [[2.2, 2.0], [6.0, 1.3]] as const) {
        north.window(a, y(PL + 0.35), wd, 2.1, { ...win(1), casingW: 0.14 });
        north.block(a - wd / 2 + 0.15, a + wd / 2 - 0.15, y(PL + 0.5), y(PL + 1.7), -0.05, -0.04, C.poster);
    }
    wallFan(north, 4.2, y(PL + 2.75), 0.32, 0, Math.PI * 2, 0.08, C.white, 16);          // the café's round sign
    north.block(4.18, 4.22, y(PL + 2.75), y(PL + 2.9), 0, 0.08, C.white);
    signs.add([north.at(3.93, y(PL + 2.63), 0.09), north.at(4.47, y(PL + 2.63), 0.09)], 0.24, { bg: null, fg: '#7a2a20', font: 'Georgia, serif', weight: '700', lines: [{ text: 'Harabas' }] });
    signs.add([north.at(1.4, y(PL + 1.78), -0.03), north.at(3.0, y(PL + 1.78), -0.03)], 0.3, { bg: null, fg: '#c0392b', font: 'Arial, sans-serif', weight: '800', lines: [{ text: 'HARABAS' }] });
    {
        const a = 7.8;
        north.door(a, y(PL + 0.1), 1.4, 2.3, { colour: C.door, casing: C.white, glazed: 0.3, sash: C.door, crown: true });
        steps(north, a - 0.9, a + 0.9, ground(0, VN - 1.0), y(PL + 0.1) - 0.02, C.plinth, 0.3);
        // the iron balcony over it
        const b0 = a - 1.2, b1 = a + 1.2, yb = y(PL + G + 0.1);
        north.block(b0, b1, yb - 0.15, yb, 0, 1.0, C.iron);
        barRail(north, b0, b1, yb, 0.95, 1.0, C.iron, 0.12, 1.2);
        north.door(a, yb, 0.9, 2.1, { colour: C.white, casing: C.white, glazed: 0.6, sash: C.white, crown: true });
    }
    for (const a of [9.6, 11.3]) windowWithSill(north, a, y(PL + 0.9), 1.0, 1.4, win(2), C.white);
    {
        const a = 13.3;
        north.door(a, y(PL + 0.1), 1.0, 2.2, { colour: C.door, casing: C.white, glazed: 0.4, sash: C.door, crown: true });
        steps(north, a - 0.7, a + 0.7, ground(-5, VN - 1.0), y(PL + 0.1) - 0.02, C.plinth, 0.3);
    }
    windowWithSill(north, 14.6, y(PL + 0.9), 0.9, 1.4, win(2), C.white);
    // ---- upstairs ----
    for (const a of [1.1, 3.0, 5.1, 9.6, 11.3]) windowWithSill(north, a, y(PL + G + 0.6), 1.0, 1.4, win(2), C.white);
    windowWithSill(north, 13.9, y(PL + G + 0.7), 2.2, 1.2, win(3), C.white);
    // ---- the west gable and the back ----
    {
        const L = west.len;
        west.gable(0, L, e, L / 2, ridge, C.boards, 0.2);
        for (const a of [L * 0.3, L * 0.7]) { windowWithSill(west, a, y(PL + 0.9), 1.0, 1.3, win(2), C.white); windowWithSill(west, a, y(PL + G + 0.6), 1.0, 1.3, win(2), C.white); }
        windowWithSill(west, L / 2, e + 0.5, 0.8, 1.0, win(2), C.white);
    }
    for (let a = 1.5; a < south.len - 1; a += 3.0) {
        windowWithSill(south, a, y(PL + 0.9), 1.0, 1.3, win(2), C.white);
        windowWithSill(south, a, y(PL + G + 0.6), 1.0, 1.3, win(2), C.white);
    }

    // ---- the roof and chimneys ----
    gableRoof(body, f.sub((UW + UE) / 2, (VN + VS) / 2, 0), { u0: -(UE - UW) / 2, u1: (UE - UW) / 2, W, eave: e, ridge, over: 0.4, gableOver: [0.3, 0.0], thick: 0.15, colour: C.roof, under: C.white, fascia: C.white });
    for (const u of [-3.6, 2.4]) frameBox(body, f, u - 0.35, u + 0.35, -0.4, 0.3, ridge - 0.8, ridge + 0.75, C.chimney);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'S:a Torggatan, long wooden house';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

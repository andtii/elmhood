// Handverksgatan 17 (OSM w555555382): a plain two-storey ochre-rendered house on the west side of
// Hantverksgatan, at the north end of the row.
//   - A tall, lighter plinth with basement windows, and two window columns on the street front.
//   - A dark tiled gable roof along the street, with exposed rafter tails under a white soffit, and
//     white barge boards.
//   - The north gable has two window columns towards the street and a column of small staircase
//     windows at the back.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';
import { Signs } from '../../signs.ts';

const C = {
    render: new Color('#e8c886'),
    plinth: new Color('#d3c9a6'),
    white: new Color('#f1f0eb'),
    roof: new Color('#3a3c3f'),
    soffit: new Color('#ebe8df'),
    rafter: new Color('#e2ded3'),
    pipe: new Color('#d8d8d4'),
    basement: new Color('#2b2d30'),
    door: new Color('#6a5a48'),
};

// frame: u runs south along Hantverksgatan, v west (v = VE is the street wall)
const UN = -6.89, US = 6.89, VE = -5.35, VW = 5.35;
const PL = 0.95, F2 = 3.0, EAVE = 5.85, PITCH = 0.64, T = 0.16, OVER = 0.6;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const gs = ground(0, VE - 1.5);
    const z0 = gs + PL;
    const low = Math.min(ground(UN, VW), ground(US, VW), ground(UN, VE), ground(US, VE), gs) - 0.3;
    const y = (h: number) => z0 + h;
    const W = (VW - VE) / 2, VC = (VW + VE) / 2, eave = y(EAVE), ridge = eave + W * PITCH, top = eave - T;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const signs = new Signs();
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.08, transom: null, sashes: 2, crown: false, recess: 0.16 };
    const cellar: WindowOptions = { casing: C.plinth, sash: C.basement, casingW: 0.05, transom: null, sashes: 1, crown: false, recess: 0.08 };
    const sill = (w: TileWall, a: number, wd: number, yy: number) => w.block(a - wd / 2 - 0.06, a + wd / 2 + 0.06, yy - 0.06, yy, -0.02, 0.09, C.pipe);
    const plainWin = (w: TileWall, a: number, yy: number, wd: number, h: number, o: WindowOptions = win) => { w.window(a, yy, wd, h, o); sill(w, a, wd, yy); };

    const street = wall(US, VE, 0, -1, US - UN);   // a = 0 at the south end (left, seen from the street)
    const north = wall(UN, VE, -1, 0, VW - VE);    // a = 0 at the street corner
    const back = wall(UN, VW, 0, 1, US - UN);      // a = 0 at the north end
    const south = wall(US, VW, 1, 0, VW - VE);     // a = 0 at the back corner
    for (const w of walls) { w.plain(0, w.len, y(0), top, C.render); w.plain(0, w.len, low, y(0), C.plinth); }
    for (const w of [north, south]) body.tri(w.at(0, top), w.at(w.len, top), w.at(w.len / 2, ridge - T), C.render, w.n);

    // street front: a narrower south column and a wider north column, basement windows, downpipes
    for (const [a, wd] of [[3.0, 1.15], [9.9, 1.45]] as const) {
        plainWin(street, a, y(0.75), wd, 1.2);
        plainWin(street, a, y(F2 + 0.65), wd, 1.2);
    }
    for (const a of [2.8, 6.4, 10.1]) street.window(a, y(-0.75), 0.8, 0.42, cellar);
    for (const a of [0.15, street.len - 0.15]) street.block(a - 0.05, a + 0.05, low + 0.3, top - 0.1, 0.08, 0.18, C.pipe);
    signs.add([street.at(6.3, y(2.2), 0.02), street.at(6.52, y(2.2), 0.02)], 0.18, { bg: '#1e2a44', fg: '#ffffff', weight: '700', lines: [{ text: '17' }] });

    // north gable: two columns by the street, the staircase windows at the back
    for (const [a, wd] of [[1.6, 0.8], [3.4, 1.0]] as const) { plainWin(north, a, y(0.75), wd, 1.2); plainWin(north, a, y(F2 + 0.65), wd, 1.2); }
    for (const yy of [y(1.4), y(F2 + 1.4), top + 0.9]) plainWin(north, 8.6, yy, 0.55, 0.6, { ...win, sashes: 1 });
    plainWin(north, north.len / 2 + 0.2, top + 0.5, 0.75, 1.0);
    north.window(3.4, y(-0.75), 0.7, 0.42, cellar);
    // the back: the entrance into the staircase, windows; the south gable faces Handverksgatan 15's garden
    back.door(1.9, ground(UN + 1.9, VW + 1) + 0.05, 1.0, 2.1, { colour: C.door, casing: C.white, glazed: 0.4, sash: C.white, crown: false });
    for (const a of [5.2, 9.6]) { plainWin(back, a, y(0.75), 1.2, 1.2); plainWin(back, a, y(F2 + 0.65), 1.2, 1.2); }
    for (const a of [2.6, 7.6]) { plainWin(south, a, y(0.75), 1.1, 1.2); plainWin(south, a, y(F2 + 0.65), 1.1, 1.2); }
    plainWin(south, south.len / 2, top + 0.5, 0.75, 1.0);

    // the roof: tiles, white barge boards and soffit, rafter tails along both eaves, gutters, a chimney
    gableRoof(body, f.sub(0, VC, 0), { u0: UN, u1: US, W, eave, ridge, over: OVER, gableOver: [0.25, 0.25], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
    for (const s of [-1, 1]) {
        for (let u = UN + 0.3; u < US - 0.1; u += 0.6) {
            const v0 = VC + s * W, v1 = VC + s * (W + OVER - 0.08);
            const y0 = eave - T - 0.02, y1 = eave - (OVER - 0.08) * PITCH - T - 0.02;
            const P = f.P;
            body.quad(P(u - 0.04, v0, y0), P(u - 0.04, v1, y1), P(u - 0.04, v1, y1 - 0.12), P(u - 0.04, v0, y0 - 0.12), C.rafter, f.N(-1, 0, 0));
            body.quad(P(u + 0.04, v1, y1), P(u + 0.04, v0, y0), P(u + 0.04, v0, y0 - 0.12), P(u + 0.04, v1, y1 - 0.12), C.rafter, f.N(1, 0, 0));
            body.quad(P(u - 0.04, v0, y0 - 0.12), P(u - 0.04, v1, y1 - 0.12), P(u + 0.04, v1, y1 - 0.12), P(u + 0.04, v0, y0 - 0.12), C.rafter, f.N(0, 0, -1));
        }
        const ve = VC + s * (W + OVER), ye = eave - OVER * PITCH - T;
        frameBox(body, f, UN - 0.25, US + 0.25, ve - 0.07, ve + 0.07, ye - 0.13, ye + 0.01, C.pipe);
    }
    frameBox(body, f, -1.2, -0.6, VC + 0.2, VC + 0.8, ridge - 1.0, ridge + 0.6, new Color('#5c5650'));

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Handverksgatan 17';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

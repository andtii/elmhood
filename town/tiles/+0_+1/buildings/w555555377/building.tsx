// Eriksgatan 16 (OSM w555555377): a grey rendered house of one and a half storeys on the east side
// of Eriksgatan, opposite Pingstkyrkan.
//   - A red tiled gable roof along the street, with a big central wall dormer holding two windows.
//   - Every window has a wide flat white surround, and the large window on the south side has the
//     house number 16 beside it.
//   - A tall white plinth with a basement window, and white downpipes.
//   - The L-shaped footprint has a lower annex at the back, under a shallow roof.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';
import { Signs } from '../../signs.ts';

const C = {
    render: new Color('#b9bcbe'),
    surround: new Color('#e9e7e1'),
    plinth: new Color('#ebe9e2'),
    white: new Color('#f4f3ee'),
    roof: new Color('#b0553b'),
    soffit: new Color('#efede7'),
    chimney: new Color('#8e3f2c'),
    basement: new Color('#2b2d30'),
    door: new Color('#5b5f63'),
    felt: new Color('#3d3f42'),
};

// frame: u runs east (away from the street), v south (u = UW is the Eriksgatan front)
const UW = -7.71, UB = 3.9, VN = -7.64, VS = 7.65;           // the main house
const AU0 = 3.64, AU1 = 7.71, AV0 = -4.46, AV1 = 1.33;       // the annex at the back
const PL = 0.95, EAVE = 3.35, PITCH = 0.6, T = 0.16;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const gs = ground(UW - 1.5, 0);
    const z0 = gs + PL;
    const low = Math.min(ground(UW, VN), ground(UW, VS), ground(UB, VN), ground(UB, VS), ground(AU1, 0), gs) - 0.3;
    const y = (h: number) => z0 + h;
    const W = (UB - UW) / 2, UC = (UB + UW) / 2, eave = y(EAVE), ridge = eave + W * PITCH, top = eave - T;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const signs = new Signs();
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.07, transom: null, sashes: 1, crown: false, recess: 0.14 };
    /** a window in a wide flat white surround */
    const framed = (w: TileWall, a: number, yy: number, wd: number, h: number, o: WindowOptions = win) => {
        w.window(a, yy, wd, h, o);
        const s = 0.24;
        w.block(a - wd / 2 - s, a + wd / 2 + s, yy + h, yy + h + s, 0, 0.025, C.surround);
        w.block(a - wd / 2 - s, a + wd / 2 + s, yy - s, yy, 0, 0.025, C.surround);
        w.block(a - wd / 2 - s, a - wd / 2, yy, yy + h, 0, 0.025, C.surround);
        w.block(a + wd / 2, a + wd / 2 + s, yy, yy + h, 0, 0.025, C.surround);
        w.block(a - wd / 2 - 0.04, a + wd / 2 + 0.04, yy - 0.05, yy, 0, 0.07, C.white);
    };

    // ---- the main house ----
    const street = wall(UW, VN, -1, 0, VS - VN);    // a = 0 at the north end (left, seen from the street)
    const back = wall(UB, VS, 1, 0, VS - VN);       // a = 0 at the south end
    const north = wall(UB, VN, 0, -1, UB - UW);     // a = 0 at the back corner
    const south = wall(UW, VS, 0, 1, UB - UW);      // a = 0 at the street corner
    for (const w of walls) { w.plain(0, w.len, y(0), top, C.render); w.plain(0, w.len, low, y(0), C.plinth); }
    for (const w of [north, south]) body.tri(w.at(0, top), w.at(w.len, top), w.at(w.len / 2, ridge - T), C.render, w.n);

    // the street front: three windows to the north, the big one to the south, a basement window
    for (const a of [1.4, 3.6, 6.1]) framed(street, a, y(0.75), 0.9, 1.15);
    framed(street, 11.4, y(0.6), 1.85, 1.45, { ...win, sashes: 2 });
    street.window(2.2, y(-0.75), 0.6, 0.45, { ...win, sash: C.basement, casing: C.plinth, recess: 0.08 });
    signs.add([street.at(13.85, y(1.65), 0.02), street.at(14.2, y(1.65), 0.02)], 0.24, { bg: null, fg: '#2a2c30', weight: '700', font: 'Georgia, serif', lines: [{ text: '16' }] });
    for (const a of [0.15, street.len - 0.15]) street.block(a - 0.06, a + 0.06, low + 0.3, top - 0.1, 0.08, 0.2, C.white);
    // the gables and the back
    for (const a of [2.6, 7.6]) framed(south, a, y(0.75), 1.0, 1.15);
    framed(south, south.len / 2, top + 0.45, 0.8, 0.95);
    framed(north, north.len / 2, top + 0.45, 0.8, 0.95);
    framed(north, 2.0, y(0.75), 0.9, 1.15);
    for (const a of [1.6, 3.6, 13.6]) framed(back, a, y(0.75), 1.0, 1.15);

    // the central wall dormer on the street side
    {
        const a0 = 3.55, a1 = 8.45, ac = (a0 + a1) / 2, dw = (a1 - a0) / 2;
        const dTop = y(5.75), dRidge = dTop + dw * 0.75;
        const dorm = wall(UW, VN + a0, -1, 0, a1 - a0);             // in the street wall's plane
        dorm.plain(0, dorm.len, top, dTop - T, C.render);
        body.tri(dorm.at(0, dTop - T), dorm.at(dorm.len, dTop - T), dorm.at(dw, dRidge - T), C.render, dorm.n);
        for (const d of [-0.9, 0.9]) framed(dorm, dw + d, top + 0.45, 0.85, 1.05);
        // the dormer wall runs down through the eave: cover the main roof's overhang in front of it
        dorm.block(0, dorm.len, eave - 0.45 * PITCH - T - 0.16, eave + 0.06, 0, 0.5, C.render);
        // its sides back to the main roof, and its roof
        const back0 = UW + (dTop - eave) / PITCH + 0.2;
        for (const [v, n] of [[VN + a0, -1], [VN + a1, 1]] as const) {
            const sd = wall(n < 0 ? back0 : UW, v, 0, n, back0 - UW);
            sd.plain(0, sd.len, top, dTop - T, C.render);
        }
        const hl = (back0 - UW) / 2;
        gableRoof(body, f.sub(UW + hl, VN + ac, 0), { u0: -hl, u1: hl, W: dw, eave: dTop, ridge: dRidge, over: 0.4, gableOver: [0.5, 0], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
    }

    // ---- the annex at the back ----
    {
        const ya = y(2.7);
        const aE = wall(AU1, AV1, 1, 0, AV1 - AV0);    // east side, a = 0 at its south end
        const aN = wall(AU1, AV0, 0, -1, AU1 - AU0);   // north side, a = 0 at its east end
        const aS = wall(AU0, AV1, 0, 1, AU1 - AU0);    // south side, a = 0 at the house
        for (const w of [aE, aN, aS]) { w.plain(0, w.len, y(0), ya, C.render); w.plain(0, w.len, low, y(0), C.plinth); }
        framed(aE, 1.8, y(0.75), 1.0, 1.15);
        aS.door(2.0, ground(AU0 + 2, AV1 + 1) + 0.05, 0.95, 2.05, { colour: C.door, casing: C.white, glazed: 0.4, sash: C.white, crown: false });
        frameBox(body, f, AU0 - 0.2, AU1 + 0.3, AV0 - 0.3, AV1 + 0.3, ya, ya + 0.22, C.felt);
        frameBox(body, f, AU0 - 0.2, AU1 + 0.3, AV0 - 0.32, AV1 + 0.32, ya + 0.04, ya + 0.18, C.white);
    }

    // ---- the roof ----
    gableRoof(body, f.sub(UC, 0, Math.PI / 2), { u0: VN, u1: VS, W, eave, ridge, over: 0.45, gableOver: [0.3, 0.3], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
    for (const s of [-1, 1]) {
        const u = UC + s * (W + 0.45), ye = eave - 0.45 * PITCH - T;
        const spans = s < 0 ? [[VN - 0.3, VN + 3.5], [VN + 8.5, VS + 0.3]] : [[VN - 0.3, VS + 0.3]];
        for (const [v0, v1] of spans) frameBox(body, f, u - 0.07, u + 0.07, v0, v1, ye - 0.13, ye + 0.01, C.white);
    }
    frameBox(body, f, UC - 0.2, UC + 0.45, -1.4, -0.75, ridge - 1.0, ridge + 0.65, C.chimney);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Eriksgatan 16';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

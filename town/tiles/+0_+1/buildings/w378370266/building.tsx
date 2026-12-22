// Eriksgatan 13 (OSM w378370266): a long block of flats on the west side of Eriksgatan.
// Two storeys of white render over a grey plinth with wide basement windows, white two-sash
// windows, and a grey sheet-metal gable roof with red-painted barge boards. There are no doors on
// the street: a dark drive-through passage leads to the yard, where the stairs are. The north
// gable towards Pingstkyrkan is plain. See refs.md. Solid but for the passage: collider().
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, TileWall, createBuildingMaterial, frameBox, gableRoof, type GenBuilding, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    render: new Color('#e4e2dc'),
    plinth: new Color('#8a8b88'),
    white: new Color('#f1f0eb'),
    sill: new Color('#9a9d9f'),
    roof: new Color('#5b5f63'),
    soffit: new Color('#e6e4de'),
    barge: new Color('#9a3a30'),
    pipe: new Color('#d9d9d6'),
    dark: new Color('#2a2c2f'),
    door: new Color('#6b5040'),
    basement: new Color('#2b2d30'),
};

// frame: u runs south along Eriksgatan, v west (v = VE is the street wall)
const UN = -19.0, US = 19.23, VE = -5.02, VW = 4.85;
const PL = 0.75, F2 = 3.5, EAVE = 6.3, PITCH = 0.55, T = 0.16;
const PASSAGE = 1.0, PW = 2.4;    // the drive-through: centre u and width

/** The house is solid but for the drive-through: one walks (or rides) through to the yard. */
export function collider(g: GenBuilding) {
    const m = new MeshBuilder(), f = LocalFrame.of(g), z = (g.ground ?? g.base) - g.base, half = PW / 2 + 0.03;
    frameBox(m, f, UN, PASSAGE - half, VE, VW, z - 1, z + EAVE, C.render);
    frameBox(m, f, PASSAGE + half, US, VE, VW, z - 1, z + EAVE, C.render);
    frameBox(m, f, PASSAGE - half, PASSAGE + half, VE, VW, z + PL + 2.55, z + EAVE, C.render);
    gableRoof(m, f.sub(0, (VW + VE) / 2, 0), { u0: UN, u1: US, W: (VW - VE) / 2, eave: z + EAVE, ridge: z + EAVE + ((VW - VE) / 2) * PITCH, over: 0.3, gableOver: [0.2, 0.2], thick: T, colour: C.roof, under: C.soffit });
    return m.trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VE - 1.5) + 0.05;
    const low = Math.min(ground(UN, VE), ground(US, VE), ground(UN, VW), ground(US, VW), z0) - 0.3;
    const y = (h: number) => z0 + h;
    const W = (VW - VE) / 2, VC = (VW + VE) / 2, eave = y(EAVE), ridge = eave + W * PITCH, top = eave - T;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.07, transom: null, sashes: 2, crown: false, recess: 0.14 };
    const sill = (w: TileWall, a: number, wd: number, yy: number) => w.block(a - wd / 2 - 0.07, a + wd / 2 + 0.07, yy - 0.06, yy, -0.02, 0.09, C.sill);
    const cellar: WindowOptions = { casing: C.white, sash: C.basement, casingW: 0.05, transom: null, sashes: 1, crown: false, recess: 0.08 };

    const street = wall(US, VE, 0, -1, US - UN);   // a = 0 at the south end (left, seen from the street)
    const back = wall(UN, VW, 0, 1, US - UN);      // a = 0 at the north end
    const north = wall(UN, VE, -1, 0, VW - VE);    // a = 0 at the street corner
    const south = wall(US, VW, 1, 0, VW - VE);     // a = 0 at the west (back) corner
    for (const w of walls) {
        w.plain(0, w.len, y(PL), top, C.render);
        w.plain(0, w.len, low, y(PL), C.plinth);
    }
    for (const w of [north, south]) body.tri(w.at(0, top), w.at(w.len, top), w.at(w.len / 2, ridge - T), C.render, w.n);

    // ---- street front: window columns about every 3 m, the passage, basement windows ----
    const L = street.len;
    const ap = US - PASSAGE;                       // the passage on the street wall's a axis
    street.holes.push([ap - PW / 2, ap + PW / 2, low, y(PL + 2.55)]);
    // the passage: dark sides, a ceiling and a far opening to the yard
    {
        const u0 = PASSAGE - PW / 2, u1 = PASSAGE + PW / 2, yt = y(PL + 2.55);
        frameBox(body, f, u0, u1, VE + 0.05, VW - 0.05, yt, yt + 0.05, C.dark);
        for (const u of [u0, u1]) frameBox(body, f, u - 0.03, u + 0.03, VE + 0.05, VW - 0.05, low, yt, C.render);
        frameBox(body, f, u0, u1, VE + 0.05, VW - 0.05, low, ground(PASSAGE, 0) + 0.02, C.plinth);
    }
    const cols: number[] = [];
    for (let a = 1.6; a < L - 1.0; a += 3.0) if (Math.abs(a - ap) > PW / 2 + 0.9) cols.push(a);
    for (const a of cols) {
        for (const yy of [y(PL + 0.85), y(F2 + 0.85)]) { street.window(a, yy, 1.15, 1.3, win); sill(street, a, 1.15, yy); }
        street.window(a, y(0.12), 1.0, 0.36, cellar);
    }
    street.window(ap, y(F2 + 0.85), 1.15, 1.3, win); sill(street, ap, 1.15, y(F2 + 0.85));
    for (const a of [0.25, 9.6, 21.2, L - 0.25]) street.block(a - 0.05, a + 0.05, low + 0.3, top, 0.1, 0.2, C.pipe);

    // ---- back (yard): the same columns, and two stair doors with landing windows ----
    const bp = PASSAGE - UN;
    back.holes.push([bp - PW / 2, bp + PW / 2, low, y(PL + 2.55)]);
    for (const s of [UN + 9.5, UN + 28.5]) {
        const a = s - UN;
        back.door(a, ground(s, VW + 1) + 0.05, 1.0, 2.1, { colour: C.door, casing: C.white, glazed: 0.3, sash: C.door, crown: false });
        for (const yy of [y(2.6), y(5.0)]) back.window(a, yy, 0.8, 0.6, { ...win, sashes: 1 });
    }
    for (let a = 1.6; a < L - 1.0; a += 3.0) {
        if (Math.abs(a - bp) < PW / 2 + 0.9 || Math.abs(a - 9.5) < 1.2 || Math.abs(a - 28.5) < 1.2) continue;
        for (const yy of [y(PL + 0.85), y(F2 + 0.85)]) { back.window(a, yy, 1.15, 1.3, win); sill(back, a, 1.15, yy); }
    }

    // ---- gables: the north one plain, the south one with a window per floor and in the attic ----
    for (const yy of [y(PL + 0.85), y(F2 + 0.85)]) { south.window(2.4, yy, 1.0, 1.3, win); sill(south, 2.4, 1.0, yy); south.window(7.4, yy, 1.0, 1.3, win); sill(south, 7.4, 1.0, yy); }
    south.window(south.len / 2, top + 0.55, 0.7, 0.8, { ...win, sashes: 1 });

    // ---- roof: grey sheet metal, red barge boards on the gables, gutters ----
    gableRoof(body, f.sub(0, VC, 0), { u0: UN, u1: US, W, eave, ridge, over: 0.3, gableOver: [0.2, 0.2], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
    for (const [u, s] of [[UN - 0.22, -1], [US + 0.22, 1]] as const) {
        for (const side of [-1, 1]) {
            const v0 = VC + side * (W + 0.3), ye = eave - 0.3 * PITCH;
            const A = f.P(u, v0, ye), B = f.P(u, VC, ridge + 0.02), Cc = f.P(u, VC, ridge - 0.26), D = f.P(u, v0, ye - 0.28);
            if (side * s > 0) body.quad(A, B, Cc, D, C.barge, f.N(s, 0, 0)); else body.quad(B, A, D, Cc, C.barge, f.N(s, 0, 0));
        }
    }
    for (const side of [-1, 1]) frameBox(body, f, UN - 0.24, US + 0.24, VC + side * (W + 0.3) - 0.07, VC + side * (W + 0.3) + 0.07, eave - 0.3 * PITCH - T - 0.12, eave - 0.3 * PITCH - T + 0.02, C.pipe);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Eriksgatan 13';
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});

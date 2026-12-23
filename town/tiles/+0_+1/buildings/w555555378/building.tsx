// Eriksgatan 12-14 (OSM w555555378): a 1940s/50s block of flats on the east side of Eriksgatan.
// Two storeys of yellow brick over a high grey plinth with basement windows, under a black
// sheet-metal gable roof with white barge boards. On the street front there are two stair
// entrances (No. 14 to the north, No. 12 to the south), with dark wooden doors and stair windows
// at the half-landings. The north gable has three stacked dark brown balconies; the ground falls
// away to the back there, so the basement storey shows. See refs.md. The generated massing stays
// as the physics collider (the generated 9.5 m height is a default; the real eave is near 7 m).
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { FacadeStyle, LocalFrame, MeshBuilder, Signs, TileWall, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    brick: new Color('#d2ad68'),
    plinth: new Color('#8d8d88'),
    white: new Color('#eeede8'),
    roof: new Color('#2e3134'),
    soffit: new Color('#e6e4de'),
    door: new Color('#4a3123'),
    balcony: new Color('#5a3b2c'),
    metal: new Color('#9ea3a8'),
    pipe: new Color('#2f3133'),
    basement: new Color('#2b2d30'),
};

// frame: u runs south along Eriksgatan, v west (v = VW is the street wall)
const UN = -18.07, US = 18.06, VE = -5.84, VW = 5.83;
const PL = 1.0, F2 = 3.8, EAVE = 6.75, PITCH = 0.5, T = 0.16;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VW + 1.5) + 0.05;                    // the pavement in front, mid-block
    const low = Math.min(ground(UN, VE), ground(US, VE), ground(0, VE), z0) - 0.3;
    const y = (h: number) => z0 + h;
    const W = (VW - VE) / 2, eave = y(EAVE), ridge = eave + W * PITCH, top = eave - T;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const signs = new Signs();
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.09, transom: null, sashes: 2, crown: false, recess: 0.16 };
    const win1: WindowOptions = { ...win, sashes: 1 };
    const sill = (w: TileWall, a: number, wd: number, yy: number) => w.block(a - wd / 2 - 0.08, a + wd / 2 + 0.08, yy - 0.07, yy, -0.02, 0.1, C.metal);

    const street = wall(UN, VW, 0, 1, US - UN);   // a = 0 at the north end (left, seen from the street)
    const back = wall(US, VE, 0, -1, US - UN);    // a = 0 at the south end
    const north = wall(UN, VE, -1, 0, VW - VE);   // a = 0 at the east (back) corner
    const south = wall(US, VW, 1, 0, VW - VE);    // a = 0 at the street corner
    for (const w of walls) {
        w.plain(0, w.len, y(PL), top, C.brick);
        w.plain(0, w.len, low, y(PL), C.plinth);
        w.block(0, w.len, y(PL) - 0.05, y(PL) + 0.02, 0, 0.04, C.plinth);
    }
    // gables: brick triangles up to the roof
    for (const w of [north, south]) w.plainGable(top, [[0, top], [w.len / 2, ridge - T], [w.len, top]], C.brick);

    // ---- street front: two stairs, mirrored about the middle ----
    const L = street.len;
    const half = [2.2, 4.7, 10.6, 13.3, 16.2];     // window columns in the north half
    const STAIR = 7.6;
    for (const m of [0, 1]) {
        const at = (a: number) => (m === 0 ? a : L - a);
        for (const a0 of half) {
            const a = at(a0), wd = a0 < 6 ? 0.95 : 1.3;
            for (const yy of [y(PL + 0.9), y(F2 + 0.85)]) { street.window(a, yy, wd, 1.25, wd < 1 ? win1 : win); sill(street, a, wd, yy); }
            street.window(a, y(0.3), 0.6, 0.32, { ...win1, casing: C.plinth, sash: C.basement, casingW: 0.05 });   // basement window in the plinth
        }
        // the stair: door at the pavement, small windows at the half-landings
        const a = at(STAIR);
        street.door(a, y(0.12), 1.0, 2.1, { colour: C.door, casing: C.white, glazed: 0.25, sash: C.door, crown: false });
        street.block(a - 0.75, a + 0.75, y(0), y(0.12), 0, 0.45, C.plinth);         // step
        for (const yy of [y(2.75), y(5.5)]) { street.window(a, yy, 0.8, 0.6, win1); sill(street, a, 0.8, yy); }
        signs.add([street.at(a - 0.14, y(2.3), 0.03), street.at(a + 0.14, y(2.3), 0.03)], 0.22, { fg: '#222222', weight: '700', lines: [{ text: m === 0 ? '14' : '12' }] });
    }
    // downpipes
    for (const a of [0.25, L / 2, L - 0.25]) street.block(a - 0.05, a + 0.05, low + 0.3, top, 0.12, 0.22, C.pipe);

    // ---- back: the same columns, a basement door under each stair ----
    for (const m of [0, 1]) {
        const at = (a: number) => (m === 0 ? a : L - a);
        for (const a0 of [...half, STAIR]) {
            const a = L - at(a0), wd = a0 === STAIR ? 0.8 : 1.3;
            if (a0 === STAIR) {
                back.door(a, ground(UN + at(a0), VE - 1) + 0.05, 0.9, 2.0, { colour: C.door, casing: C.white, glazed: 0, crown: false });
                for (const yy of [y(2.75), y(5.5)]) back.window(a, yy, 0.8, 0.6, win1);
            } else for (const yy of [y(PL + 0.9), y(F2 + 0.85)]) { back.window(a, yy, wd, 1.25, win); sill(back, a, wd, yy); }
        }
    }
    for (const a of [0.25, L - 0.25]) back.block(a - 0.05, a + 0.05, low + 0.3, top, 0.12, 0.22, C.pipe);

    // ---- north gable: balconies stacked at the back corner, windows towards the street ----
    {
        const gb = ground(UN - 1, VE + 2.5);
        // the lowest one only where there is room for its door under the next: our ground falls less than the real one
        const floors = [gb + 0.15, y(PL), y(F2)].filter((fl, i) => i > 0 || y(PL) - fl > 2.3);
        for (const fl of floors) {
            const a = 2.4;
            north.door(a, fl, 0.9, 2.05, { colour: C.white, casing: C.white, glazed: 0.6, sash: C.white, crown: false });
            north.window(a + 1.15, fl + 0.9, 0.7, 1.15, win1);
            if (fl > gb + 0.5) {   // the two upper ones stand out on brackets; the lowest is a terrace at the ground
                const u0 = UN - 1.35, v0 = VE + 0.9, v1 = VE + 4.3;
                frameBox(body, f, u0 - 0.02, UN, v0 - 0.02, v1 + 0.02, fl - 0.18, fl, C.plinth);
                frameBox(body, f, u0, u0 + 0.05, v0, v1, fl, fl + 1.0, C.balcony);
                frameBox(body, f, u0, UN, v0, v0 + 0.05, fl, fl + 1.0, C.balcony);
                frameBox(body, f, u0, UN, v1 - 0.05, v1, fl, fl + 1.0, C.balcony);
            } else {
                const u0 = UN - 1.35, v0 = VE + 0.9, v1 = VE + 4.3;
                frameBox(body, f, u0, u0 + 0.05, v0, v1, fl, fl + 1.0, C.balcony);
                frameBox(body, f, u0, UN, v0, v0 + 0.05, fl, fl + 1.0, C.balcony);
            }
        }
        for (const yy of [y(PL + 0.9), y(F2 + 0.85)]) { north.window(7.4, yy, 1.0, 1.25, win1); sill(north, 7.4, 1.0, yy); north.window(9.6, yy, 1.0, 1.25, win1); sill(north, 9.6, 1.0, yy); }
        north.window(north.len / 2, top + 0.6, 0.7, 0.8, win1);
    }
    // ---- south gable: a window per floor near the street, and one in the attic ----
    for (const yy of [y(PL + 0.9), y(F2 + 0.85)]) { south.window(2.6, yy, 1.0, 1.25, win1); sill(south, 2.6, 1.0, yy); south.window(8.4, yy, 1.0, 1.25, win1); sill(south, 8.4, 1.0, yy); }
    south.window(south.len / 2, top + 0.6, 0.7, 0.8, win1);

    // ---- roof: black sheet metal, white barge boards, a short overhang; gutters and an aerial ----
    gableRoof(body, f.sub(0, 0, 0), { u0: UN, u1: US, W, eave, ridge, over: 0.3, gableOver: [0.25, 0.25], thick: T, colour: C.roof, cover: FacadeStyle.Sheet, under: C.soffit, fascia: C.white });
    for (const s of [-1, 1]) frameBox(body, f, UN - 0.25, US + 0.25, s * (W + 0.3) - 0.07, s * (W + 0.3) + 0.07, eave - 0.3 * PITCH - T - 0.12, eave - 0.3 * PITCH - T + 0.02, C.pipe);
    frameBox(body, f, -6.03, -5.97, -0.03, 0.03, ridge - 0.2, ridge + 1.6, C.metal);
    frameBox(body, f, -6.6, -5.4, -0.02, 0.02, ridge + 1.2, ridge + 1.24, C.metal);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Eriksgatan 12-14';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

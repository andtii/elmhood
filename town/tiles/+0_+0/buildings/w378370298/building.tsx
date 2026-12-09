// Norra Torggatan 1 (OSM w378370298): a three-storey yellow brick corner house at Norra Torggatan
// and the lane to Eriksgatan.
//   - The ground floor is a blue shopfront that wraps the south-east corner: big windows, a blue
//     door with an oval window, and a deep blue fascia box.
//   - Over the corner is the white "Kompaniet" hair salon sign with its two lamps.
//   - Above are two floors of white-framed windows in the yellow brick, and a blue balcony on the
//     top floor.
//   - Green sheet-metal hipped roof.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, downpipe, footprintUV, hipRoof, ringWalls, shopfront, windowWithSill } from '../../kit.ts';

const C = {
    brick: new Color('#c8a86e'),
    plinth: new Color('#8b877f'),
    blue: new Color('#2c4f9e'),
    blueDark: new Color('#233f7d'),
    white: new Color('#eeede8'),
    roof: new Color('#5d7d63'),
    sign: new Color('#e9e8e3'),
    iron: new Color('#222324'),
};

// frame: u runs south, v west; Norra Torggatan is the south side (u = US), the lane the east (v = VE)
const UN = -5.52, US = 5.52, VE = -5.14, VW = 5.14;
const PL = 0.2, G = 3.6, F = 2.8, EAVE = PL + G + 2 * F;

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
    const win = (sashes: number): WindowOptions => ({ casing: C.white, sash: C.white, casingW: 0.07, transom: null, sashes, crown: false, recess: 0.14 });
    for (const w of walls) {
        w.plain(0, w.len, low, y(PL), C.plinth);
        w.plain(0, w.len, y(PL), e, C.brick);
        w.block(0, w.len, e - 0.25, e, 0, 0.05, C.brick);
    }
    const side = (nu: number, nv: number) => walls.find((w) => Math.abs(w.nu - nu) < 0.1 && Math.abs(w.nv - nv) < 0.1 && w.len > 4)!;
    const south = side(1, 0), east = side(0, -1), north = side(-1, 0), west = side(0, 1);

    // ---- the blue shopfront round the corner (south: a runs east; east: a runs north) ----
    const sf = { y0: y(PL), glassTop: y(PL + 2.75), band0: y(PL + 2.95), band1: y(PL + 3.55), frame: C.blue, band: C.blue, panel: C.blueDark, bay: 2.2, bandOut: 0.55 };
    shopfront(body, south, 0.4, south.len, { ...sf, doors: [2.6] });
    shopfront(body, east, 0, east.len - 2.6, sf);
    east.door(east.len - 1.5, y(PL), 1.0, 2.2, { colour: C.blue, casing: C.blueDark, glazed: 0.0, sash: C.blue, crown: false });
    east.block(east.len - 1.68, east.len - 1.32, y(PL + 1.2), y(PL + 1.75), 0, 0.03, C.white);   // the oval window

    // ---- the Kompaniet sign over the corner, with its lamps ----
    {
        const a = south.len - 2.2, sy = y(PL + 3.75);
        south.block(a - 1.25, a + 1.25, sy, sy + 0.85, 0, 0.08, C.sign);
        signs.add([south.at(a - 1.15, sy + 0.36, 0.09), south.at(a + 1.15, sy + 0.36, 0.09)], 0.44, { bg: null, fg: '#202020', font: '"Brush Script MT", "Segoe Script", cursive', weight: '700', lines: [{ text: 'Kompaniet' }] });
        signs.add([south.at(a - 0.6, sy + 0.08, 0.09), south.at(a + 0.6, sy + 0.08, 0.09)], 0.3, { bg: null, fg: '#202020', font: 'Georgia, serif', weight: '600', lines: [{ text: 'Hår' }] });
        for (const s of [-0.75, 0.75]) {
            south.block(a + s - 0.02, a + s + 0.02, sy + 0.85, sy + 1.45, 0.05, 0.09, C.iron);
            south.block(a + s - 0.02, a + s + 0.02, sy + 1.41, sy + 1.45, 0.05, 0.4, C.iron);
            south.block(a + s - 0.12, a + s + 0.12, sy + 1.2, sy + 1.42, 0.3, 0.5, C.iron);
        }
    }
    // ---- the upper floors ----
    const floors = (w: typeof south, as: number[]) => {
        for (const a of as) for (let k = 0; k < 2; k++) windowWithSill(w, a, y(PL + G + 0.95 + k * F), 1.2, 1.4, win(2), C.white);
    };
    floors(south, [1.6, 4.6, 7.2]);
    floors(east, [2.2, 5.2, 8.4]);
    floors(north, [2.2, 5.6, 8.6]);
    floors(west, [2.0, 5.0, 8.0]);
    for (const a of [1.6, 5.0]) windowWithSill(north, a + 1.0, y(PL + 0.9), 1.1, 1.3, win(2), C.white);
    for (const a of [3.0, 7.0]) windowWithSill(west, a, y(PL + 0.9), 1.1, 1.3, win(2), C.white);
    // the blue balcony on the top floor, over the corner window
    {
        const a0 = south.len - 3.4, a1 = south.len - 0.3, yb = y(PL + G + F);
        south.door(south.len - 1.0, yb, 0.9, 2.2, { colour: C.white, casing: C.white, glazed: 0.6, sash: C.white, crown: false });
        south.block(a0, a1, yb - 0.15, yb, 0, 1.3, C.plinth);
        south.block(a0, a1, yb, yb + 1.0, 1.25, 1.3, C.blue);
        for (const a of [a0, a1 - 0.05]) south.block(a, a + 0.05, yb, yb + 1.0, 0, 1.3, C.blue);
        south.block(a0, a1, yb + 2.6, yb + 2.7, 0, 1.3, C.blueDark);                       // its little roof
    }
    downpipe(south, 0.2, low + 0.3, e, C.iron);

    // ---- the roof ----
    const W = (US - UN) / 2;
    hipRoof(body, f.sub(0, (VE + VW) / 2, Math.PI / 2), { u0: VE, u1: VW, W, eave: e, ridge: e + W * 0.55, over: 0.45, thick: 0.15, colour: C.roof, under: C.white, fascia: C.roof });
    frameBox(body, f, -1.0, -0.4, 1.5, 2.1, e + W * 0.55 - 0.8, e + W * 0.55 + 0.7, C.brick);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Norra Torggatan 1';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

// Eriksgatan 4 (OSM w378370274): a two-storey yellow brick block of flats with small shops, on the
// east side of Eriksgatan.
//   - Ground floor, north to south: a shop up a few steps, the stair door under a tall glass-block
//     stairwell window, a café window and door with round black signs, and two more shop windows.
//   - Upper floor: windows and two balconies with blue panel fronts and steel rails.
//   - A flat roof with a thin dark eave, over a grey plinth.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, downpipe, flatRoof, footprintUV, ringWalls, steps, windowWithSill } from '../../kit.ts';

const C = {
    brick: new Color('#c4a066'),
    plinth: new Color('#97948e'),
    white: new Color('#f1f0ec'),
    blue: new Color('#2c5384'),
    steel: new Color('#c9cccf'),
    frame: new Color('#2b2d2f'),
    roof: new Color('#3e4144'),
    block: new Color('#c9d3d6'),
};

// frame: u runs south, v west; Eriksgatan is the west side (v = VW)
const VW = 5.39, PL = 0.55, G = 3.0, F = 2.8, TOP = PL + G + F + 0.2;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VW + 1.5) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const top = y(TOP);
    for (const w of walls) {
        w.plain(0, w.len, low, y(PL), C.plinth);
        w.plain(0, w.len, y(PL), top, C.brick);
    }
    const front = walls.find((w) => Math.abs(w.nv - 1) < 0.01)!;
    const win = (sashes: number, sash = C.white): WindowOptions => ({ casing: C.white, sash, casingW: 0.07, transom: null, sashes, crown: false, recess: 0.14 });
    const gy = (a: number) => { const [u, v] = front.uv(a, 1); return ground(u, v); };

    // ---- the ground floor ----
    front.door(1.2, y(PL), 1.0, 2.2, { colour: C.white, casing: C.white, glazed: 0.8, sash: C.white, crown: false });
    steps(front, 0.5, 1.9, gy(1.2), y(PL) - 0.02, C.plinth, 0.3);
    front.window(3.4, y(PL + 0.55), 1.9, 1.75, win(1, C.frame));
    front.door(5.6, y(PL), 1.0, 2.2, { colour: C.white, casing: C.white, glazed: 0.8, sash: C.white, crown: false });
    steps(front, 4.9, 6.3, gy(5.6), y(PL) - 0.02, C.plinth, 0.3);
    front.window(7.0, y(0.1), 0.8, 0.35, win(1));
    front.door(9.0, y(0.15), 1.1, 2.3, { colour: C.white, casing: C.white, glazed: 0.75, sash: C.white, crown: false });
    front.window(12.5, y(PL + 0.4), 2.6, 1.8, win(1, C.frame));
    front.door(14.6, y(PL), 1.0, 2.3, { colour: C.frame, casing: C.white, glazed: 0.8, sash: C.frame, crown: false });
    for (const a of [18.8, 22.2]) front.window(a, y(PL + 0.45), 1.9, 1.75, win(1, C.frame));
    // round black decals on the glass
    const disc = { bg: null, draw: (c: CanvasRenderingContext2D, w: number, h: number) => { const r = Math.min(w, h) / 2 - 2; c.fillStyle = '#1b1c1d'; c.beginPath(); c.arc(w / 2, h / 2, r, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = r * 0.08; c.beginPath(); c.arc(w / 2, h / 2, r * 0.8, 0, Math.PI * 2); c.stroke(); } };
    for (const a of [13.6, 19.6, 23.0]) signs.add([front.at(a - 0.28, y(PL + 0.6), 0.03), front.at(a + 0.28, y(PL + 0.6), 0.03)], 0.56, disc);
    front.block(10.8, 15.6, y(PL + 2.4), y(PL + 2.5), 0, 0.5, C.frame);              // the café's thin canopy
    signs.add([front.at(15.8, y(PL + 2.3), 0.4), front.at(16.5, y(PL + 2.3), 0.4)], 0.45, { bg: '#c9473a', fg: '#ffffff', weight: '700', lines: [{ text: '●' }] });
    front.block(0.3, 7.3, y(PL + 2.55), y(PL + 2.62), 0, 0.5, C.frame);

    // ---- the upper floor: windows, the glass-block stairwell, the balconies ----
    const yu = y(PL + G);
    front.block(8.4, 9.6, y(PL + 2.6), y(TOP - 0.4), -0.05, 0.02, C.block);
    for (let yy = y(PL + 2.6); yy < y(TOP - 0.4); yy += 0.25) front.block(8.4, 9.6, yy, yy + 0.02, 0.02, 0.03, C.steel);
    for (let a = 8.4; a <= 9.6; a += 0.3) front.block(a - 0.01, a + 0.01, y(PL + 2.6), y(TOP - 0.4), 0.02, 0.03, C.steel);
    windowWithSill(front, 5.2, yu + 0.7, 1.0, 1.2, win(2), C.white);
    windowWithSill(front, 12.8, yu + 0.5, 2.0, 1.3, win(1), C.white);
    for (const [a0, a1] of [[0.2, 4.2], [18.2, 25.4]] as const) {
        const D = 1.2, yb = yu + 0.05;
        const mid = (a0 + a1) / 2;
        front.door(a0 + 0.9, yb, 0.85, 2.15, { colour: C.white, casing: C.white, glazed: 0.7, sash: C.white, crown: false });
        windowWithSill(front, mid + 0.6, yb + 0.7, Math.min(2.2, a1 - a0 - 2.2), 1.4, win(2), C.white);
        front.block(a0, a1, yb - 0.15, yb, 0, D, C.white);
        front.block(a0 + 0.04, a1 - 0.04, yb, yb + 0.85, D - 0.05, D - 0.02, C.blue);
        for (const e of [a0, a1 - 0.04]) front.block(e, e + 0.04, yb, yb + 0.85, 0.05, D, C.blue);
        front.block(a0, a1, yb + 0.95, yb + 1.0, D - 0.06, D, C.steel);
        for (let a = a0; a <= a1; a += (a1 - a0) / 4) front.block(a - 0.015, a + 0.015, yb + 0.85, yb + 0.97, D - 0.05, D - 0.02, C.steel);
    }

    // ---- the back and the ends ----
    for (const w of walls) {
        if (w === front) continue;
        for (let a = 1.5; a < w.len - 1; a += 2.8) {
            windowWithSill(w, a, y(PL + 0.8), 1.2, 1.3, win(2), C.white);
            windowWithSill(w, a, yu + 0.6, 1.2, 1.3, win(2), C.white);
        }
    }
    downpipe(front, front.len - 0.2, low + 0.3, top, C.roof);
    downpipe(front, 0.2, low + 0.3, top, C.roof);

    // ---- the flat roof with its dark eave ----
    flatRoof(body, f, ring, top, 0.35, 0.18, C.roof, C.white, C.roof);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Eriksgatan 4';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

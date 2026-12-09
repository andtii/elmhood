// Hantverksgatan 7 (OSM w552878042): Konst & hantverk, a one-and-a-half storey wooden house on the
// west side of Hantverksgatan, between the yard of the Köpmangatan corner house and the parking lot.
//   - Grey-green standing boards with dark green corner boards and bands.
//   - The street side has a gabled wall dormer over the door (steps up), a shop window with a white
//     awning to the south, and a green-framed window to the north.
//   - The black blade sign "Konst & hantverk" hangs at the south corner.
//   - The south gable has two shop windows with awnings, a black board between them and a loft window.
//   - Red tile roof with two chimneys.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, TileWall, awning, footprintUV, ringWalls, steps, windowWithSill } from '../../kit.ts';

const C = {
    boards: new Color('#9ba59c'),
    trim: new Color('#3e5a46'),
    white: new Color('#efeee8'),
    tile: new Color('#a44d37'),
    plinth: new Color('#85827c'),
    chimney: new Color('#b8b2a6'),
    glass: new Color('#55616a'),
    black: new Color('#1d1e1f'),
    door: new Color('#55705c'),
};

// frame: u runs south, v west; Hantverksgatan is the east side (v = VE)
const UN = -6.45, US = 6.49, VE = -4.96, VW = 4.95;
const PL = 0.35, EAVE = 3.6, PITCH = 0.8;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VE - 1.5) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const e = y(EAVE), W = (VW - VE) / 2, ridge = e + W * PITCH;
    const win = (sashes: number, transom: number | null = null): WindowOptions => ({ casing: C.white, sash: C.white, casingW: 0.1, transom, sashes, crown: true, recess: 0.1 });
    const greenWin = (sashes: number): WindowOptions => ({ ...win(sashes), casing: C.trim });
    for (const w of walls) {
        w.plain(0, w.len, low, y(PL), C.plinth);
        w.boards(0, w.len, y(PL), e, C.boards, 0.4);
        for (const a of [0, w.len - 0.16]) w.block(a, a + 0.16, y(PL), e, 0, 0.05, C.trim);   // corner boards
        w.block(0, w.len, y(PL) - 0.02, y(PL) + 0.14, 0, 0.05, C.trim);                    // the sole board
    }
    const side = (nu: number, nv: number) => walls.find((w) => Math.abs(w.nu - nu) < 0.1 && Math.abs(w.nv - nv) < 0.1)!;
    const east = side(0, -1), south = side(1, 0), north = side(-1, 0), west = side(0, 1);
    east.block(0, east.len, e - 0.2, e, 0, 0.06, C.trim);                                 // the frieze under the eave
    west.block(0, west.len, e - 0.2, e, 0, 0.06, C.trim);

    // ---- the street side (a runs north from the south corner) ----
    {
        const mid = east.len / 2;
        east.door(mid, y(PL), 0.95, 2.1, { colour: C.door, casing: C.trim, glazed: 0.55, sash: C.door, crown: true });
        steps(east, mid - 0.7, mid + 0.7, ground(0, VE - 0.8), y(PL) - 0.02, new Color('#9b978f'), 0.32);
        east.window(3.0, y(PL + 0.55), 1.6, 1.75, { ...win(1), casingW: 0.12 });
        awning(body, east, 3.0, 1.9, y(PL + 2.55), C.white, 0.6, 0.3, 0.12);
        windowWithSill(east, 10.0, y(PL + 0.9), 1.25, 1.35, greenWin(2), C.trim);
        // the wall dormer over the door: boards up past the eave, a loft window, a gabled roof
        const dw = 3.2, dt = e + 1.4, dr = dt + dw / 2 * 0.85;
        const kv = new TileWall(body, f, ...east.uv(mid - dw / 2, 0.01), east.tu, east.tv, east.nu, east.nv, dw);
        kv.boards(0, dw, e - 0.2, dt, C.boards, 0.7);
        kv.gable(0, dw, dt, dw / 2, dr, C.boards, 0.7);
        kv.window(dw / 2, e + 0.05, 0.95, 1.15, win(2));
        kv.block(0, dw, dt - 0.15, dt, 0, 0.06, C.trim);
        for (const a of [0, dw - 0.14]) kv.block(a, a + 0.14, e - 0.2, dt, 0, 0.06, C.trim);
        kv.done();
        // the dormer's cheeks back to the roof slope
        const depth = (dt - e) / PITCH + 0.3;
        for (const a of [0, dw]) {
            const p = (o: number, h: number) => kv.at(a, h, o);
            body.tri(p(0, e - 0.2), p(-depth, dt), p(0, dt), C.boards, [0, 0, 0]);
            body.tri(p(0, e - 0.2), p(0, dt), p(-depth, dt), C.boards, [0, 0, 0]);
        }
        const [cu, cv] = east.uv(mid, -depth / 2 + 0.2);
        gableRoof(body, f.sub(cu, cv, -Math.PI / 2), { u0: -depth / 2 - 0.2, u1: depth / 2, W: dw / 2, eave: dt, ridge: dr, over: 0.25, gableOver: [0.25, 0], thick: 0.12, colour: C.tile, under: C.white, fascia: C.white });
        // the blade sign at the south corner, two-sided
        const a = 0.35, sy = y(PL + 2.75);
        east.block(a - 0.02, a + 0.02, sy + 0.42, sy + 0.46, 0, 1.0, C.black);
        east.block(a - 0.025, a + 0.025, sy - 0.32, sy + 0.32, 0.25, 0.95, C.black);
        const style = { bg: null, fg: '#f2efe6', font: 'Georgia, serif', weight: '600', italic: true, lines: [{ text: 'Konst &' }, { text: 'hantverk' }] };
        signs.add([east.at(a - 0.03, sy - 0.24, 0.3), east.at(a - 0.03, sy - 0.24, 0.9)], 0.45, style);
        signs.add([east.at(a + 0.03, sy - 0.24, 0.9), east.at(a + 0.03, sy - 0.24, 0.3)], 0.45, style);
    }
    // ---- the south gable (a runs east from the west corner) ----
    {
        const L = south.len;
        south.gable(0, L, e, L / 2, ridge, C.boards, 0.4);
        south.block(0, L, e - 0.05, e + 0.12, 0, 0.07, C.trim);                         // the band at the eave
        for (const a of [L * 0.3, L * 0.68]) {
            south.window(a, y(PL + 0.6), 1.3, 1.7, { ...win(1), casingW: 0.12 });
            awning(body, south, a, 1.55, y(PL + 2.5), C.white, 0.5, 0.25, 0.1);
        }
        south.block(L * 0.38, L * 0.6, y(PL + 2.55), y(PL + 3.05), 0, 0.05, C.black);
        windowWithSill(south, L / 2, e + 0.45, 0.85, 1.15, win(2), C.trim);
    }
    // ---- the other sides ----
    {
        const L = north.len;
        north.gable(0, L, e, L / 2, ridge, C.boards, 0.4);
        north.block(0, L, e - 0.05, e + 0.12, 0, 0.07, C.trim);
        windowWithSill(north, L / 2, e + 0.45, 0.85, 1.15, win(2), C.trim);
        windowWithSill(north, L * 0.3, y(PL + 0.9), 1.0, 1.3, greenWin(2), C.trim);
        for (const a of [3.0, 6.5, 10.0]) windowWithSill(west, a, y(PL + 0.9), 1.1, 1.3, greenWin(2), C.trim);
    }

    // ---- the roof and chimneys ----
    gableRoof(body, f.sub((UN + US) / 2, (VE + VW) / 2, 0), { u0: -(US - UN) / 2, u1: (US - UN) / 2, W, eave: e, ridge, over: 0.45, gableOver: [0.3, 0.3], thick: 0.15, colour: C.tile, under: C.white, fascia: C.trim });
    for (const u of [-1.6, 1.8]) frameBox(body, f, u - 0.35, u + 0.35, -0.6, 0.0, ridge - 0.8, ridge + 0.9, C.chimney);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Hantverksgatan 7';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

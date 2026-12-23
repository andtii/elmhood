// Stationsplan 1 (OSM w378370256): Älmhult Art Center, the small one-storey station-side house by
// the footbridge.
//   - Red rendered walls with cream corner pilasters, eave band and a wide cream gable edge.
//   - The north gable faces S:a Torggatan:
//       - two big glazed doorways with black frames in cream surrounds;
//       - the black "ÄLMHULT ART CENTER" sign between them;
//       - two small round-headed windows under the apex.
//   - Dark sheet-metal roof with two chimneys.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import {
    FacadeStyle,
    lowestRound, LocalFrame, MeshBuilder, Signs, archWindow, createBuildingMaterial, footprintUV, frameBox, gableRoof, ringWalls, windowWithSill, type WindowOptions,
} from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    red: new Color('#c45f42'),
    cream: new Color('#e6d7b4'),
    plinth: new Color('#8a857d'),
    frame: new Color('#1f2021'),
    roof: new Color('#3e4144'),
    glass: new Color('#4f5a62'),
    chimney: new Color('#4a3b35'),
    black: new Color('#1b1b1c'),
};

// frame: u runs south, v west; S:a Torggatan is the north side (u = UN)
const UN = -6.6, US = 6.62, VE = -4.92, VW = 4.93;
const PL = 0.25, EAVE = 3.3, PITCH = 0.85;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(UN - 1.5, 0) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = lowestRound(ring, ground) - 0.3;
    const walls = ringWalls(body, f, ring);
    const e = y(EAVE), W = (VW - VE) / 2, ridge = e + W * PITCH;
    const win = (sashes: number): WindowOptions => ({ casing: C.frame, sash: C.frame, casingW: 0.06, transom: null, sashes, crown: false, recess: 0.15 });
    const surround = (w: typeof walls[number], a: number, y0: number, wd: number, h: number) => {
        const s = wd / 2 + 0.01;                                                         // off the frame's own edges
        w.block(a - s - 0.21, a - s, y0, y0 + h + 0.22, 0, 0.05, C.cream);
        w.block(a + s, a + s + 0.21, y0, y0 + h + 0.22, 0, 0.05, C.cream);
        w.block(a - s, a + s, y0 + h + 0.01, y0 + h + 0.22, 0, 0.05, C.cream);
    };
    for (const w of walls) {
        w.plain(0, w.len, low, y(PL), C.plinth);
        w.plain(0, w.len, y(PL), e, C.red);
        for (const a of [0, w.len - 0.4]) w.block(a, a + 0.4, y(PL), e, 0, 0.06, C.cream);   // corner pilasters
    }
    const side = (nu: number, nv: number) => walls.find((w) => Math.abs(w.nu - nu) < 0.1 && Math.abs(w.nv - nv) < 0.1)!;
    const north = side(-1, 0), south = side(1, 0), east = side(0, -1), west = side(0, 1);
    for (const w of [east, west]) w.block(0, w.len, e - 0.35, e, 0, 0.08, C.cream);           // the eave band

    // ---- the gables: red triangle with a wide cream edge ----
    for (const w of [north, south]) {
        const L = w.len;
        w.plainGable(e, [[0, e], [L / 2, ridge], [L, e]], C.red);
        w.block(0.4, L - 0.4, e - 0.2, e, 0, 0.06, C.cream);
        // the raking edge boards: a wide cream band under each slope
        const d = 0.45, o = 0.07;
        for (const [a0, a1] of [[0, L / 2], [L, L / 2]]) {
            const p = [w.at(a0, e, o), w.at(a1, ridge, o), w.at(a1, ridge - d, o), w.at(a0, e - d, o)];
            body.quad(p[0], p[1], p[2], p[3], C.cream, w.n);
            body.quad(p[1], p[0], p[3], p[2], C.cream, w.n);
        }
    }
    // ---- the north gable: doorways, sign, small windows ----
    {
        const L = north.len;
        for (const a of [L * 0.3, L * 0.77]) {
            north.door(a, y(PL), 1.9, 2.45, { colour: C.frame, casing: C.frame, glazed: 0.92, sash: C.frame, crown: false });
            surround(north, a, y(PL), 1.9, 2.45);
        }
        const sa = L * 0.53;
        north.block(sa - 1.3, sa + 1.3, y(PL + 2.52), y(PL + 3.0), 0, 0.08, C.black);
        signs.add([north.at(sa - 1.22, y(PL + 2.58), 0.09), north.at(sa + 1.22, y(PL + 2.58), 0.09)], 0.36, { bg: null, fg: '#f4f2ec', font: 'Arial, sans-serif', weight: '700', lines: [{ text: 'ÄLMHULT ART CENTER' }] });
        north.block(sa - 0.3, sa + 0.3, y(PL + 1.0), y(PL + 1.8), 0, 0.04, new Color('#d9d4c9'));   // the poster case
        for (const s of [-1, 1]) {
            archWindow(north, L / 2 + s * 0.5, e + 0.45, 0.55, 0.9, win(1), C.cream, C.glass);
        }
    }
    // ---- the long sides and the back ----
    for (const w of [east, west]) {
        for (const t of [0.22, 0.5, 0.78]) {
            const a = w.len * t;
            windowWithSill(w, a, y(PL + 0.8), 1.2, 1.5, win(2), C.cream);
            surround(w, a, y(PL + 0.8), 1.2, 1.5);
        }
    }
    south.door(south.len * 0.35, y(PL), 1.0, 2.2, { colour: C.frame, casing: C.cream, glazed: 0.4, sash: C.frame, crown: false });
    windowWithSill(south, south.len * 0.7, y(PL + 0.8), 1.2, 1.5, win(2), C.cream);

    // ---- the roof and chimneys ----
    gableRoof(body, f.sub((UN + US) / 2, (VE + VW) / 2, 0), { u0: -(US - UN) / 2, u1: (US - UN) / 2, W, eave: e, ridge, over: 0.4, gableOver: [0.3, 0.3], thick: 0.15, colour: C.roof, cover: FacadeStyle.Sheet, under: C.cream, fascia: C.cream });
    for (const u of [-3.4, -2.2]) {
        frameBox(body, f, u - 0.35, u + 0.35, -0.3, 0.4, ridge - 0.6, ridge + 0.85, C.chimney);
        frameBox(body, f, u - 0.42, u + 0.42, -0.37, 0.47, ridge + 0.85, ridge + 0.97, C.black);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Älmhult Art Center';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

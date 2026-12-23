// Eriksgatan 5 (OSM w552878039): two houses on one footprint on the west side of Eriksgatan.
//   - South: a one-storey light blue wooden house with white trim, its gable to the south and its
//     eave to the street, under a red tile roof.
//       - The south gable has a round-headed loft window, a little round window, a glazed door
//         and a narrow side window.
//       - The street side has three tall windows.
//   - North: a taller two-storey house in pale render under a grey roof, its gable stepping up
//     behind the blue one.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import {
    lowestRound, LocalFrame, MeshBuilder, TileWall, archWindow, createBuildingMaterial, downpipe, footprintUV, frameBox, gableRoof, ringWalls, steps, wallFan,
    windowWithSill, type WindowOptions,
} from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    blue: new Color('#a9bccc'),
    render: new Color('#e3d9c3'),
    white: new Color('#f1f0ec'),
    tile: new Color('#a24c38'),
    grey: new Color('#5a5e63'),
    plinth: new Color('#8f8b84'),
    glass: new Color('#55616a'),
    chimney: new Color('#9a4b3a'),
};

// frame: u runs south, v west; Eriksgatan is the east side (v = VE)
const UN = -8.4, UJ = 0.13, US = 8.41, VE = -5.16, VW = 5.15, VWs = 2.56;
const HB = 3.1, HN = 6.0;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(4, VE - 1.5) + 0.1, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = lowestRound(ring, ground) - 0.3;
    const walls = ringWalls(body, f, ring);
    const win = (sashes: number, transom: number | null = null): WindowOptions => ({ casing: C.white, sash: C.white, casingW: 0.1, transom, sashes, crown: true, recess: 0.1 });

    // ---- the walls: blue boards on the south house, render on the north one ----
    for (const w of walls) {
        const cuts = [0, w.len];
        if (Math.abs(w.tu) > 0.5) { const a = (UJ - w.ou) / w.tu; if (a > 0.01 && a < w.len - 0.01) cuts.push(a); }
        cuts.sort((p, q) => p - q);
        for (let i = 0; i + 1 < cuts.length; i++) {
            const a0 = cuts[i], a1 = cuts[i + 1], south = w.uv((a0 + a1) / 2, -0.3)[0] > UJ;
            w.plain(a0, a1, low, y(0.3), C.plinth);
            if (south) {
                w.boards(a0, a1, y(0.3), y(HB), C.blue, 0.3);
                w.block(a0, a1, y(HB) - 0.2, y(HB), 0, 0.05, C.white);
                for (const e of [a0, a1 - 0.14]) w.block(e, e + 0.14, y(0.3), y(HB), 0, 0.05, C.white);
            } else {
                w.plain(a0, a1, y(0.3), y(HN), C.render);
                w.block(a0, a1, y(HN) - 0.25, y(HN), 0, 0.1, C.white);
            }
        }
    }
    const wallAt = (u: number, v: number) => walls.find((w) => { const a = (u - w.ou) * w.tu + (v - w.ov) * w.tv, o = (u - w.ou) * w.nu + (v - w.ov) * w.nv; return Math.abs(o) < 0.3 && a > -0.01 && a < w.len + 0.01; })!;
    const along = (w: TileWall, u: number, v: number) => (u - w.ou) * w.tu + (v - w.ov) * w.tv;
    const east = wallAt(0, VE), gableS = wallAt(US, (VE + VWs) / 2);

    // ---- the blue house ----
    {
        // three tall windows to the street, a small one near the gable
        for (const u of [2.0, 4.0, 6.0]) east.window(along(east, u, VE), y(0.75), 1.1, 1.75, { ...win(2, 1.3), crown: false });
        windowWithSill(east, along(east, 7.6, VE), y(1.2), 0.6, 1.0, win(1), C.white);
        // the south gable: boards up to the ridge, the door, the side window, the loft windows
        const W = (VWs - VE) / 2, ridge = y(HB) + W * 1.0, gl = gableS.len;
        gableS.gable(0, gl, y(HB), gl / 2, ridge, C.blue, 0.3);
        gableS.block(0, gl, y(HB) - 0.05, y(HB) + 0.1, 0, 0.1, C.white);
        gableS.door(gl * 0.36, y(0.3), 0.95, 2.15, { colour: C.white, casing: C.white, glazed: 0.7, sash: C.white, crown: true });
        steps(gableS, gl * 0.36 - 0.7, gl * 0.36 + 0.7, ground(US + 0.8, 0), y(0.3) - 0.02, C.plinth, 0.3);
        gableS.window(gl * 0.56, y(0.8), 0.45, 1.6, win(1));
        windowWithSill(gableS, gl * 0.82, y(0.9), 0.95, 1.4, win(2), C.white);
        wallFan(gableS, gl * 0.18, y(1.8), 0.32, 0, Math.PI * 2, 0.03, C.white, 14);
        wallFan(gableS, gl * 0.18, y(1.8), 0.23, 0, Math.PI * 2, 0.04, C.glass, 14);
        archWindow(gableS, gl / 2, y(HB) + 0.35, 0.75, 0.9, win(2), C.white, C.glass, C.white);
        gableRoof(body, f.sub((UJ + US) / 2, (VE + VWs) / 2, 0), { u0: -(US - UJ) / 2 - 0.4, u1: (US - UJ) / 2, W, eave: y(HB), ridge, over: 0.35, gableOver: [0.0, 0.35], thick: 0.15, colour: C.tile, under: C.white, fascia: C.white });
        // the west side
        const west = wallAt(4, VWs);
        for (const u of [2.4, 5.8]) windowWithSill(west, along(west, u, VWs), y(1.0), 1.0, 1.3, win(2), C.white);
        downpipe(east, along(east, US - 0.15, VE), low + 0.3, y(HB), C.white);
    }

    // ---- the taller north house ----
    {
        const W = (VW - VE) / 2, ridge = y(HN) + W * 0.75;
        for (const w of walls) {
            const um = w.uv(w.len / 2, 0)[0];
            if (um > UJ + 3 || w.len < 2) continue;
            for (let a = 1.3; a < w.len - 0.9; a += 2.6) {
                if (w.uv(a, 0)[0] > UJ - 0.7) continue;                       // that part of the wall is the blue house
                windowWithSill(w, a, y(1.0), 1.0, 1.3, win(2), C.white);
                windowWithSill(w, a, y(3.8), 1.0, 1.3, win(2), C.white);
            }
        }
        // its south gable above the blue house's roof, with a loft window
        const sg = new TileWall(body, f, UJ, VE, 0, 1, 1, 0, VW - VE);
        sg.plain(0, VW - VE, y(HB), y(HN), C.render);
        sg.gable(0, VW - VE, y(HN), W, ridge, C.render, 0.3);
        windowWithSill(sg, W, y(HN) + 0.5, 0.9, 1.0, win(2), C.white);
        // (beside the blue house its own wall stands a little before that one: both are open there)
        const beside = wallAt(UJ, VW - 1.3);
        windowWithSill(beside, along(beside, UJ, VW - 1.3), y(3.8), 1.0, 1.3, win(2), C.white);
        sg.holes.push([VW - VE - 1.8, VW - VE - 0.8, y(3.8), y(5.1)]);
        sg.done();
        gableRoof(body, f.sub((UN + UJ) / 2, 0, 0), { u0: -(UJ - UN) / 2, u1: (UJ - UN) / 2, W, eave: y(HN), ridge, over: 0.4, gableOver: [0.3, 0.3], thick: 0.16, colour: C.grey, under: C.white, fascia: C.white });
        frameBox(body, f, -3.4, -2.8, 1.0, 1.6, ridge - 1.0, ridge + 0.8, C.chimney);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Eriksgatan 5';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

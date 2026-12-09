// Köpmangatan 4 (OSM w1421745009): Begravningsbyrå Tomas Petersson, the funeral parlour. An L of
// wooden houses on the Köpmangatan / Hantverksgatan corner:
//   - The Köpmangatan range: one storey of pale blue-grey vertical boards with white trim, white
//     windows with red inner sashes, and the name in black letters on the wall, under a red tile
//     gable roof with chimneys.
//       - At the west end, a lower wing with a glazed door and roof lights.
//   - The Hantverksgatan wing: one and a half storeys of grey boards with dark green trim, eaves to
//     the street, low knee-wall windows, a door up a step, and a gable at the south end.
//   - Between the two, a low yard building with a flat roof.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, TileWall, downpipe, flatRoof, footprintUV, ringWalls, steps, windowWithSill } from '../../kit.ts';

const C = {
    blue: new Color('#c2cacd'),
    grey: new Color('#9a9b95'),
    white: new Color('#f1f0ec'),
    green: new Color('#3f5a46'),
    red: new Color('#8e3b30'),
    tile: new Color('#8f4a3a'),
    stone: new Color('#77746e'),
    glass: new Color('#5d6870'),
    chimney: new Color('#a1503f'),
    metal: new Color('#5a5e62'),
};

// frame: u runs east, v south. Köpmangatan is the north side (v = VN), Hantverksgatan the east (u = UE).
const VN = -13.31, VR = -5.62, UW = -14.66, UE = 14.62, UX = -5.0, UWing = 5.82, VS = 13.32;
const H = { range: 3.1, low: 2.7, wing: 3.9, yard: 2.9 };

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VN - 1.5) + 0.1, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const part = (u: number, v: number) => (u > UWing - 0.01 ? 'wing' : v > VR + 0.01 ? 'yard' : u < UX ? 'low' : 'range');
    const winR: WindowOptions = { casing: C.white, sash: C.red, casingW: 0.1, transom: 0.55, sashes: 2, crown: true, recess: 0.1 };
    const winG: WindowOptions = { casing: C.green, sash: C.white, casingW: 0.1, transom: null, sashes: 2, crown: true, recess: 0.1 };

    // ---- the walls: boards above a stone plinth, each run in the colour of its house ----
    const runs: { w: TileWall; a0: number; a1: number; p: keyof typeof H }[] = [];
    for (const w of walls) {
        const cuts = [0, w.len];
        if (Math.abs(w.tu) > 0.5) for (const b of [UX, UWing]) { const a = (b - w.ou) / w.tu; if (a > 0.01 && a < w.len - 0.01) cuts.push(a); }
        cuts.sort((p, q) => p - q);
        for (let i = 0; i + 1 < cuts.length; i++) {
            const a0 = cuts[i], a1 = cuts[i + 1], [u, v] = w.uv((a0 + a1) / 2, -0.3), p = part(u, v);
            runs.push({ w, a0, a1, p });
            const col = p === 'wing' ? C.grey : C.blue, trim = p === 'wing' ? C.green : C.white;
            w.plain(a0, a1, low, y(0.35), C.stone);
            w.boards(a0, a1, y(0.35), y(H[p]), col, 0.4);
            w.block(a0, a1, y(H[p]) - 0.18, y(H[p]), 0, 0.05, trim);
            w.block(a0, a1, y(0.35), y(0.5), 0, 0.05, trim);
            for (const e of [a0, a1 - 0.12]) w.block(e, e + 0.12, y(0.35), y(H[p]), 0, 0.05, trim);
        }
    }
    const runAt = (u: number, v: number) => runs.find((r) => { const a = (u - r.w.ou) * r.w.tu + (v - r.w.ov) * r.w.tv, o = (u - r.w.ou) * r.w.nu + (v - r.w.ov) * r.w.nv; return Math.abs(o) < 0.3 && a >= r.a0 - 0.01 && a <= r.a1 + 0.01; })!;
    const aOf = (r: { w: TileWall }, u: number, v: number) => (u - r.w.ou) * r.w.tu + (v - r.w.ov) * r.w.tv;

    // ---- the Köpmangatan front ----
    {
        const r = runAt(0, VN), w = r.w;
        for (const u of [-1.6, 2.6]) windowWithSill(w, aOf(r, u, VN), y(0.9), 1.25, 1.45, winR, C.white);
        signs.add([w.at(Math.min(aOf(r, -1.1, VN), aOf(r, 2.1, VN)), y(2.25), 0.03), w.at(Math.max(aOf(r, -1.1, VN), aOf(r, 2.1, VN)), y(2.25), 0.03)], 0.42, { bg: null, fg: '#1d1d1f', font: 'Georgia, "Times New Roman", serif', weight: '600', spacing: 0.06, lines: [{ text: 'BEGRAVNINGSBYRÅ', size: 0.7 }, { text: 'TOMAS PETERSSON', size: 1 }] });
        // the lower west wing: a glazed door between windows
        const lw = runAt(-9.5, VN);
        lw.w.door(aOf(lw, -9.0, VN), y(0.4), 1.0, 2.05, { colour: C.white, casing: C.white, glazed: 0.85, sash: C.white, crown: false });
        for (const u of [-11.2, -7.0]) windowWithSill(lw.w, aOf(lw, u, VN), y(0.85), 1.1, 1.3, { ...winR, transom: null }, C.white);
        windowWithSill(lw.w, aOf(lw, -13.2, VN), y(0.85), 0.9, 1.3, { ...winR, transom: null }, C.white);
        steps(lw.w, aOf(lw, -9.8, VN), aOf(lw, -8.2, VN), ground(-9, VN - 0.8) - z0 + z0, y(0.4) - 0.02, C.stone, 0.3);
        downpipe(w, aOf(r, UX + 0.15, VN), low + 0.3, y(H.range), C.metal);
    }
    // the west end and the yard sides: windows
    for (const r of runs) {
        const [u, v] = r.w.uv((r.a0 + r.a1) / 2, 0);
        if (Math.abs(v - VN) < 0.3 || Math.abs(u - UE) < 0.3) continue;
        const len = r.a1 - r.a0;
        for (let a = r.a0 + 1.6; a < r.a1 - 1; a += 3.2) windowWithSill(r.w, a, y(0.9), 1.0, 1.2, r.p === 'wing' ? winG : { ...winR, transom: null }, r.p === 'wing' ? C.green : C.white);
        if (r.p === 'yard' && len > 4) r.w.door(r.a0 + len / 2, y(0.35), 1.0, 2.1, { colour: C.blue.clone().multiplyScalar(0.7), casing: C.white, glazed: 0, crown: false });
    }

    // ---- the Hantverksgatan wing ----
    {
        const r = runAt(UE, 0), w = r.w;
        for (const v of [-10.6, -6.2, -1.8, 6.0, 10.4]) {
            windowWithSill(w, aOf(r, UE, v), y(0.95), 1.1, 1.35, winG, C.green);
            windowWithSill(w, aOf(r, UE, v), y(H.wing) - 0.85, 0.9, 0.55, { ...winG, sashes: 2, crown: false }, C.green);
        }
        const dv = 2.2, da = aOf(r, UE, dv);
        w.door(da, y(0.5), 1.0, 2.15, { colour: C.green, casing: C.white, glazed: 0.3, sash: C.white, crown: false });
        w.block(da - 0.8, da + 0.8, y(2.75), y(2.85), 0, 0.6, C.white);              // the little roof over the door
        steps(w, da - 0.8, da + 0.8, ground(UE + 0.8, dv) - z0 + z0, y(0.5) - 0.02, C.stone, 0.35);
        downpipe(w, aOf(r, UE, VN + 0.15), low + 0.3, y(H.wing), C.metal);
        // the south gable: boards up to the ridge, a window in the loft
        const sr = runAt((UWing + UE) / 2, VS);
        const W = (UE - UWing) / 2, ridge = y(H.wing) + W * 0.9;
        sr.w.gable(sr.a0, sr.a1, y(H.wing), (sr.a0 + sr.a1) / 2, ridge, C.grey, 0.4);
        const nr = runAt((UWing + UE) / 2, VN);
        nr.w.gable(nr.a0, nr.a1, y(H.wing), (nr.a0 + nr.a1) / 2, ridge, C.grey, 0.4);
        windowWithSill(nr.w, (nr.a0 + nr.a1) / 2, y(H.wing) + 0.6, 0.9, 1.0, winG, C.green);
        for (const s of [1, 2]) windowWithSill(nr.w, nr.a0 + s * (nr.a1 - nr.a0) / 3, y(0.95), 1.0, 1.3, winG, C.green);
        windowWithSill(sr.w, (sr.a0 + sr.a1) / 2, y(H.wing) + 0.6, 0.9, 1.0, winG, C.green);
        for (const s of [1, 2]) windowWithSill(sr.w, sr.a0 + s * (sr.a1 - sr.a0) / 3, y(0.95), 1.0, 1.3, winG, C.green);
        gableRoof(body, f.sub((UWing + UE) / 2, (VN + VS) / 2, Math.PI / 2), { u0: -(VS - VN) / 2, u1: (VS - VN) / 2, W, eave: y(H.wing), ridge, over: 0.4, gableOver: [0.25, 0.35], thick: 0.15, colour: C.tile, under: C.white, fascia: C.white });
        frameBox(body, f, UWing + 3.0, UWing + 3.6, -2, -1.4, ridge - 1.0, ridge + 0.9, C.chimney);
    }

    // ---- the Köpmangatan range's roof, the lower west wing's roof, the yard building ----
    {
        const W = (VR - VN) / 2, vc = (VN + VR) / 2;
        const ridge = y(H.range) + W * 0.85;
        gableRoof(body, f.sub((UX + UWing + 0.5) / 2, vc, 0), { u0: -(UWing + 0.5 - UX) / 2, u1: (UWing + 0.5 - UX) / 2, W, eave: y(H.range), ridge, over: 0.4, gableOver: [0.3, 0], thick: 0.15, colour: C.tile, under: C.white, fascia: C.white });
        const lr = y(H.low) + W * 0.6;
        gableRoof(body, f.sub((UW + UX) / 2, vc, 0), { u0: -(UX - UW) / 2, u1: (UX - UW) / 2, W, eave: y(H.low), ridge: lr, over: 0.35, gableOver: [0.3, 0], thick: 0.14, colour: C.tile, under: C.white, fascia: C.white });
        // the range's end wall above the lower wing
        const ew = new TileWall(body, f, UX, VN, 0, 1, -1, 0, VR - VN);
        ew.gable(0, VR - VN, y(H.range), W, ridge, C.blue, 0.4);
        ew.done();
        // roof lights in the lower wing and chimneys on the range
        for (const u of [-11.5, -8.0]) {
            const k = (lr - y(H.low)) / W, d = 1.2, yy = y(H.low) + k * (W - d - 0.6);
            frameBox(body, f, u - 0.4, u + 0.4, VN + d, VN + d + 0.9, yy, yy + 0.18, C.metal);
        }
        for (const u of [-2.0, 3.6]) frameBox(body, f, u - 0.35, u + 0.35, vc - 0.35, vc + 0.35, ridge - 0.9, ridge + 0.85, C.chimney);
        // the yard building
        flatRoof(body, f, [[0.3, VR], [UWing, VR], [UWing, 2.29], [0.3, 2.29]], y(H.yard), 0.25, 0.15, C.metal, C.white, C.white);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Begravningsbyrå Tomas Petersson';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

// Hantverksgatan 3 (OSM w552162734): the old savings bank, a two-storey red brick house on the
// west side of Hantverksgatan.
//   - The Hantverksgatan front:
//       - a curved, scalloped gable over the middle, with an oval window and a cast nameplate;
//       - below it, the entrance recessed under a deep brick arch, with glass doors and two black
//         lanterns;
//       - big ground-floor windows with the bank's posters, white three-pane windows upstairs,
//         and a moulded brick band between the floors;
//       - a black blade sign at the north corner.
//   - A dark pitched roof over the front range, hipped at its ends. The back wings have flat roofs.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, TileWall, barRail, clipU, downpipe, flatRoof, footprintUV, hipRoof, ringWalls, scallopGable, wallFan, windowWithSill } from '../../kit.ts';

const C = {
    brick: new Color('#a24b33'),
    brickDark: new Color('#843b26'),
    plinth: new Color('#7d7a75'),
    white: new Color('#efeee9'),
    roof: new Color('#38393c'),
    glass: new Color('#55616a'),
    iron: new Color('#1e1f21'),
    plate: new Color('#2f4a3e'),
    poster: new Color('#f1e6dc'),
};

// frame: u runs east, v south; Hantverksgatan is the east side (u = UE)
const UE = 11.33, UF = 0.4, VN = -10.45, VS = 8.08;
const PL = 0.3, G = 3.4, F = 3.0, EAVE = PL + G + F + 0.3;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(UE + 1.5, 0) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const e = y(EAVE), eb = y(PL + G + 0.4);                                   // the back wings are one storey
    for (const w of walls) {
        const um = w.uv(w.len / 2, -0.3)[0], frontRange = um > UF + 0.1 || Math.abs(w.tu) > 0.5 && w.uv(0, 0)[0] > UF;
        const top = frontRange ? e : eb;
        w.plain(0, w.len, low, y(PL), C.plinth);
        w.plain(0, w.len, y(PL), top, C.brick);
        w.block(0, w.len, top - 0.3, top, 0, 0.12, C.brickDark);
        if (frontRange) w.block(0, w.len, y(PL + G) - 0.15, y(PL + G) + 0.05, 0, 0.08, C.brickDark);
    }
    const front = walls.find((w) => Math.abs(w.nu - 1) < 0.01 && w.len > 10)!;   // a runs north
    const win = (sashes: number): WindowOptions => ({ casing: C.white, sash: C.white, casingW: 0.08, transom: null, sashes, crown: false, recess: 0.18 });
    const mid = front.len / 2;

    // ---- the ground floor ----
    const posterWin = (a: number, wd: number) => {
        front.window(a, y(PL + 0.6), wd, 2.2, { ...win(1), casingW: 0.1 });
        front.block(a - wd / 2 + 0.15, a + wd / 2 - 0.15, y(PL + 0.75), y(PL + 1.9), -0.05, -0.04, C.poster);
        signs.add([front.at(a - wd / 2 + 0.25, y(PL + 1.55), -0.03), front.at(a + wd / 2 - 0.25, y(PL + 1.55), -0.03)], 0.3, { bg: null, fg: '#d4552f', font: 'Georgia, serif', weight: '600', italic: true, lines: [{ text: 'Vår dags bank' }] });
        front.block(a - wd / 2 - 0.2, a + wd / 2 + 0.2, y(PL + 2.85), y(PL + 3.05), 0, 0.04, C.brickDark);
    };
    for (const a of [mid - 6.2, mid - 3.2, mid + 3.4, mid + 6.6]) posterWin(a, 1.9);
    // the entrance under its brick arch
    {
        const aw = 2.8, D = 1.0, ys = y(PL + 2.5);
        front.holes.push([mid - aw / 2, mid + aw / 2, y(PL), ys]);
        wallFan(front, mid, ys, aw / 2 + 0.45, 0, Math.PI, 0.02, C.brickDark, 18);
        wallFan(front, mid, ys, aw / 2 + 0.05, 0, Math.PI, 0.03, new Color('#5a2a1e'), 18);
        const back = new TileWall(body, f, ...front.uv(mid - aw / 2, -D), front.tu, front.tv, front.nu, front.nv, aw);
        back.plain(0, aw, y(PL), ys + 0.6, C.brick);
        back.door(aw / 2, y(PL), 1.6, 2.3, { colour: C.glass, casing: C.white, glazed: 0.85, sash: C.white, crown: false });
        back.done();
        for (const s of [0, aw]) front.block(mid - aw / 2 + s - (s ? 0.05 : 0), mid - aw / 2 + s + (s ? 0 : 0.05), y(PL), ys, -D, 0, C.brick);
        front.block(mid - aw / 2, mid + aw / 2, ys - 0.02, ys, -D, 0, C.white);
        front.block(mid - aw / 2, mid + aw / 2, low + 0.3, y(PL), -D, 0, C.plinth);
        for (const s of [-1, 1]) {
            const a = mid + s * (aw / 2 + 0.75);
            front.block(a - 0.03, a + 0.03, y(PL + 2.3), y(PL + 2.6), 0, 0.25, C.iron);
            front.block(a - 0.13, a + 0.13, y(PL + 1.9), y(PL + 2.3), 0.12, 0.38, C.iron);
            front.block(a - 0.1, a + 0.1, y(PL + 1.95), y(PL + 2.25), 0.15, 0.35, new Color('#d9cfa8'));
        }
        // a low black railing in front, either side of the entrance
        barRail(front, 0.4, mid - aw / 2 - 0.3, y(0.0), 0.9, 1.5, C.iron, 1.0, 2.0);
        barRail(front, mid + aw / 2 + 0.3, front.len - 0.4, y(0.0), 0.9, 1.5, C.iron, 1.0, 2.0);
    }
    // ---- the upper floor and the gable ----
    for (const a of [mid - 6.2, mid - 1.4, mid + 1.6, mid + 6.6]) windowWithSill(front, a, y(PL + G + 0.6), 1.5, 1.55, win(3), C.white);
    {
        const gw = 5.8, top = e + 0.75;
        const gb = new TileWall(body, f, ...front.uv(mid - gw / 2, 0.01), front.tu, front.tv, front.nu, front.nv, gw);
        scallopGable(body, f, gb, gw / 2, top, gw, C.brick, C.brickDark);
        wallFan(gb, gw / 2, top + 0.3, 0.45, 0, Math.PI * 2, 0.02, C.white, 18);
        wallFan(gb, gw / 2, top + 0.3, 0.36, 0, Math.PI * 2, 0.03, C.glass, 18);
        front.block(mid - 0.7, mid + 0.7, e - 0.85, e - 0.55, 0, 0.05, C.plate);
        gb.done();
        front.block(mid - gw / 2, mid + gw / 2, e, top, 0, 0.12, C.brick);
    }
    // the blade sign at the north corner
    {
        const a = front.len - 0.6;
        front.block(a - 0.02, a + 0.02, y(PL + 2.85), y(PL + 2.9), 0, 0.75, C.iron);
        front.block(a - 0.03, a + 0.03, y(PL + 2.2), y(PL + 2.85), 0.25, 0.75, C.iron);
    }

    // ---- the other sides ----
    for (const w of walls) {
        if (w === front || w.len < 2.5) continue;
        const um = w.uv(w.len / 2, -0.3)[0], frontRange = um > UF + 0.1;
        for (let a = 1.5; a < w.len - 1; a += 2.8) {
            windowWithSill(w, a, y(PL + 0.9), 1.2, 1.4, win(2), C.white);
            if (frontRange) windowWithSill(w, a, y(PL + G + 0.6), 1.2, 1.4, win(2), C.white);
        }
    }
    downpipe(front, 0.2, low + 0.3, e, C.roof);
    downpipe(front, front.len - 0.2, low + 0.3, e, C.roof);

    // ---- roofs: the front range hipped, the back wings flat ----
    const W = (UE - UF) / 2;
    hipRoof(body, f.sub((UF + UE) / 2, 0, Math.PI / 2), { u0: VN, u1: VS, W, eave: e, ridge: e + W * 0.75, over: 0.4, thick: 0.16, colour: C.roof, under: C.brickDark, fascia: C.brickDark });
    flatRoof(body, f, clipU(ring, -20, UF + 0.3), eb, 0.2, 0.18, C.roof, C.brickDark, C.brickDark);
    frameBox(body, f, 6.0, 6.7, -4.0, -3.3, e + W * 0.75 - 0.8, e + W * 0.75 + 0.9, C.brickDark);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Hantverksgatan 3';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

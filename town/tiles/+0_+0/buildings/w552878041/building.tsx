// Köpmangatan / Hantverksgatan corner (OSM w552878041): a three-storey cream rendered house from
// about 1900 on the south side of Köpmangatan.
//   - The corner to the crossing is cut off:
//       - at street level, a glazed door up a few steps, with a little iron cross on the wall;
//       - above it, a two-storey corner bay of three windows on a moulded corbel, rising into a
//         small gable over the eave.
//   - Round-headed café windows either side of the corner, plain windows elsewhere, and a moulded
//     band over the ground floor.
//   - A black railed terrace along Köpmangatan.
//   - Dark gable roof.
//   - On the yard side, a balcony on posts with a pergola.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall, archWindow, barRail, downpipe, footprintUV, ringWalls, steps, windowWithSill } from '../../kit.ts';

const C = {
    render: new Color('#e4d2a8'),
    band: new Color('#d3c296'),
    plinth: new Color('#8a8781'),
    frame: new Color('#2b2d2c'),
    sill: new Color('#c9c4b8'),
    roof: new Color('#3d3f42'),
    glass: new Color('#55616a'),
    iron: new Color('#1e1f21'),
    deck: new Color('#5b4a3c'),
    wood: new Color('#e8e4da'),
};

// frame: u runs east, v south; Köpmangatan is the north side (v = VN), Hantverksgatan the east (u = UE)
const UW = -13.12, UE = 13.14, VN = -5.22, VS = 5.24, CH = 2.0;               // CH: the corner cut
const PL = 0.4, G = 3.6, F = 3.0, EAVE = PL + G + 2 * F + 0.3;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(UE - 3, VN - 1.5) + 0.05, y = (h: number) => z0 + h;
    // the footprint with its north-east corner cut off
    const ring0 = footprintUV(g as never);
    const ne = ring0.reduce((best, p) => (p[0] - p[1] > best[0] - best[1] ? p : best));
    const ring = ring0.flatMap(([u, v]): [number, number][] => (u === ne[0] && v === ne[1] ? [[u, v + CH], [u - CH, v]] : [[u, v]]));
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const e = y(EAVE);
    const win = (sashes: number, transom: number | null = null): WindowOptions => ({ casing: C.frame, sash: C.frame, casingW: 0.07, transom, sashes, crown: false, recess: 0.16 });
    for (const w of walls) {
        w.plain(0, w.len, low, y(PL), C.plinth);
        w.plain(0, w.len, y(PL), e, C.render);
        w.block(0, w.len, y(PL + G) - 0.1, y(PL + G) + 0.15, 0, 0.12, C.band);   // the band over the shop floor
        w.block(0, w.len, e - 0.35, e, 0, 0.15, C.band);                          // the cornice
    }
    const side = (nu: number, nv: number) => walls.find((w) => Math.abs(w.nu - nu) < 0.05 && Math.abs(w.nv - nv) < 0.05)!;
    const north = side(0, -1), east = side(1, 0), south = side(0, 1), west = side(-1, 0);
    const corner = walls.find((w) => w.nu > 0.5 && w.nv < -0.5)!;
    const upper = (w: TileWall, a: number, wd = 1.05) => {
        for (let k = 0; k < 2; k++) windowWithSill(w, a, y(PL + G + 0.75 + k * F), wd, 1.55, win(2, 1.15), C.sill);
    };

    // ---- the corner: door and steps below, the bay above ----
    {
        const L = corner.len, D = 0.45;
        corner.door(L / 2, y(PL), 1.0, 2.3, { colour: new Color('#6b6a4d'), casing: C.render, glazed: 0.75, sash: new Color('#6b6a4d'), crown: false });
        steps(corner, L / 2 - 0.75, L / 2 + 0.75, ground(UE + 0.6, VN - 0.6), y(PL) - 0.02, C.plinth, 0.3);
        // the iron cross beside the door
        const ca = L / 2 - 0.9;
        corner.block(ca - 0.02, ca + 0.02, y(PL + 1.6), y(PL + 2.6), 0, 0.03, C.iron);
        corner.block(ca - 0.15, ca + 0.15, y(PL + 2.3), y(PL + 2.34), 0, 0.03, C.iron);
        // the bay: a proud face over the cut corner, carried on a moulded corbel
        const bay = new TileWall(body, f, ...corner.uv(-D * 0.7, D), corner.tu, corner.tv, corner.nu, corner.nv, L + 1.4 * D);
        const bl = bay.len, yb = y(PL + G) - 0.3, yt = e + 1.6;
        bay.plain(0, bl, yb, e, C.render);
        bay.block(0, bl, yb - 0.25, yb, 0, 0.1, C.band);
        bay.block(0, bl, y(PL + G + F) - 0.08, y(PL + G + F) + 0.08, 0, 0.06, C.band);
        for (let k = 0; k < 2; k++) for (const a of [bl * 0.2, bl / 2, bl * 0.8]) bay.window(a, y(PL + G + 0.75 + k * F), 0.6, 1.6, win(1, 1.2));
        // the corbel underside and the bay's cheeks back to the walls
        body.quad(bay.at(0, yb - 0.25, 0.1), bay.at(bl, yb - 0.25, 0.1), corner.at(L, yb - 0.25, 0), corner.at(0, yb - 0.25, 0), C.band, [0, -1, 0]);
        for (const [a0, w0] of [[0, 0], [bl, L]] as const) {
            body.quad(bay.at(a0, yb - 0.25, 0), corner.at(w0, yb - 0.25, 0), corner.at(w0, yt, 0), bay.at(a0, yt, 0), C.render, [0, 0, 0]);
            body.quad(corner.at(w0, yb - 0.25, 0), bay.at(a0, yb - 0.25, 0), bay.at(a0, yt, 0), corner.at(w0, yt, 0), C.render, [0, 0, 0]);
        }
        // the little gable over the eave, with the date panel
        bay.plain(0, bl, e, yt - 0.6, C.render);
        body.tri(bay.at(-0.1, yt - 0.6, 0.12), bay.at(bl + 0.1, yt - 0.6, 0.12), bay.at(bl / 2, yt + 0.25, 0.12), C.band, bay.n);
        bay.block(-0.1, bl + 0.1, yt - 0.75, yt - 0.6, 0, 0.14, C.band);
        bay.block(bl / 2 - 0.35, bl / 2 + 0.35, e + 0.25, e + 0.6, 0, 0.03, C.band);
        // the bay's roof back into the main roof
        const rb = [bay.at(-0.1, yt - 0.6, 0.12), bay.at(bl + 0.1, yt - 0.6, 0.12), bay.at(bl / 2, yt + 0.25, 0.12)];
        const back = [corner.at(-1.5, yt - 0.6, -2.5), corner.at(L + 1.5, yt - 0.6, -2.5), corner.at(L / 2, yt + 0.25, -2.5)];
        body.quad(rb[0], back[0], back[2], rb[2], C.roof, [0, 1, 0]);
        body.quad(back[1], rb[1], rb[2], back[2], C.roof, [0, 1, 0]);
        bay.done();
    }

    // ---- Köpmangatan: café windows by the corner, the terrace, plain windows ----
    {
        const n = north.len;                                                        // a runs east -> west? (left to right from outside)
        const fromEast = (d: number) => (north.uv(0, 0)[0] > 0 ? d : n - d);         // distance from the corner along the wall
        archWindow(north, fromEast(1.4), y(PL + 0.75), 1.5, 2.25, win(1), C.frame, C.glass, C.sill);
        for (const d of [4.4, 7.4, 10.6, 13.8, 17.0, 20.2, 23.4]) {
            if (d < n - 0.6) windowWithSill(north, fromEast(d), y(PL + 0.9), 1.1, 1.7, win(2, 1.3), C.sill);
        }
        for (const d of [1.4, 4.4, 7.4, 10.6, 13.8, 17.0, 20.2, 23.4]) if (d < n - 0.6) upper(north, fromEast(d));
        // the terrace: a low deck with black railings from the corner window west
        const t0 = fromEast(2.4), t1 = fromEast(9.6), a0 = Math.min(t0, t1), a1 = Math.max(t0, t1), dy = y(0.3);
        north.block(a0, a1, ground(UE - 6, VN - 1.5) - 0.1, dy, 0, 2.2, C.deck);
        barRail(north, a0, a1, dy, 0.95, 2.2, C.iron, 0.11, 1.8);
        downpipe(north, fromEast(n - 0.2), low + 0.3, e, C.roof);
    }
    // ---- Hantverksgatan: the round-headed café windows and the floors above ----
    {
        const n = east.len, fromCorner = (d: number) => (east.uv(0, 0)[1] < 0 ? d : n - d);
        for (const d of [1.3, 5.2]) archWindow(east, fromCorner(d), y(PL + 0.75), 1.5, 2.25, win(1), C.frame, C.glass, C.sill);
        for (const d of [1.3, 3.7, 6.0]) if (d < n - 0.5) upper(east, fromCorner(d), 0.95);
        downpipe(east, fromCorner(n - 0.2), low + 0.3, e, C.roof);
        for (const s of [0, 1]) body.tri(
            [east, west][s].at(0, e, 0.002), [east, west][s].at([east, west][s].len, e, 0.002), [east, west][s].at([east, west][s].len / 2, e + (VS - VN) / 2 * 0.62, 0.002), C.render, [east, west][s].n);
    }
    // ---- the yard side: plain windows, the balcony on posts with its pergola at the west end ----
    {
        const n = south.len, fromWest = (d: number) => (south.uv(0, 0)[0] < 0 ? d : n - d);
        for (const d of [9.0, 12.4, 15.8, 19.2, 22.6]) {
            windowWithSill(south, fromWest(d), y(PL + 0.9), 1.1, 1.6, win(2), C.sill);
            upper(south, fromWest(d));
        }
        windowWithSill(south, fromWest(2.0), y(PL + G + 0.75 + F), 1.05, 1.55, win(2, 1.15), C.sill);
        south.door(fromWest(4.2), y(PL), 0.95, 2.2, { colour: C.wood, casing: C.wood, glazed: 0.5, sash: C.wood, crown: false });
        south.door(fromWest(2.6), y(PL + G), 0.9, 2.2, { colour: C.wood, casing: C.wood, glazed: 0.6, sash: C.wood, crown: false });
        const a0 = Math.min(fromWest(0.6), fromWest(5.6)), a1 = Math.max(fromWest(0.6), fromWest(5.6)), yd = y(PL + G);
        south.block(a0, a1, yd - 0.25, yd, 0, 2.0, C.wood);
        barRail(south, a0, a1, yd, 1.0, 2.0, C.iron, 0.11, 1.6);
        for (const a of [a0 + 0.15, a1 - 0.15]) south.block(a - 0.1, a + 0.1, ground(UW + 3, VS + 1.8), yd - 0.25, 1.75, 1.95, C.iron);
        // the pergola at the foot of the balcony
        for (const a of [a0 + 0.15, a1 - 0.15]) south.block(a - 0.06, a + 0.06, ground(UW + 3, VS + 3.6), y(2.5), 3.4, 3.52, C.deck);
        for (let a = a0; a <= a1 + 0.01; a += 0.6) south.block(a - 0.04, a + 0.04, y(2.5), y(2.62), 2.0, 3.6, C.deck);
    }
    for (const d of [3.2, 7.2]) { upper(west, d, 0.9); }

    // ---- the roof ----
    const W = (VS - VN) / 2;
    gableRoof(body, f.sub((UW + UE) / 2, (VN + VS) / 2, 0), { u0: -(UE - UW) / 2, u1: (UE - UW) / 2, W, eave: e, ridge: e + W * 0.62, over: 0.45, gableOver: [0.3, 0.3], thick: 0.16, colour: C.roof, under: C.band, fascia: C.band });
    frameBox(body, f, -4.0, -3.4, -0.6, 0.0, e + W * 0.62 - 0.6, e + W * 0.62 + 0.9, C.plinth);
    frameBox(body, f, 6.5, 7.1, 0.0, 0.6, e + W * 0.62 - 0.6, e + W * 0.62 + 0.9, C.plinth);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Köpmangatan, Hantverksgatan corner';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

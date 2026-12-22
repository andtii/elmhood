// Älmhults färg- & kemikalieaffär (OSM w378370271), on Bryggaregatan by the railway: an old
// two-storey wooden house in pink horizontal panelling with blue-grey trim.
//   - A dark painted base storey with shop windows.
//   - The west gable faces the street, with a porch with a dark sheet-metal hipped roof, posts and a
//     pink picket rail. Above it are two rows of windows, a zigzag trim band at the eaves, and
//     triangular attic windows in the gable.
//   - A steep dark gable roof with a chimney. The generated data says flat; the photos show a
//     gable roof (noted in refs.md).
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, TileWall, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    pink: new Color('#d0928b'),
    board: new Color('#b97f78'),
    trim: new Color('#4d6073'),
    base: new Color('#47505a'),
    glass: new Color('#2f3940'),
    shop: new Color('#5d6a72'),
    roof: new Color('#34373b'),
    porch: new Color('#3a3d40'),
    chimney: new Color('#5c3d34'),
    stone: new Color('#8a8781'),
};

// frame: u runs east, v south; the west gable (u = UW) faces Bryggaregatan
const UW = -7.77, UE = 7.76, VN = -5.5, VS = 5.51;
const BASE = 1.9, EAVE = 7.0, PITCH = 0.85, T = 0.18;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(UW - 2, 0);
    const low = Math.min(ground(UW, VN), ground(UW, VS), ground(UE, VN), ground(UE, VS), z0) - 0.3;
    const y = (h: number) => z0 + h;
    const W = (VS - VN) / 2, eave = y(EAVE), ridge = eave + W * PITCH, top = eave - T;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const win: WindowOptions = { casing: C.trim, sash: C.trim, casingW: 0.09, transom: null, sashes: 2, crown: false, recess: 0.1 };
    const window = (w: TileWall, a: number, yy: number, wd = 1.0, h = 1.2) => {
        w.window(a, yy, wd, h, win);
        w.block(a - wd / 2 - 0.08, a + wd / 2 + 0.08, yy - 0.07, yy, -0.02, 0.09, C.trim);
        w.block(a - wd / 2 - 0.1, a + wd / 2 + 0.1, yy + h, yy + h + 0.12, 0, 0.07, C.trim);
    };
    const shop = (w: TileWall, a: number, wd: number) => w.window(a, y(0.45), wd, 1.2, { ...win, sash: C.base, sashes: 1, casing: C.base, casingW: 0.05 });

    const west = wall(UW, VN, -1, 0, VS - VN);     // a = 0 at the north corner
    const east = wall(UE, VS, 1, 0, VS - VN);      // a = 0 at the south corner
    const north = wall(UE, VN, 0, -1, UE - UW);    // a = 0 at the east corner
    const south = wall(UW, VS, 0, 1, UE - UW);     // a = 0 at the west corner
    for (const w of walls) {
        w.plain(0, w.len, y(BASE), top, C.pink);
        w.plain(0, w.len, low, y(BASE), C.base);
        w.block(0, w.len, y(BASE) - 0.06, y(BASE) + 0.08, 0, 0.06, C.trim);
        w.block(0, 0.16, y(BASE), top, 0, 0.05, C.trim);
        w.block(w.len - 0.16, w.len, y(BASE), top, 0, 0.05, C.trim);
    }

    // ---- the west gable: porch, two rows of windows, the zigzag band, attic triangles ----
    const P0 = 2.9, P1 = 7.8, PD = 1.7, PY = y(2.7);
    west.door(4.0, y(0.02), 1.0, 2.15, { colour: C.base, casing: C.trim, glazed: 0.6, sash: C.trim, crown: false });
    shop(west, 6.4, 1.6);
    shop(west, 1.3, 1.2);
    shop(west, 9.6, 1.4);
    for (const a of [2.6, 7.7]) window(west, a, y(2.95));
    for (const a of [3.9, 6.3]) window(west, a, y(5.4));
    // the porch: posts, the picket rail and its hipped sheet-metal roof
    for (const a of [P0 + 0.1, P0 + 1.9, P1 - 1.9, P1 - 0.1]) west.block(a - 0.06, a + 0.06, y(0), PY, PD - 0.14, PD - 0.02, C.trim);
    west.block(P0, P1, y(0.78), y(0.85), PD - 0.12, PD - 0.04, C.pink);
    west.block(P0, P1, y(0.05), y(0.12), PD - 0.12, PD - 0.04, C.pink);
    for (let a = P0 + 0.1; a < P1 - 0.05; a += 0.12) west.block(a - 0.03, a + 0.03, y(0.05), y(0.85), PD - 0.1, PD - 0.06, C.pink);
    west.block(P0 - 0.1, P1 + 0.1, y(-0.1), y(0.05), 0, PD + 0.1, C.stone);
    {
        const rise = 0.55, o = 0.25;
        const A = (a: number, out: number, yy: number) => west.at(a, yy, out);
        const a0 = P0 - o, a1 = P1 + o, d = PD + o;
        body.quad(A(a0, d, PY), A(a1, d, PY), A(a1 - 0.6, 0.02, PY + rise), A(a0 + 0.6, 0.02, PY + rise), C.porch);
        body.tri(A(a0, 0.02, PY), A(a0, d, PY), A(a0 + 0.6, 0.02, PY + rise), C.porch);
        body.tri(A(a1, d, PY), A(a1, 0.02, PY), A(a1 - 0.6, 0.02, PY + rise), C.porch);
        west.block(a0, a1, PY - 0.12, PY, d - 0.1, d, C.trim);
    }
    // the gable triangle, the zigzag band along its foot, the triangular attic windows
    const gableTri = (w: TileWall) => body.tri(w.at(0, top), w.at(w.len, top), w.at(w.len / 2, ridge - T), C.pink, w.n);
    gableTri(west);
    gableTri(east);
    for (const w of [west, east]) {
        w.block(0, w.len, top - 0.02, top + 0.1, 0, 0.07, C.trim);
        for (let a = 0.1; a < w.len - 0.3; a += 0.35) body.tri(w.at(a, top + 0.1, 0.06), w.at(a + 0.35, top + 0.1, 0.06), w.at(a + 0.175, top + 0.28, 0.06), C.trim, w.n);
        for (let yy = top + 0.45; yy < ridge - 0.4; yy += 0.17) {
            const half = ((ridge - T - yy) / (ridge - T - top)) * (w.len / 2) - 0.05;
            if (half > 0.1) w.block(w.len / 2 - half, w.len / 2 + half, yy, yy + 0.02, 0, 0.012, C.board);
        }
        for (const side of [-1, 1]) {
            const a = w.len / 2 + side * 3.6, y0 = top + 0.55, s = 0.55;
            const inner = a - side * s, outer = a + side * s;
            const tri = (o: number, k: number, col: Color) => body.tri(w.at(inner - side * k, y0 - k, o), w.at(outer + side * k, y0 - k, o), w.at(inner - side * k, y0 + 2 * s * PITCH * 0.8 + k, o), col, w.n);
            if (side < 0) { tri(0.03, 0.1, C.trim); tri(0.04, 0, C.glass); }
            else {
                body.tri(w.at(outer + 0.1, y0 - 0.1, 0.03), w.at(inner - 0.1, y0 - 0.1, 0.03), w.at(inner - 0.1, y0 + 2 * s * PITCH * 0.8 + 0.1, 0.03), C.trim, w.n);
                body.tri(w.at(outer, y0, 0.04), w.at(inner, y0, 0.04), w.at(inner, y0 + 2 * s * PITCH * 0.8, 0.04), C.glass, w.n);
            }
        }
    }

    // ---- the long sides and the back (guessed from the far views) ----
    for (const w of [north, south]) {
        for (const a of [2.4, 5.4, 10.1, 13.1]) { window(w, a, y(2.95)); window(w, a, y(5.4)); }
        for (const a of [3.9, 11.6]) shop(w, a, 1.4);
    }
    for (const a of [3.2, 7.8]) { window(east, a, y(2.95)); window(east, a, y(5.4)); }
    // (the bank along the tracks is higher than the street)
    east.door(5.5, Math.max(y(0.02), ground(...east.uv(5.5, 0.4)) + 0.05), 1.0, 2.1, { colour: C.base, casing: C.trim, glazed: 0.4, sash: C.trim, crown: false });

    // ---- panelling: horizontal boards every 0.17 m, split round the openings ----
    const boards = () => {
        for (const w of walls) {
            const holes = w.holes.map((h) => [h[0] - 0.12, h[1] + 0.12, h[2] - 0.1, h[3] + 0.14]);
            for (let yy = y(BASE) + 0.25; yy < top - 0.08; yy += 0.17) {
                const cuts = holes.filter((h) => yy > h[2] && yy < h[3]).sort((p, q) => p[0] - q[0]);
                let a = 0.16;
                for (const h of cuts) { if (h[0] > a) w.block(a, h[0], yy, yy + 0.02, 0, 0.012, C.board); a = Math.max(a, h[1]); }
                if (a < w.len - 0.16) w.block(a, w.len - 0.16, yy, yy + 0.02, 0, 0.012, C.board);
            }
        }
    };
    boards();

    // ---- the roof, gutters, downpipes and chimney ----
    gableRoof(body, f.sub(0, 0, 0), { u0: UW, u1: UE, W, eave, ridge, over: 0.45, gableOver: [0.4, 0.4], thick: T, colour: C.roof, under: C.trim, fascia: C.trim });
    for (const s of [-1, 1]) {
        const v = s * (W + 0.45), ye = eave - 0.45 * PITCH - T;
        frameBox(body, f, UW - 0.4, UE + 0.4, v - 0.07, v + 0.07, ye - 0.14, ye + 0.01, C.trim);
        for (const u of [UW + 0.25, UE - 0.25]) frameBox(body, f, u - 0.05, u + 0.05, s * (W + 0.1) - 0.05, s * (W + 0.1) + 0.05, low + 0.2, ye - 0.05, C.trim);
    }
    frameBox(body, f, 0.4, 1.1, -0.9, -0.2, ridge - 1.2, ridge + 0.8, C.chimney);
    frameBox(body, f, 0.32, 1.18, -0.98, -0.12, ridge + 0.8, ridge + 0.9, C.stone);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Älmhults färg- & kemikalieaffär';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});


// Handverksgatan 14 (OSM w555555386): a long two-storey row of flats on the east side of
// Hantverksgatan.
//   - The street front is orange brick. Three groups of canted, glazed balcony bays project from it:
//     violet at the north end, turquoise in the middle and peach at the south end.
//   - In each group, two bays stand between white pilasters, with horizontal panelling under and
//     between the glazing, and black pipes from the bay corners down to the ground.
//   - Between the groups, the brick has two window columns per floor and a white downpipe.
//   - A low-pitched grey sheet-metal roof with a snow guard and a white fascia.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type V3, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall } from '../../wall.ts';

const C = {
    brick: new Color('#c8724f'),
    plinth: new Color('#6f6d68'),
    white: new Color('#f1f0eb'),
    roof: new Color('#6c7075'),
    soffit: new Color('#ebe9e3'),
    glass: new Color('#34404b'),
    frosted: new Color('#a9b3ba'),
    black: new Color('#222426'),
    door: new Color('#5a4535'),
    violet: new Color('#8e98d6'),
    turquoise: new Color('#54b8c2'),
    peach: new Color('#f4c3a0'),
};

// frame: u runs south along Hantverksgatan, v west (v = VS is the street wall)
const UN = -17.16, US = 17.16, VS = 6.57, VB = -6.57;
const PL = 0.6, F2 = 3.05, EAVE = 6.0, PITCH = 0.26, T = 0.16;
const D = 0.55, FW = 1.3, BAY = FW + 2 * D;                 // a bay: depth, front width, base width
// the street front from the north: brick end, violet, brick, turquoise, brick, peach, brick end
const GROUP = 0.25 + BAY + 0.35 + BAY + 0.25;
const LAYOUT: [number, Color | null][] = [[3.0, null], [GROUP, C.violet], [6.0, null], [GROUP, C.turquoise], [6.0, null], [GROUP, C.peach]];

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VS + 1.5) + PL;
    const low = Math.min(ground(UN, VS), ground(US, VS), ground(UN, VB), ground(US, VB), z0 - PL) - 0.3;
    const y = (h: number) => z0 + h;
    const W = (VS - VB) / 2, eave = y(EAVE), ridge = eave + W * PITCH, top = eave - T;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.08, transom: null, sashes: 2, crown: false, recess: 0.12 };
    const sill = (w: TileWall, a: number, wd: number, yy: number) => w.block(a - wd / 2 - 0.08, a + wd / 2 + 0.08, yy - 0.06, yy, -0.02, 0.1, C.white);

    const street = wall(UN, VS, 0, 1, US - UN);    // a = 0 at the north end (left, seen from the street)
    const back = wall(US, VB, 0, -1, US - UN);     // a = 0 at the south end
    const north = wall(UN, VB, -1, 0, VS - VB);    // a = 0 at the back corner
    const south = wall(US, VS, 1, 0, VS - VB);     // a = 0 at the street corner
    for (const w of walls) { w.plain(0, w.len, y(0), top, C.brick); w.plain(0, w.len, low, y(0), C.plinth); }
    for (const w of [north, south]) body.tri(w.at(0, top), w.at(w.len, top), w.at(w.len / 2, ridge - T), C.brick, w.n);

    const brickCol = (w: TileWall, a: number) => {
        for (const yy of [y(0.95), y(F2 + 0.85)]) { w.window(a, yy, 1.2, 1.25, win); sill(w, a, 1.2, yy); }
        w.window(a, y(-0.42), 0.6, 0.25, { ...win, sashes: 1, sash: C.black, casing: C.plinth });
    };
    const downpipe = (w: TileWall, a: number, col = C.white) => w.block(a - 0.05, a + 0.05, low + 0.3, top - 0.1, 0.06, 0.16, col);

    // ---- the street front ----
    let a = 0;
    for (const [len, col] of LAYOUT) {
        if (!col) {
            if (len > 4) { brickCol(street, a + len * 0.27); brickCol(street, a + len * 0.73); downpipe(street, a + len / 2); }
            else brickCol(street, a + len / 2);
        } else {
            bayGroup(a, col);
        }
        a += len;
    }
    brickCol(street, (a + street.len) / 2);   // the south end

    // ---- back, gables: windows, three stair doors with canopies ----
    for (let b = 1.8; b < back.len - 1; b += 2.9) {
        const stair = [8.6, 17.2, 25.8].some((d) => Math.abs(d - b) < 1.5);
        if (stair) continue;
        brickCol(back, b);
    }
    for (const d of [8.6, 17.2, 25.8]) {
        back.door(d, y(-0.05), 1.0, 2.15, { colour: C.door, casing: C.white, glazed: 0.5, sash: C.white, crown: false });
        back.window(d, y(F2 + 0.3), 0.9, 1.6, { ...win, sashes: 1 });
        back.block(d - 0.9, d + 0.9, y(2.4), y(2.52), 0, 1.1, C.roof);
        const gd = ground(US - d, VB - 1.5);
        const n = Math.max(1, Math.round((y(-0.05) - gd) / 0.17));
        for (let i = 0; i < n; i++) back.block(d - 0.8, d + 0.8, gd, y(-0.05) - (i * (y(-0.05) - gd)) / n, 0, 1.2 - i * (0.8 / n), C.plinth);
    }
    for (const w of [north, south]) for (const b of [3.3, w.len - 3.3]) brickCol(w, b);
    for (const b of [0.2, back.len - 0.2]) downpipe(back, b);

    // ---- the roof ----
    gableRoof(body, f.sub(0, 0, 0), { u0: UN, u1: US, W, eave, ridge, over: 0.75, gableOver: [0.35, 0.35], thick: T, colour: C.roof, under: C.soffit, fascia: C.white });
    {
        const v = W - 0.9, yy = ridge - (v / W) * (ridge - eave) + 0.08;
        frameBox(body, f, UN + 0.6, US - 0.6, v - 0.02, v + 0.02, yy, yy + 0.18, C.black);
        for (const s of [-1, 1]) {
            const ve = s * (W + 0.75), ye = eave - 0.75 * PITCH - T;
            frameBox(body, f, UN - 0.35, US + 0.35, ve - 0.07, ve + 0.07, ye - 0.13, ye + 0.01, C.white);
        }
    }
    frameBox(body, f, -6.6, -5.9, -1.2, -0.5, ridge - 0.7, ridge + 0.6, new Color('#a8573c'));
    for (const u of [-12, 1.5, 12]) frameBox(body, f, u, u + 0.25, -1.8, -1.55, ridge - 0.5, ridge + 0.35, C.black);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Handverksgatan 14';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;

    /** a group of two canted bays with white pilasters, starting at a0 along the street wall */
    function bayGroup(a0: number, col: Color) {
        const yb = y(-0.1), yt = top - 0.02;
        const pil = (p0: number, p1: number) => street.block(p0, p1, yb, yt, 0, D + 0.06, C.white);
        pil(a0, a0 + 0.25);
        pil(a0 + 0.25 + BAY, a0 + 0.6 + BAY);
        pil(a0 + GROUP - 0.25, a0 + GROUP);
        for (const b0 of [a0 + 0.25, a0 + 0.6 + BAY]) {
            const pts: [number, number][] = [[b0, 0], [b0 + D, D], [b0 + D + FW, D], [b0 + BAY, 0]];
            for (let i = 0; i < 3; i++) face(pts[i], pts[i + 1], col, i === 1);
            // floor and soffit of the bay
            const P = (q: [number, number], yy: number) => street.at(q[0], yy, q[1]);
            body.quad(P(pts[0], yb), P(pts[3], yb), P(pts[2], yb), P(pts[1], yb), C.plinth, [0, -1, 0]);
            body.quad(P(pts[0], yt), P(pts[1], yt), P(pts[2], yt), P(pts[3], yt), C.soffit, [0, 1, 0]);
            // black pipes from the front corners to the ground
            for (const q of [pts[1], pts[2]]) {
                const [x, , z] = P(q, 0);
                const gy = ctx.props.heightAt(x, z) - g.base;
                const along = q === pts[1] ? 0.08 : -0.08;
                street.block(q[0] + along - 0.045, q[0] + along + 0.045, gy, yb, q[1] - 0.12, q[1] - 0.03, C.black);
            }
        }
    }

    /** one face of a bay between two (a, out) points on the street wall */
    function face(p: [number, number], q: [number, number], col: Color, front: boolean) {
        const P = (t: number, yy: number, off = 0): V3 => {
            const aa = p[0] + (q[0] - p[0]) * t, oo = p[1] + (q[1] - p[1]) * t;
            const base = street.at(aa, yy, oo);
            return [base[0] + nrm[0] * off, base[1], base[2] + nrm[2] * off];
        };
        const A = street.at(p[0], 0, p[1]), B = street.at(q[0], 0, q[1]);
        const tx = B[0] - A[0], tz = B[2] - A[2], L = Math.hypot(tx, tz);
        const nrm: V3 = [tz / L, 0, -tx / L];
        if (nrm[0] * street.n[0] + nrm[2] * street.n[2] < -1e-3) { nrm[0] = -nrm[0]; nrm[2] = -nrm[2]; }
        const band = (y0: number, y1: number, c: Color, off = 0) => body.quad(P(0, y0, off), P(1, y0, off), P(1, y1, off), P(0, y1, off), c, nrm);
        const yb = y(-0.1), yt = top - 0.02;
        // panelling and glazing per floor
        const floors: [number, number, number][] = [[yb, y(0.8), y(2.35)], [y(2.35), y(F2 + 0.75), y(F2 + 2.3)]];
        for (const [p0, g0, g1] of floors) {
            band(p0, g0, col);
            for (let yy = p0 + 0.14; yy < g0 - 0.04; yy += 0.14) band(yy, yy + 0.018, col.clone().multiplyScalar(0.85), 0.006);
            // glass: a frosted lower pane and clear upper sashes
            band(g0, g0 + 0.55, C.frosted, -0.04);
            band(g0 + 0.55, g1, C.glass, -0.04);
            const bars = front ? [0, 0.5, 1] : [0, 1];
            for (const t of bars) {
                const t0 = Math.max(0, t - 0.06 / L), t1 = Math.min(1, t + 0.06 / L);
                body.quad(P(t0, g0, 0.01), P(t1, g0, 0.01), P(t1, g1, 0.01), P(t0, g1, 0.01), C.white, nrm);
            }
            for (const yy of [g0, g0 + 0.55, g1 - 0.06]) band(yy, yy + 0.07, C.white, 0.012);
        }
        band(y(F2 + 2.3), yt, col);
        for (let yy = y(F2 + 2.3) + 0.14; yy < yt - 0.04; yy += 0.14) band(yy, yy + 0.018, col.clone().multiplyScalar(0.85), 0.006);
    }
});

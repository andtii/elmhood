// Kyrkogatan 4 (OSM w552162705): a pale blue wooden house from the early 1900s under a steep black
// tile roof, white corners and window frames, a gabled dormer over a columned porch with white
// rails, a low wing at the back, a tall granite foot. See refs.md.
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, barRail, createBuildingMaterial, downpipe, frameBox, gableRoof, steps, wallMaker, type GableRoofOptions, type GenBuilding, type Wall, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    blue: new Color('#93a9ba'),
    white: new Color('#f0f0ec'),
    tile: new Color('#26282c'),
    black: new Color('#1c1d1f'),
    stone: new Color('#8d8a84'),
};

// Frame: u runs east, v south, towards Kyrkogatan. The floor is at the base; the ground falls to
// -1.3 in the south-east.
const LOW = -2, EAVE = 2.9, RIDGE = 6.8, U = 7.2;
/** the main house: its ridge's v and its half depth */
const MV = 1.9, W = 4.2;
/** the low wing at the back */
const WING = { u0: -7.2, u1: 2.7, v0: -6.1, v1: -2.3 };
const K = (RIDGE - EAVE - 0.15) / W;
const ROOF: GableRoofOptions = { u0: -U, u1: U, W, eave: EAVE + 0.15, ridge: RIDGE, over: 0.5, gableOver: [0.5, 0.5], thick: 0.16, colour: C.tile, under: C.white, fascia: C.white, steps: 0.36 };
const mid = (f: LocalFrame) => { const [x, , z] = f.P(0, MV, 0); return new LocalFrame(x, z, f.angle, f.base); };
const win: WindowOptions = { casing: C.white, casingW: 0.14, sash: C.white, sashes: 2, transom: null, crown: true, recess: 0.06 };
/** the porch along the front: from, to, how far out; the dormer's middle and half width */
const PORCH = { a0: 2.2, a1: 5.2, out: 1.7 }, DORMER = { a: 5, w: 1.75, wall: 5.1, ridge: 6.65 };

export function collider(gen: GenBuilding) {
    const m = new MeshBuilder(), f = LocalFrame.of(gen);
    frameBox(m, f, -U, U, MV - W, MV + W, LOW, EAVE, C.blue);
    frameBox(m, f, WING.u0, WING.u1, WING.v0, WING.v1, LOW, 2.4, C.blue);
    gableRoof(m, mid(f), ROOF);
    frameBox(m, f, -U + PORCH.a0, -U + PORCH.a1, MV + W, MV + W + PORCH.out, LOW, 0, C.stone);
    for (let i = 0; i < 5; i++) frameBox(m, f, -U + 3, -U + 4.4, MV + W + PORCH.out, MV + W + PORCH.out + 0.3 * (i + 1), LOW, -0.18 * i - 0.1, C.stone);
    return m.trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const gen = ctx.props.gen, f = LocalFrame.of(gen), body = new MeshBuilder();
    const { walls, wall } = wallMaker(body, f);
    const g = (w: Wall, a: number, out = 0.6) => { const [u, v] = w.uv(a, out), [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - gen.base; };
    const south = wall(-U, MV + W, 0, 1, 2 * U), east = wall(U, MV + W, 1, 0, 2 * W), west = wall(-U, MV - W, -1, 0, 2 * W), north = wall(U, MV - W, 0, -1, U - WING.u1);
    const wn = wall(WING.u1, WING.v0, 0, -1, WING.u1 - WING.u0), we = wall(WING.u1, WING.v1, 1, 0, 3.8), ww = wall(WING.u0, WING.v0, -1, 0, 3.8);
    for (const w of walls) {
        const top = w === wn ? 2.3 : EAVE;
        w.plain(0, w.len, LOW, -0.1, C.stone);
        w.boards(0, w.len, -0.1, w === we || w === ww ? 2.3 : top, C.blue);
        w.block(0, w.len, -0.14, -0.04, 0, 0.04, C.white);
        for (const a of [0.08, w.len - 0.08]) w.block(a - 0.08, a + 0.08, -0.1, top, 0, 0.035, C.white);
    }

    // ---- the front ------------------------------------------------------------------------------
    south.window(1.1, 0.9, 0.8, 1.3, { ...win, sashes: 1 });
    south.window(10.6, 0.75, 1.5, 1.4, win);
    const pm = (PORCH.a0 + PORCH.a1) / 2;
    south.door(pm, 0.03, 1.4, 2.1, { colour: C.white, casing: C.white, double: true, glazed: 0.55, sash: C.white });
    {
        const { a0, a1, out } = PORCH;
        south.block(a0, a1, LOW, 0, 0, out, C.stone);
        const gy = g(south, pm, out + 0.6);
        steps(south, 3, 4.4, gy, -0.17, C.stone, 0.3, 0.18, out);
        // rails round the porch and down the steps, posts and the little roof
        barRail(south, a0, 2.95, 0, 0.9, out - 0.06, C.white, 0.13);
        barRail(south, 4.45, a1, 0, 0.9, out - 0.06, C.white, 0.13);
        for (const a of [a0, a1]) for (let o = 0.15; o < out; o += 0.14) south.block(a - 0.015, a + 0.015, 0, 0.9, o, o + 0.03, C.white);
        for (const a of [a0, a1]) south.block(a - 0.03, a + 0.03, 0.86, 0.92, 0, out, C.white);
        for (const a of [a0 + 0.08, 2.95, 4.45, a1 - 0.08]) south.block(a - 0.08, a + 0.08, 0, 2.4, out - 0.16, out, C.white);
        for (const a of [2.95, 4.45]) {
            const run = Math.max(0.6, (-gy / 0.18) * 0.3);
            body.quad(south.at(a, 0.92, out), south.at(a, 0.86, out), south.at(a, gy + 0.8, out + run), south.at(a, gy + 0.86, out + run), C.white, f.N(a < pm ? -1 : 1, 0, 0));
            body.quad(south.at(a, 0.86, out), south.at(a, 0.92, out), south.at(a, gy + 0.86, out + run), south.at(a, gy + 0.8, out + run), C.white, f.N(a < pm ? 1 : -1, 0, 0));
            south.block(a - 0.05, a + 0.05, gy - 0.1, gy + 0.9, out + run - 0.1, out + run, C.white);
        }
        south.block(a0 - 0.15, a1 + 0.15, 2.4, 2.62, 0, out + 0.1, C.white);
        for (const [p, q] of [[a0 - 0.3, pm], [a1 + 0.3, pm]] as const) {
            body.quad(south.at(p, 2.6, 0), south.at(q, 3.5, 0), south.at(q, 3.5, out + 0.3), south.at(p, 2.6, out + 0.3), C.tile, f.N(p < q ? -0.5 : 0.5, 0, 1));
        }
        body.tri(south.at(a0, 2.62, out + 0.08), south.at(a1, 2.62, out + 0.08), south.at(pm, 3.44, out + 0.08), C.blue, south.n);
    }
    // the dormer: its front flush with the wall, its roof back into the main one
    {
        const { a, w, wall: top, ridge } = DORMER, k = (ridge - top) / w, d = (y: number) => -(y - EAVE - 0.15) / K;
        for (let x = -w; x < w - 0.01; x += 0.25) {
            const x1 = x + 0.25, y0 = ridge - Math.abs(x) * k, y1 = ridge - Math.abs(x1) * k;
            if (x + 0.125 > -0.75 && x1 - 0.125 < 0.75) { body.quad(south.at(a + x, EAVE), south.at(a + x1, EAVE), south.at(a + x1, 3.55), south.at(a + x, 3.55), C.blue, south.n); body.quad(south.at(a + x, 4.85), south.at(a + x1, 4.85), south.at(a + x1, y1), south.at(a + x, y0), C.blue, south.n); } else body.quad(south.at(a + x, EAVE), south.at(a + x1, EAVE), south.at(a + x1, y1), south.at(a + x, y0), C.blue, south.n);
            south.rect(a + x - 0.015, a + x + 0.015, EAVE, x + 0.125 > -0.8 && x < 0.8 ? 3.5 : y0, 0.015, C.blue);
        }
        south.window(a, 3.55, 1.5, 1.3, win);
        for (const s of [-1, 1]) {
            const e = a + s * w, o = a + s * (w + 0.35), yo = top - 0.35 * k + 0.12;
            south.block(e - 0.08, e + 0.08, EAVE, top, 0, 0.035, C.white);
            // the cheek, and the roof's plane with its white edge
            body.tri(south.at(e, EAVE), south.at(e, top), south.at(e, top, d(top)), C.blue, f.N(s, 0, 0));
            body.quad(south.at(a, ridge + 0.12, 0.4), south.at(o, yo, 0.4), south.at(o, yo, d(yo)), south.at(a, ridge + 0.12, d(ridge + 0.12)), C.tile, f.N(s * k, 0, 1));
            body.quad(south.at(a, ridge, 0.4), south.at(o, yo - 0.12, 0.4), south.at(o, yo - 0.12, 0), south.at(a, ridge, 0), C.white, [0, -1, 0]);
            body.quad(south.at(a, ridge + 0.14, 0.41), south.at(o, yo + 0.02, 0.41), south.at(o, yo - 0.2, 0.41), south.at(a, ridge - 0.08, 0.41), C.white, south.n);
            body.quad(south.at(o, yo, 0.4), south.at(o, yo - 0.15, 0.4), south.at(o, yo - 0.15, d(yo)), south.at(o, yo, d(yo)), C.white, f.N(s, 0, 0));
        }
    }

    // ---- the gables: two windows below, one above, a small diamond on each side -----------------------
    for (const w of [east, west]) {
        w.gable(0, w.len, EAVE, W, RIDGE - 0.1, C.blue);
        w.block(0, w.len, EAVE - 0.06, EAVE + 0.08, 0, 0.05, C.white);
        for (const a of [2.2, 6.2]) w.window(a, 0.75, 1.0, 1.4, win);
        w.window(W, 3.6, 1.1, 1.4, win);
        for (const a of [1.75, w.len - 1.75]) {
            const p = (da: number, dy: number, o: number) => w.at(a + da, 3.7 + dy, o);
            body.quad(p(-0.3, 0, 0.03), p(0, -0.36, 0.03), p(0.3, 0, 0.03), p(0, 0.36, 0.03), C.white, w.n);
            body.quad(p(-0.18, 0, 0.04), p(0, -0.22, 0.04), p(0.18, 0, 0.04), p(0, 0.22, 0.04), C.black, w.n);
        }
        for (const a of [1.4, 4.2, 7]) w.block(a - 0.35, a + 0.35, -0.6, -0.25, 0, 0.02, C.black);
    }

    // ---- the back ---------------------------------------------------------------------------------
    north.window(2.2, 0.75, 1.1, 1.4, win);
    for (const a of [2, 7.6]) wn.window(a, 0.75, 1.1, 1.2, win);
    ww.window(1.9, 0.75, 1, 1.2, win);
    we.door(1.9, g(we, 1.9) + 0.4, 0.95, 2.05, { colour: C.white, casing: C.white, glazed: 0.4, sash: C.white, crown: false });
    we.block(1.2, 2.6, LOW, g(we, 1.9) + 0.4, 0, 0.7, C.stone);
    {
        const { u0, u1, v0, v1 } = WING, y0 = 2.45, y1 = EAVE + 0.3;
        body.quad(f.P(u0 - 0.4, v0 - 0.4, y0), f.P(u1 + 0.4, v0 - 0.4, y0), f.P(u1 + 0.4, v1, y1), f.P(u0 - 0.4, v1, y1), C.tile, f.N(0, -0.2, 1));
        body.quad(f.P(u0 - 0.4, v0 - 0.4, y0 - 0.14), f.P(u1 + 0.4, v0 - 0.4, y0 - 0.14), f.P(u1 + 0.4, v1, y1 - 0.14), f.P(u0 - 0.4, v1, y1 - 0.14), C.white, [0, -1, 0]);
        body.quad(f.P(u0 - 0.4, v0 - 0.4, y0 - 0.18), f.P(u1 + 0.4, v0 - 0.4, y0 - 0.18), f.P(u1 + 0.4, v0 - 0.4, y0 + 0.02), f.P(u0 - 0.4, v0 - 0.4, y0 + 0.02), C.white, f.N(0, -1, 0));
        for (const [u, s] of [[u0 - 0.4, -1], [u1 + 0.4, 1]] as const) body.quad(f.P(u, v0 - 0.4, y0 - 0.18), f.P(u, v1, y1 - 0.18), f.P(u, v1, y1 + 0.02), f.P(u, v0 - 0.4, y0 + 0.02), C.white, f.N(s, 0, 0));
        for (const w of [we, ww]) { const [p, q] = w === we ? [2.3, 2.95] as const : [2.95, 2.3] as const; const lo = w === we ? [p + 0.65, q - 0.65] : [p - 0.65, q + 0.65]; body.quad(w.at(0, 2.3), w.at(w.len, 2.3), w.at(w.len, lo[1]), w.at(0, lo[0]), C.blue, w.n); }
    }

    gableRoof(body, mid(f), ROOF);
    frameBox(body, f, 0.6, 1.6, MV - 0.9, MV - 0.1, RIDGE - 1, RIDGE + 0.9, C.black);
    frameBox(body, f, 0.5, 1.7, MV - 1, MV, RIDGE + 0.9, RIDGE + 1, C.black);
    for (const a of [0.1, 14.3]) downpipe(south, a, -0.8, EAVE, C.black);

    for (const w of walls) w.done();
    const geo = body.geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Kyrkogatan 4';
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});

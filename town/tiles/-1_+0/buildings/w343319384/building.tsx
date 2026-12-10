// IKEA Fastigheter (OSM w343319384): a long, low, white rendered office in the bend of IKEAgatan,
// one storey under a dark, low-pitched roof with a red brick chimney, with a lean-to at its north
// end. See refs.md.
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, wallMaker, type GableRoofOptions, type GenBuilding, type Wall, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    white: new Color('#e9e7e0'),
    stone: new Color('#85878a'),
    frame: new Color('#2a2c2e'),
    roof: new Color('#34363a'),
    brick: new Color('#8a4632'),
    galv: new Color('#a9aeb2'),
    concrete: new Color('#b0ada5'),
};

// Frame: u runs south, v west. The ground rises from -2.7 in the north to the base in the south.
const LOW = -3.2, EAVE = 2.9, RIDGE = 4.7, W = 9, U0 = -19.5, U1 = 25.8;
/** the lean-to at the north end */
const L = { u0: -25.8, v0: 0.3, v1: 7.6, hi: 2.6, lo: 0.9 };
const ROOF: GableRoofOptions = { u0: U0, u1: U1, W, eave: EAVE + 0.2, ridge: RIDGE, over: 0.5, gableOver: [0.4, 0.4], thick: 0.2, colour: C.roof, under: C.white, fascia: C.frame };
const win: WindowOptions = { casing: C.frame, casingW: 0.05, sash: C.frame, sashes: 2, transom: null, crown: false, recess: 0.1 };

export function collider(gen: GenBuilding) {
    const m = new MeshBuilder(), f = LocalFrame.of(gen);
    frameBox(m, f, U0, U1, -W, W, LOW, EAVE + 0.2, C.white);
    gableRoof(m, f, ROOF);
    frameBox(m, f, L.u0, U0, L.v0, L.v1 - 1.5, LOW, L.lo, C.white);
    return m.trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const gen = ctx.props.gen, f = LocalFrame.of(gen), body = new MeshBuilder();
    const { walls, wall } = wallMaker(body, f);
    const g = (w: Wall, a: number) => { const [u, v] = w.uv(a, 0.6), [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - gen.base; };
    const face = (w: Wall, top: number) => {
        const n = Math.max(1, Math.round(w.len / 6));
        for (let i = 0; i < n; i++) {
            const a0 = (w.len * i) / n, a1 = (w.len * (i + 1)) / n, y = Math.max(g(w, a0 + 0.3), g(w, a1 - 0.3)) + 0.25;
            w.plain(a0, a1, LOW, y, C.stone);
            w.plain(a0, a1, y, top, C.white);
        }
    };
    const north = wall(U0, -W, -1, 0, 2 * W), south = wall(U1, W, 1, 0, 2 * W);
    const west = wall(U0, W, 0, 1, U1 - U0), east = wall(U1, -W, 0, -1, U1 - U0);
    for (const w of [north, south, west, east]) face(w, EAVE);
    for (const w of [north, south]) body.tri(w.at(0, EAVE), w.at(w.len, EAVE), w.at(W, RIDGE - 0.1), C.white, w.n);

    // the north gable: a row of small windows
    for (let i = 0; i < 5; i++) north.window(1.6 + i * 1.65, 0.3, 1.1, 1.25, win);
    // the long sides: windows in pairs; the one facing IKEAgatan has a door
    for (const w of [west, east]) for (let a = 2.2; a < w.len - 1.5; a += 2.9) {
        if (w === east && Math.abs(a - 32) < 1.6) continue;
        const y = Math.max(0.5, g(w, a) + 0.9);
        w.window(a, y, 1.7, 1.25, win);
    }
    const entrance = (w: Wall, a: number) => {
        const y = g(w, a) + 0.05;
        w.door(a, y, 1.6, 2.15, { colour: C.frame, casing: C.frame, casingW: 0.08, double: true, glazed: 0.8, sash: C.frame, crown: false });
        w.block(a - 1.5, a + 1.5, y + 2.4, y + 2.55, 0, 1.3, C.frame);
        w.block(a - 1.2, a + 1.2, y - 0.4, y, 0, 1.2, C.concrete);
    };
    entrance(east, 32);
    // places has the office's door in the south gable
    entrance(south, 8.07);
    for (const a of [2.6, 5.2, 11.2, 14.2]) south.window(a, 0.95, 1.6, 1.25, win);

    // the lean-to: its roof falls west
    {
        const { u0, v0, v1, hi, lo } = L, k = (hi - lo) / (v1 - v0);
        const n = wall(u0, v0, -1, 0, v1 - v0), e = wall(U0, v0, 0, -1, U0 - u0), w = wall(u0, v1, 0, 1, U0 - u0);
        n.plain(0, n.len, LOW, lo, C.white);
        body.tri(n.at(0, lo), n.at(n.len, lo), n.at(0, hi), C.white, n.n);
        e.plain(0, e.len, LOW, hi, C.white);
        w.plain(0, w.len, LOW, lo, C.white);
        e.window(3, -1.2, 1.2, 1.2, win);
        const P = (u: number, v: number, d: number) => f.P(u, v, hi + 0.22 - (v - v0) * k + d);
        const a0 = u0 - 0.35, b0 = v0 - 0.35, b1 = v1 + 0.4;
        body.quad(P(a0, b0, 0), P(U0, b0, 0), P(U0, b1, 0), P(a0, b1, 0), C.roof, f.N(0, k, 1));
        body.quad(P(a0, b0, -0.22), P(U0, b0, -0.22), P(U0, b1, -0.22), P(a0, b1, -0.22), C.white, [0, -1, 0]);
        body.quad(P(a0, b0, -0.22), P(a0, b1, -0.22), P(a0, b1, 0.02), P(a0, b0, 0.02), C.frame, f.N(-1, 0, 0));
        for (const [b, s] of [[b0, -1], [b1, 1]] as const) body.quad(P(a0, b, -0.22), P(U0, b, -0.22), P(U0, b, 0.02), P(a0, b, 0.02), C.frame, f.N(0, s, 0));
    }

    gableRoof(body, f, ROOF);
    frameBox(body, f, -4.6, -3.2, -0.9, 0.9, RIDGE - 0.6, RIDGE + 1.1, C.brick);
    frameBox(body, f, -4.7, -3.1, -1, 1, RIDGE + 1.1, RIDGE + 1.2, C.frame);
    for (const [u, v] of [[6, 2], [15, -2.5], [20, 3]] as const) frameBox(body, f, u - 0.4, u + 0.4, v - 0.4, v + 0.4, RIDGE - 1, RIDGE + 0.5, C.frame);
    for (const w of [west, east]) for (const a of [0.3, w.len / 2 + 0.05, w.len - 0.3]) w.block(a - 0.05, a + 0.05, g(w, a), EAVE, 0, 0.1, C.galv);

    for (const w of walls) w.done();
    const geo = body.geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'IKEA Fastigheter';
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});

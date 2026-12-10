// The white house on Västergatan between IKEA1 and the museum's square (OSM w1425978422): smooth
// white render, small dark windows, a hipped roof of red-brown tiles. See refs.md.
import { component } from 'sigx';
import { Color, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, downpipe, frameBox, hipRoof, wallMaker, type GenBuilding, type Wall, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    white: new Color('#ebebe6'),
    stone: new Color('#8a8a88'),
    frame: new Color('#3a3f45'),
    tile: new Color('#7d4a3a'),
    brick: new Color('#8a4a38'),
    steel: new Color('#c9cccd'),
};

// Frame: u runs east, v south; Västergatan is in the north. Heights above the base.
const U = 9.3, V = 4.15, LOW = -1.8, EAVE = 7.4, RIDGE = 9.6;
const ROOF = { u0: -U, u1: U, W: V, eave: EAVE + 0.15, ridge: RIDGE, over: 0.45, thick: 0.16, colour: C.tile, under: C.white, fascia: C.white };
const win: WindowOptions = { casing: C.frame, casingW: 0.06, sash: C.frame, sashes: 2, transom: null, crown: false, recess: 0.1 };

export function collider(gen: GenBuilding) {
    const m = new MeshBuilder(), f = LocalFrame.of(gen);
    frameBox(m, f, -U, U, -V, V, LOW, EAVE, C.white);
    hipRoof(m, f, ROOF);
    return m.trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const gen = ctx.props.gen, f = LocalFrame.of(gen), body = new MeshBuilder();
    const { walls, wall } = wallMaker(body, f);
    const g = (w: Wall, a: number) => { const [u, v] = w.uv(a, 0.6), [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - gen.base; };
    const north = wall(U, -V, 0, -1, 2 * U), south = wall(-U, V, 0, 1, 2 * U), east = wall(U, V, 1, 0, 2 * V), west = wall(-U, -V, -1, 0, 2 * V);
    for (const w of walls) {
        w.plain(0, w.len, LOW, 0.1, C.stone);
        w.plain(0, w.len, 0.1, EAVE, C.white);
    }
    // three storeys: small windows at the ground, larger above; stairwell and door in the middle
    for (const w of [north, south]) {
        for (const a of [2, 5.6, 13, 16.6]) {
            w.window(a, 0.75, 1.1, 0.8, win);
            w.window(a, 2.7, 1.4, 1.3, win);
            w.window(a, 5.2, 1.4, 1.3, win);
        }
        for (const y of [3.4, 5.9]) w.window(9.3, y, 0.9, 1.2, { ...win, sashes: 1 });
        for (const a of [0.15, w.len - 0.15]) downpipe(w, a, g(w, a), EAVE, C.steel);
    }
    for (const w of [east, west]) for (const y of [2.7, 5.2]) w.window(V, y, 1.2, 1.3, win);
    {
        const y = g(north, 9.3) + 0.05;
        north.door(9.3, y, 1.1, 2.1, { colour: C.frame, casing: C.frame, glazed: 0.55, sash: C.frame, crown: false });
        north.block(8.3, 10.3, y + 2.35, y + 2.47, 0, 0.9, C.frame);
        north.block(8.5, 10.1, y - 0.4, y, 0, 0.7, C.stone);
    }
    hipRoof(body, f, ROOF);
    frameBox(body, f, 2, 2.9, -0.5, 0.4, RIDGE - 0.9, RIDGE + 0.8, C.brick);

    for (const w of walls) w.done();
    const geo = body.geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Västergatan, the white house';
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});

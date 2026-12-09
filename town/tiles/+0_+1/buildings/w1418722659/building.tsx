// The low dark-grey annex behind Hantverksgatan 11 (OSM w1418722659): one storey of dark render
// with a blank wall to the garden on the north, a flat roof with air-handling units on it.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { flatRoof, footprintUV, ringWalls } from '../../../+0_+0/kit.ts';

const C = { wall: new Color('#4b4d50'), plinth: new Color('#3c3e40'), roof: new Color('#55585b'), fascia: new Color('#3f4144'), unit: new Color('#b9bcbe'), door: new Color('#2f3133') };

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ring = footprintUV(g as never);
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const hs = ring.map(([u, v]) => ground(u, v));
    const y0 = Math.max(...hs) + 0.02, low = Math.min(...hs) - 0.3, top = y0 + 3.5;
    const walls = ringWalls(body, f, ring);
    for (const w of walls) { w.plain(0, w.len, low, y0 + 0.2, C.plinth); w.plain(0, w.len, y0 + 0.2, top, C.wall); }
    // a plain door to the yard on the west side (frame v points west)
    const west = walls.reduce((b, w) => (w.nv > b.nv ? w : b));
    west.door(west.len * 0.5, y0 + 0.05, 1.0, 2.1, { colour: C.door, casing: C.fascia, glazed: 0, sash: C.door, crown: false });
    flatRoof(body, f, ring, top, 0.1, 0.15, C.roof, C.wall, C.fascia);
    // air-handling units on the roof (frame u south, v west)
    frameBox(body, f, -6.5, -2.5, -3.5, -1.0, top, top + 1.3, C.unit);
    frameBox(body, f, 1.0, 3.0, -4.5, -3.0, top, top + 0.9, C.unit);
    frameBox(body, f, -2.2, -1.6, -2.4, -1.8, top, top + 1.8, C.unit);
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Hantverksgatan 11 annex';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

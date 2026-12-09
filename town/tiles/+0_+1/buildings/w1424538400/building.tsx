// The white workshop hall south of the heating plant (OSM w1424538400), seen from the car park at
// Eriksgatan 19 across the railway: white walls under a low dark gable roof whose ridge runs
// east-west, a large grey sectional door with a small canopy in the east gable, and a band of
// small windows. See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { footprintUV, outbuilding, windowWithSill } from '../../../+0_+0/kit.ts';

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ring = footprintUV(g as never);
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const hs = ring.map(([u, v]) => ground(u, v));
    const y0 = Math.max(...hs) + 0.05, low = Math.min(...hs) - 0.3;
    const white = new Color('#ecebe6'), trim = new Color('#d9d8d2'), grey = new Color('#9a9ea2');
    const { walls } = outbuilding(body, f, ring, y0, low, { eave: 5.0, pitch: 0.2, wall: white, trim, roof: new Color('#3d4043'), plinth: new Color('#85827c') });
    const facing = (dx: number, dz: number) => walls.reduce((b, w) => (w.n[0] * dx + w.n[2] * dz > b.n[0] * dx + b.n[2] * dz ? w : b));
    const win = { casing: trim, sash: new Color('#2f3335'), casingW: 0.05, transom: null, sashes: 2, crown: false, recess: 0.08 };
    // the east gable: the big door with its canopy, small windows beside it
    const e = facing(1, 0);
    const da = e.len * 0.35;
    e.door(da, y0 + 0.15, 4.2, 4.0, { colour: grey, casing: trim, glazed: 0, sash: grey, crown: false });
    for (let k = 1; k < 6; k++) e.block(da - 2.1, da + 2.1, y0 + 0.15 + k * 0.66, y0 + 0.17 + k * 0.66, 0, 0.02, new Color('#868a8e'));
    e.block(da - 2.6, da + 2.6, y0 + 4.35, y0 + 4.5, 0, 1.2, new Color('#3d4043'));
    for (const a of [e.len * 0.62, e.len * 0.75, e.len * 0.88]) windowWithSill(e, a, y0 + 2.6, 1.4, 0.8, win, trim);
    // the long sides: a band of small windows
    for (const w of [facing(0, 1), facing(0, -1)]) {
        for (let a = 3; a < w.len - 2; a += 4) windowWithSill(w, a, y0 + 2.8, 1.4, 0.8, win, trim);
    }
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Workshop hall by the heating plant';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

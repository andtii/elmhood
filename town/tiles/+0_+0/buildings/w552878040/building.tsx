// The small cottage in the yard of Köpmangatan 4 (OSM w552878040): grey-green boards with white trim, a red tile roof, a door and two windows.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { footprintUV, outbuilding, windowWithSill } from '../../kit.ts';

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ring = footprintUV(g as never);
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const hs = ring.map(([u, v]) => ground(u, v));
    const y0 = Math.max(...hs) + 0.05, low = Math.min(...hs) - 0.3;
    const trim = new Color('#f1f0ec');
    const { walls } = outbuilding(body, f, ring, y0, low, { eave: 2.6, pitch: 0.8, wall: new Color('#8a948f'), trim, roof: new Color('#a44d37'), plinth: new Color('#85827c'), boards: true, hip: false });
    // the wall facing a world direction (x east, z south)
    const facing = (dx: number, dz: number) => walls.reduce((b, w) => (w.n[0] * dx + w.n[2] * dz > b.n[0] * dx + b.n[2] * dz ? w : b));
    {
        const d = facing(1, 0);
        d.door(d.len * 0.3, y0 + 0.15, 0.9, 2.0, { colour: new Color('#55705c'), casing: trim, glazed: 0.4, sash: trim, crown: true });
        windowWithSill(d, d.len * 0.7, y0 + 0.9, 0.9, 1.1, { casing: trim, sash: trim, casingW: 0.08, transom: null, sashes: 2, crown: false, recess: 0.08 }, trim);
        const b = facing(-1, 0);
        windowWithSill(b, b.len / 2, y0 + 0.9, 0.9, 1.1, { casing: trim, sash: trim, casingW: 0.08, transom: null, sashes: 2, crown: false, recess: 0.08 }, trim);
    }
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Köpmangatan 4, yard cottage';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

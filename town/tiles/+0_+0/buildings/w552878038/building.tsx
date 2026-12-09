// The white board garage in the yard on the west side of Eriksgatan (OSM w552878038): standing white boards, a low grey roof, a wide door to the east.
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
    const trim = new Color('#f4f3ef');
    const { walls } = outbuilding(body, f, ring, y0, low, { eave: 2.5, pitch: 0.3, wall: new Color('#e8e6df'), trim, roof: new Color('#6b6e72'), plinth: new Color('#85827c'), boards: true, hip: false });
    // the wall facing a world direction (x east, z south)
    const facing = (dx: number, dz: number) => walls.reduce((b, w) => (w.n[0] * dx + w.n[2] * dz > b.n[0] * dx + b.n[2] * dz ? w : b));
    {
        const d = facing(1, 0);
        d.door(d.len / 2, y0 + 0.15, Math.min(2.6, d.len - 0.8), 2.1, { colour: new Color('#dedcd4'), casing: trim, glazed: 0, sash: trim, crown: false });
    }
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Eriksgatan, white garage';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

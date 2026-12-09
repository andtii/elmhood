// The small utility house at the north end of the station building (OSM w1410007226): red render with cream corner pilasters, a low dark hipped roof and two green doors to the east.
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
    const trim = new Color('#e6d7b4');
    const { walls } = outbuilding(body, f, ring, y0, low, { eave: 3.0, pitch: 0.45, wall: new Color('#b5533b'), trim, roof: new Color('#3e4144'), plinth: new Color('#85827c'), boards: false, hip: true });
    // the wall facing a world direction (x east, z south)
    const facing = (dx: number, dz: number) => walls.reduce((b, w) => (w.n[0] * dx + w.n[2] * dz > b.n[0] * dx + b.n[2] * dz ? w : b));
    {
        const d = facing(1, 0);
        for (const t of [0.3, 0.75]) d.door(d.len * t, y0 + 0.15, 1.0, 2.2, { colour: new Color('#2f4f3a'), casing: trim, glazed: 0, sash: trim, crown: false });
        d.block(0, d.len, y0 + 2.75, y0 + 3.0, 0, 0.06, trim);
    }
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Station, utility house';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

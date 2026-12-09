// A red wooden shed in the yard behind Hantverksgatan (OSM w1409627122): falu red boards, white trim, a black roof and a board door.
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
    const { walls } = outbuilding(body, f, ring, y0, low, { eave: 2.5, pitch: 0.6, wall: new Color('#8e3a2c'), trim, roof: new Color('#2e2f31'), plinth: new Color('#85827c'), boards: true, hip: false });
    // the wall facing a world direction (x east, z south)
    const facing = (dx: number, dz: number) => walls.reduce((b, w) => (w.n[0] * dx + w.n[2] * dz > b.n[0] * dx + b.n[2] * dz ? w : b));
    {
        const d = facing(0, 1);
        d.door(d.len / 2, y0 + 0.15, 1.1, 2.0, { colour: new Color('#7d3226'), casing: trim, glazed: 0, sash: trim, crown: false });
    }
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Hantverksgatan, yard shed';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

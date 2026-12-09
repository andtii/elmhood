// The small red shed on the lawn by the bus terminal's south end (OSM w1419704763), as on Street
// View (June 2011, from the terminal): red timber boards, white corner boards and trim, a red
// tiled gable roof with its ridge east-west (the long side faces the terminal), a door at the east end.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, gableRoof } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { footprintUV, ringWalls } from '../../../+0_+0/kit.ts';

const C = { red: new Color('#8d2b21'), white: new Color('#efede6'), roof: new Color('#9a4a35'), plinth: new Color('#7d7a74'), door: new Color('#7a2620') };
const EAVE = 2.3, PITCH = 0.6;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ring = footprintUV(g as never);
    const us = ring.map((p) => p[0]), vs = ring.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    // ridge along v (east-west here): half width across it is half the u extent
    const W = (u1 - u0) / 2, ridge = EAVE + W * PITCH;
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.2;
    const walls = ringWalls(body, f, ring);
    for (const w of walls) {
        w.plain(0, w.len, low, 0.15, C.plinth);
        w.boards(0, w.len, 0.15, EAVE, C.red, 0.4);
        for (const a of [0.06, w.len - 0.06]) w.block(a - 0.06, a + 0.06, 0.15, EAVE, 0, 0.03, C.white);
    }
    // gable ends are the walls across v (normal along v)
    const gables = walls.filter((w) => Math.abs(w.nv) > 0.7);
    for (const w of gables) {
        w.boards(0, w.len, EAVE, ridge, C.red, 0.7);
        body.tri(w.at(0, EAVE, 0.003), w.at(w.len, EAVE, 0.003), w.at(w.len / 2, ridge, 0.003), C.red, w.n);
    }
    const east = walls.reduce((b, w) => (w.n[0] > b.n[0] ? w : b));
    east.door(east.len / 2, 0.15, 0.9, 1.95, { colour: C.door, casing: C.white, casingW: 0.08 });
    gableRoof(body, f.sub((u0 + u1) / 2, 0, Math.PI / 2), { u0: v0, u1: v1, W, eave: EAVE, ridge, over: 0.3, gableOver: [0.25, 0.25], thick: 0.12, colour: C.roof, under: C.white, fascia: C.white });
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

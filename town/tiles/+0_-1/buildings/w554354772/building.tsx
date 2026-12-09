// Röde Stugan, 9 Knutsgatan (OSM w554354772), as on Street View (Knutsgatan, May 2026; the bus
// terminal, June 2011):
//   - a red (falu red) timber house of one and a half storeys, the long side to Knutsgatan (east),
//     white corner boards, window casings and eaves;
//   - a steep brown tiled gable roof, ridge north-south, two chimneys;
//   - a cross gable in the middle of the street side, a half-round window high in its gable, a
//     window below it, and the white glazed front door under it with two steps;
//   - two-sash white windows along the ground floor, attic windows in the gable ends.
// The generated footprint and floor level stay (the physics collider is the generated block).
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type DoorOptions, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { footprintUV, ringWalls, steps, wallFan, windowWithSill } from '../../../+0_+0/kit.ts';

const C = {
    red: new Color('#8a2a20'), white: new Color('#f1efe8'), plinth: new Color('#7d7a74'),
    roof: new Color('#6a4535'), chimney: new Color('#7f3a2c'), glass: new Color('#2c3a44'), step: new Color('#9a968f'),
};
const EAVE = 4.3, PITCH = 0.78;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ring = footprintUV(g as never);
    const us = ring.map((p) => p[0]), vs = ring.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    const W = (v1 - v0) / 2, vc = (v0 + v1) / 2, uc = (u0 + u1) / 2;
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const e = EAVE, ridge = e + W * PITCH;
    const walls = ringWalls(body, f, ring);
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.09, transom: null, sashes: 2, crown: false, recess: 0.1 };
    for (const w of walls) {
        w.plain(0, w.len, low, 0.4, C.plinth);
        w.boards(0, w.len, 0.4, e, C.red, 0.3);
        // white corner boards
        for (const a of [0.08, w.len - 0.08]) w.block(a - 0.08, a + 0.08, 0.4, e, 0, 0.04, C.white);
    }
    // the walls by their world facing
    const facing = (dx: number, dz: number) => walls.reduce((b, w) => (w.n[0] * dx + w.n[2] * dz > b.n[0] * dx + b.n[2] * dz ? w : b));
    const east = facing(1, 0), west = facing(-1, 0), north = facing(0, -1), south = facing(0, 1);
    const aOf = (w: typeof east, u: number) => (w.tu !== 0 ? (u - w.ou) / w.tu : w.len / 2);

    // ---- street side (east): cross gable over the door, windows either side ----
    const ac = aOf(east, uc), CW = 2.3, cRidge = e + CW * 1.05;
    east.boards(ac - CW, ac + CW, e, cRidge, C.red, 0.6);
    body.tri(east.at(ac - CW, e, 0.003), east.at(ac + CW, e, 0.003), east.at(ac, cRidge, 0.003), C.red, east.n);
    wallFan(east, ac, cRidge - 1.25, 0.42, 0, Math.PI, 0.05, C.white);
    wallFan(east, ac, cRidge - 1.25, 0.32, 0, Math.PI, 0.07, C.glass);
    windowWithSill(east, ac, 3.2, 1.3, 1.1, { ...win, sashes: 3 }, C.white);
    const door: DoorOptions = { colour: C.white, casing: C.white, casingW: 0.1, glazed: 0.45, sash: C.white };
    east.door(ac, 0.4, 1.1, 2.15, door);
    steps(east, ac - 0.9, ac + 0.9, Math.max(low, ground(uc, v0) - 0.0), 0.4, C.step);
    for (const s of [-1, 1]) for (const k of [2.7, 5.3, 8.0]) {
        const a = ac + s * k;
        if (a < 0.8 || a > east.len - 0.8) continue;
        windowWithSill(east, a, 0.95, 1.0, 1.35, win, C.white);
    }
    // the cross gable's own roof, ridge running out from the main roof to the street
    const fx = f.sub(uc, v0, Math.PI / 2);
    gableRoof(body, fx, { u0: -0.05, u1: W * 0.9, W: CW, eave: e, ridge: cRidge, over: 0.3, gableOver: [0.3, 0], thick: 0.14, colour: C.roof, under: C.white, fascia: C.white });

    // ---- back (west): ground-floor windows ----
    for (const k of [0.15, 0.32, 0.5, 0.68, 0.85]) windowWithSill(west, west.len * k, 0.95, 1.0, 1.35, win, C.white);

    // ---- gable ends: red boarded triangles, windows on both floors ----
    for (const w of [north, south]) {
        w.boards(0, w.len, e, ridge, C.red, 0.8);
        body.tri(w.at(0, e, 0.003), w.at(w.len, e, 0.003), w.at(w.len / 2, ridge, 0.003), C.red, w.n);
        for (const k of [0.27, 0.73]) windowWithSill(w, w.len * k, 0.95, 1.0, 1.35, win, C.white);
        for (const k of [0.36, 0.64]) windowWithSill(w, w.len * k, 4.7, 0.8, 1.1, win, C.white);
        windowWithSill(w, w.len / 2, ridge - 2.0, 0.5, 0.6, { ...win, sashes: 1 }, C.white);
    }

    // ---- the roof ----
    gableRoof(body, f.sub(0, vc, 0), { u0, u1, W, eave: e, ridge, over: 0.45, gableOver: [0.35, 0.35], thick: 0.16, colour: C.roof, under: C.white, fascia: C.white });
    for (const cu of [u0 + (u1 - u0) * 0.3, u0 + (u1 - u0) * 0.68]) frameBox(body, f, cu - 0.35, cu + 0.35, vc - 0.35, vc + 0.35, ridge - 1.0, ridge + 0.9, C.chimney);

    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Röde Stugan';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

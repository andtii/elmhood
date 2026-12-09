// The white yard house between Le Cèdre and Eriksgatan 4 (OSM w1423865413), seen from Eriksgatan
// across Le Cèdre's courtyard.
//   - Two storeys of white render under a low pitched dark roof, with a brick chimney.
//   - A tall green-grey timber lattice screen stands against the blank west wall to the courtyard.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { footprintUV, latticeRail, ringWalls, windowWithSill } from '../../kit.ts';

const C = {
    render: new Color('#efede6'),
    plinth: new Color('#8a867f'),
    roof: new Color('#3c3e41'),
    lattice: new Color('#56625a'),
    frame: new Color('#f7f7f4'),
    chimney: new Color('#9a4b3a'),
};

// frame: u runs south, v west; Le Cèdre's courtyard opens to the west side (v = VW)
const UN = -4.88, US = 4.89, VE = -4.02, VW = 4.03, EAVE = 6.4;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const ring = footprintUV(g as never);
    const z0 = ground(UN - 1.5, 0) + 0.05, y = (h: number) => z0 + h;
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const e = y(EAVE), ridge = e + ((VW - VE) / 2) * 0.35;
    const win: WindowOptions = { casing: C.frame, sash: C.frame, casingW: 0.07, transom: null, sashes: 2, crown: false, recess: 0.12 };
    for (const w of walls) {
        w.plain(0, w.len, low, y(0.3), C.plinth);
        w.plain(0, w.len, y(0.3), e, C.render);
    }
    const side = (nu: number, nv: number) => walls.find((w) => Math.abs(w.nu - nu) < 0.1 && Math.abs(w.nv - nv) < 0.1)!;
    const north = side(-1, 0), south = side(1, 0), east = side(0, -1), west = side(0, 1);

    // ---- the west wall to the courtyard: blank render behind the tall lattice screen ----
    latticeRail(body, west, west.len / 2, y(0.3), west.len - 1.0, 3.8, C.lattice, 0.12);
    // ---- the gable ends (north and south) and the yard side ----
    for (const w of [north, south]) {
        body.tri(w.at(0, e, 0.002), w.at(w.len, e, 0.002), w.at(w.len / 2, ridge, 0.002), C.render, w.n);
        for (const a of [w.len * 0.3, w.len * 0.7]) { windowWithSill(w, a, y(1.0), 1.0, 1.3, win, C.frame); windowWithSill(w, a, y(4.0), 1.0, 1.3, win, C.frame); }
    }
    for (const a of [east.len * 0.25, east.len * 0.5, east.len * 0.75]) { windowWithSill(east, a, y(1.0), 1.0, 1.3, win, C.frame); windowWithSill(east, a, y(4.0), 1.0, 1.3, win, C.frame); }

    // ---- the roof: low pitch, ridge running north-south ----
    const W = (VW - VE) / 2;
    gableRoof(body, f.sub((UN + US) / 2, (VE + VW) / 2, 0), { u0: UN, u1: US, W, eave: e, ridge, over: 0.3, gableOver: [0.25, 0.25], thick: 0.15, colour: C.roof, under: C.render, fascia: C.roof });
    frameBox(body, f, UN + 0.8, UN + 1.4, -0.3, 0.3, ridge - 0.8, ridge + 1.0, C.chimney);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Eriksgatan, white yard house';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

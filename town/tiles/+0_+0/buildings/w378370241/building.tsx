// Eriksgatan 1 (OSM w378370241): a single-storey yellow brick office on the west side of Eriksgatan.
//   - The building: white two-pane windows with small steel hoods, a flat roof with a thin dark eave
//     and a rooftop housing.
//   - The front, south to north: the windows, the entrance recessed in a deep porch up steps with a
//     railing, and two big shop windows under blue awnings.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import {
    LocalFrame, MeshBuilder, awning, createBuildingMaterial, downpipe, flatRoof, footprintUV, frameBox, ringWalls, steps, windowWithSill,
    type WindowOptions,
} from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    brick: new Color('#cba366'),
    plinth: new Color('#97948e'),
    white: new Color('#f1f0ec'),
    blue: new Color('#25409a'),
    frame: new Color('#2b2d2f'),
    roof: new Color('#3e4144'),
    steel: new Color('#8d9196'),
    porch: new Color('#a88a58'),
};

// frame: u runs south, v west; Eriksgatan is the east side (v = VE)
const VE = -5.13, PL = 0.45, TOP = 3.9;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VE - 1.5) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const top = y(TOP);
    for (const w of walls) {
        w.plain(0, w.len, low, y(PL), C.plinth);
        w.plain(0, w.len, y(PL), top, C.brick);
    }
    const front = walls.find((w) => Math.abs(w.nv + 1) < 0.01)!;            // a runs north along the front
    const win = (sashes: number, sash = C.white): WindowOptions => ({ casing: C.white, sash, casingW: 0.07, transom: null, sashes, crown: false, recess: 0.14 });
    const hooded = (w: typeof front, a: number, wd: number) => {
        windowWithSill(w, a, y(PL + 0.75), wd, 1.3, win(2), C.white);
        w.block(a - wd / 2 - 0.1, a + wd / 2 + 0.1, y(PL + 2.15), y(PL + 2.2), 0, 0.22, C.steel);
    };

    // ---- the windows at the south end ----
    for (const a of [1.6, 4.3, 7.0, 10.6]) hooded(front, a, 1.7);
    // ---- the porch: a deep recess with the door at the back, steps and a railing ----
    {
        const p0 = 12.2, p1 = 14.4, D = 1.6;
        front.holes.push([p0, p1, y(PL - 0.15), y(PL + 2.6)]);
        front.block(p0, p1, low + 0.3, y(PL - 0.15), -D, 0, C.plinth);                // the porch floor
        // the porch walls and the door inside it
        front.block(p0, p0 + 0.05, y(PL - 0.15), y(PL + 2.6), -D, 0, C.porch);
        front.block(p1 - 0.05, p1, y(PL - 0.15), y(PL + 2.6), -D, 0, C.porch);
        front.block(p0, p1, y(PL + 2.55), y(PL + 2.6), -D, 0, C.porch);
        front.rect(p0, p1, y(PL - 0.15), y(PL + 2.6), -D - 0.01, C.porch);             // round the door one saw out through the house
        front.block(p0 + 0.4, p1 - 0.4, y(PL), y(PL + 2.2), -D - 0.01, -D + 0.02, C.frame);
        front.block(p0 + 0.5, p1 - 0.5, y(PL + 0.1), y(PL + 2.1), -D + 0.02, -D + 0.03, new Color('#4a5560'));
        steps(front, p0 - 0.1, p1 + 0.1, ground(...front.uv((p0 + p1) / 2, 1)), y(PL - 0.15), C.plinth, 0.3);
        for (let k = 0; k < 2; k++) front.block(p1 + 0.25 + k * 0.01, p1 + 0.28 + k * 0.01, y(PL - 0.15), y(PL + 0.8), 0.1, 1.1, C.frame);
    }
    // ---- the shop windows under blue awnings ----
    for (const a of [17.6, 22.6]) {
        front.window(a, y(PL + 0.55), 2.8, 1.65, { ...win(1, C.frame), casingW: 0.1 });
        awning(body, front, a, 3.3, y(PL + 2.75), C.blue, 1.1, 0.5, 0.18);
    }

    // ---- the ends and the back ----
    for (const w of walls) {
        if (w === front) continue;
        for (let a = 1.6; a < w.len - 1; a += 2.8) hooded(w, a, 1.4);
    }
    downpipe(front, 0.2, low + 0.3, top, C.roof);
    downpipe(front, front.len - 0.2, low + 0.3, top, C.roof);

    // ---- the flat roof, its eave and the rooftop housing ----
    flatRoof(body, f, ring, top, 0.3, 0.2, C.roof, C.white, C.roof);
    const [hu, hv] = front.uv(15.5, -3.0);
    frameBox(body, f, hu - 1.0, hu + 1.0, hv - 0.8, hv + 0.8, top + 0.2, top + 1.2, C.frame);
    frameBox(body, f, hu - 2.6, hu - 2.0, hv - 0.3, hv + 0.3, top + 0.2, top + 0.9, C.steel);

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Eriksgatan 1';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

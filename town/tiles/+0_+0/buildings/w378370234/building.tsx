// Drottninggatan 2 (OSM w378370234): a two-storey ochre brick office block on the corner of
// Drottninggatan and Södra Torggatan, opposite the station.
//   - The building: a grey plinth with basement windows, white three-pane windows, blue awnings over
//     the ground floor, a flat roof with a low railing round its edge, and downpipes.
//   - Drottninggatan: the entrance bay, clad in dark brown boards above a flat canopy, with a
//     recessed door, a ramp with railings, and a small blue sign.
//   - Södra Torggatan: the blue "LUMINOR REVISION" panel.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { Signs, TileWall, awning, downpipe, flatRoof, footprintUV, latticeRail, ringWalls, steps, windowWithSill } from '../../kit.ts';

const C = {
    brick: new Color('#a87f4a'),
    plinth: new Color('#8f8c86'),
    white: new Color('#f1f0ec'),
    blue: new Color('#25409a'),
    wood: new Color('#4a3428'),
    frame: new Color('#2b2d2f'),
    roof: new Color('#4b4e52'),
    rail: new Color('#3a3d40'),
    glass: new Color('#5d6870'),
};

// frame: u runs south, v west; Drottninggatan is the west side (v = VW), Södra Torggatan the south (u = US)
const VW = 12.15, US = 15.99;
const PL = 1.0, F = 3.0, TOP = PL + 2 * F + 0.5;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VW + 1.5) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const top = y(TOP);
    for (const w of walls) {
        w.plain(0, w.len, low, y(PL - 0.05), C.plinth);
        w.plain(0, w.len, y(PL - 0.05), top, C.brick);
        w.block(0, w.len, top - 0.12, top + 0.05, 0, 0.06, C.roof);              // the roof edge flashing
    }
    const wallAt = (u: number, v: number) => walls.reduce((b, w) => {
        const d = (w2: TileWall) => { const a = (u - w2.ou) * w2.tu + (v - w2.ov) * w2.tv, o = (u - w2.ou) * w2.nu + (v - w2.ov) * w2.nv; return Math.abs(o) + Math.max(0, -a, a - w2.len); };
        return d(w) < d(b) ? w : b;
    }, walls[0]);
    const west = wallAt(0, VW), south = wallAt(US, 0);
    const along = (w: TileWall, u: number, v: number) => (u - w.ou) * w.tu + (v - w.ov) * w.tv;
    const win = (sashes: number): WindowOptions => ({ casing: C.white, sash: C.white, casingW: 0.08, transom: null, sashes, crown: false, recess: 0.14 });
    const row = (w: TileWall, a: number, wd = 1.5, aw = true) => {
        windowWithSill(w, a, y(PL + 0.75), wd, 1.4, win(3), C.white);
        windowWithSill(w, a, y(PL + F + 0.75), wd, 1.4, win(3), C.white);
        w.window(a, y(0.3), wd - 0.3, 0.45, { ...win(1), casingW: 0.05 });
        if (aw) awning(body, w, a, wd + 0.3, y(PL + 2.45), C.blue, 0.9, 0.55, 0.15);
    };

    const shown = new Group();
    const made: { dispose(): void }[] = [];
    ctx.onUnmounted(() => { for (const d of made) d.dispose(); });
    // built a part a frame (world/steps.ts): it is a lot for one
    void inParts(ctx, shown, (function* () {
        // ---- Drottninggatan: windows either side of the entrance bay ----
        const ea = along(west, -1.0, VW);                                           // the entrance bay's centre
        for (const d of [-12.2, -9.4, -6.6, -3.8, 3.8, 6.6, 9.4, 12.2]) {
            const a = ea + d;
            if (a < 1 || a > west.len - 1) continue;
            row(west, a, 1.45, d > 0);
        }
        {
            const bw = 3.0;
            // the cladding: its own wall standing 0.18 m proud, so the window cuts through it
            for (const e of [ea - bw / 2, ea + bw / 2 - 0.04]) west.block(e, e + 0.04, y(PL + 2.6), top - 0.15, 0, 0.18, C.wood);
            west.block(ea - bw / 2, ea + bw / 2, top - 0.19, top - 0.15, 0, 0.18, C.wood);
            const wf = new TileWall(body, f, ...west.uv(ea - bw / 2, 0.18), west.tu, west.tv, west.nu, west.nv, bw);
            wf.boards(0, bw, y(PL + 2.6), top - 0.15, C.wood, 0.6);
            wf.window(bw / 2, y(PL + F + 0.7), 1.4, 1.4, win(2));
            wf.done();
            west.block(ea - 1.8, ea + 1.8, y(PL + 2.45), y(PL + 2.65), 0, 1.4, C.frame);   // the flat canopy
            west.door(ea, y(PL - 0.6), 1.5, 2.4, { colour: C.blue.clone().multiplyScalar(0.8), casing: C.plinth, glazed: 0.7, sash: C.frame, crown: false });
            west.block(ea - 1.6, ea - 0.8, y(PL + 0.2), y(PL + 1.6), 0, 0.03, C.plinth);
            steps(west, ea - 0.9, ea + 0.9, ground(-1, VW + 1.2), y(PL - 0.62), C.plinth, 0.3);
            signs.add([west.at(ea + 0.95, y(PL + 2.75), 1.42), west.at(ea + 1.75, y(PL + 2.75), 1.42)], 0.35, { bg: '#25409a', fg: '#ffffff', weight: '700', lines: [{ text: '✦' }] });
            // the ramp along the wall to the left of the bay, with its railing
            const ra0 = ea - 9.5, ra1 = ea - 1.9;
            west.block(ra0, ra1, low + 0.3, y(PL - 0.62), 0, 1.5, C.plinth);
            latticeRail(body, west, (ra0 + ra1) / 2, y(PL - 0.62), ra1 - ra0, 0.9, C.rail, 1.5);
        }

        yield;
        // ---- Södra Torggatan: windows with awnings, the Luminor panel ----
        for (let a = 1.6; a < south.len - 1; a += 2.75) row(south, a, 1.5, true);
        {
            const a0 = 0.6, a1 = 6.4;
            south.block(a0, a1, y(PL + 2.75), y(PL + 3.75), 0, 0.06, C.blue);
            signs.add([south.at(a0 + 0.2, y(PL + 2.95), 0.07), south.at(a1 - 0.2, y(PL + 2.95), 0.07)], 0.6, { bg: null, fg: '#ffffff', font: '"Gill Sans", "Trebuchet MS", sans-serif', weight: '500', spacing: 0.04, lines: [{ text: '✧ LUMINOR REVISION' }] });
        }
        // the north and east sides, and the chamfered corner
        for (const w of walls) {
            if (w === west || w === south) continue;
            if (w.len < 3) { w.window(w.len / 2, y(PL + 0.75), Math.min(1.0, w.len - 0.6), 1.4, win(1)); continue; }
            for (let a = 1.6; a < w.len - 1; a += 2.8) row(w, a, 1.4, false);
        }
        for (const [w, a] of [[west, 0.25], [south, south.len - 0.25], [west, west.len / 2 + 6]] as const) downpipe(w, a, low + 0.3, top, C.roof);

        yield;
        // ---- the flat roof and its railing ----
        flatRoof(body, f, ring, top, 0.08, 0.12, C.roof, C.roof, C.roof);
        for (const w of walls) {
            if (w.len < 1) continue;
            for (let a = 0.1; a < w.len; a += 2.0) w.block(a - 0.02, a + 0.02, top, top + 0.7, -0.25, -0.21, C.rail);
            w.block(0, w.len, top + 0.66, top + 0.7, -0.26, -0.2, C.rail);
        }

        yield;
        // ---- assemble ----------------------------------------------------------------------------
        for (const w of walls) w.done();
        const geo = body.geometry();
        const mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'Drottninggatan 2';
        shown.add(mesh, ...signs.meshes);
        made.push({ dispose: () => { geo.dispose(); mat.dispose(); signs.dispose(); } });
    })(), 'w378370234').catch((e: unknown) => console.warn('w378370234: not built', e));
    return () => <primitive object={shown} />;
});

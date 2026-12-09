// Norra Torggatan 3 (OSM w378370302): a two-storey ochre rendered shop house on the north side of
// Norra Torggatan.
//   - Five openings across the ground floor:
//       - two shop windows to the west with grey awnings (the pottery shop);
//       - the recessed, stepped entrance with the house number;
//       - Tidsbutiken, with its white sign box, the clock above it and two lamps;
//       - a wide shop window to the east with an awning.
//   - Six brown-framed two-pane windows upstairs, downpipes, and a low dark roof.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { Signs, awning, downpipe, flatRoof, footprintUV, hipRoof, recess, ringWalls, steps, wallFan, windowWithSill } from '../../kit.ts';

const C = {
    render: new Color('#c98d48'),
    plinth: new Color('#8a857c'),
    frame: new Color('#3d2c23'),
    sill: new Color('#b9b2a4'),
    awning: new Color('#8d9090'),
    roof: new Color('#3b3d40'),
    glass: new Color('#55616a'),
    signBox: new Color('#f1efe8'),
    dark: new Color('#2a2420'),
    iron: new Color('#232425'),
    step: new Color('#9a948a'),
    numberPlate: new Color('#26406e'),
};

// frame: u runs east, v south; Norra Torggatan is the south side (v = VS)
const UW = -10.0, UE = 10.0, VS = 7.28, VJ = -0.89;
const PL = 0.3, G = 3.5, F = 3.0, EAVE = PL + G + F;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(0, VS + 1.5) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const e = y(EAVE);
    const win = (sashes: number): WindowOptions => ({ casing: C.frame, sash: C.frame, casingW: 0.07, transom: null, sashes, crown: false, recess: 0.16 });
    const shop: WindowOptions = { casing: C.frame, sash: C.frame, casingW: 0.08, transom: null, sashes: 1, crown: false, recess: 0.12 };
    for (const w of walls) {
        w.plain(0, w.len, low, y(PL), C.plinth);
        w.plain(0, w.len, y(PL), e, C.render);
        w.block(0, w.len, e - 0.2, e, 0, 0.06, C.render);
    }
    const front = walls.find((w) => Math.abs(w.nv - 1) < 0.05 && w.len > 15)!;   // a runs east

    // ---- the ground floor ----
    for (const [a, wd, aw] of [[2.1, 2.0, true], [5.0, 2.4, true], [16.8, 4.2, true]] as const) {
        front.window(a, y(PL + 0.45), wd, 2.25, shop);
        if (aw) awning(body, front, a, wd + 0.3, y(PL + 3.0), C.awning, 0.9, 0.35, 0.15);
    }
    {
        // the recessed entrance, up three steps
        const a0 = 6.7, a1 = 9.8, back = recess(body, f, front, a0, a1, y(PL + 0.45), y(PL + 3.0), 1.4, C.dark, C.step);
        back.door(1.0, y(PL + 0.45), 1.1, 2.2, { colour: C.dark, casing: C.frame, glazed: 0.75, sash: C.frame, crown: false });
        back.window(2.3, y(PL + 0.9), 1.1, 1.8, shop);
        back.done();
        steps(front, a0 + 0.1, a1 - 0.1, ground(0, VS + 1.0), y(PL + 0.45) - 0.02, C.step, 0.32, 0.15);
        front.block(a1 + 0.2, a1 + 0.55, y(PL + 3.05), y(PL + 3.3), 0, 0.03, C.numberPlate);
        signs.add([front.at(a1 + 0.22, y(PL + 3.175), 0.035), front.at(a1 + 0.53, y(PL + 3.175), 0.035)], 0.22, { bg: null, fg: '#ffffff', font: 'Arial, sans-serif', weight: '700', lines: [{ text: '3' }] });
    }
    {
        // Tidsbutiken: the shop window, the sign box, the clock and its lamps
        const a = 12.0;
        front.window(a, y(PL + 0.45), 3.2, 2.3, shop);
        awning(body, front, a, 3.4, y(PL + 2.95), C.awning, 0.5, 0.2, 0.1);
        front.block(a - 1.75, a + 1.75, y(PL + 3.05), y(PL + 4.0), 0, 0.2, C.signBox);
        signs.add([front.at(a - 1.55, y(PL + 3.55), 0.21), front.at(a + 1.55, y(PL + 3.55), 0.21)], 0.6, { bg: null, fg: '#7c7c7a', font: '"Brush Script MT", "Segoe Script", cursive', weight: '700', italic: true, lines: [{ text: 'Tidsbutiken' }] });
        wallFan(front, a, y(PL + 4.2), 0.48, 0, Math.PI * 2, 0.04, new Color('#c9c3b8'), 20);
        wallFan(front, a, y(PL + 4.2), 0.42, 0, Math.PI * 2, 0.06, C.signBox, 20);
        front.block(a - 0.02, a + 0.02, y(PL + 4.2), y(PL + 4.52), 0.07, 0.08, C.iron);
        front.block(a, a + 0.25, y(PL + 4.19), y(PL + 4.22), 0.07, 0.08, C.iron);
        for (const s of [-1, 1]) {
            const la = a + s * 1.45;
            front.block(la - 0.02, la + 0.02, y(PL + 4.15), y(PL + 4.19), 0, 0.5, C.iron);
            front.block(la - 0.11, la + 0.11, y(PL + 4.0), y(PL + 4.25), 0.4, 0.62, C.iron);
        }
    }
    // ---- upstairs ----
    for (const a of [2.0, 4.6, 6.5, 8.6, 11.0, 15.7]) windowWithSill(front, a, y(PL + G + 0.7), 1.25, 1.5, win(2), C.sill);
    for (const a of [3.3, 13.9]) downpipe(front, a, low + 0.3, e, C.frame);

    // ---- the other sides: plain windows on both floors ----
    for (const w of walls) {
        if (w === front || w.len < 3) continue;
        for (let a = 1.6; a < w.len - 1; a += 3.0) {
            windowWithSill(w, a, y(PL + 0.9), 1.1, 1.4, win(2), C.sill);
            windowWithSill(w, a, y(PL + G + 0.7), 1.1, 1.4, win(2), C.sill);
        }
    }

    // ---- the roof: low and dark, hipped over the street range ----
    flatRoof(body, f, ring, e, 0.35, 0.18, C.roof, C.render, C.roof);
    const W = (VS - VJ) / 2;
    hipRoof(body, f.sub(0, (VS + VJ) / 2, 0), { u0: UW, u1: UE, W, eave: e + 0.18, ridge: e + 0.18 + W * 0.3, over: 0.35, thick: 0.12, colour: C.roof, under: C.render, fascia: C.roof });

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Norra Torggatan 3';
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

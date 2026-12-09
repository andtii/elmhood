// Le Cèdre, Eriksgatan 6 (OSM w552162735): a two-storey red brick house from around 1900, now a
// restaurant, on the east side of Eriksgatan.
//   - The Eriksgatan front:
//       - a projecting middle bay that rises above the eave into a curved, scalloped gable with a
//         date panel;
//       - round-headed ground-floor windows and a round-headed door with green frames, under
//         brick arches;
//       - square upper windows, a corbelled cornice, and a small round-headed window at the south
//         corner.
//   - In front, a raised terrace with steps and black railings.
//   - The north side is long and plain, with a few windows and a chimney.
//   - Low pitched dark roofs over the two wings of the L.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { TileWall, archWindow, barRail, downpipe, footprintUV, ringWalls, steps, wallFan, windowWithSill } from '../../kit.ts';

const C = {
    brick: new Color('#8e4632'),
    brickDark: new Color('#733625'),
    plinth: new Color('#8f8b84'),
    green: new Color('#2f5a3e'),
    roof: new Color('#3b3d40'),
    glass: new Color('#4f5b62'),
    iron: new Color('#1e1f21'),
    stone: new Color('#bdb6a8'),
    lattice: new Color('#d8d2c4'),
};

// frame: u runs east, v south; Eriksgatan is the west side (u = UW)
const UW = -11.66, UE = 11.65, UJ = -1.88, VN = -8.67, VJ = -2.03, VS = 8.66;
const PL = 0.9, G = 3.4, F = 3.1, EAVE = PL + G + F + 0.3;

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const z0 = ground(UW - 3, 0) + 0.05, y = (h: number) => z0 + h;
    const ring = footprintUV(g as never);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.3;
    const walls = ringWalls(body, f, ring);
    const e = y(EAVE);
    for (const w of walls) {
        w.plain(0, w.len, low, y(PL), C.plinth);
        w.plain(0, w.len, y(PL), e, C.brick);
        // the corbelled cornice: a projecting course with a row of little brackets under it
        w.block(0, w.len, e - 0.22, e, 0, 0.16, C.brickDark);
        for (let a = 0.15; a < w.len; a += 0.36) w.block(a - 0.06, a + 0.06, e - 0.42, e - 0.22, 0, 0.09, C.brickDark);
        w.block(0, w.len, y(PL + G) - 0.12, y(PL + G) + 0.02, 0, 0.07, C.brickDark);   // the storey band
    }
    const wallAt = (u: number, v: number) => walls.find((w) => { const a = (u - w.ou) * w.tu + (v - w.ov) * w.tv, o = (u - w.ou) * w.nu + (v - w.ov) * w.nv; return Math.abs(o) < 0.3 && a > -0.01 && a < w.len + 0.01; })!;
    const front = wallAt(UW, 0), north = wallAt(0, VN);
    const win = (sashes: number): WindowOptions => ({ casing: C.green, sash: C.green, casingW: 0.08, transom: 0.7, sashes, crown: false, recess: 0.2 });
    const arched = (w: TileWall, a: number, wd: number, yb: number, h: number) => {
        archWindow(w, a, yb, wd, h, win(2), C.green, C.glass, C.stone);
        wallFan(w, a, yb + h, wd / 2 + 0.3, 0, Math.PI, 0.015, C.brickDark, 14);     // the brick arch
    };
    const square = (w: TileWall, a: number, wd: number, yb: number, h: number) => {
        windowWithSill(w, a, yb, wd, h, win(wd > 1.3 ? 3 : 2), C.stone);
        w.block(a - wd / 2 - 0.15, a + wd / 2 + 0.15, yb + h + 0.05, yb + h + 0.3, 0, 0.05, C.brickDark);
    };

    // ---- the Eriksgatan front (a runs south) ----
    const bc = 8.0, bw = 4.6, bo = 0.3;
    arched(front, 1.9, 1.3, y(PL + 0.7), 1.6);
    arched(front, 4.4, 1.3, y(PL + 0.7), 1.6);
    arched(front, 11.6, 1.5, y(PL + 0.7), 1.6);
    arched(front, 14.4, 1.5, y(PL + 0.7), 1.6);
    square(front, 2.6, 1.3, y(PL + G + 0.6), 1.5);
    square(front, 11.6, 1.4, y(PL + G + 0.6), 1.5);
    square(front, 14.0, 1.2, y(PL + G + 0.6), 1.5);
    archWindow(front, 16.3, y(PL + G + 0.7), 0.85, 1.3, win(1), C.green, C.glass, C.stone);
    // the middle bay: its own wall stood proud, with the door, a pair of windows and the gable
    {
        const b = new TileWall(body, f, ...front.uv(bc - bw / 2, bo), front.tu, front.tv, front.nu, front.nv, bw);
        walls.push(b);
        const top = e + 0.7;
        b.plain(0, bw, y(PL), top, C.brick);
        for (const s of [0, bw]) front.block(s + bc - bw / 2 - (s ? 0.001 : 0), s + bc - bw / 2 + (s ? 0 : 0.001), y(PL), top, 0, bo, C.brick);
        front.block(bc - bw / 2, bc + bw / 2, top - 0.02, top, 0, bo, C.brick);
        b.door(bw / 2, y(PL), 1.4, 2.3, { colour: C.green, casing: C.green, glazed: 0.6, sash: C.green, crown: false });
        wallFan(b, bw / 2, y(PL + 2.3), 0.7, 0, Math.PI, 0.02, C.glass, 12);
        wallFan(b, bw / 2, y(PL + 2.3), 1.0, 0, Math.PI, 0.01, C.brickDark, 14);
        // the little canopy over the door, as a balcony slab
        b.block(0.6, bw - 0.6, y(PL + G) - 0.15, y(PL + G) + 0.05, 0, 0.55, C.brickDark);
        for (const a of [bw / 2 - 0.85, bw / 2 + 0.85]) square(b, a, 1.25, y(PL + G + 0.55), 1.55);
        for (let a = 0.15; a < bw; a += 0.36) b.block(a - 0.06, a + 0.06, e - 0.42, e - 0.22, 0, 0.09, C.brickDark);
        b.block(0, bw, e - 0.22, e, 0, 0.16, C.brickDark);
        // the scalloped gable: a centre half-round between two smaller ones, with a coping
        const ga = bw / 2;
        wallFan(b, ga, top, 1.15, 0, Math.PI, 0, C.brick, 16);
        wallFan(b, ga, top, 1.27, 0, Math.PI, -0.01, C.brickDark, 16);
        for (const s of [-1, 1]) {
            wallFan(b, ga + s * 1.6, top, 0.6, 0, Math.PI, 0, C.brick, 10);
            wallFan(b, ga + s * 1.6, top, 0.7, 0, Math.PI, -0.01, C.brickDark, 10);
        }
        b.block(ga - 0.45, ga + 0.45, top + 0.2, top + 0.6, 0.0, 0.04, C.stone);              // the date panel
        for (const s of [-1, 1]) {
            const [pu, pv] = b.uv(ga + s * (bw / 2 - 0.05), -0.25);
            frameBox(body, f, pu - 0.12, pu + 0.12, pv - 0.12, pv + 0.12, top - 0.1, top + 0.55, C.brickDark);
        }
    }

    // ---- the raised terrace with steps and railings ----
    {
        const D = 2.4, gy = (a: number) => ground(...front.uv(a, D + 0.5));
        front.block(0, front.len, low + 0.2, y(PL), 0, D, C.plinth);
        steps(front, bc - 1.6, bc + 1.0, gy(bc), y(PL) - 0.02, C.plinth, 0.33);
        barRail(front, 0.1, bc - 1.8, y(PL), 1.0, D - 0.05, C.iron, 0.6, 1.8);
        barRail(front, bc + 1.2, front.len - 0.1, y(PL), 1.0, D - 0.05, C.iron, 0.6, 1.8);
        // the stair handrails: a post at the foot, a rail sloping up to the terrace edge
        for (const a of [bc - 1.65, bc + 1.05]) {
            const foot = gy(bc) + 0.95, top = y(PL) + 0.95, o0 = D, o1 = D + 1.2;
            front.block(a - 0.025, a + 0.025, gy(bc), foot, o1 - 0.05, o1, C.iron);
            body.quad(front.at(a - 0.025, top, o0), front.at(a + 0.025, top, o0), front.at(a + 0.025, foot, o1), front.at(a - 0.025, foot, o1), C.iron, [0, 1, 0]);
            body.quad(front.at(a + 0.025, top, o0), front.at(a - 0.025, top, o0), front.at(a - 0.025, foot, o1), front.at(a + 0.025, foot, o1), C.iron, [0, 1, 0]);
        }
    }

    // ---- the north side: plain brick with a few windows, the chimney ----
    for (const a of [2.6, 7.4, 15.0]) square(north, a, 1.1, y(PL + G + 0.6), 1.4);
    for (const a of [9.2, 18.6]) arched(north, a, 1.0, y(PL + 0.9), 1.3);
    // the yard sides and the east end
    for (const w of walls) {
        if (w === front || w === north || w.len < 3 || !walls.slice(0, ring.length).includes(w)) continue;
        for (let a = 1.6; a < w.len - 1; a += 3.0) { square(w, a, 1.1, y(PL + 0.8), 1.4); square(w, a, 1.1, y(PL + G + 0.6), 1.4); }
    }
    downpipe(front, front.len - 0.2, low + 0.3, e, C.roof);
    downpipe(front, 0.2, low + 0.3, e, C.roof);

    // ---- the roofs: low gables over both wings, the chimney ----
    {
        const k = 0.5;
        const Wn = (VJ - VN) / 2, ridgeN = e + Wn * k;
        gableRoof(body, f.sub((UJ + UE) / 2, (VN + VJ) / 2, 0), { u0: -(UE - UJ) / 2 - 2, u1: (UE - UJ) / 2, W: Wn, eave: e, ridge: ridgeN, over: 0.35, gableOver: [0, 0.3], thick: 0.16, colour: C.roof, under: C.brickDark, fascia: C.brickDark });
        const Ww = (UJ - UW) / 2, ridgeW = e + Ww * k;
        gableRoof(body, f.sub((UW + UJ) / 2, 0, Math.PI / 2), { u0: VN, u1: VS, W: Ww, eave: e, ridge: ridgeW, over: 0.35, gableOver: [0.3, 0.3], thick: 0.16, colour: C.roof, under: C.brickDark, fascia: C.brickDark });
        // the gable ends: the east end of the north wing and the south end of the west wing
        const tri = (w: TileWall, a0: number, a1: number, ridge: number) => body.tri(w.at(a0, e, 0.002), w.at(a1, e, 0.002), w.at((a0 + a1) / 2, ridge, 0.002), C.brick, w.n);
        const eEnd = wallAt(UE, (VN + VJ) / 2), sEnd = wallAt((UW + UJ) / 2, VS);
        tri(eEnd, 0, eEnd.len, ridgeN);
        tri(sEnd, 0, sEnd.len, ridgeW);
        frameBox(body, f, 4.0, 4.7, VN + 2.6, VN + 3.3, ridgeN - 1.0, ridgeN + 1.0, C.brickDark);
    }

    // ---- assemble ----------------------------------------------------------------------------
    for (const w of walls) w.done();
    const geo = body.geometry();
    const mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = 'Le Cèdre';
    const group = new Group();
    group.add(mesh);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={group} />;
});

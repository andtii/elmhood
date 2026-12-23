// Drottninggatan 6–8 (OSM w552878037): one footprint that holds three houses along Drottninggatan,
// facing the railway. North to south:
//   - N (No. 8): a newer two-storey infill in beige render under a grey tiled gable roof. Two tall
//     glazed bays rise through the eave, with a wing running back to the east.
//   - M (No. 6): the old two-storey house in grey-cream render, with a band between the floors,
//     pilaster strips, and round-headed upper windows.
//       - The middle of the front has a pediment with an oculus, over a round-arched door with
//         two stone posts.
//       - A grey hipped roof with an oeil-de-boeuf dormer and chimneys.
//   - S (Örtengrens gränd): a three-storey block of flats in beige render, with recessed
//     balconies and a low grey metal roof.
// See refs.md. The generated massing stays as the physics collider.
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import {
    FacadeStyle,
    lowestRound, LocalFrame, MeshBuilder, TileWall, archWindow, createBuildingMaterial, footprintUV, frameBox, gableRoof, hipRoof, latticeRail, ringWalls, steps,
    wallFan, windowWithSill, type WindowOptions,
} from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    beige: new Color('#ddd0b0'),
    cream: new Color('#c9c3b2'),
    trim: new Color('#e9e5da'),
    plinth: new Color('#9b968d'),
    white: new Color('#f1f0ec'),
    tile: new Color('#4c4f53'),
    metal: new Color('#6c7176'),
    glass: new Color('#5d6870'),
    door: new Color('#2f3133'),
    stone: new Color('#8d8a84'),
    rail: new Color('#3a3d40'),
};

// frame: u runs south, v west; Drottninggatan is the west side (v = VW)
const VW = 17.65, VB = 6.67;                          // the front range is v VB..VW
const UN = -42.43, UM0 = -15.19, UM1 = 22.33, US = 42.44;
const EAVE = { N: 6.2, M: 7.4, S: 8.9 };

export default component<BuildingDetailProps>((ctx) => {
    const group = new Group();
    const made: { dispose(): void }[] = [];
    ctx.onUnmounted(() => { for (const d of made) d.dispose(); });
    // built a part a frame (world/steps.ts): it is a lot for one
    void inParts(ctx, group, (function* () {
        const g = ctx.props.gen;
        const f = LocalFrame.of(g);
        const body = new MeshBuilder();
        const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
        const z0 = ground(0, VW + 1.5) + 0.1, y = (h: number) => z0 + h;
        const ring = footprintUV(g as never);
        const low = lowestRound(ring, ground) - 0.3;
        const walls = ringWalls(body, f, ring);
        const part = (u: number) => (u < UM0 ? 'N' : u < UM1 ? 'M' : 'S') as keyof typeof EAVE;
        const win = (sashes: number, transom: number | null = null): WindowOptions => ({ casing: C.white, sash: C.white, casingW: 0.08, transom, sashes, crown: false, recess: 0.14 });

        yield;
        // ---- walls: each run of each wall takes the colour and height of the house it belongs to ----
        const uAt = (w: TileWall, a: number) => w.ou + w.tu * a;
        for (const w of walls) {
            const cuts = [0, w.len];
            for (const b of [UM0, UM1]) { if (Math.abs(w.tu) > 0.5) { const a = (b - w.ou) / w.tu; if (a > 0.01 && a < w.len - 0.01) cuts.push(a); } }
            cuts.sort((p, q) => p - q);
            for (let i = 0; i + 1 < cuts.length; i++) {
                const a0 = cuts[i], a1 = cuts[i + 1], p = part(uAt(w, (a0 + a1) / 2));
                const col = p === 'M' ? C.cream : C.beige;
                w.plain(a0, a1, y(0.55), y(EAVE[p]), col);
                w.plain(a0, a1, low, y(0.55), C.plinth);
                w.block(a0, a1, y(EAVE[p]) - 0.3, y(EAVE[p]), 0, 0.14, C.trim);
            }
            // where a taller house stands beside a lower one, its end wall shows above the lower roof
        }
        const front = walls.reduce((b, w) => (Math.abs(w.nv - 1) < 0.01 && w.len > b.len ? w : b), walls[0]);
        const fa = (u: number) => (u - front.ou) / front.tu;                    // a along the front for a u
        const gy = (u: number) => ground(u, VW + 1) - z0;

        yield;
        // ================================ N: the infill, No. 8 ================================
        {
            const e = y(EAVE.N);
            front.block(fa(UN), fa(UM0), y(3.0), y(3.15), 0, 0.08, C.white);
            for (let u = UN + 2.0; u < UM0 - 1; u += 3.1) {
                const bay = Math.abs(u - (UN + 8.2)) < 1.6 || Math.abs(u - (UN + 20.6)) < 1.6;
                if (!bay) windowWithSill(front, fa(u), y(3.8), 1.1, 1.35, win(2), C.white);
                windowWithSill(front, fa(u), y(1.0), 1.1, 1.35, win(2), C.white);
            }
            front.door(fa(UN + 11.3), y(0.1), 1.0, 2.2, { colour: C.white, casing: C.white, glazed: 0.6, sash: C.white, crown: false });
            front.door(fa(UN + 23.5), y(0.1), 1.0, 2.2, { colour: C.white, casing: C.white, glazed: 0.6, sash: C.white, crown: false });
            // the two glazed bays: from the first floor up through the eave, with round grey caps
            for (const u of [UN + 8.2, UN + 20.6]) {
                const a = fa(u), wd = 1.8, D = 0.5, top = e + 1.9;
                front.block(a - wd / 2, a + wd / 2, y(3.3), top, 0, D, C.white);
                front.block(a - wd / 2 + 0.1, a + wd / 2 - 0.1, y(3.4), top - 0.1, D, D + 0.01, C.glass);
                for (const k of [-1, 0, 1]) front.block(a + k * 0.55 - 0.03, a + k * 0.55 + 0.03, y(3.4), top - 0.1, D, D + 0.03, C.white);
                for (const yy of [y(4.6), e - 0.2]) front.block(a - wd / 2, a + wd / 2, yy, yy + 0.06, D, D + 0.03, C.white);
                // the cap: a half barrel facing the street (fans on the front, a curved top in strips)
                wallFan(front, a, top, wd / 2 + 0.1, 0, Math.PI, D + 0.02, C.metal);
                for (let i = 0; i < 8; i++) {
                    const p = (Math.PI * i) / 8, q = (Math.PI * (i + 1)) / 8, r = wd / 2 + 0.1;
                    const P = (t: number, o: number) => front.at(a + r * Math.cos(t), top + r * Math.sin(t), o);
                    body.quad(P(q, D + 0.02), P(p, D + 0.02), P(p, -1.6), P(q, -1.6), C.metal, f.N(Math.cos((p + q) / 2) * front.tu, Math.cos((p + q) / 2) * front.tv, Math.sin((p + q) / 2)));
                }
            }
            const W = (VW - VB) / 2, ridge = e + W * 0.7;
            gableRoof(body, f.sub((UN + UM0) / 2, (VB + VW) / 2, 0), { u0: -(UM0 - UN) / 2, u1: (UM0 - UN) / 2, W, eave: e, ridge, over: 0.4, gableOver: [0.3, 0.05], thick: 0.16, colour: C.tile, cover: FacadeStyle.Tiles, under: C.trim, fascia: C.trim });
            // the wing back to the east
            const W2 = (-28.6 - UN) / 2;
            gableRoof(body, f.sub((UN - 28.6) / 2, (-17.63 + VB) / 2, Math.PI / 2), { u0: -(VB + 17.63) / 2 - 0.3, u1: (VB + 17.63) / 2, W: W2, eave: e, ridge: e + W2 * 0.7, over: 0.4, gableOver: [0.3, 0.3], thick: 0.16, colour: C.tile, cover: FacadeStyle.Tiles, under: C.trim, fascia: C.trim });
            frameBox(body, f, UN + 14, UN + 14.7, 10, 10.7, ridge - 1, ridge + 0.8, C.door);
        }

        yield;
        // ================================ M: the old house, No. 6 ================================
        {
            const e = y(EAVE.M), uc = (UM0 + UM1) / 2, ac = fa(uc);
            const a0 = fa(UM0), a1 = fa(UM1);
            front.block(a0, a1, y(3.5), y(3.75), 0, 0.12, C.trim);                 // the band between the floors
            front.block(a0, a1, y(0.5), y(0.6), 0, 0.06, C.trim);
            for (const a of [a0 + 0.2, ac - 4.9, ac + 4.4, a1 - 0.7]) front.block(a, a + 0.5, y(0.6), e - 0.3, 0, 0.07, C.trim);  // pilaster strips
            const bays = [-15.2, -12.1, -9.0, -6.0, -3.1, 3.1, 6.0, 9.0, 12.1, 15.2];
            for (const d of bays) {
                const a = ac + d;
                if (a < a0 + 1 || a > a1 - 1) continue;
                windowWithSill(front, a, y(1.15), 1.2, 1.4, win(2, 0.95), C.trim);
                archWindow(front, a, y(4.2), 1.1, 1.55, win(2, 1.0), C.trim, C.glass, C.trim);
            }
            // the middle: the round-arched door with steps and stone posts, a window over it, the pediment
            archWindow(front, ac, y(4.2), 1.1, 1.55, win(2, 1.0), C.trim, C.glass, C.trim);
            front.door(ac, y(0.55), 1.3, 2.3, { colour: C.door, casing: C.trim, glazed: 0, crown: false });
            wallFan(front, ac, y(2.85), 0.75, 0, Math.PI, 0.036, C.trim);
            wallFan(front, ac, y(2.85), 0.62, 0, Math.PI, 0.045, C.door);
            steps(front, ac - 1.3, ac + 1.3, gy(uc), y(0.55) - 0.02, C.stone, 0.3);
            for (const s of [-1, 1]) { const [u, v] = front.uv(ac + s * 2.0, 1.4); frameBox(body, f, u - 0.3, u + 0.3, v - 0.3, v + 0.3, y(gy(uc)), y(gy(uc) + 0.8), C.stone); }
            const pw = 4.6, ph = 2.1;
            front.block(ac - pw, ac + pw, e - 0.3, e, 0, 0.2, C.trim);
            body.tri(front.at(ac - pw, e, 0.05), front.at(ac + pw, e, 0.05), front.at(ac, e + ph, 0.05), C.cream, front.n);
            for (const s of [-1, 1]) {
                const P = (t: number, o: number) => front.at(ac + s * pw * (1 - t) + s * 0.25 * (1 - t), e + ph * t + 0.1, o);
                body.quad(P(0, 0.05), P(1, 0.05), P(1, 0.3), P(0, 0.3), C.trim, [0, 1, 0]);
                body.quad(P(0, 0.3), P(1, 0.3), front.at(ac, e + ph + 0.3, 0.3), front.at(ac + s * (pw + 0.25), e + 0.3, 0.3), C.trim, front.n);
            }
            wallFan(front, ac, e + 0.95, 0.5, 0, Math.PI * 2, 0.06, C.trim, 16);
            wallFan(front, ac, e + 0.95, 0.38, 0, Math.PI * 2, 0.07, C.door, 16);
            gableRoof(body, f.sub(uc, VW - 2, Math.PI / 2), { u0: -1.5, u1: 2.25, W: pw, eave: e, ridge: e + ph, over: 0.3, gableOver: [0.05, 0.3], thick: 0.14, colour: C.tile, cover: FacadeStyle.Tiles, under: C.trim, fascia: C.trim });
            // the hipped roof, with an oeil-de-boeuf dormer and chimneys
            const W = (VW - VB) / 2, ridge = e + 2.6;
            hipRoof(body, f.sub(0, (VB + VW) / 2, 0), { u0: UM0, u1: UM1, W, eave: e, ridge, over: 0.45, thick: 0.16, colour: C.tile, cover: FacadeStyle.Tiles, under: C.trim, fascia: C.trim });
            for (const du of [-11, 11]) {
                const [u, v] = [uc + du, VW - 1.6];
                const d = new TileWall(body, f, u - 0.6, v, 1, 0, 0, 1, 1.2);
                d.plain(0, 1.2, e + 0.6, e + 1.6, C.trim);
                wallFan(d, 0.6, e + 1.6, 0.6, 0, Math.PI, 0, C.trim);
                wallFan(d, 0.6, e + 1.1, 0.33, 0, Math.PI * 2, 0.02, C.glass, 14);
                frameBox(body, f, u - 0.65, u + 0.65, v - 1.2, v - 0.02, e + 1.6, e + 1.75, C.metal);
                d.done();
            }
            for (const du of [-6, 6]) frameBox(body, f, uc + du - 0.4, uc + du + 0.4, 11.5, 12.5, ridge - 1.2, ridge + 1.0, C.cream);
        }

        yield;
        // ================================ S: the flats at Örtengrens gränd ================================
        {
            const e = y(EAVE.S), Fh = 2.8, a0 = fa(UM1), a1 = fa(36.35);
            for (let lv = 0; lv < 3; lv++) front.block(a0, a1, y(0.55 + lv * Fh) - 0.05, y(0.55 + lv * Fh) + 0.05, 0, 0.04, C.trim);
            // recessed balconies in the middle bay, windows either side
            const bm = (a0 + a1) / 2, shade = C.beige.clone().multiplyScalar(0.8);
            for (let lv = 0; lv < 3; lv++) {
                const yb = y(0.6 + lv * Fh);
                front.holes.push([bm - 2.2, bm + 2.2, yb, yb + Fh - 0.2]);                   // the bay's own, darker wall
                const bay = new TileWall(body, f, ...front.uv(bm - 2.2), front.tu, front.tv, front.nu, front.nv, 4.4);
                bay.plain(0, 4.4, yb, yb + Fh - 0.2, shade);
                bay.door(3.2, yb + 0.05, 0.9, 2.15, { colour: C.white, casing: C.white, glazed: 0.7, sash: C.white, crown: false });
                windowWithSill(bay, 1.2, yb + 0.9, 1.2, 1.3, win(2), C.white);
                bay.done();
                front.block(bm - 2.3, bm + 2.3, yb - 0.15, yb, 0, 1.3, C.trim);
                latticeRail(body, front, bm, yb, 4.5, 1.0, C.rail, 1.28);
                for (const a of [a0 + 1.6, a1 - 1.6]) windowWithSill(front, a, yb + 0.9, 1.2, 1.35, win(2), C.white);
            }
            front.door(a0 + 3.6, y(0.6), 1.2, 2.3, { colour: C.white, casing: C.white, glazed: 0.7, sash: C.white, crown: false });
            // the other sides
            for (const w of walls) {
                if (w === front) continue;
                const um = uAt(w, w.len / 2);
                if (part(um) !== 'S' || w.len < 2.5) continue;
                for (let a = 1.4; a < w.len - 1; a += 3.0) for (let lv = 0; lv < 3; lv++) windowWithSill(w, a, y(1.5 + lv * Fh), 1.2, 1.35, win(2), C.white);
            }
            const ro = { eave: e, over: 0.5, thick: 0.14, colour: C.metal, under: C.trim, fascia: C.trim };
            hipRoof(body, f.sub(0, (VB + VW) / 2, 0), { ...ro, u0: UM1 + 0.01, u1: 33, W: (VW - VB) / 2, ridge: e + 2.4 });
            hipRoof(body, f.sub(0, 0, 0), { ...ro, u0: 30.1, u1: US, W: 17.6, ridge: e + 3.6 });
        }

        // the back of N and M: plain windows on the yard sides
        for (const w of walls) {
            if (w === front || w.len < 2.5) continue;
            const um = uAt(w, w.len / 2), p = part(um);
            if (p === 'S') continue;
            for (let a = 1.5; a < w.len - 1; a += 3.1) {
                windowWithSill(w, a, y(1.1), 1.1, 1.3, win(2), C.white);
                windowWithSill(w, a, y(EAVE[p] - 2.6), 1.1, 1.3, win(2), C.white);
            }
        }

        yield;
        // ---- assemble ----------------------------------------------------------------------------
        for (const w of walls) w.done();
        yield;
        const geo = body.geometry();
        const mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'Drottninggatan 6–8';
        group.add(mesh);
        made.push({ dispose: () => { geo.dispose(); mat.dispose(); } });

    })(), 'w552878037').catch((e: unknown) => console.warn('w552878037: not built', e));
    return () => <primitive object={group} />;
});

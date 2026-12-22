// Norra Esplanaden 3–5 (OSM w552873192): one footprint on the west side of Norra Esplanaden that
// holds three houses. South to north:
//   - S: a three-storey red brick block with white window bands, a small balcony and a set-back
//     penthouse under a white overhanging roof. On the ground floor, Synsam under a dark canopy.
//   - M: a two-storey cream rendered house under a red tile roof with gabled dormers and chimneys.
//       - A gateway through to the yard.
//       - Elgiganten under three blue awnings, a door with a ramp, and a flower shop under black
//         awnings.
//   - N: a two-storey cream block with a flat roof, big shop windows and wide upper windows.
// Behind them, towards Coop's car park (yard.ts): a low brick house, the cream house's wing with a terrace, the
// hairdresser's green wooden house, and annexes.
// See refs.md. The generated massing stays as the physics collider.
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import {
    LocalFrame, MeshBuilder, Signs, TileWall, boxDormer, clipU, createBuildingMaterial, flatRoof, footprintUV, frameBox, gableRoof, latticeRail,
    ringWalls, shopfront, steps, windowWithSill, type WindowOptions,
} from '@elmhood/town-kit';
import { YARD, annexes, brickHouse, gabledDormer, greenHouse, wing, yardFront } from './yard.ts';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

const C = {
    brick: new Color('#93503b'),
    cream: new Color('#f3cd95'),
    creamN: new Color('#efe6d2'),
    white: new Color('#f1f0ec'),
    trim: new Color('#f3eee2'),
    plinth: new Color('#8e8a83'),
    tile: new Color('#8d4434'),
    frame: new Color('#2b2d2f'),
    canopy: new Color('#3b3d40'),
    blue: new Color('#2c4fa3'),
    black: new Color('#1e1f21'),
    glass: new Color('#5d6870'),
    grey: new Color('#7a7e83'),
    chimney: new Color('#9d4c3b'),
    pent: new Color('#e9e7e1'),
    mansard: new Color('#2f2d2d'),
    balcony: new Color('#2f6fc4'),
};

// frame: u runs south, v west; Norra Esplanaden is the east side (v = VE)
const VE = -23.8, UNM = -20.78, UMS = 21.59;
const EAVE = { N: 7.0, M: 6.3, S: 9.3 };

export default component<BuildingDetailProps>((ctx) => {
    const group = new Group();
    const made: { dispose(): void }[] = [];
    ctx.onUnmounted(() => { for (const d of made) d.dispose(); });
    // built a part a frame (world/steps.ts): it is a lot for one
    void inParts(ctx, group, (function* () {
        const g = ctx.props.gen;
        const f = LocalFrame.of(g);
        const body = new MeshBuilder();
        const signs = new Signs();
        const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
        const z0 = ground(0, VE - 1.5) + 0.12, y = (h: number) => z0 + h;
        const low = Math.min(...footprintUV(g as never).map(([u, v]) => ground(u, v))) - 0.3;
        // the houses at the street: what stands behind them has walls of its own (yard.ts)
        const ring: [number, number][] = [[UMS, YARD.block], [29.93, YARD.block], [29.9, VE], [-37.16, VE], [-37.1, YARD.street], [UMS, YARD.street]];
        const walls = ringWalls(body, f, ring);
        const behind = { m: body, f, signs, low, ground };
        const part = (u: number) => (u < UNM ? 'N' : u < UMS ? 'M' : 'S') as keyof typeof EAVE;
        const col = { N: C.creamN, M: C.cream, S: C.brick };
        const win = (sashes: number, sash = C.white): WindowOptions => ({ casing: C.white, sash, casingW: 0.08, transom: null, sashes, crown: false, recess: 0.14 });

        yield;
        // ---- the walls: each run takes its house's material and height ----
        const runs: { w: TileWall; a0: number; a1: number; p: keyof typeof EAVE }[] = [];
        for (const w of walls) {
            const cuts = [0, w.len];
            if (Math.abs(w.tu) > 0.5) for (const b of [UNM, UMS]) { const a = (b - w.ou) / w.tu; if (a > 0.01 && a < w.len - 0.01) cuts.push(a); }
            cuts.sort((p, q) => p - q);
            for (let i = 0; i + 1 < cuts.length; i++) {
                const a0 = cuts[i], a1 = cuts[i + 1], p = part(w.uv((a0 + a1) / 2, -0.3)[0]);
                runs.push({ w, a0, a1, p });
                w.plain(a0, a1, y(0.3), y(EAVE[p]), col[p]);
                w.plain(a0, a1, low, y(0.3), C.plinth);
                w.block(a0, a1, y(EAVE[p]) - 0.3, y(EAVE[p]), 0, p === 'S' ? 0.02 : 0.15, p === 'S' ? C.white : C.trim);
            }
        }
        const front = walls.reduce((b, w) => (Math.abs(w.nv + 1) < 0.01 && w.len > b.len ? w : b), walls[0]);
        const fa = (u: number) => (u - front.ou) / front.tu;
        const A = (u0: number, u1: number): [number, number] => [Math.min(fa(u0), fa(u1)), Math.max(fa(u0), fa(u1))];
        const gy = (u: number) => ground(u, VE - 1) - z0;

        yield;
        // ================================ S: the brick block with Synsam ================================
        {
            const [a0, a1] = A(UMS, 29.9), Fh = 2.9;
            shopfront(body, front, a0 + 0.2, a1 - 2.6, { y0: y(0.3), glassTop: y(2.6), band0: y(2.7), band1: y(3.0), frame: C.frame, band: C.canopy, panel: C.black, bay: 2.4, doors: [a0 + 4.2], bandOut: 1.6 });
            front.door(a1 - 1.3, y(0.3), 2.2, 2.5, { colour: C.black, casing: C.frame, glazed: 0.6, sash: C.frame, crown: false });   // the recessed entrance
            steps(front, a0 + 2.8, a0 + 5.6, gy(25), y(0.3) - 0.02, C.plinth, 0.35);
            signs.add([front.at(a0 + 1.0, y(3.25), 0.03), front.at(a0 + 6.5, y(3.25), 0.03)], 0.75, { bg: null, fg: '#e8502e', font: '"Arial Rounded MT Bold", Arial, sans-serif', weight: '500', spacing: 0.02, lines: [{ text: 'synsam' }] });
            for (let lv = 1; lv < 3; lv++) {
                const yb = y(0.3 + lv * Fh + 0.2);
                front.block(a0, a1, yb + 0.55, yb + 0.68, 0, 0.04, C.white);
                for (let a = a0 + 1.4; a < a1 - 1; a += 2.45) windowWithSill(front, a, yb + 0.7, 1.7, 1.45, win(2), C.white);
            }
            // the balcony at the north end of the upper floors
            for (let lv = 1; lv < 3; lv++) {
                const yb = y(0.3 + lv * Fh + 0.25), a = a1 - 1.2;
                front.block(a - 1.0, a + 1.0, yb - 0.12, yb, 0, 0.9, C.white);
                for (let k = 0; k <= 10; k++) front.block(a - 1.0 + k * 0.2 - 0.012, a - 1.0 + k * 0.2 + 0.012, yb, yb + 0.95, 0.85, 0.88, C.frame);
                front.block(a - 1.0, a + 1.0, yb + 0.92, yb + 0.97, 0.82, 0.9, C.frame);
            }
            // the penthouse, set back, with its overhanging white roof
            const top = y(EAVE.S), pr: [number, number][] = [[22.4, VE + 1.6], [29.2, VE + 1.6], [29.2, YARD.block - 0.5], [22.4, YARD.block - 0.5]];
            flatRoof(body, f, clipU(ring, UMS, 40), top, 0.05, 0.25, C.grey, C.white, C.white);
            const pw = ringWalls(body, f, footprintUV({ footprint: pr.map(([u, v]) => f.P(u, v, 0)).map((p) => [p[0], p[2]] as [number, number]), obb: g.obb }));
            for (const w of pw) {
                w.plain(0, w.len, top + 0.25, top + 2.7, w.nv > 0.9 ? C.mansard : C.pent);
                for (let a = 1.3; a < w.len - 0.8; a += 2.4) w.window(a, top + 0.45, 1.6, 1.9, { ...win(2), casingW: 0.05 });
                latticeRail(body, w, w.len / 2, top + 0.25, w.len, 1.0, C.frame, 1.4);
                w.done();
            }
            flatRoof(body, f, pr, top + 2.7, 0.9, 0.22, C.grey, C.white, C.white);
            // the back, over the annex: the windows in white bands, a blue balcony; the end towards the cream house is plain
            for (const r of runs) if (r.p === 'S' && r.w.nv > 0.9) for (let lv = 1; lv < 3; lv++) {
                const yb = y(0.3 + lv * Fh + 0.2);
                r.w.block(r.a0, r.a1, yb + 0.55, yb + 0.68, 0, 0.04, C.white);
                r.w.block(r.a0, r.a1, yb + 2.17, yb + 2.3, 0, 0.04, C.white);
                for (let a = r.a0 + 1.2; a < r.a1 - 1; a += 2) windowWithSill(r.w, a, yb + 0.7, 1.3, 1.45, win(2), C.white);
                if (lv === 2) { r.w.block(r.a0 + 0.2, r.a0 + 2.6, yb, yb + 1.1, 1, 1.05, C.balcony); r.w.block(r.a0 + 0.2, r.a0 + 2.6, yb - 0.1, yb, 0, 1.05, C.white); for (const a of [r.a0 + 0.2, r.a0 + 2.55]) r.w.block(a, a + 0.05, yb, yb + 1.1, 0, 1, C.balcony); }
            }
            for (const r of runs) if (r.p === 'S' && r.w !== front && r.w.nu > 0.9) for (let a = r.a0 + 1.4; a < r.a1 - 1; a += 2.6) for (let lv = 0; lv < 3; lv++) windowWithSill(r.w, a, y(1.1 + lv * Fh), 1.4, 1.4, win(2), C.white);
        }

        yield;
        // ================================ M: the cream house under the tile roof ================================
        {
            const e = y(EAVE.M), [a0, a1] = A(UNM, UMS);
            front.block(a0, a1, y(3.2), y(3.32), 0, 0.06, C.trim);
            // the gateway at the south end
            const ga = fa(20.4);
            front.door(ga, y(0.3), 2.2, 2.6, { colour: new Color('#3a3936'), casing: C.trim, glazed: 0, crown: false });
            front.block(ga - 1.25, ga + 1.25, y(2.9), y(3.05), 0, 0.05, C.trim);
            // Elgiganten: three windows under blue awnings, the name above, the green brand squares
            const awning = (a: number, wd: number, colour: Color) => {
                front.window(a, y(0.75), wd, 1.9, { ...win(1, C.frame), casingW: 0.1 });
                const P = (aa: number, o: number, yy: number) => front.at(aa, yy, o);
                body.quad(P(a - wd / 2 - 0.1, 0.05, y(3.05)), P(a + wd / 2 + 0.1, 0.05, y(3.05)), P(a + wd / 2 + 0.1, 1.2, y(2.55)), P(a - wd / 2 - 0.1, 1.2, y(2.55)), colour, front.n);
                front.block(a - wd / 2 - 0.1, a + wd / 2 + 0.1, y(2.3), y(2.55), 1.15, 1.2, colour);
            };
            for (const u of [17.6, 14.4, 11.2]) awning(fa(u), 2.6, C.blue);
            signs.add([front.at(fa(18.2), y(3.6), 0.03), front.at(fa(11.0), y(3.6), 0.03)], 0.42, { bg: null, fg: '#f4f4f2', weight: '700', spacing: 0.08, lines: [{ text: 'ELGIGANTEN' }] });
            for (const u of [19.0, 9.6]) front.block(fa(u) - 0.2, fa(u) + 0.2, y(3.3), y(3.9), 0, 0.08, new Color('#1d4d3a'));
            const da = fa(8.2);
            front.door(da, y(0.75), 1.2, 2.2, { colour: C.frame, casing: C.trim, glazed: 0.7, sash: C.frame, crown: false });
            front.block(da - 1.0, da + 1.0, y(3.0), y(3.1), 0, 0.8, C.trim);
            front.block(da - 0.9, da + 3.5, y(0.05), y(0.73), 0, 1.6, C.plinth);             // the ramp landing
            latticeRail(body, front, da + 1.3, y(0.73), 4.4, 0.9, C.grey, 1.6);
            // the flower shop: windows under black awnings
            for (const u of [2.0, -1.4, -4.8, -8.2]) awning(fa(u), 2.4, C.black);
            front.door(fa(-11.0), y(0.3), 1.0, 2.2, { colour: C.frame, casing: C.trim, glazed: 0.7, sash: C.frame, crown: false });
            for (const u of [-13.6, -17.4]) front.window(fa(u), y(0.9), 2.0, 1.7, { ...win(1, C.frame), casingW: 0.1 });
            // upper windows
            for (let u = UNM + 1.6; u < UMS - 1; u += 2.75) windowWithSill(front, fa(u), y(3.9), 1.05, 1.35, win(2), C.trim);
            // the tile roof over the front range, with gabled dormers and chimneys
            const W = (YARD.street - VE) / 2, vc = VE + W, ridge = e + 4.8;
            flatRoof(body, f, clipU(ring, UNM, UMS), e, 0.05, 0.2, C.grey, C.trim, C.trim);
            gableRoof(body, f.sub((UNM + UMS) / 2, vc, 0), { u0: -(UMS - UNM) / 2, u1: (UMS - UNM) / 2, W, eave: e, ridge, over: 0.45, gableOver: [0, 0], thick: 0.16, colour: C.tile, under: C.trim, fascia: C.trim });
            const yard = runs.find((r) => r.p === 'M' && r.w.nv > 0.9)!.w, ya = (u: number) => (u - yard.ou) / yard.tu;
            for (const u of [-15.0, 2.0, 14.0]) gabledDormer(body, f, front, fa(u), e, (ridge - e) / W, C.white, C.tile, win(2));
            for (const u of [-6.5, 1.0, 5.0]) gabledDormer(body, f, yard, ya(u), e, (ridge - e) / W, C.white, C.tile, win(2));
            yardFront(behind, yard, ya, (h) => ground(0, YARD.street + 1) + h);
            for (const u of [-8.0, 9.0]) frameBox(body, f, u - 0.35, u + 0.35, vc - 0.35, vc + 0.35, ridge - 0.9, ridge + 0.9, C.chimney);
        }

        yield;
        // ================================ N: the flat-roofed cream block ================================
        {
            const e = y(EAVE.N), [a0, a1] = A(-37.16, UNM);
            shopfront(body, front, a0 + 0.3, a1 - 0.3, { y0: y(0.3), glassTop: y(2.8), band0: y(2.9), band1: y(3.3), frame: C.frame, band: C.creamN.clone().multiplyScalar(0.92), panel: C.black, bay: 2.8, doors: [a0 + 4.5, a1 - 3.0], bandOut: 0.08 });
            for (let a = a0 + 1.6; a < a1 - 1; a += 2.75) windowWithSill(front, a, y(4.1), 1.9, 1.45, { ...win(3, C.grey), casing: C.grey }, C.trim);
            flatRoof(body, f, clipU(ring, -40, UNM), e, 0.25, 0.22, C.grey, C.trim, C.trim);
            // over the low brick house behind it
            for (const r of runs) if (r.p === 'N' && r.w.nv > 0.9) for (let a = r.a0 + 1.4; a < r.a1 - 1; a += 2.8) windowWithSill(r.w, a, y(5), 1.3, 1.1, win(2), C.trim);
        }

        yield;
        // ================================ the yard, towards Coop's car park ================================
        brickHouse(behind);
        wing(behind);
        greenHouse(behind);
        annexes(behind);

        yield;
        // ---- assemble ----------------------------------------------------------------------------
        for (const w of walls) w.done();
        const geo = body.geometry();
        const mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'Norra Esplanaden 3–5';
        group.add(mesh, ...signs.meshes);
        made.push({ dispose: () => { geo.dispose(); mat.dispose(); signs.dispose(); } });

    })(), 'w552873192').catch((e: unknown) => console.warn('w552873192: not built', e));
    return () => <primitive object={group} />;
});

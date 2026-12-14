// IKEA AB's "Kontorshuset" (OSM w343319382): the white office block south of IKEA1, between
// IKEAgatan and Västergatan. Two storeys of white render under a wide, nearly flat roof with a
// black edge: black windows in two rows, white louvres over the upper one, a big window over the
// west entrance with its white canopy; a white ribbed third storey and a dark stair block at the
// Västergatan end; a low grey wing in the south-west. See refs.md.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, flatRoof, frameBox, gableRoof, wallMaker, type GableRoofOptions, type GenBuilding, type Wall, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { inParts } from '../../../../../apps/client/src/world/steps.ts';

const C = {
    white: new Color('#eceae3'),
    metal: new Color('#e4e5e3'),
    grey: new Color('#8d918f'),
    stone: new Color('#777b7b'),
    dark: new Color('#3a3f44'),
    black: new Color('#202224'),
    roof: new Color('#45484a'),
    slat: new Color('#d9dbda'),
    galv: new Color('#a9aeb2'),
};

// Frame: u runs east, v south. Heights above the base, the highest ground round the building: the
// ground is at -0.7 in the north-east and -3.7 in the north-west.
const LOW = -4.4, EAVE = 5.6, RIDGE = 6.9, WING = 5.4, GREY = 1.2, STAIR = 6.6;
/** the main block: its ridge's v and half width */
const RV = -16.05, W = 22.65;
const ROOF: GableRoofOptions = { u0: -52, u1: 51.3, W, eave: EAVE + 0.2, ridge: RIDGE, over: 0.15, gableOver: [0.15, 0.15], thick: 0.3, colour: C.roof, under: C.black, fascia: C.black };
const roofAt = (v: number) => ROOF.ridge - 0.1 - ((ROOF.ridge - ROOF.eave) * Math.abs(v - RV)) / W;
const ridgeFrame = (f: LocalFrame) => { const [x, , z] = f.P(0, RV, 0); return new LocalFrame(x, z, f.angle, f.base); };

// flat roofs, each ring wound like footprintUV's
const WING_RING: [number, number][] = [[-41.9, 38.7], [30.5, 38.7], [30.5, 30.3], [29.2, 30.3], [29.2, 6.6], [-41.9, 6.6]];
const GREY_RING: [number, number][] = [[-54.6, 30.1], [-41.9, 30.1], [-41.9, 6.6], [-54.6, 6.6]];
const STAIR_RING: [number, number][] = [[50.2, -17.3], [54.6, -17.3], [54.6, -26.55], [50.2, -26.55]];
/** the third storey */
const TOP = { u0: 28, u1: 47, v0: -35, v1: -15, y: 9.3 };

const win: WindowOptions = { casing: C.black, casingW: 0.05, sash: C.black, sashes: 2, transom: null, crown: false, recess: 0.1 };

export function collider(gen: GenBuilding) {
    const m = new MeshBuilder(), f = LocalFrame.of(gen);
    frameBox(m, f, -52, 51.3, -38.7, 6.6, LOW, EAVE + 0.3, C.white);
    gableRoof(m, ridgeFrame(f), ROOF);
    frameBox(m, f, 50.2, 54.6, -26.55, -17.3, LOW, STAIR, C.dark);
    frameBox(m, f, -41.9, 29.2, 6.6, 38.7, LOW, WING, C.white);
    frameBox(m, f, 29.2, 30.5, 30.3, 38.7, LOW, WING, C.white);
    frameBox(m, f, 29.2, 34.1, 23.8, 30.3, LOW, GREY + 0.6, C.white);
    frameBox(m, f, -54.6, -41.9, 6.6, 30.1, LOW, GREY, C.grey);
    frameBox(m, f, TOP.u0, TOP.u1, TOP.v0, TOP.v1, EAVE, TOP.y, C.white);
    return m.trimesh();
}

/** White louvres on brackets, standing out over a row of windows. */
function louvre(w: Wall, a0: number, a1: number, y: number) {
    for (let i = 0; i < 4; i++) w.block(a0, a1, y + i * 0.05, y + 0.04 + i * 0.05, 1.0 - i * 0.22, 1.14 - i * 0.22, C.slat);
    w.block(a0, a1, y - 0.02, y + 0.12, 1.14, 1.18, C.slat);
    for (let a = a0 + 0.2; a < a1; a += 2.7) w.block(a - 0.03, a + 0.03, y + 0.02, y + 0.24, 0, 1.15, C.galv);
}

export default component<BuildingDetailProps>((ctx) => {
    const gen = ctx.props.gen, f = LocalFrame.of(gen), body = new MeshBuilder();
    const { walls, wall } = wallMaker(body, f);
    /** ground under the wall at a */
    const g = (w: Wall, a: number) => { const [u, v] = w.uv(a, 0.6), [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - gen.base; };
    const row = (w: Wall, as: readonly number[], y: number, wd: number, h: number, o = win) => { for (const a of as) w.window(a, y, wd, h, o); };
    const every = (a0: number, a1: number, step: number) => Array.from({ length: Math.floor((a1 - a0) / step) + 1 }, (_, i) => a0 + i * step);
    /** white walls over a grey foot that follows the ground */
    const face = (w: Wall, top: number, col = C.white, foot = 0.35) => {
        const n = Math.max(1, Math.round(w.len / 8));
        for (let i = 0; i < n; i++) {
            const a0 = (w.len * i) / n, a1 = (w.len * (i + 1)) / n, y = Math.max(g(w, a0 + 0.3), g(w, a1 - 0.3)) + foot;
            w.plain(a0, a1, LOW, y, C.stone);
            if (col === C.grey) w.brick(a0, a1, y, top, col);
            else w.plain(a0, a1, y, top, col);
        }
    };
    const steel = (w: Wall, a: number, wd = 1.1) => {
        const y = g(w, a);
        w.block(a - wd / 2, a + wd / 2, y - 0.1, y + 2.1, 0, 0.05, C.dark);
        w.block(a - 0.15, a + 0.15, y + 2.3, y + 2.42, 0, 0.14, C.galv);
    };
    const entrance = (w: Wall, a: number, y: number, wd: number) =>
        w.door(a, y, wd, 2.3, { colour: C.black, casing: C.black, casingW: 0.08, double: true, glazed: 0.85, sash: C.black, crown: false });

    const shown = new Group();
    const made: { dispose(): void }[] = [];
    ctx.onUnmounted(() => { for (const d of made) d.dispose(); });
    // built a part a frame (world/steps.ts): it is a lot for one
    void inParts(ctx, shown, (function* () {
        // ---- the west front (a runs south) ------------------------------------------------------
        {
            const w = wall(-52, -38.7, -1, 0, 2 * W), left = every(2, 13, 2.75), right = every(23.9, 43, 2.7);
            face(w, EAVE + 0.1, C.white, 0.1);
            for (const [a, b] of [[0, W], [2 * W, W]] as const) body.tri(w.at(a, EAVE + 0.1), w.at(b, EAVE + 0.1), w.at(b, roofAt(RV)), C.white, w.n);
            row(w, left, 2.8, 2.05, 1.35);
            row(w, right, 2.8, 2.05, 1.35);
            louvre(w, 0.6, 14.2, 4.3);
            louvre(w, 22.7, 44.4, 4.3);
            row(w, left, -1.65, 2.05, 1.3);
            row(w, right, -0.4, 2.1, 1.6);
            for (const a of right.slice(0, 3)) w.window(a, g(w, a) + 0.2, 2.1, 0.75, { ...win, casing: C.white, sash: C.white });
            // the big window, the entrance under its canopy (at the ground: the mapped path runs along the wall)
            w.window(18.45, 1.0, 7.4, 3.05, { ...win, sashes: 3, transom: 0.5, casingW: 0.09 });
            row(w, [15.5, 21.3], -1.45, 1.5, 1.2);
            entrance(w, 18.4, g(w, 18.4), 1.95);
            w.block(12.7, 22.6, -0.1, 0.85, 0, 2.8, C.white);
            w.block(12.7, 22.6, 0.85, 0.93, 0, 2.86, C.galv);
            for (let a = 13.3; a < 22.6; a += 0.62) w.block(a - 0.012, a + 0.012, -0.1, 0.72, 2.8, 2.82, C.galv);
            for (const a of [13.3, 15.1, 20.4, 22]) w.block(a - 0.07, a + 0.07, g(w, a) - 0.4, -0.1, 2.45, 2.6, C.galv);
        }

        yield;
        // ---- the north side along the paved street (a runs west) ---------------------------------
        {
            const w = wall(51.3, -38.7, 0, -1, 103.3), as = every(1.9, 102, 2.95);
            face(w, EAVE + 0.1);
            // places has the office's door in the middle
            const da = 51.6;
            row(w, as, 2.7, 2.1, 1.5);
            for (const a of as) {
                if (Math.abs(a - da) < 2.6) continue;
                w.window(a, Math.max(-1.1, Math.min(-0.35, g(w, a) + 0.75)), 2.1, 1.85, win);
            }
            for (const a of as.filter((x) => x > 78)) w.window(a, g(w, a) + 0.55, 1.6, 0.7, { ...win, casing: C.white, sash: C.white });
            const y = g(w, da);
            entrance(w, da, y, 1.9);
            for (const s of [-1, 1]) w.window(da + s * 1.75, y + 0.4, 1.0, 1.9, { ...win, sashes: 1 });
            w.block(da - 2.4, da + 2.4, y + 2.55, y + 2.85, 0, 1.6, C.white);
            for (const a of [17.5, 35, 69, 86.5]) w.block(a - 0.05, a + 0.05, g(w, a), EAVE, 0, 0.1, C.black);
        }

        yield;
        // ---- the Västergatan end ----------------------------------------------------------------
        {
            const w = wall(51.3, -26.55, 1, 0, 12.15), as = every(1.4, 11.5, 2.35);
            face(w, EAVE + 0.1);
            body.quad(w.at(0, EAVE + 0.1), w.at(w.len, EAVE + 0.1), w.at(w.len, roofAt(-38.7)), w.at(0, roofAt(-26.55)), C.white, w.n);
            row(w, as, 2.7, 1.5, 1.6, { ...win, sashes: 1 });
            row(w, as, -0.2, 1.5, 2.1, { ...win, sashes: 1 });
            louvre(w, 0.4, 11.8, 4.5);
            // the dark stair block; places has the supply office's door in it
            const n = wall(54.6, -26.55, 0, -1, 4.4), e = wall(54.6, -17.3, 1, 0, 9.25), s = wall(50.2, -17.3, 0, 1, 4.4);
            for (const x of [n, e, s]) x.panels(0, x.len, LOW, STAIR, C.dark, 3, 0.3);
            const a = 5.5, y = g(e, a);
            entrance(e, a, y, 1.8);
            e.block(a - 1.5, a + 1.5, y + 2.6, y + 2.75, 0, 1.0, C.black);
            e.window(2, 3.2, 1.2, 1.4, win);
            // the gable on over the stair block and the rest of the end
            body.quad(f.P(50.2, -26.55, STAIR), f.P(50.2, -17.3, STAIR), f.P(50.2, -17.3, roofAt(RV)), f.P(50.2, -26.55, roofAt(-26.55)), C.white, f.N(1, 0, 0));
            const t = wall(50.2, 6.6, 1, 0, 23.9);
            face(t, EAVE + 0.1);
            body.quad(t.at(0, EAVE + 0.1), t.at(t.len, EAVE + 0.1), t.at(t.len, roofAt(RV)), t.at(0, roofAt(6.6)), C.white, t.n);
            row(t, every(2, 22, 2.8), 2.7, 2, 1.5);
            row(t, every(4.8, 22, 2.8), -0.4, 2, 1.8);
            steel(t, 1.6);
        }
        // the main block's south side, past the wings
        {
            const w = wall(29.2, 6.6, 0, 1, 21);
            face(w, EAVE + 0.1);
            row(w, every(2, 19.5, 2.9), 2.7, 2, 1.5);
            row(w, every(7.8, 19.5, 2.9), -0.2, 2, 1.7);
            steel(w, 3.6, 1.8);
            const o = wall(-52, 6.6, 0, 1, 10.1);
            o.plain(0, o.len, GREY, EAVE + 0.1, C.white);
            row(o, [2.2, 5, 7.8], 2.8, 1.6, 1.3);
        }

        yield;
        // ---- the white wing in the south --------------------------------------------------------
        {
            const w = wall(-41.9, 6.6, -1, 0, 32.1), s = wall(-41.9, 38.7, 0, 1, 72.4);
            const e = wall(30.5, 38.7, 1, 0, 8.4), e1 = wall(29.2, 23.8, 1, 0, 17.2), e2 = wall(29.2, 30.3, 1, 0, 6.5);
            w.plain(0, w.len, LOW, WING, C.white);
            e2.plain(0, e2.len, LOW, WING, C.white);
            row(w, [3, 5.8, 8.6], 2.6, 1.7, 1.2);
            for (const x of [s, e, e1]) face(x, WING);
            row(s, every(2.4, 71, 4.2), 2.6, 2, 1.3);
            for (const a of every(6.6, 64, 12.6)) {
                const y = g(s, a);
                s.block(a - 1.6, a + 1.6, y - 0.1, y + 3, 0, 0.05, C.galv);
                for (let k = 0.4; k < 3; k += 0.4) s.block(a - 1.6, a + 1.6, y + k, y + k + 0.03, 0, 0.065, C.stone);
                steel(s, a + 3);
            }
            row(e1, every(2.2, 16, 3.2), 2.6, 1.9, 1.3);
            steel(e1, 4);
            frameBox(body, f, 29.2, 34.1, 23.8, 30.3, LOW, GREY + 0.6, C.white);
            frameBox(body, f, 29.1, 34.2, 23.7, 30.4, GREY + 0.6, GREY + 0.75, C.black);
        }

        yield;
        // ---- the low grey wing, and its entrance ------------------------------------------------
        {
            const w = wall(-54.6, 6.6, -1, 0, 23.5), n = wall(-52, 6.6, 0, -1, 2.6), s = wall(-54.6, 30.1, 0, 1, 12.7);
            for (const x of [w, n, s]) face(x, GREY, C.grey, 0.2);
            row(w, [2, 4.6, 14.5, 17.4, 20.3], -1.5, 1.7, 1.5);
            const a = 9.6, y = g(w, a);
            entrance(w, a, y, 1.8);
            for (const k of [-1.7, 1.7]) w.window(a + k, y + 0.3, 1.0, 2, { ...win, sashes: 1 });
            w.block(a - 3, a + 3, y + 2.6, y + 3, 0, 2, C.dark);
            for (const k of [-2.8, 2.8]) w.block(a + k - 0.06, a + k + 0.06, y - 0.3, y + 2.6, 1.82, 1.94, C.dark);
            row(s, [3, 6, 9], -1.2, 1.7, 1.4);
        }

        yield;
        // ---- roofs, the third storey and the plant rooms ----------------------------------------
        gableRoof(body, ridgeFrame(f), ROOF);
        flatRoof(body, f, STAIR_RING, STAIR, 0.06, 0.15, C.roof, C.black, C.black);
        flatRoof(body, f, WING_RING, WING, 0.08, 0.15, C.roof, C.black, C.black);
        flatRoof(body, f, GREY_RING, GREY, 0.1, 0.25, C.roof, C.black, C.black);
        {
            const { u0, u1, v0, v1, y } = TOP;
            const n = wall(u1, v0, 0, -1, u1 - u0), e = wall(u1, v1, 1, 0, v1 - v0), s = wall(u0, v1, 0, 1, u1 - u0), w = wall(u0, v0, -1, 0, v1 - v0);
            for (const x of [n, e, s, w]) x.panels(0, x.len, EAVE, y, C.metal, 0.3, 9);
            row(n, [6, 12.5], 7.2, 1.9, 1.2);
            row(e, [5, 9, 15], 7.2, 1.2, 1.2);
            row(s, [5, 14], 7.2, 1.9, 1.2);
            w.block(6, 9, 7.6, 8.5, 0, 0.1, C.galv);
            flatRoof(body, f, [[u0, v1], [u1, v1], [u1, v0], [u0, v0]], y, 0.06, 0.12, C.roof, C.metal, C.metal);
            frameBox(body, f, 35, 37, -24, -22, y, y + 0.9, C.galv);
        }
        frameBox(body, f, -34, -4, 12, 30, WING, WING + 3, C.dark);
        for (const [u, v, hu, hv, y, h] of [[-27, 17, 2.5, 2, WING + 3, 1.3], [-12, 24, 2, 2, WING + 3, 1], [12, 18, 3, 1.5, WING, 1.6], [-18, -10, 3.4, 1.4, RIDGE - 0.4, 1.3], [8, -8, 1, 1, RIDGE - 0.5, 1]] as const)
            frameBox(body, f, u - hu, u + hu, v - hv, v + hv, y, y + h, C.galv);

        for (const w of walls) w.done();
        const geo = body.geometry(), mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'IKEA AB';
        made.push(geo, mat);
        shown.add(mesh);
    })(), 'w343319382').catch((e: unknown) => console.warn('w343319382: not built', e));
    return () => <primitive object={shown} />;
});

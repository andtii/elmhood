// The three-storey blocks of flats from the 2000s north of Kvarngatan: Eriksgatan 22, Handverksgatan
// 21 and Handverksgatan 23. They share one design and one footprint, so each building.tsx calls
// estateBlock with its own number and orientation.
//   - Red-orange fibre-cement panel cladding with visible seams, on a thin grey plinth, under a flat
//     roof with a metal coping.
//   - A beige-clad stair tower stands a little proud of the street front and rises above the roof.
//     It holds the entrance under a flat canopy, with a red door, the house number and narrow landing
//     windows.
//   - Windows have dark frames, in pairs and singles.
//   - Projecting balconies with grey bar railings: a stack on the street front near one end and a
//     stack on the gable at that end.
// See each building's refs.md.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, Signs, TileWall, createBuildingMaterial, frameBox, type GenBuilding, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../apps/client/src/world/detail.ts';
import { inParts } from '../../../apps/client/src/world/steps.ts';

const C = {
    panel: new Color('#cf6a4f'),
    seam: new Color('#b85a42'),
    beige: new Color('#d9cbb0'),
    beigeSeam: new Color('#c4b598'),
    plinth: new Color('#8d8c88'),
    frame: new Color('#4a4038'),
    sill: new Color('#c9cbcc'),
    rail: new Color('#a4a8a9'),
    slab: new Color('#9d9d98'),
    coping: new Color('#6e7275'),
    door: new Color('#a3332b'),
    canopy: new Color('#7f8386'),
    roof: new Color('#4a4c4f'),
};

// the shared footprint, simplified to its rectangle: u runs south, v west
const UN = -11.64, US = 11.65, VW = 8.03;
const F = 2.9, PL = 0.5, PARAPET = 0.35, TOWER = 0.9;

export interface EstateOptions {
    /** the house number on the entrance */
    number: string;
    /** +1 when the street front faces west (v = +VW), -1 when it faces east */
    side: 1 | -1;
}

/** the stair tower along the street front: from, to (a), and how far out it stands */
const T0 = 13.0, T1 = 16.0, OUT = 0.3;

/** What is solid: the block as it is drawn (a rectangle; the footprint has notches one walked into the walls by), and the stair tower. */
export function estateSolid(g: GenBuilding, s: 1 | -1) {
    const m = new MeshBuilder(), f = LocalFrame.of(g), low = (g.ground ?? g.base) - g.base - 1;
    frameBox(m, f, UN, US, -VW, VW, low, g.height, C.panel);
    const [u0, u1] = s > 0 ? [UN + T0, UN + T1] : [US - T1, US - T0];
    frameBox(m, f, u0, u1, s > 0 ? VW : -VW - OUT, s > 0 ? VW + OUT : -VW, low, g.height + TOWER, C.beige);
    return m.trimesh();
}

export function estateBlock(o: EstateOptions) {
    return component<BuildingDetailProps>((ctx) => {
        const g = ctx.props.gen;
        const f = LocalFrame.of(g);
        const body = new MeshBuilder();
        const s = o.side;
        const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
        const gs = ground(0, s * (VW + 2));
        const z0 = gs + PL;
        const low = Math.min(ground(UN, VW), ground(US, VW), ground(UN, -VW), ground(US, -VW), gs) - 0.3;
        const y = (h: number) => z0 + h;
        const top = y(3 * F + PARAPET), L = US - UN;

        const walls: TileWall[] = [];
        const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
            const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
            walls.push(w);
            return w;
        };
        const signs = new Signs();
        const win: WindowOptions = { casing: C.frame, sash: C.frame, casingW: 0.06, transom: null, sashes: 2, crown: false, recess: 0.12 };
        const one: WindowOptions = { ...win, sashes: 1 };
        const window = (w: TileWall, a: number, L0: number, wd = 1.0, h = 1.3, opt: WindowOptions = win) => {
            const yy = y(L0 * F + 0.85);
            w.window(a, yy, wd, h, opt);
            w.block(a - wd / 2 - 0.04, a + wd / 2 + 0.04, yy - 0.05, yy, -0.02, 0.07, C.sill);
        };
        /** panel seams: horizontal every 1.2 m, vertical every 2.4 m, staggered; split round the openings */
        const seams = (w: TileWall, y0: number, y1: number, col: Color) => {
            const holes = w.holes.map((h) => [h[0] - 0.08, h[1] + 0.08, h[2] - 0.1, h[3] + 0.08]);
            const inHole = (a: number, yy: number) => holes.some((h) => a > h[0] && a < h[1] && yy > h[2] && yy < h[3]);
            for (let yy = y0 + 1.2; yy < y1 - 0.1; yy += 1.2) {
                const cuts = holes.filter((h) => yy > h[2] && yy < h[3]).sort((p, q) => p[0] - q[0]);
                let a = 0;
                for (const h of cuts) { if (h[0] > a) w.block(a, h[0], yy, yy + 0.015, 0, 0.006, col); a = Math.max(a, h[1]); }
                if (a < w.len) w.block(a, w.len, yy, yy + 0.015, 0, 0.006, col);
            }
            let row = 0;
            for (let yy = y0; yy < y1 - 0.1; yy += 1.2, row++) {
                for (let a = row % 2 ? 1.2 : 2.4; a < w.len - 0.1; a += 2.4) {
                    const ye = Math.min(yy + 1.2, y1);
                    if (inHole(a, (yy + ye) / 2) || inHole(a, yy + 0.1) || inHole(a, ye - 0.1)) continue;
                    w.block(a, a + 0.015, yy, ye, 0, 0.006, col);
                }
            }
        };

        // street front facing (0, s); a runs from its left end (north when s = 1, south when s = -1)
        const street = s > 0 ? wall(UN, VW, 0, 1, L) : wall(US, -VW, 0, -1, L);
        const back = s > 0 ? wall(US, -VW, 0, -1, L) : wall(UN, VW, 0, 1, L);
        const north = wall(UN, -VW, -1, 0, 2 * VW);     // a = 0 at v = -VW
        const south = wall(US, VW, 1, 0, 2 * VW);       // a = 0 at v = +VW
        /** a on an end wall, measured from its street corner */
        const fromStreet = (w: TileWall, d: number) => ((w === south) === (s > 0) ? d : w.len - d);
        for (const w of walls) {
            w.plain(0, w.len, y(0), top, C.panel);
            w.plain(0, w.len, low, y(0), C.plinth);
            w.block(0, w.len, top - 0.02, top + 0.08, -0.02, 0.06, C.coping);
        }

        // built a part a frame (world/steps.ts): three of these on one tile were a stall each
        const group = new Group(), mat = createBuildingMaterial(), made: { dispose(): void }[] = [];
        void inParts(ctx, group, (function* () {
            // ---- the street front: balconies near the left end, window pairs, the stair tower, the right part ----
            for (let lv = 0; lv < 3; lv++) {
                street.door(3.9, y(lv * F + 0.02), 0.9, 2.1, { colour: C.frame, casing: C.frame, glazed: 0.8, sash: C.frame, crown: false });
                window(street, 5.4, lv, 1.0);
                for (const a of [7.6, 8.85, 10.8, 12.05, 17.4, 18.6]) window(street, a, lv, 1.0, 1.3, one);
                window(street, 21.2, lv, 1.2);
            }
            balconyStack(street, 3.0, 6.2, 1.5);
            // the stair tower: proud of the front, taller, beige
            {
                const out = OUT, tt = top + TOWER;
                street.block(T0, T1, low + 0.2, tt, 0, out, C.beige);
                for (let yy = y(0) + 1.2; yy < tt - 0.1; yy += 1.2) street.block(T0, T1, yy, yy + 0.015, out, out + 0.006, C.beigeSeam);
                street.block(T0 - 0.02, T1 + 0.02, tt - 0.02, tt + 0.08, -0.02, out + 0.06, C.coping);
                const ac = (T0 + T1) / 2;
                // the door (drawn on the tower's face), the canopy, the number, the landing windows
                const dA = street.at(ac - 0.5, y(0), out + 0.01), dB = street.at(ac + 0.5, y(0), out + 0.01), dC = street.at(ac + 0.5, y(2.2), out + 0.01), dD = street.at(ac - 0.5, y(2.2), out + 0.01);
                body.quad(dA, dB, dC, dD, C.door, street.n);
                const gl = (a0: number, a1: number, y0: number, y1: number) => body.quad(street.at(a0, y0, out + 0.015), street.at(a1, y0, out + 0.015), street.at(a1, y1, out + 0.015), street.at(a0, y1, out + 0.015), C.frame.clone().multiplyScalar(0.7), street.n);
                gl(ac - 0.32, ac - 0.06, y(0.3), y(2.0));
                street.block(T0 - 0.4, T1 + 0.4, y(2.55), y(2.68), out, out + 1.5, C.canopy);
                signs.add([street.at(ac + 0.75, y(1.85), out + 0.02), street.at(ac + 1.05, y(1.85), out + 0.02)], 0.24, { bg: null, fg: '#2b2b2b', weight: '600', italic: true, font: 'Georgia, serif', lines: [{ text: o.number }] });
                for (let lv = 1; lv < 3; lv++) {
                    gl(ac - 0.35, ac + 0.35, y(lv * F - 0.6), y(lv * F + 0.9));
                    street.block(ac - 0.4, ac + 0.4, y(lv * F - 0.65), y(lv * F + 0.95), out, out + 0.012, C.frame);
                }
                // the steps up to the door
                const gd = ground(0, s * (VW + 2));
                const n = Math.max(1, Math.round((z0 - gd) / 0.16));
                for (let i = 0; i < n; i++) street.block(T0 - 0.6, T1 + 0.6, gd - 0.05, z0 - (i * (z0 - gd)) / n, out, out + 1.6 - i * (1.2 / n), C.slab);
            }

            yield;
            // ---- the gable at the balcony end: its own balcony stack by the street corner; the other gable ----
            const balconyEnd = s > 0 ? south : north;
            const otherEnd = s > 0 ? north : south;
            const bA = fromStreet(balconyEnd, 1.0), bB = fromStreet(balconyEnd, 4.2);
            for (let lv = 0; lv < 3; lv++) {
                balconyEnd.door((bA + bB) / 2 - 0.6, y(lv * F + 0.02), 0.9, 2.1, { colour: C.frame, casing: C.frame, glazed: 0.8, sash: C.frame, crown: false });
                window(balconyEnd, fromStreet(balconyEnd, 7.5), lv);
                window(balconyEnd, fromStreet(balconyEnd, 11.5), lv, 1.0, 1.3, one);
                window(otherEnd, fromStreet(otherEnd, 3.5), lv, 1.0, 1.3, one);
                window(otherEnd, fromStreet(otherEnd, 12.5), lv, 1.0, 1.3, one);
            }
            balconyStack(balconyEnd, Math.min(bA, bB), Math.max(bA, bB), 1.4);

            yield;
            // ---- the back: balcony stacks and windows ----
            for (let lv = 0; lv < 3; lv++) {
                for (const a of [2.0, 3.25, 9.5, 13.0, 14.25, 20.5]) window(back, a, lv, 1.0, 1.3, one);
                for (const a of [6.6, 17.6]) back.door(a, y(lv * F + 0.02), 0.9, 2.1, { colour: C.frame, casing: C.frame, glazed: 0.8, sash: C.frame, crown: false });
            }
            balconyStack(back, 5.4, 8.4, 1.5);
            balconyStack(back, 16.4, 19.4, 1.5);

            // ---- the flat roof ----
            frameBox(body, f, UN + 0.05, US - 0.05, -VW + 0.05, VW - 0.05, top - 0.3, top - 0.2, C.roof);
            for (const u of [-6, 4]) frameBox(body, f, u, u + 0.5, -1.5, -1.0, top, top + 0.9, C.coping);

            yield;
            // ---- assemble ----------------------------------------------------------------------------
            for (const w of walls) seams(w, y(0), top, C.seam);
            for (const w of walls) w.done();
            yield;
            const geo = body.geometry();
            made.push(geo);
            const mesh = new Mesh(geo, mat);
            mesh.castShadow = mesh.receiveShadow = true;
            mesh.name = g.address ?? 'estate block';
            group.add(mesh, ...signs.meshes);
        })(), g.id).catch((e: unknown) => console.warn(`${g.id}: not built`, e));
        ctx.onUnmounted(() => { for (const d of made) d.dispose(); mat.dispose(); signs.dispose(); });
        return () => <primitive object={group} />;

        /** balconies on the two upper storeys and a fenced patio on the ground, between a0 and a1 */
        function balconyStack(w: TileWall, a0: number, a1: number, depth: number) {
            for (let lv = 0; lv < 3; lv++) {
                const yb = y(lv * F);
                if (lv > 0) w.block(a0, a1, yb - 0.22, yb, 0, depth, C.slab);
                else {
                    const gd = ground(0, s * (VW + 2));
                    w.block(a0 - 0.6, a1 + 0.6, gd - 0.05, yb, 0, depth + 0.8, C.slab);
                }
                const d = lv > 0 ? depth : depth + 0.8, e0 = lv > 0 ? a0 : a0 - 0.6, e1 = lv > 0 ? a1 : a1 + 0.6;
                const h = 1.1;
                w.block(e0, e1, yb + h - 0.05, yb + h, d - 0.05, d, C.rail);
                w.block(e0, e1, yb + 0.08, yb + 0.12, d - 0.05, d, C.rail);
                for (let a = e0; a <= e1 + 1e-6; a += 0.11) w.block(a - 0.012, a + 0.012, yb + 0.05, yb + h, d - 0.035, d - 0.01, C.rail);
                for (const e of [e0, e1 - 0.03]) {
                    w.block(e, e + 0.03, yb + h - 0.05, yb + h, 0, d, C.rail);
                    for (let q = 0.1; q < d; q += 0.11) w.block(e + 0.005, e + 0.025, yb + 0.05, yb + h, q, q + 0.02, C.rail);
                }
            }
        }
    });
}

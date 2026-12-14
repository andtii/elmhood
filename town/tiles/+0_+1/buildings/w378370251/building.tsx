// Handverksgatan 19 (OSM w378370251): a long three-storey 1950s block of flats along Kvarngatan, at
// the north end of Hantverksgatan.
//   - The south front (Kvarngatan) is cream render on a grey plinth, with a repeating pattern: wide
//     two-light windows and pairs of narrow bathroom windows between stacks of projecting balconies.
//     There are corner balconies at both ends and double balconies in between, with light concrete
//     parapets, thin white posts and canopies over the top floor.
//   - The gables are buff brick.
//   - A low-pitched roof with a wide grey edge band, overhanging deeply at the gables.
//   - On the north side, facing the car park, are the stair entrances.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, gableRoof, type V3, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { TileWall } from '../../wall.ts';

const C = {
    render: new Color('#dcc183'),
    brick: new Color('#d4b97c'),
    plinth: new Color('#8f8e89'),
    white: new Color('#f1f0eb'),
    parapet: new Color('#d9d8d2'),
    rail: new Color('#5d6064'),
    roof: new Color('#55595e'),
    band: new Color('#a3a7aa'),
    soffit: new Color('#dedbd3'),
    glass: new Color('#34404b'),
    door: new Color('#6b4f36'),
    screen: new Color('#4a3a2e'),
};

// frame: u runs east (along Kvarngatan), v south (v = VS is the Kvarngatan front)
const UW = -26.4, UE = 26.4, VS = 6.08, VN = -6.08;
const PL = 0.6, FH = 2.8, EAVE = 8.75, PITCH = 0.2, T = 0.14, D = 1.3;
type Part = ['corner' | 'double' | 'wall', number];
const FRONT: Part[] = [['corner', 3.4], ['wall', 7.6], ['double', 5.0], ['wall', 7.6], ['double', 5.6], ['wall', 7.6], ['double', 5.0], ['wall', 7.6], ['corner', 3.4]];

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const gs = Math.max(ground(UW, VS + 1), ground(0, VS + 1), ground(UE, VS + 1));
    const z0 = gs + PL;
    const low = Math.min(ground(UW, VS), ground(UE, VS), ground(UW, VN), ground(UE, VN), gs) - 0.4;
    const y = (h: number) => z0 + h;
    const W = (VS - VN) / 2, eave = y(EAVE), ridge = eave + W * PITCH, top = eave - T;

    const walls: TileWall[] = [];
    const wall = (ou: number, ov: number, nu: number, nv: number, len: number) => {
        const w = new TileWall(body, f, ou, ov, nv, -nu, nu, nv, len);
        walls.push(w);
        return w;
    };
    const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.07, transom: null, sashes: 2, crown: false, recess: 0.14 };
    const narrow: WindowOptions = { ...win, sashes: 1 };
    const sill = (w: TileWall, a: number, wd: number, yy: number) => w.block(a - wd / 2 - 0.05, a + wd / 2 + 0.05, yy - 0.05, yy, -0.02, 0.08, C.band);

    const south = wall(UW, VS, 0, 1, UE - UW);     // a = 0 at the west end (left, seen from Kvarngatan)
    const north = wall(UE, VN, 0, -1, UE - UW);    // a = 0 at the east end
    const west = wall(UW, VN, -1, 0, VS - VN);     // a = 0 at the north corner
    const east = wall(UE, VS, 1, 0, VS - VN);      // a = 0 at the south corner
    for (const w of [south, north]) w.plain(0, w.len, y(0), top, C.render);
    for (const w of [west, east]) {
        w.plain(0, w.len, y(0), top, C.brick);
        body.tri(w.at(0, top), w.at(w.len, top), w.at(w.len / 2, ridge - T), C.brick, w.n);
        // faint brick courses
        for (let yy = y(0) + 0.3; yy < top; yy += 0.3) w.block(0, w.len, yy, yy + 0.012, 0, 0.004, C.brick.clone().multiplyScalar(0.92));
        w.window(w.len / 2, y(2 * FH + 1.0), 0.45, 0.6, narrow);
    }
    for (const w of walls) w.plain(0, w.len, low, y(0), C.plinth);

    const shown = new Group();
    const made: { dispose(): void }[] = [];
    ctx.onUnmounted(() => { for (const d of made) d.dispose(); });
    // built a part a frame (world/steps.ts): it is a lot for one
    void inParts(ctx, shown, (function* () {
        // ---- the Kvarngatan front ----
        let a = 0;
        for (const [kind, len] of FRONT) {
            if (kind === 'wall') {
                for (let L = 0; L < 3; L++) {
                    const ys = y(L * FH + 0.85);
                    for (const [d, wd, o] of [[2.1, 1.3, win], [3.6, 0.35, narrow], [4.4, 0.35, narrow], [6.0, 1.3, win]] as const) {
                        south.window(a + d, ys, wd, 1.2, o); sill(south, a + d, wd, ys);
                    }
                }
            } else {
                const units = kind === 'double' ? [[a, a + len / 2], [a + len / 2, a + len]] : [[a, a + len]];
                for (const [u0, u1] of units) for (let L = 0; L < 3; L++) balcony(u0, u1, L, kind === 'corner' && a === 0 ? 'w' : kind === 'corner' ? 'e' : 'm');
                if (kind === 'double') for (let L = 0; L < 3; L++) south.block(a + len / 2 - 0.06, a + len / 2 + 0.06, y(L * FH), y(L * FH + 2.55), 0, D, C.parapet);
                // thin white posts at the front corners, up to the top canopy
                for (const p of [a + 0.05, a + len - 0.05]) south.block(p - 0.04, p + 0.04, ground(UW + p, VS + D) - 0.05, y(2 * FH + 2.45), D - 0.1, D - 0.02, C.white);
            }
            a += len;
        }
        for (const p of [0.6, 26.4, south.len - 0.6]) south.block(p - 0.05, p + 0.05, low + 0.3, top - 0.1, 0.05, 0.15, C.band);

        yield;
        // ---- the north side: four stair entrances, tall stair windows, flats between ----
        const stairs = [7.5, 20.0, 32.8, 45.3];
        for (const s of stairs) {
            north.door(s, y(-0.45), 1.2, 2.3, { colour: C.door, casing: C.white, glazed: 0.5, sash: C.white, crown: false });
            north.block(s - 1.0, s + 1.0, y(2.0), y(2.1), 0, 1.0, C.band);
            for (let L = 1; L < 3; L++) north.window(s, y(L * FH - 0.6), 1.0, 1.4, narrow);
            const gd = ground(UE - s, VN - 1.2);
            const n = Math.max(1, Math.round((y(-0.45) - gd) / 0.17));
            for (let i = 0; i < n; i++) north.block(s - 0.9, s + 0.9, gd, y(-0.45) - (i * (y(-0.45) - gd)) / n, 0, 1.1 - i * (0.7 / n), C.plinth);
        }
        for (let b = 2.0; b < north.len - 1.5; b += 2.6) {
            if (stairs.some((s) => Math.abs(s - b) < 1.6)) continue;
            for (let L = 0; L < 3; L++) { const ys = y(L * FH + 0.85); north.window(b, ys, 1.2, 1.2, win); sill(north, b, 1.2, ys); }
        }

        yield;
        // ---- the roof: low pitch, the wide grey edge band, deep gable overhangs ----
        const over = 0.5, go = 0.9;
        gableRoof(body, f.sub(0, 0, 0), { u0: UW, u1: UE, W, eave, ridge, over, gableOver: [go, go], thick: T, colour: C.roof, under: C.soffit, fascia: C.band });
        {
            const ye = eave - over * PITCH, hb = 0.45;
            for (const s of [-1, 1]) {
                const v = s * (W + over);
                frameBox(body, f, UW - go, UE + go, v - 0.03, v + 0.03, ye - hb, ye + 0.02, C.band);
            }
            // the band along the gable rakes
            for (const u of [UW - go, UE + go]) {
                const P = (v: number, yy: number): V3 => f.P(u, v, yy);
                const n = f.N(Math.sign(u), 0, 0);
                for (const s of [-1, 1]) {
                    const ve = s * (W + over);
                    body.quad(P(0, ridge + 0.03), P(ve, ye + 0.02), P(ve, ye - hb), P(0, ridge - hb), C.band, n);
                }
            }
        }
        for (const u of [-15, 0, 15]) frameBox(body, f, u, u + 0.6, -1.2, -0.6, ridge - 0.4, ridge + 0.5, C.band);

        yield;
        // ---- assemble ----------------------------------------------------------------------------
        for (const w of walls) w.done();
        const geo = body.geometry();
        const mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'Handverksgatan 19';
        shown.add(mesh);
        made.push({ dispose: () => { geo.dispose(); mat.dispose(); } });
    })(), 'w378370251').catch((e: unknown) => console.warn('w378370251: not built', e));
    return () => <primitive object={shown} />;

    /** one balcony on the Kvarngatan front between a0 and a1, on storey L */
    function balcony(a0: number, a1: number, L: number, end: 'w' | 'e' | 'm') {
        const yb = y(L * FH), wd = a1 - a0;
        // the door and the window behind it
        south.door(a0 + 0.85, yb + 0.02, 0.8, 2.1, { colour: C.white, casing: C.white, glazed: 0.75, sash: C.white, crown: false });
        south.window(a1 - Math.min(1.1, wd * 0.33), yb + 0.85, Math.min(1.3, wd * 0.4), 1.2, win);
        // slab, parapets, rail
        south.block(a0, a1, yb - 0.18, yb, 0, D, C.parapet);
        south.block(a0, a1, yb, yb + 1.0, D - 0.07, D, C.parapet);
        for (const [s0, s1] of [[a0, a0 + 0.07], [a1 - 0.07, a1]] as const) {
            const open = (end === 'w' && s0 === a0) || (end === 'e' && s1 === a1);
            if (open || end === 'm') south.block(s0, s1, yb, yb + 1.0, 0.0, D, C.parapet);
        }
        south.block(a0, a1, yb + 1.0, yb + 1.05, D - 0.06, D + 0.01, C.rail);
        if (L === 0) {
            // the ground-floor patios have dark lattice screens on top of the parapet
            south.block(a0 + 0.1, a0 + Math.min(1.6, wd * 0.5), yb + 1.05, yb + 1.75, D - 0.05, D - 0.02, C.screen);
        }
        if (L === 2) {
            // a canopy over the top balcony
            const P = (aa: number, out: number, yy: number) => south.at(aa, yy, out);
            const yt = yb + 2.55;
            body.quad(P(a0, 0, yt + 0.25), P(a1, 0, yt + 0.25), P(a1, D + 0.1, yt), P(a0, D + 0.1, yt), C.band, f.N(0, 0.2, 1));
            body.quad(P(a1, D + 0.1, yt - 0.06), P(a1, 0, yt + 0.19), P(a0, 0, yt + 0.19), P(a0, D + 0.1, yt - 0.06), C.soffit, f.N(0, -0.2, -1));
            south.block(a0, a1, yt - 0.12, yt, D, D + 0.12, C.band);
        }
    }
});

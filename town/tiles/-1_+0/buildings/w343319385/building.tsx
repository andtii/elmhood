// IKEA Museum, IKEAgatan 5 (OSM w343319385): IKEA's first shop, from 1958, put back to Claes
// Knutson's drawings in 2016. A long white rendered box on a dark ground floor. Along its west front
// runs a raised gallery behind a thick white board-marked parapet, with V-shaped pillars carrying
// the wall above; it is open at the south end, where the parapet turns the corner. The same white
// band comes down as the stair to the street. North of the stair the ground floor is glass behind
// big V pillars; south of it the dark wall stands on a concrete platform with steps and doors. Slim
// windows in pairs high on the north part and along the south end, the lit IKEA sign over each, a
// raised roof over the middle (the lantern of 2016) and a steel flue. See refs.md.
//
// You can climb the stair and walk the gallery: collider() follows the same shapes.
import { component } from 'sigx';
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, Signs, TileWall, createBuildingMaterial, cylinder, flatRoof, frameBox, recess, wallMaker, type GenBuilding, type SignStyle, type V3, type Wall, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { environment } from '../../../../../apps/client/src/sky/environment.ts';
import { ikeaLogo } from '../../ikea.ts';

const C = {
    white: new Color('#ecebe6'),
    parapet: new Color('#f1f0ec'),
    dark: new Color('#2b2e32'),
    panel: new Color('#33373b'),
    frame: new Color('#1d1f21'),
    floor: new Color('#8d8b86'),
    concrete: new Color('#a9a7a1'),
    roof: new Color('#5d6062'),
    steel: new Color('#26282a'),
    flue: new Color('#a7abae'),
};

// Frame: u runs south, v west. The footprint (u, v): its north end is not quite square.
const N = -43.1, S = 43.5, W = 9.4, E = -9.4;
const RING: [number, number][] = [[N, W], [-43.5, -7.4], [37.3, E], [S, E], [S, W]];
/** heights above the building's base (the street is about 1.3 m below it) */
const LOW = -2.2, TOP = 7.3, GROUND = -1.32, FLOOR = 1.15, PARAPET = 2.3, SOFFIT = 4.0;
/** the concrete platform along the dark ground floor: its top, how far it comes out */
const PLAT = GROUND + 0.45, PLAT_OUT = 2.4;
/** along the west front, metres from the north end: the glass ground floor, the stair, the gallery (to the south corner) */
const GLASS: [number, number] = [0.3, 24.4], GLASS_TOP = 1.05, FOOT = 25, LAND: [number, number] = [30.2, 32], GAL0 = 30.2, LEN = S - N;
const DEEP = 2.2, OUT = 1.6;
/** the big V pillars of the glass ground floor, the gallery's, and where the parapet ends round the corner */
const GROUND_VEES = [2.9, 9.8, 16.7, 23.4], GALLERY_VEES = [33.6, 41.1, 48.6, 56.1, 63.6, 71.1, 78.6, 85.6], RETURN = 4.2;
/** steps up onto the platform (centres along the west front), and doors in the dark wall [centre, width] */
const STEPS = [36, 57.5, 76.5], DOORS: [number, number][] = [[38.6, 1.0], [52.2, 1.8], [54.1, 1.0], [66.8, 1.0], [80.2, 1.8]];
/** the slim windows high on the north part, in pairs: where each pair starts, and their sill and height */
const PAIRS = [3.1, 6.6, 10.1, 13.6, 17.1], BAND = 2.7, BAND_H = 0.55;

const ribbon: WindowOptions = { casing: C.frame, casingW: 0.06, sash: C.frame, sashes: 1, transom: null, crown: false, recess: 0.12 };

/** A V-shaped pillar on wall w: two legs from one foot at (a, y0), spreading to `spread` apart at y1. */
function vee(m: MeshBuilder, w: Wall, a: number, y0: number, y1: number, spread: number, out: number, thick = 0.3, foot = 0.22, head = 0.34) {
    for (const s of [-1, 1]) {
        const A0 = a + s * 0.02 - foot * (s < 0 ? 1 : 0), B0 = A0 + foot;
        const A1 = a + s * (spread / 2) - head / 2, B1 = A1 + head;
        const P = (x: number, y: number, o: number): V3 => w.at(x, y, o);
        for (const [o, n] of [[out, 1], [out - thick, -1]] as const)
            m.quad(P(A0, y0, o), P(B0, y0, o), P(B1, y1, o), P(A1, y1, o), C.parapet, [w.n[0] * n, 0, w.n[2] * n]);
        for (const [x0, x1, k] of [[A0, A1, -1], [B0, B1, 1]] as const)
            m.quad(P(x0, y0, out), P(x0, y0, out - thick), P(x1, y1, out - thick), P(x1, y1, out), C.parapet, w.f.N(w.tu * k, w.tv * k, 0));
    }
}

/** A steel railing along wall w from a0 to a1, `out` in front, from y: posts, a top rail and a middle one. */
function railing(w: Wall, a0: number, a1: number, y: number, out: number, h = 1.0, step = 1.5) {
    const n = Math.max(1, Math.round((a1 - a0) / step));
    for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        w.block(a - 0.025, a + 0.025, y, y + h, out - 0.025, out + 0.025, C.steel);
    }
    w.block(a0 - 0.03, a1 + 0.03, y + h - 0.04, y + h, out - 0.035, out + 0.035, C.steel);
    w.block(a0, a1, y + h * 0.45, y + h * 0.45 + 0.025, out - 0.015, out + 0.015, C.steel);
}

/** What you bump into and stand on: the ground floor, the room behind the gallery, stair, parapet and platform. */
export function collider(gen: GenBuilding) {
    const f = LocalFrame.of(gen), m = new MeshBuilder();
    const box = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) => frameBox(m, f, u0, u1, v0, v1, y0, y1, C.white);
    const g0 = N + GAL0;
    box(-43.4, S, E, W, LOW, FLOOR);
    box(-43.4, g0, E, W, FLOOR, TOP);
    box(g0, S, E, W - DEEP, FLOOR, TOP);
    box(g0, S, W - DEEP, W, SOFFIT, TOP);
    box(N + LAND[1], S, W - 0.2, W, FLOOR, PARAPET);
    box(S, S + 0.25, W - RETURN, W, FLOOR - 0.25, PARAPET);
    // the stair: a ramp, the landing, and the wall beside them
    const u0 = N + FOOT, u1 = N + LAND[0], u2 = N + LAND[1], p = f.P, slope = f.N(-1, 0, 1);
    m.quad(p(u0, W, GROUND), p(u1, W, FLOOR), p(u1, W + OUT, FLOOR), p(u0, W + OUT, GROUND), C.white, slope);
    box(u1, u2, W, W + OUT, LOW, FLOOR);
    for (const v of [W + OUT - 0.12, W + OUT])
        m.quad(p(u0, v, GROUND - 0.5), p(u1, v, FLOOR - 0.5), p(u1, v, FLOOR + 1.1), p(u0, v, GROUND + 1.1), C.white, f.N(0, v > W + OUT - 0.1 ? 1 : -1, 0));
    box(u1, u2, W + OUT - 0.12, W + OUT, FLOOR, PARAPET);
    box(u2 - 0.12, u2, W, W + OUT, FLOOR, PARAPET);
    // the platform, and a ramp where each flight of steps is
    box(u2, S, W, W + PLAT_OUT, LOW, PLAT);
    for (const a of STEPS) {
        const s0 = N + a - 1, s1 = N + a + 1, o = W + PLAT_OUT;
        m.quad(p(s0, o, PLAT), p(s1, o, PLAT), p(s1, o + 0.7, GROUND), p(s0, o + 0.7, GROUND), C.white, f.N(0, 0.55, 1));
    }
    // the railing in front of the glass, open at the door
    for (const [a0, a1] of [[GLASS[0], 5.1], [8.1, GLASS[1]]]) box(N + a0, N + a1, W + 1.28, W + 1.34, GROUND - 0.3, GROUND + 1.0);
    return m.trimesh();
}

export default component<BuildingDetailProps>((ctx) => {
    const f = LocalFrame.of(ctx.props.gen);
    const body = new MeshBuilder(), signs = new Signs();
    const { walls, wall } = wallMaker(body, f);
    const west = wall(N, W, 0, 1, LEN), south = wall(S, W, 1, 0, W - E), north = wall(N - 0.2, -7.4, -1, 0, W + 7.4);
    const east = wall(37.3, E, 0, -1, 80.8);

    // built a part a frame (world/steps.ts): all of it at once was a stall of its own
    const group = new Group(), mat = createBuildingMaterial(), made: { dispose(): void }[] = [];
    let tick = 0;
    void inParts(ctx, group, (function* () {
        // ---- the walls: white render over a dark ground floor ------------------------------------
        for (const w of [west, south, north, east]) {
            w.plain(0, w.len, FLOOR, TOP, C.white);
            w.plain(0, w.len, LOW, FLOOR, C.dark);
            w.block(0, w.len, TOP - 0.1, TOP + 0.12, 0, 0.06, C.roof);
        }

        yield;
        // ---- the glass ground floor at the north end, behind big V pillars -----------------------
        {
            const [a0, a1] = GLASS, y0 = GROUND - 0.1;
            const back = recess(body, f, west, a0, a1, y0, GLASS_TOP, 0.6, C.dark, C.floor);
            const bay = 1.75, door = 6.6 - a0;
            for (let a = bay / 2; a + bay / 2 <= a1 - a0 + 0.01; a += bay) {
                if (Math.abs(a - door) < bay * 0.9) continue;
                back.window(a, GROUND + 0.12, bay - 0.08, GLASS_TOP - GROUND - 0.2, { ...ribbon, recess: 0.05, casingW: 0.04 });
            }
            back.door(door, GROUND, 2.0, 2.2, { colour: C.frame, casing: C.frame, double: true, glazed: 0.9, sash: C.frame, crown: false });
            back.done();
            for (const a of GROUND_VEES) vee(body, west, a, y0, GLASS_TOP, 1.75, 0.02, 0.36, 0.26, 0.5);
            // the glass turns the corner: two bays on the north side
            for (const a of [north.len - 2.0, north.len - 5.1]) north.window(a, GROUND + 0.12, 2.9, GLASS_TOP - GROUND - 0.2, { ...ribbon, sashes: 2, recess: 0.08 });
            // a black railing along the pavement in front of it, open at the door
            for (const [r0, r1] of [[GLASS[0], 5.1], [8.1, GLASS[1]]]) railing(west, r0, r1, GROUND - 0.02, 1.31, 1.0, 2.3);
        }
        // the slim windows high up, in pairs with dark panels between: on the west front and the north end
        const pairs = (w: Wall, starts: number[]) => {
            for (const s of starts) {
                for (const k of [0.75, 2.25]) w.window(s + k, BAND, 1.42, BAND_H, ribbon);
                w.block(s + 1.48, s + 1.52, BAND, BAND + BAND_H, 0, 0.03, C.frame);
            }
            for (let i = 0; i + 1 < starts.length; i++) w.block(starts[i] + 3.06, starts[i + 1] - 0.06, BAND - 0.06, BAND + BAND_H + 0.06, 0, 0.015, C.frame);
        };
        pairs(west, PAIRS);
        pairs(north, [1.6, 5.1, 8.6, 12.1]);

        yield;
        // ---- the gallery: open to the west and at the south end ----------------------------------
        {
            west.holes.push([GAL0, LEN, FLOOR, SOFFIT]);
            south.holes.push([0, DEEP, FLOOR, SOFFIT]);
            const back = new TileWall(body, f, ...west.uv(GAL0, -DEEP), west.tu, west.tv, west.nu, west.nv, LEN - GAL0);
            back.plain(0, LEN - GAL0, FLOOR, SOFFIT, C.dark);
            for (let a = 1.6; a + 1.5 < LEN - GAL0; a += 3.1) back.window(a, FLOOR + 0.25, 2.9, SOFFIT - FLOOR - 0.45, { ...ribbon, sashes: 2, recess: 0.06 });
            back.door(27.5, FLOOR, 1.8, 2.3, { colour: C.frame, casing: C.frame, double: true, glazed: 0.9, sash: C.frame, crown: false });
            back.done();
            const at = (a: number, o: number, y: number) => west.at(a, y, o);
            body.quad(at(GAL0, 0, SOFFIT), at(GAL0, -DEEP, SOFFIT), at(LEN, -DEEP, SOFFIT), at(LEN, 0, SOFFIT), C.white, [0, -1, 0]);
            body.quad(at(GAL0, 0, FLOOR), at(LEN, 0, FLOOR), at(LEN, -DEEP, FLOOR), at(GAL0, -DEEP, FLOOR), C.floor, [0, 1, 0]);
            west.block(GAL0, GAL0 + 0.05, FLOOR, SOFFIT, -DEEP, 0, C.white);
            // the parapet: a thick white band, its inner face, and round the south corner
            west.block(LAND[1], LEN, FLOOR - 0.25, PARAPET, -0.2, 0.05, C.parapet);
            body.quad(at(LAND[1], -0.2, FLOOR), at(LEN, -0.2, FLOOR), at(LEN, -0.2, PARAPET), at(LAND[1], -0.2, PARAPET), C.parapet, f.N(0, -1, 0));
            south.block(-0.05, RETURN, FLOOR - 0.25, PARAPET, -0.2, 0.25, C.parapet);
            // the pillars stand behind the parapet, and a black railing runs on top of it
            for (const a of GALLERY_VEES) vee(body, west, a, FLOOR, SOFFIT, 2.0, -0.32);
            railing(west, LAND[1] + 0.2, LEN - 0.1, PARAPET, -0.08, 0.9);
            railing(south, 0.1, RETURN - 0.1, PARAPET, 0.08, 0.9);
        }

        yield;
        // ---- the dark ground floor south of the stair: its doors, and the platform it stands on --
        for (const [a, w] of DOORS) {
            west.block(a - w / 2 - 0.05, a + w / 2 + 0.05, PLAT, PLAT + 2.25, 0, 0.02, C.frame);
            west.block(a - w / 2, a + w / 2, PLAT, PLAT + 2.2, 0, 0.035, C.panel);
            if (w > 1.2) west.block(a - 0.01, a + 0.01, PLAT, PLAT + 2.2, 0, 0.04, C.frame);
            west.block(a + w / 2 - 0.16, a + w / 2 - 0.1, PLAT + 1.0, PLAT + 1.05, 0.03, 0.09, C.flue);
        }
        {
            const a0 = LAND[1];
            west.block(a0, LEN, GROUND - 0.3, PLAT, 0, PLAT_OUT, C.concrete);
            west.block(a0, LEN, PLAT - 0.02, PLAT + 0.01, PLAT_OUT - 0.25, PLAT_OUT + 0.02, C.floor);
            for (const a of STEPS) {
                for (const [k, o] of [[1, 0.25], [2, 0.5]] as const) west.block(a - 1, a + 1, GROUND - 0.3, PLAT - (k * 0.45) / 3, PLAT_OUT, PLAT_OUT + o + 0.2, C.concrete);
                // a black handrail down the south side of each flight
                const p = (o: number, y: number) => west.at(a + 1.05, y, o);
                body.quad(p(PLAT_OUT - 0.6, PLAT + 0.9), p(PLAT_OUT + 0.8, GROUND + 0.9), p(PLAT_OUT + 0.8, GROUND + 0.95), p(PLAT_OUT - 0.6, PLAT + 0.95), C.steel, west.n);
                for (const [o, y] of [[PLAT_OUT - 0.6, PLAT], [PLAT_OUT + 0.8, GROUND]] as const) west.block(a + 1.03, a + 1.07, y, y + 0.95, o - 0.02, o + 0.02, C.steel);
            }
        }
        // the south end's dark ground floor: a glazed door with a lamp each side
        // (the land is higher there than in the street)
        const [sx, , sz] = south.at(11, 0, 0.6), sill = Math.max(GROUND, ctx.props.heightAt(sx, sz) - ctx.props.gen.base + 0.05);
        south.door(11, sill, 1.8, 2.3, { colour: C.frame, casing: C.frame, double: true, glazed: 0.85, sash: C.frame, crown: false });
        for (const a of [9.7, 12.3]) south.block(a - 0.09, a + 0.09, sill + 2.1, sill + 2.3, 0, 0.12, C.steel);
        // the slim windows along the south end, a wider one first, in a dark band
        {
            const y = PARAPET - 0.15, h = 1.1, wins: [number, number][] = [[4.9, 3.4], [7.9, 1.8], [10.3, 1.8], [12.7, 1.8], [15.1, 1.8], [17.5, 1.8]];
            for (const [a, w] of wins) south.window(a, y, w, h, { ...ribbon, sashes: w > 2 ? 2 : 1 });
            for (let i = 0; i + 1 < wins.length; i++) {
                const [a, w] = wins[i], [b, v] = wins[i + 1];
                south.block(a + w / 2 + 0.06, b - v / 2 - 0.06, y - 0.06, y + h + 0.06, 0, 0.015, C.frame);
            }
        }

        yield;
        // ---- the stair down from the gallery -----------------------------------------------------
        {
            const n = 15, run = (LAND[0] - FOOT) / n, rise = (FLOOR - GROUND) / n;
            for (let i = 0; i < n; i++) {
                const a = FOOT + i * run, y = GROUND + (i + 1) * rise;
                west.block(a, a + run + 0.02, y - rise - 0.25, y, 0, OUT - 0.1, C.floor);
                body.quad(west.at(a, y - rise, 0), west.at(a, y, 0), west.at(a, y, OUT - 0.14), west.at(a, y - rise, OUT - 0.14), C.floor, f.N(-1, 0, 0));
            }
            west.block(LAND[0], LAND[1] - 0.03, FLOOR - 0.3, FLOOR, 0, OUT - 0.1, C.floor);
            // the white stair band (the parapet folded down): its outer face, its inner face and its top
            const p = (a: number, y: number, o: number) => west.at(a, y, o);
            const slab = (o: number, n1: number) => {
                body.quad(p(FOOT, GROUND - 0.3, o), p(LAND[0], FLOOR - 0.5, o), p(LAND[0], FLOOR + 0.75, o), p(FOOT, GROUND + 0.75, o), C.parapet, f.N(0, n1, 0));
                body.quad(p(LAND[0], FLOOR - 0.5, o), p(LAND[1], FLOOR - 0.5, o), p(LAND[1], PARAPET, o), p(LAND[0], FLOOR + 0.75, o), C.parapet, f.N(0, n1, 0));
            };
            slab(OUT, 1); slab(OUT - 0.14, -1);
            body.quad(p(FOOT, GROUND + 0.75, OUT), p(LAND[0], FLOOR + 0.75, OUT), p(LAND[0], FLOOR + 0.75, OUT - 0.14), p(FOOT, GROUND + 0.75, OUT - 0.14), C.parapet, [0, 1, 0]);
            body.quad(p(FOOT, GROUND - 0.3, OUT), p(FOOT, GROUND + 0.75, OUT), p(FOOT, GROUND + 0.75, OUT - 0.14), p(FOOT, GROUND - 0.3, OUT - 0.14), C.parapet, f.N(-1, 0, 0));
            body.quad(p(LAND[1], FLOOR - 0.5, 0), p(LAND[1], FLOOR - 0.5, OUT), p(LAND[1], PARAPET, OUT), p(LAND[1], PARAPET, 0), C.parapet, f.N(1, 0, 0));
            body.quad(p(LAND[1] - 0.12, FLOOR, 0), p(LAND[1] - 0.12, FLOOR, OUT), p(LAND[1] - 0.12, PARAPET, OUT), p(LAND[1] - 0.12, PARAPET, 0), C.parapet, f.N(-1, 0, 0));
            // its black railing, on top of the band
            body.quad(p(FOOT, GROUND + 1.6, OUT - 0.07), p(LAND[0], FLOOR + 1.6, OUT - 0.07), p(LAND[0], FLOOR + 1.65, OUT - 0.07), p(FOOT, GROUND + 1.65, OUT - 0.07), C.steel, f.N(0, 1, 0));
            for (let k = 0; k <= 4; k++) {
                const a = FOOT + 0.2 + (k / 4) * (LAND[0] - FOOT - 0.4), y = GROUND + ((a - FOOT) / (LAND[0] - FOOT)) * (FLOOR - GROUND);
                west.block(a - 0.025, a + 0.025, y + 0.75, y + 1.65, OUT - 0.095, OUT - 0.045, C.steel);
            }
            railing(west, LAND[0], LAND[1], FLOOR + 0.75, OUT - 0.07, 0.9, 1.8);
        }

        yield;
        // ---- the roof: flat, the raised middle (the lantern of 2016) and a steel flue ------------
        flatRoof(body, f, RING, TOP - 0.02, 0, 0.02, C.roof, C.roof, C.white);
        {
            const u0 = N + 14, u1 = S - 5, v0 = E + 1.5, v1 = W - 3, top = TOP + 1.35;
            frameBox(body, f, u0, u1, v0, v1, TOP, top, C.white);
            frameBox(body, f, u0 - 0.05, u1 + 0.05, v0 - 0.05, v1 + 0.05, top, top + 0.1, C.roof);
            // its clerestory, on the side towards IKEA1, and the glazing along its top
            const side = wall(u1, v0, 0, -1, u1 - u0);
            for (let a = 1.5; a + 1.5 < side.len; a += 3) side.pane(a - 1.3, a + 1.3, TOP + 0.35, top - 0.2, 0.01, (a * 0.137) % 1);
            frameBox(body, f, u0 + 3, u1 - 3, -2.2, 0.8, top, top + 0.35, C.roof);
        }
        cylinder(body, f, N + 10, -1, 0.3, TOP - 0.1, TOP + 3.7, 0, Math.PI * 2, C.flue, 12);
        cylinder(body, f, N + 10, -1, 0.36, TOP + 3.6, TOP + 3.75, 0, Math.PI * 2, C.flue, 12);

        yield;
        // ---- the exhibition's posters behind the glass at the north end: one picture for them all --
        {
            const A0 = 3.4, A1 = 20.4, PW = 1.5;
            const posters: [number, string, string, string[]][] = [
                [4.3, '#f3ead2', '#c2342c', ['IKEA genom tiderna', 'Through the ages']],
                [8.3, '#26402e', '#e9f0d2', ['Våra rötter', 'Our Roots']],
                [12.6, '#d6dd3c', '#26292c', ['Hej Ingvar', 'The playful entrepreneur']],
                [19.5, 'rainbow', '#ffffff', ['Demokratisk', 'Design', 'Democratic Design']],
            ];
            const style: SignStyle = {
                bg: null,
                draw: (c, w, h) => {
                    const k = w / (A1 - A0), pw = PW * k;
                    for (const [a, bg, fg, lines] of posters) {
                        const x = (a - PW / 2 - A0) * k;
                        if (bg === 'rainbow') {
                            const g = c.createLinearGradient(x, h, x + pw, 0);
                            ['#2f6fd0', '#22a06b', '#f2c618', '#ee7a1f', '#d8336d', '#7a3bb8'].forEach((col, i, all) => g.addColorStop(i / (all.length - 1), col));
                            c.fillStyle = g;
                        } else c.fillStyle = bg;
                        c.fillRect(x, 0, pw, h);
                        c.fillStyle = fg;
                        c.textAlign = 'left';
                        c.textBaseline = 'top';
                        lines.forEach((t, i) => { c.font = `${i ? 500 : 700} ${pw * (i ? 0.07 : 0.11)}px Helvetica, Arial, sans-serif`; c.fillText(t, x + pw * 0.08, h * 0.06 + i * pw * 0.13, pw * 0.86); });
                    }
                },
            };
            signs.add([west.at(A0, GROUND + 0.15, -0.57), west.at(A1, GROUND + 0.15, -0.57)], 2.0, style);
        }

        yield;
        // ---- the signs: the IKEA logo, lit at night, over "Museum" in brushed steel letters --------
        const museum = { bg: null, fg: '#c3c6c8', weight: '500', lines: [{ text: 'Museum' }] };
        const sign = (w: Wall, a: number) => {
            signs.add([w.at(a, 5.1, 0.1), w.at(a + 2.65, 5.1, 0.1)], 1.1, ikeaLogo);
            signs.add([w.at(a - 0.1, 4.22, 0.06), w.at(a + 2.75, 4.22, 0.06)], 0.72, museum);
        };
        Object.assign(signs, { apart: true });   // a mesh each: the logo and the letters are lit by themselves at night
        sign(west, 3.1);
        sign(south, 3.3);
        // the logo's box behind the face, and the letters' lights
        for (const [w, a] of [[west, 3.1], [south, 3.3]] as const) w.block(a - 0.02, a + 2.67, 5.08, 6.22, 0, 0.09, C.frame);
        yield;
        // the signs' lights: their canvases are drawn here (Signs.meshes), so in a part of their own
        const lit = signs.meshes.map((m) => m.material as MeshStandardMaterial);
        for (const mat of lit) { mat.emissiveMap = mat.map; mat.emissive = new Color('#ffffff'); mat.emissiveIntensity = 0; }
        const light = () => { const k = Math.max(0, 1 - environment.daylight * 1.6); lit.forEach((mat, i) => { mat.emissiveIntensity = k * (i === 0 ? 0.5 : i % 2 ? 0.8 : 0.35); }); };
        light();
        tick = window.setInterval(light, 15_000);

        yield;
        for (const w of walls) w.done();
        yield;
        const geo = body.geometry();
        made.push(geo);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'IKEA Museum';
        group.add(mesh, ...signs.meshes);
    })(), 'w343319385').catch((e: unknown) => console.warn('w343319385: not built', e));
    ctx.onUnmounted(() => { clearInterval(tick); for (const d of made) d.dispose(); mat.dispose(); signs.dispose(); });
    return () => <primitive object={group} />;
});

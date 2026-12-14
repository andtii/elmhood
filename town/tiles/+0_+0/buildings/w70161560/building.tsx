// Kommunhuset, Stortorget 1 (OSM w70161560): Älmhult's town hall.
//   - The west wing faces the square (Södra Esplanaden): three storeys of ochre brick on a granite
//     plinth, eleven window bays, black lattice railings at the top-floor windows, and a hipped
//     dark roof with a copper-green eave band and three chimneys. The entrance is a light stone
//     portal over the middle three bays with two glazed doors and "KOMMUNHUS" on its lintel,
//     reached by wide granite steps, with a ramp and railings on the north side. An outdoor spiral
//     steel stair climbs the south gable.
//   - The doors are open ones: behind them is the lobby, Idéverkstan (hall.ts, lobby.ts), with the
//     idea wall, and beside it Historiken (historiken.ts), behind the three southern bays.
//   - A glazed link in dark teal glass, with a rounded glass stair tower on its south side, joins
//     it to the east block.
//   - The east block: two brick storeys of closely set white windows under a dark grey mansard
//     storey with a band of windows and small dormers.
// See refs.md. collider() replaces the generated massing: the same house with the lobby hollow.
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, frameBox, type GenBuilding, type WindowOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { addLamps, removeLamps } from '../../../../../apps/client/src/sky/lamps.ts';
import { Signs, cylinder, disc, downpipe, hipRoof, latticeRail, spiralStair, steps, wallMaker, windowWithSill } from '../../kit.ts';
import { CHAIRS, COLUMNS, COUNTER, DOOR, HDOOR, LANDING, MODEL, PALMS, PANEL, PART, PL, RAMP, ROOM, ROOM_U, STEPS, TABLE, UW0, UW1, VN, VS, WALL, WINDOW, X1, Z0, bayAt } from './hall.ts';
import { buildHistoriken, historikenFrame, historikenSolids } from './historiken.ts';
import { arc, buildLobby, roomFrame } from './lobby.ts';

const C = {
    brick: new Color('#9a7b4b'),
    stone: new Color('#d8d0bd'),
    granite: new Color('#8a8884'),
    white: new Color('#efeee9'),
    glass: new Color('#2f3a42'),
    roof: new Color('#4b5449'),
    copper: new Color('#5f9c80'),
    chimney: new Color('#3b3a38'),
    lattice: new Color('#1f2022'),
    door: new Color('#4e4536'),
    teal: new Color('#2e5a60'),
    mullion: new Color('#3b4448'),
    slate: new Color('#4a4f55'),
    steel: new Color('#c3c6c8'),
    pipe: new Color('#3f5a4e'),
};

// frame: u runs east, v south (hall.ts). East block u ∈ [UE0, UE1], v ∈ [VEN, VES]
const UE0 = -7.2, UE1 = 28.58, VEN = -6.63, VES = 12.97;
const LAMP_KEY = 'lobby w70161560', HIST_LAMP_KEY = 'historiken w70161560';
const F1 = 3.4, F = 3.1, WEAVE = PL + F1 + 2 * F + 0.45;      // west wing heights above the square
const EEAVE = PL + 2 * 3.1 + 0.3, MANS = 2.4;                          // east block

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
        const z0 = Z0;
        const low = Math.min(ground(UW0, VN), ground(UW0, VS), ground(UE1, VEN), ground(UE1, VES), z0) - 0.3;
        const y = (h: number) => z0 + h;
        const { walls, wall } = wallMaker(body, f);
        const signs = new Signs();

        const win: WindowOptions = { casing: C.white, sash: C.white, casingW: 0.08, transom: null, sashes: 2, crown: false, recess: 0.16 };
        const win3: WindowOptions = { ...win, sashes: 3, transom: 0.72 };
        const sill = (w: Parameters<typeof windowWithSill>[0], a: number, yy: number, wd: number, h: number, o = win) => windowWithSill(w, a, yy, wd, h, o, C.stone);

        yield;
        // ================================ the west wing ================================
        const WW = (UW1 - UW0) / 2, UWC = (UW0 + UW1) / 2;
        const eave = y(WEAVE), ridge = eave + WW * 0.5, top = eave - 0.18;
        const front = wall(UW0, VN, -1, 0, VS - VN);                  // the square, a = 0 at the north end
        const south = wall(UW0, VS, 0, 1, UW1 - UW0);                 // a = 0 at the square
        const north = wall(UW1, VN, 0, -1, UW1 - UW0);                // a = 0 at the east corner
        const eastN = wall(UW1, -4.4, 1, 0, -4.4 - VN);               // the courtyard side north of the link
        const eastS = wall(UW1 - 1.45, VS, 1, 0, VS - 7.25);          // and south of it
        const wing = [front, south, north, eastN, eastS];
        for (const w of wing) {
            w.plain(0, w.len, y(PL), top, C.brick);
            w.plain(0, w.len, low, y(PL), C.granite);
            for (const [a0, a1] of w === front ? [[0, bayAt(4) - 1.15], [bayAt(6) + 1.15, w.len]] as const : [[0, w.len]] as const) w.block(a0, a1, y(PL) - 0.04, y(PL) + 0.06, 0, 0.06, C.granite);
            w.block(0, w.len, top - 0.12, top, 0, 0.05, C.brick.clone().multiplyScalar(0.9));
        }
        const yG = y(PL + 0.75), y2 = y(PL + F1 + 0.8), y3 = y(PL + F1 + F + 0.65);
        const bc = bayAt;
        for (let i = 0; i < 11; i++) {
            sill(front, bc(i), y2, 1.2, 1.5);
            sill(front, bc(i), y3, 1.2, 1.75);
            latticeRail(body, front, bc(i), y3, 1.3, 0.62, C.lattice, 0.12);
            if (i < 3) sill(front, bc(i), yG, 1.6, 1.85, win3);
            if (i < 3 || i > 7) front.window(bc(i), y(PL - 0.7), 0.9, 0.42, { ...win, sashes: 1, casingW: 0.05 });
        }
        // what opens on the lobby: a frame in the middle of the wall, with the lobby's glass in it (lobby.ts)
        const frames = (a: number, wd: number, y0: number, y1: number, col: Color, uprights: number[], bar?: number) => {
            const v = a + VN, u = UW0 + WALL / 2, k = 0.04;
            front.holes.push([a - wd / 2, a + wd / 2, y0, y1]);
            const box = (v0: number, v1: number, ya: number, yb: number) => frameBox(body, f, u - k, u, v0, v1, ya, yb, col);
            box(v - wd / 2, v - wd / 2 + 0.07, y0, y1); box(v + wd / 2 - 0.07, v + wd / 2, y0, y1);
            box(v - wd / 2, v + wd / 2, y0, y0 + 0.07); box(v - wd / 2, v + wd / 2, y1 - 0.07, y1);
            for (const d of uprights) box(v + d - 0.03, v + d + 0.03, y0, y1);
            if (bar) box(v - wd / 2, v + wd / 2, bar - 0.025, bar + 0.025);
            // the outer half of the reveal (the room draws the frame's and the reveal's inner halves)
            const at = front.at, o = -WALL / 2, R = C.stone;
            body.quad(at(a - wd / 2, y0, 0.001), at(a - wd / 2, y1, 0.001), at(a - wd / 2 + 0.002, y1, o), at(a - wd / 2 + 0.002, y0, o), R, f.N(0, 1, 0));
            body.quad(at(a + wd / 2, y0, 0.001), at(a + wd / 2, y1, 0.001), at(a + wd / 2 - 0.002, y1, o), at(a + wd / 2 - 0.002, y0, o), R, f.N(0, -1, 0));
            body.quad(at(a - wd / 2, y1 - 0.002, 0.001), at(a + wd / 2, y1 - 0.002, 0.001), at(a + wd / 2, y1 - 0.002, o), at(a - wd / 2, y1 - 0.002, o), R, [0, -1, 0]);
            body.quad(at(a - wd / 2, y0 + 0.006, 0.001), at(a + wd / 2, y0 + 0.006, 0.001), at(a + wd / 2, y0 + 0.006, o), at(a - wd / 2, y0 + 0.006, o), R, [0, 1, 0]);
        };
        // bays 3 and 7 open on the lobby, 8 to 10 on Historiken
        yield; // (the windows are many: the front's tall windows and the doors in a part of their own)
        for (const i of [3, 7, 8, 9, 10]) {
            frames(bc(i), WINDOW.w, yG, yG + WINDOW.h, C.white, [-WINDOW.w / 6, WINDOW.w / 6], yG + 0.72 * WINDOW.h);
            front.block(bc(i) - WINDOW.w / 2 - 0.05, bc(i) + WINDOW.w / 2 + 0.05, yG - 0.07, yG, -0.02, 0.08, C.stone);
        }
        // the stone portal over the middle bays: two doorways (the client's sliding doors stand in
        // them), a glazed panel between, the name on the lintel
        {
            const p0 = bc(4) - 1.15, p1 = bc(6) + 1.15, yd = y(PL);
            frames(bc(5), PANEL.w, yd + PANEL.y, yd + PANEL.y + PANEL.h, C.door, []);
            for (const b of DOOR.bays) {
                const a = bc(b), e = DOOR.w / 2, o = -WALL / 2;
                front.holes.push([a - e, a + e, yd, yd + DOOR.h]);
                // the door's surround, in the wall's outer half
                front.block(a - e, a - e + 0.06, yd, yd + DOOR.h, o, 0.02, C.door);
                front.block(a + e - 0.06, a + e, yd, yd + DOOR.h, o, 0.02, C.door);
                front.block(a - e, a + e, yd + DOOR.h - 0.08, yd + DOOR.h, o, 0.02, C.door);
                body.quad(front.at(a - e, yd + 0.006, 0.02), front.at(a + e, yd + 0.006, 0.02), front.at(a + e, yd + 0.006, o), front.at(a - e, yd + 0.006, o), C.granite, [0, 1, 0]);
            }
            front.block(p0, p0 + 0.45, yd, yd + 3.55, 0, 0.28, C.stone);
            front.block(p1 - 0.45, p1, yd, yd + 3.55, 0, 0.28, C.stone);
            for (const a of [bc(4) + 0.75 + 0.05, bc(6) - 0.75 - 0.4]) front.block(a, a + 0.35, yd, yd + 2.9, 0, 0.2, C.stone);
            front.block(p0, p1, yd + 2.75, yd + 3.55, 0, 0.3, C.stone);
            front.block(p0 - 0.1, p1 + 0.1, yd + 3.55, yd + 3.68, 0, 0.36, C.stone);
            signs.add([front.at(bc(5) - 1.6, yd + 2.92, 0.31), front.at(bc(5) + 1.6, yd + 2.92, 0.31)], 0.48, { bg: null, fg: '#2a2622', font: 'Georgia, "Times New Roman", serif', weight: '600', spacing: 0.12, lines: [{ text: 'KOMMUNHUS' }] });
            signs.add([front.at(bc(5) - 0.5, yd + 1.5, 0.02 - WALL / 2 + 0.03), front.at(bc(5) + 0.5, yd + 1.5, 0.02 - WALL / 2 + 0.03)], 0.5, { bg: '#2e3a5c', fg: '#f2c14e', font: 'Fredoka, Nunito, system-ui, sans-serif', weight: '600', lines: [{ text: 'Idéverkstan', size: 1.3 }, { text: 'Kom in!', fg: '#ffffff' }] });
            // a landing in front of the doors, wide granite steps down from it, a ramp with railings to the north
            const gs = ground(UW0 - 4, bc(5) + VN), { a0, a1, o: lo } = LANDING, ra0 = RAMP.a0;
            front.block(a0, a1, low, yd - 0.01, 0, lo, C.granite);
            for (let i = 1; i < STEPS.n; i++) front.block(a0, a1, low, yd - 0.01 - (i * (yd - gs)) / STEPS.n, 0, lo + STEPS.tread * i, C.granite);
            const P = (a: number, o: number, yy: number) => front.at(a, yy, o), yr = (a: number) => gs + ((a - ra0) / (a0 - ra0)) * (yd - 0.01 - gs);
            body.quad(P(ra0, 0.02, gs + 0.02), P(a0, 0.02, yd - 0.01), P(a0, lo, yd - 0.01), P(ra0, lo, gs + 0.02), C.granite, f.N(0, 0, 1));
            body.quad(P(ra0, lo, low), P(a0, lo, low), P(a0, lo, yd - 0.01), P(ra0, lo, gs + 0.02), C.granite, front.n);
            for (const o of [0.1, lo - 0.06]) {
                for (let i = 0; i <= 5; i++) {
                    const a = ra0 + 0.05 + (i * (a0 - ra0 - 0.1)) / 5;
                    front.block(a - 0.025, a + 0.025, yr(a) - 0.05, yr(a) + 0.93, o - 0.025, o + 0.025, C.lattice);
                }
                for (const h of [0.45, 0.9]) {
                    body.quad(P(ra0, o + 0.025, gs + h), P(a0, o + 0.025, yd + h), P(a0, o + 0.025, yd + h + 0.05), P(ra0, o + 0.025, gs + h + 0.05), C.lattice, front.n);
                    body.quad(P(ra0, o - 0.025, gs + h), P(a0, o - 0.025, yd + h), P(a0, o - 0.025, yd + h + 0.05), P(ra0, o - 0.025, gs + h + 0.05), C.lattice, f.N(1, 0, 0));
                    body.quad(P(ra0, o - 0.025, gs + h + 0.05), P(a0, o - 0.025, yd + h + 0.05), P(a0, o + 0.025, yd + h + 0.05), P(ra0, o + 0.025, gs + h + 0.05), C.lattice, [0, 1, 0]);
                }
            }
        }
        yield; // (the windows are many: the downpipes and the side walls in a part of their own)
        for (const a of [0.35, front.len - 0.35]) downpipe(front, a, low + 0.3, top, C.pipe);
        // the gables and the courtyard side
        for (const a of [3.4, 7.7]) for (const yy of [yG, y2, y3]) sill(south, a, yy, 1.2, 1.5);
        south.door(12.4, y(PL + F1 + F + 0.05), 0.9, 2.2, { colour: C.white, casing: C.white, glazed: 0.7, sash: C.white, crown: false });
        south.window(12.4, y2, 0.9, 1.5, win);
        for (const a of [3.5, 7.7, 11.9]) for (const yy of [yG, y2, y3]) sill(north, a, yy, 1.2, 1.5);
        yield; // (the windows are many: the east walls in a part of their own)
        for (const w of [eastN, eastS]) for (let a = 1.6; a < w.len - 0.8; a += 3.29) for (const yy of [yG, y2, y3]) sill(w, a, yy, 1.2, 1.5);
        // the spiral stair at the south gable, up to a platform at the top-floor door
        {
            const su = UW1 - 2.8, sv = VS + 1.5, yt = y(PL + F1 + F);
            spiralStair(body, f, su, sv, 1.15, low + 0.3, yt, C.steel, 2.6, Math.PI);
            frameBox(body, f, su - 1.4, su + 1.2, VS, VS + 1.2, yt - 0.08, yt, C.steel);
            for (const [u0, u1, v0, v1] of [[su - 1.4, su + 1.2, VS + 1.15, VS + 1.2], [su - 1.4, su - 1.35, VS, VS + 1.2]] as const) frameBox(body, f, u0, u1, v0, v1, yt, yt + 1.0, C.steel);
        }
        hipRoof(body, f.sub(UWC, 0, Math.PI / 2), { u0: VN, u1: VS, W: WW, eave, ridge, over: 0.55, thick: 0.18, colour: C.roof, under: C.white, fascia: C.copper });
        // copper gutters round the eave, chimneys and a roof light
        {
            const ye = eave - 0.55 * 0.5 - 0.2, o = 0.6;
            frameBox(body, f, UW0 - o, UW1 + o, VN - o, VN - o + 0.14, ye - 0.14, ye + 0.02, C.copper);
            frameBox(body, f, UW0 - o, UW1 + o, VS + o - 0.14, VS + o, ye - 0.14, ye + 0.02, C.copper);
            frameBox(body, f, UW0 - o, UW0 - o + 0.14, VN - o, VS + o, ye - 0.14, ye + 0.02, C.copper);
            frameBox(body, f, UW1 + o - 0.14, UW1 + o, VN - o, VS + o, ye - 0.14, ye + 0.02, C.copper);
        }
        for (const v of [-11, 0, 11]) frameBox(body, f, UWC - 1.0, UWC - 0.1, v - 0.5, v + 0.5, ridge - 1.6, ridge + 0.9, C.chimney);
        frameBox(body, f, UW0 + 3.2, UW0 + 4.2, -0.5, 0.5, eave + 1.3, eave + 1.45, C.white);

        yield;
        // ================================ the glazed link ================================
        {
            const lu0 = UW1, lu1 = UE0, lv0 = -4.4, lv1 = 9.6, lt = y(WEAVE - 1.0);
            const lS = wall(lu0, lv1, 0, 1, lu1 - lu0), lN = wall(lu1, lv0, 0, -1, lu1 - lu0);
            for (const w of [lS, lN]) {
                w.plain(0, w.len, low, lt, C.teal);
                for (let a = 0; a <= w.len + 1e-6; a += w.len / 4) w.block(a - 0.05, a + 0.05, low, lt, 0, 0.08, C.mullion);
                for (const yy of [y(PL), y(PL + F1), y(PL + F1 + F)]) w.block(0, w.len, yy - 0.08, yy + 0.08, 0, 0.08, C.mullion);
                w.block(0, w.len, lt - 0.3, lt, 0, 0.1, C.mullion);
            }
            lS.door(lS.len / 2 + 1.2, y(PL), 1.8, 2.3, { colour: C.mullion, casing: C.mullion, glazed: 0.9, sash: C.mullion, crown: false });
            frameBox(body, f, lu0, lu1, lv0, lv1, lt - 0.12, lt, C.mullion);
            // the rounded glass stair tower on its south side
            const tu = (lu0 + lu1) / 2 - 0.6, tv = lv1, tr = 2.6, th = y(WEAVE - 0.4);
            cylinder(body, f, tu, tv, tr, low, th, -0.05, Math.PI + 0.05, C.teal, 18);
            for (let i = 0; i <= 8; i++) {
                const a = (i / 8) * Math.PI, cu = tu + (tr + 0.03) * Math.cos(a), cv = tv + (tr + 0.03) * Math.sin(a);
                frameBox(body, f, cu - 0.05, cu + 0.05, cv - 0.05, cv + 0.05, low, th, C.mullion);
            }
            for (const yy of [y(PL + 1.9), y(PL + F1 + 1.6), y(PL + F1 + F + 1.6)]) cylinder(body, f, tu, tv, tr + 0.04, yy - 0.06, yy + 0.06, -0.05, Math.PI + 0.05, C.mullion, 18);
            disc(body, f, tu, tv, tr + 0.15, th, -0.05, Math.PI + 0.05, C.mullion, 18);
        }

        yield;
        // ================================ the east block ================================
        {
            const t1 = y(EEAVE), sideN = wall(UE1, VEN, 0, -1, UE1 - UE0), sideS = wall(UE0, VES, 0, 1, UE1 - UE0), endE = wall(UE1, VES, 1, 0, VES - VEN);
            const blk = [sideN, sideS, endE];
            for (const w of blk) {
                w.plain(0, w.len, y(PL), t1, C.brick);
                w.plain(0, w.len, low, y(PL), C.granite);
                w.block(0, w.len, t1 - 0.25, t1, 0, 0.06, C.white);
            }
            for (const w of [sideN, sideS]) {
                for (let a = 1.3; a < w.len - 0.8; a += 1.85) {
                    sill(w, a, y(PL + 0.8), 1.2, 1.4);
                    sill(w, a, y(PL + 3.1 + 0.8), 1.2, 1.4);
                }
            }
            for (let a = 1.6; a < endE.len - 0.8; a += 2.4) { sill(endE, a, y(PL + 0.8), 1.2, 1.4); sill(endE, a, y(PL + 3.1 + 0.8), 1.2, 1.4); }
            // three round windows low on the south side, near the east end
            for (const a of [3.0, 4.2, 5.4]) {
                const n = 12, r = 0.3, yc = y(PL + 0.3), A = (t: number, k: number, o: number) => sideS.at(a + k * Math.cos(t), yc + k * Math.sin(t), o);
                for (let i = 0; i < n; i++) {
                    const t0 = (i / n) * Math.PI * 2, t2 = ((i + 1) / n) * Math.PI * 2;
                    body.tri(A(0, 0, 0.01), A(t0, r, 0.01), A(t2, r, 0.01), C.glass, sideS.n);
                    body.quad(A(t0, r, 0.02), A(t2, r, 0.02), A(t2, r + 0.08, 0.02), A(t0, r + 0.08, 0.02), C.white, sideS.n);
                }
            }
            // the mansard storey: a dark apron, a set-back wall with a band of windows, a low hipped top
            const inset = 0.7, ym = t1 + MANS, uA = UE0 + 0.01;
            const mN = wall(UE1 - inset, VEN + inset, 0, -1, UE1 - uA - inset), mS = wall(uA, VES - inset, 0, 1, UE1 - uA - inset), mE = wall(UE1 - inset, VES - inset, 1, 0, VES - VEN - 2 * inset);
            for (const w of [mN, mS, mE]) w.plain(0, w.len, t1 + 0.5, ym, C.slate);
            for (const w of [mN, mS]) for (let a = 1.3; a < w.len - 0.8; a += 1.85) w.window(a, t1 + 0.85, 1.1, 1.15, win);
            for (let a = 1.6; a < mE.len - 0.8; a += 2.4) mE.window(a, t1 + 0.85, 1.1, 1.15, win);
            // the apron from the brick eave up to the set-back wall
            const P = (u: number, v: number, yy: number) => f.P(u, v, yy);
            const ap = (a: [number, number], b: [number, number], c: [number, number], d: [number, number], n: [number, number]) => body.quad(P(a[0], a[1], t1), P(b[0], b[1], t1), P(c[0], c[1], t1 + 0.5), P(d[0], d[1], t1 + 0.5), C.slate, f.N(n[0], n[1], 1));
            ap([UE1 + 0.15, VEN - 0.15], [uA, VEN - 0.15], [uA, VEN + inset], [UE1 - inset, VEN + inset], [0, -1]);
            ap([uA, VES + 0.15], [UE1 + 0.15, VES + 0.15], [UE1 - inset, VES - inset], [uA, VES - inset], [0, 1]);
            ap([UE1 + 0.15, VES + 0.15], [UE1 + 0.15, VEN - 0.15], [UE1 - inset, VEN + inset], [UE1 - inset, VES - inset], [1, 0]);
            const MW = (VES - VEN) / 2 - inset, MC = (VES + VEN) / 2;
            hipRoof(body, f.sub(0, MC, 0), { u0: uA, u1: UE1 - inset, W: MW, eave: ym + 0.15, ridge: ym + 0.15 + MW * 0.12, over: 0.3, thick: 0.15, colour: C.slate, under: C.white, fascia: C.white });
            // small dormers in the top slope
            for (const side of [-1, 1]) for (let u = uA + 4; u < UE1 - 4; u += 6) {
                const vv = MC + side * (MW - 1.4), yb = ym + 0.15 + 1.4 * 0.12;
                frameBox(body, f, u - 0.55, u + 0.55, vv - 0.4, vv + 0.4, yb - 0.3, yb + 0.6, C.slate);
                const dw = wall(u - side * 0.45, vv + side * 0.4, 0, side, 0.9);
                dw.plain(0, 0.9, yb - 0.3, yb + 0.6, C.slate);
                dw.window(0.45, yb - 0.15, 0.6, 0.6, { ...win, sashes: 1 });
            }
            for (const a of [0.3, sideS.len - 0.3]) { downpipe(sideS, a, low + 0.3, t1, C.pipe); downpipe(sideN, a, low + 0.3, t1, C.pipe); }
            sideN.door(9.0, y(PL), 1.2, 2.3, { colour: C.door, casing: C.white, glazed: 0.5, sash: C.white, crown: false });
            steps(sideN, 8.2, 9.8, ground(UE0 + 9, VEN - 1), y(PL - 0.02), C.granite);
        }

        yield;
        // ---- assemble ----------------------------------------------------------------------------
        for (const w of walls) w.done();
        yield;
        // the body, the lobby, Historiken and the signs each a part of their own: together they were one
        const geo = body.geometry();
        const mat = createBuildingMaterial();
        made.push(geo, mat, signs);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'Kommunhuset';
        yield;
        const lobby = buildLobby(f);
        made.push(lobby);
        yield;
        const hist = buildHistoriken(f);
        made.push(hist);
        yield;
        // what the client draws in the room (the notes, people) is lit by the town's lamps in the dark: two by the idea wall
        addLamps(LAMP_KEY, [-1.4, 2.2].map((z) => { const [x, yy, zz] = roomFrame(f).P(-6, z, ROOM.floor + ROOM.height); return { x, y: yy, z: zz, r: 7, k: 1.3 }; }));
        // and Historiken's people and kiosk
        addLamps(HIST_LAMP_KEY, [[0, -1.6], [0, 1.6]].map(([hx, z]) => { const [x, yy, zz] = historikenFrame(f).P(hx!, z!, ROOM.floor + ROOM.height); return { x, y: yy, z: zz, r: 6, k: 1.2 }; }));
        made.push({ dispose: () => { removeLamps(LAMP_KEY); removeLamps(HIST_LAMP_KEY); } });
        group.add(mesh, ...signs.meshes, lobby.group, hist.group);

    })(), 'w70161560').catch((e: unknown) => console.warn('w70161560: not built', e));
    return () => <primitive object={group} />;
});

/**
 * What is solid (apps/client/src/world/detail.ts): the house as its generated outline, hollow where
 * the lobby and Historiken are, with what stands in them; the landing, the steps and the ramp.
 */
export function collider(g: GenBuilding): { vertices: Float32Array; indices: Uint32Array } {
    const f = LocalFrame.of(g), r = roomFrame(f), m = new MeshBuilder(), k = new Color();
    const low = Z0 - 0.8, top = g.height, y0 = ROOM.floor, yc = y0 + ROOM.height, T = 0.2, v1 = ROOM.hw, u0 = UW0 + WALL, u1 = u0 + 2 * ROOM.hd;
    const solid = (ua: number, ub: number, va: number, vb: number, a: number, b: number) => frameBox(m, f, ua, ub, va, vb, a, b, k);
    // the house round the room (the footprint's corners: tile.gen.json)
    solid(UW0, UW1, VN, -v1 - T, low, top);
    // south of the lobby: Historiken (v from X0 to X1), and the house east of it
    const h0 = v1 + PART, h1 = X1;
    solid(u1, -14.65, v1 + T, VS, low, top);
    solid(UW0, u1, h1, VS, low, top);
    solid(UW0, u1, v1, h1, yc, top);
    solid(UW0, u1, v1, h1, low, y0);
    solid(UW0, u0, h0, h1, y0, yc);
    solid(u1, UW1, -v1 - T, v1 + T, low, top);
    solid(UW0, u1, -v1 - T, v1 + T, yc, top);
    solid(UW0, u1, -v1 - T, v1 + T, low, y0);
    solid(UW0, u1, -v1 - T, -v1, y0, yc);
    // the partition, with the doorway to Historiken
    const du = [ROOM_U - HDOOR.z - HDOOR.w / 2, ROOM_U - HDOOR.z + HDOOR.w / 2] as const;
    solid(UW0, du[0], v1, h0, y0, yc);
    solid(du[1], u1, v1, h0, y0, yc);
    solid(du[0], du[1], v1, h0, y0 + HDOOR.h, yc);
    solid(UW1, -11.23, -4.4, 7.24, low, top);
    solid(-11.23, UE0, -4.4, 12.97, low, top);
    solid(UE0, UE1, VEN, VES, low, top);
    // the front, with its two doorways
    const [d0, d1] = DOOR.bays.map((b) => bayAt(b) + VN), e = DOOR.w / 2;
    for (const [va, vb] of [[-v1, d0! - e], [d0! + e, d1! - e], [d1! + e, v1]] as const) solid(UW0, u0, va, vb, y0, yc);
    for (const d of [d0!, d1!]) solid(UW0, u0, d - e, d + e, y0 + DOOR.h, yc);
    // in the room
    const box = (xa: number, xb: number, za: number, zb: number, h: number) => frameBox(m, r, xa, xb, za, zb, y0, y0 + h, k);
    for (const [x, z] of COLUMNS.at) box(x - COLUMNS.w / 2, x + COLUMNS.w / 2, z - COLUMNS.w / 2, z + COLUMNS.w / 2, ROOM.height);
    for (const [a, b, h] of COUNTER.parts) arc(m, r, COUNTER.x, COUNTER.z, COUNTER.r0, COUNTER.r1, a, b, y0, y0 + h, k, 5);
    for (const [x, z] of CHAIRS) box(x - 0.36, x + 0.36, z - 0.36, z + 0.36, 0.8);
    box(TABLE[0] - 0.35, TABLE[0] + 0.35, TABLE[1] - 0.35, TABLE[1] + 0.35, 0.53);
    box(MODEL.x - MODEL.w / 2, MODEL.x + MODEL.w / 2, MODEL.z - MODEL.d / 2, MODEL.z + MODEL.d / 2, MODEL.h);
    for (const [x, z] of PALMS) box(x - 0.18, x + 0.18, z - 0.18, z + 0.18, 1.6);
    historikenSolids(box);
    // outside: a runs along the front, o out from it
    const out = (a0: number, a1: number, o0: number, o1: number, b: number) => solid(UW0 - o1, UW0 - o0, a0 + VN, a1 + VN, low, b);
    const yd = y0 - 0.01, gs = Z0 - 0.01;
    out(LANDING.a0, LANDING.a1, 0, LANDING.o, yd);
    for (let i = 1; i < STEPS.n; i++) out(LANDING.a0, LANDING.a1, LANDING.o + STEPS.tread * (i - 1), LANDING.o + STEPS.tread * i, yd - (i * (yd - gs)) / STEPS.n);
    const P = (a: number, o: number, y: number) => f.P(UW0 - o, a + VN, y), a0 = RAMP.a0, a1 = LANDING.a0;
    m.quad(P(a0, 0, gs), P(a1, 0, yd), P(a1, LANDING.o, yd), P(a0, LANDING.o, gs), k);
    for (const o of [0.1, LANDING.o - 0.06]) m.quad(P(a0, o, gs), P(a1, o, yd), P(a1, o, yd + 0.95), P(a0, o, gs + 0.95), k);
    return m.trimesh();
}

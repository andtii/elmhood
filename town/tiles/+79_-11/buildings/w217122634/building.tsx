// Härlunda kyrka (OSM w217122634): a small wooden church, its walls of whitish shingles laid in courses on a dark stone foot,
// under green copper, hipped at the eastern end. The tower stands into the western gable and bears a small red and grey lantern; a
// vestry with a chimney on the northern side, a porch of a few sides on the southern. Built of the kit's church parts. The plan
// and the heights are measured, the rest was seen in photos (refs.md).
import { Color } from 'three';
import {
    type CladWall, FacadeStyle, LocalFrame, MeshBuilder, ballAndCross, chancelEnd, churchDoor, churchLook, churchRoof, churchWalls, churchWindow, cornice, downpipe, frameBox, groundIn,
    manySided, roundWindow, sideWalls, stepRails, wallFan, archHead, type GenBuilding,
} from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { CHIMNEY, CHURCH, EAVE, HIP, LANTERN, LANTERN_EAVE, LANTERN_TOP, NAVE, PORCH, PORCH_EAVE, PORCH_RIDGE, RIDGE, TOP, TOWER, TOWER_EAVE, VESTRY, VESTRY_EAVE, VESTRY_RIDGE } from './church.ts';

const C = churchLook({ render: '#e8e4d6', plinth: '#55534f', trim: '#c3bdac', sash: '#eeece4', glass: '#2d373c', louvre: '#8d897d', roof: '#5f7f74', under: '#cfc9ba', door: '#aba695', gold: '#c9a227', stone: '#a3988f', courses: 0.3 });
const PIPE = new Color('#3b3a36'), RED = new Color('#93493d'), GREY = new Color('#a29e90'), BOARD = new Color('#ddd8c8'), STACK = new Color('#4e6059');

/** `ground(u, v)`: the ground's height above the base, in the church's frame. */
export function church(m: MeshBuilder, g: GenBuilding, low: number, ground: (u: number, v: number) => number) {
    const f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, g.base), N = NAVE, T = TOWER, Y = (y: number) => y - g.base;
    const eave = Y(EAVE), pl = Y(173.55), sill = Y(174.65);
    const on = (w: CladWall, u: number, v: number) => (u - w.ou) * w.tu + (v - w.ov) * w.tv;
    const by = (w: CladWall, a: number) => ground(w.ou + w.tu * a + w.nu, w.ov + w.tv * a + w.nv);
    const window = (w: CladWall, a: number, h = 2.45, wd = 1.15, y = sill) => {
        churchWindow(w, a, y, wd, h, C, { rise: 0.3, panes: 0.55 });
        w.block(a - wd / 2 - 0.12, a + wd / 2 + 0.12, y - 0.1, y, 0, 0.1, C.trim);
    };

    // the nave: four windows a side, the vestry in the northern one's last bay; boards that cover the joints between the bays
    const side = (last: number) => (w: CladWall) => {
        const v = w.nv > 0 ? N.v1 : N.v0;
        for (const u of [-9.9, -4.6, 0.8, 6.1]) if (u < last) window(w, on(w, u, v));
        for (const u of [-7.2, -1.9, 3.5]) { const a = on(w, u, v); w.block(a - 0.14, a + 0.14, pl, eave - 0.25, 0, 0.09, BOARD); }
        for (const u of [-12.1, -2.4]) { const a = on(w, u, v); downpipe(w, a, by(w, a), eave - 0.35, PIPE); }
        w.block(0, w.len, eave - 0.4, eave - 0.15, 0, 0.16, C.trim);
    };
    const west = (w: CladWall) => {
        // the way in: a flat arch in a recess of boards, a flight of steps with railings before it
        const a = w.len / 2, gy = by(w, a);
        w.block(a - 1.25, a + 1.25, pl, pl + 3.15, 0, 0.08, C.trim);
        w.block(a - 1.4, a + 1.4, pl + 3.15, pl + 3.3, 0, 0.2, C.trim);
        w.rect(a - 0.95, a + 0.95, pl, pl + 2.5, 0.1, GREY); archHead(w, a, pl + 2.5, 1.9, 0.35, 0.1, GREY);
        churchDoor(w, a, gy, pl + 0.05, 1.45, 2.35, C, { plain: true, main: true });
        const n = Math.max(1, Math.round((pl - gy) / 0.16)), out = 0.6 + 0.33 * n;
        w.block(a - 1.7, a + 1.7, low, pl + 0.04, 0, 0.6, C.stone);
        for (let i = 1; i < n; i++) w.block(a - 1.7 - 0.16 * i, a + 1.7 + 0.16 * i, low, pl + 0.04 - (i * (pl - gy)) / n, 0, 0.6 + 0.33 * i, C.stone);
        const d = f.sub(w.ou + w.tu * a, w.ov + w.tv * a, Math.PI / 2);
        stepRails(m, new MeshBuilder(), d, [-1, 1].flatMap((s) => [[[s * 1.5, 0.05, pl], [s * 1.5, 0.6, pl]], [[s * 1.5, 0.6, pl], [s * 1.5, out, gy]]] as const), PIPE);
        roundWindow(w, a, Y(178.55), 0.42, C);
    };
    churchWalls(m, f, N, low, pl, eave, C, { n: side(6), s: side(9), e: (w) => {
        for (const d of [-1, 1]) window(w, w.len / 2 + d * 2.5);
        for (const d of [-1, 1]) w.block(w.len / 2 + d * 1.35 - 0.14, w.len / 2 + d * 1.35 + 0.14, pl, eave - 0.25, 0, 0.09, BOARD);
        w.block(0, w.len, eave - 0.4, eave - 0.15, 0, 0.16, C.trim);
    } });
    churchRoof(m, f, N, eave, Y(RIDGE), [0, HIP], C, 0.4);

    // the vestry
    const q = f.sub(VESTRY.u, N.v0, -Math.PI / 2), V = { u0: -0.3, u1: VESTRY.out, v0: -VESTRY.half, v1: VESTRY.half }, ve = Y(VESTRY_EAVE);
    churchWalls(m, q, V, low, pl - 0.2, ve, C, {
        // east, with the door; north; west
        s: (w) => { const a = w.len - 2, gy = ground(VESTRY.u + VESTRY.half + 1, N.v0 - 2); churchDoor(w, a, gy, pl - 0.3, 0.95, 2, C, { plain: true, single: true }); },
        e: (w) => window(w, w.len / 2, 1.1, 0.9, pl + 0.55), n: (w) => window(w, w.len / 2 - 0.4, 0.9, 0.9, pl + 0.7),
    }, 'w');
    churchRoof(m, q, { ...V, u0: -1.6 }, ve, Y(VESTRY_RIDGE), [0, 2.2], C, 0.3);
    frameBox(m, f, CHIMNEY.u - 0.42, CHIMNEY.u + 0.42, CHIMNEY.v - 0.42, CHIMNEY.v + 0.42, ve, Y(CHIMNEY.top) - 0.15, STACK);
    frameBox(m, f, CHIMNEY.u - 0.48, CHIMNEY.u + 0.48, CHIMNEY.v - 0.48, CHIMNEY.v + 0.48, Y(CHIMNEY.top) - 0.15, Y(CHIMNEY.top), PIPE);

    // the porch, its door in the side towards the west
    chancelEnd(m, f.sub(PORCH.u, N.v1, Math.PI / 2), 0, 0, PORCH.r, 1, 4, low, pl - 0.15, Y(PORCH_EAVE), Y(PORCH_RIDGE), C, (w, i) => {
        if (i === 3) churchDoor(w, w.len / 2, ground(PORCH.u - PORCH.r - 0.8, N.v1 + 0.8), pl - 0.25, 0.9, 1.95, C, { plain: true, single: true });
    }, 0.3);

    // the tower: a hatch for the bells in three sides, two round boards in the one over the nave
    const te = Y(TOWER_EAVE), tu = (T.u0 + T.u1) / 2;
    const hatch = (w: CladWall) => { churchWindow(w, w.len / 2, te - 3.3, 1.45, 2.05, C, { rise: 0.3, louvres: true }); };
    churchWalls(m, f, T, low, pl, te, C, {
        w: (w) => { west(w); hatch(w); }, n: hatch, s: hatch,
        e: (w) => { for (const d of [-1, 1]) { wallFan(w, w.len / 2 + d, te - 1.1, 0.36, 0, Math.PI * 2, 0.04, C.louvre, 18); wallFan(w, w.len / 2 + d, te - 1.1, 0.29, 0, Math.PI * 2, 0.07, BOARD, 18); } },
    });
    cornice(m, f, T, te - 0.35, te - 0.12, 0.14, C);
    const half = (T.u1 - T.u0) / 2 + 0.5, l = Y(LANTERN), le = Y(LANTERN_EAVE);
    manySided(m, f, tu, 0, 4, [[0, te - 0.24], [half, te - 0.24], [half, te - 0.12]], C.under);
    manySided(m, f, tu, 0, 4, [[half, te - 0.12], [half, te - 0.04], [0.95, l]], C.roof, FacadeStyle.Sheet);

    // the lantern: grey frames round red panels, an arched opening in each side
    manySided(m, f, tu, 0, 4, [[1, l - 0.25], [1, l], [0.95, l + 0.1], [0.8, l + 0.14]], GREY);
    manySided(m, f, tu, 0, 4, [[0.78, l], [0.78, le - 0.3]], RED);
    for (const w of sideWalls(m, f, tu, 0, 4, 0.78)) {
        const a = w.len / 2;
        for (const d of [-1, 1]) w.block(a + d * 0.68 - 0.12, a + d * 0.68 + 0.12, l, le - 0.3, 0, 0.06, GREY);
        w.block(0, w.len, le - 0.62, le - 0.3, 0, 0.06, GREY);
        w.rect(a - 0.4, a + 0.4, l + 0.35, l + 1.45, 0.02, GREY); wallFan(w, a, l + 1.45, 0.4, 0, Math.PI, 0.02, GREY, 12);
        w.rect(a - 0.31, a + 0.31, l + 0.42, l + 1.45, 0.05, C.glass); wallFan(w, a, l + 1.45, 0.31, 0, Math.PI, 0.05, C.glass, 12);
        w.rect(a - 0.025, a + 0.025, l + 0.42, l + 1.75, 0.07, C.sash); w.rect(a - 0.31, a + 0.31, l + 1.1, l + 1.15, 0.07, C.sash);
    }
    manySided(m, f, tu, 0, 4, [[0.8, le - 0.32], [1, le - 0.25], [1.18, le - 0.08], [1.18, le]], GREY);
    manySided(m, f, tu, 0, 4, [[1.25, le], [1.25, le + 0.06], [0.35, Y(LANTERN_TOP) - 0.25], [0.3, Y(LANTERN_TOP) - 0.05], [0, Y(LANTERN_TOP)]], C.roof, FacadeStyle.Sheet);
    ballAndCross(m, f, tu, 0, Y(LANTERN_TOP), Y(TOP), C, 0.24);
}

export default detail('Härlunda kyrka', (s) => church(s.m, s.g, s.low, groundIn(s, new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, s.g.base), s.g.base)));

/** What is solid: the nave to half its roof, the tower to its eaves, the vestry, the porch, the landing before the door. */
export function collider(g: GenBuilding): { vertices: Float32Array; indices: Uint32Array } {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, g.base), k = new Color(0, 0, 0), low = (g.ground ?? g.base) - g.base - 1, V = VESTRY, N = NAVE;
    for (const [b, top] of [[N, (EAVE + RIDGE) / 2], [TOWER, TOWER_EAVE], [{ u0: V.u - V.half, u1: V.u + V.half, v0: N.v0 - V.out, v1: N.v0 }, VESTRY_EAVE + 0.7]] as const) frameBox(m, f, b.u0, b.u1, b.v0, b.v1, low, top - g.base, k);
    manySided(m, f, PORCH.u, N.v1, 8, [[PORCH.r - 0.1, low], [PORCH.r - 0.1, PORCH_EAVE - g.base], [0, PORCH_RIDGE - g.base]], k);
    return m.trimesh();
}

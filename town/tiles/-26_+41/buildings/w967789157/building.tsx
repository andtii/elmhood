// Pjätteryds kyrka (OSM w967789157): the stone church of 1833-34, pink render with white mouldings on a light plinth. The nave
// under a roof of dark sheet with a gable at both ends, seven bays a side: tall round-arched windows, in the middle one a
// door; the west tower with the main door under a cornice, a tablet and a round window, slatted openings for the bells, and
// on its low hood a white lantern with clocks; the sacristy behind the chancel wall. Built of the kit's church parts. The
// plan is OSM's, the heights are measured, the rest was seen in photos (refs.md).
import { Color } from 'three';
import {
    CladWall, FacadeStyle, LocalFrame, MeshBuilder, archHead, ballAndCross, churchDoor, churchLook, churchRoof, churchWalls, churchWindow, clockFace, cornice, downpipe,
    frameBox, groundIn, manySided, roundWindow, sideWalls, type GenBuilding,
} from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { CHURCH, EAVE, HOOD, LANTERN, LANTERN_EAVE, LANTERN_TOP, NAVE, RIDGE, SACRISTY, SAC_EAVE, SAC_RIDGE, TOP, TOWER } from './church.ts';

const C = churchLook({ render: '#efc6ae', plinth: '#b8b2a8', trim: '#f3ecdf', sash: '#f4f0e6', glass: '#39434a', louvre: '#2e2c2a', roof: '#4c5a59', under: '#efe6d8', door: '#efe9dc', gold: '#c9a227', clock: '#f3efe4' });
const WHITE = { ...C, render: new Color('#f3ecdf') }, PIPE = new Color('#2f3130'), HAND = new Color('#26282a'), TABLET = new Color('#c9a45a');

/** `ground(u, v)`: the ground's height above the base, in the church's frame. */
export function church(m: MeshBuilder, g: GenBuilding, low: number, ground: (u: number, v: number) => number) {
    const f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, g.base), N = NAVE, T = TOWER, S = SACRISTY, Y = (y: number) => y - g.base;
    const eave = Y(EAVE), gy = ground(0, N.v1 + 1), pl = gy + 0.35, sill = gy + 1.55, wd = 1.5, high = 2.85;
    const by = (w: CladWall, a: number) => ground(w.ou + w.tu * a + w.nu, w.ov + w.tv * a + w.nv);

    // the nave: seven bays a side, the middle one a door under a short window
    const side = (w: CladWall) => {
        const step = w.len / 7;
        for (let i = 0; i < 7; i++) {
            const a = step * (i + 0.5);
            if (i !== 3) { churchWindow(w, a, sill, wd, high, C, { panes: 0.42 }); w.block(a - 0.9, a + 0.9, sill - 0.14, sill, 0, 0.08, C.trim); continue; }
            const at = by(w, a), s = Math.max(at + 0.15, pl - 0.1);
            churchDoor(w, a, at, s, 1.5, 2.2, C, { plain: true });
            churchWindow(w, a, s + 2.6, wd, sill + high - s - 2.6, C, { panes: 0.42 });
        }
        for (const a of [0.3, step * 2 + 0.2, step * 5 - 0.2, w.len - 0.3]) downpipe(w, a, by(w, a), eave - 0.4, PIPE);
        w.block(0, w.len, eave - 0.75, eave - 0.45, 0, 0.12, C.trim);
        w.block(0, w.len, eave - 0.45, eave - 0.2, 0, 0.28, C.trim);
    };
    churchWalls(m, f, N, low, pl, eave, C, {
        s: side, n: side,
        // a smaller window high on each side of the tower
        w: (w) => { for (const a of [2.1, w.len - 2.1]) churchWindow(w, a, gy + 5, 1.1, 1.45, C, { panes: 0.42 }); },
        // over the sacristy a half-round one
        e: (w) => { archHead(w, w.len / 2, Y(SAC_RIDGE) + 0.5, 2.4, 1.2, 0.04, C.trim); archHead(w, w.len / 2, Y(SAC_RIDGE) + 0.6, 2, 1, 0.07, C.glass); },
    });
    churchRoof(m, f, N, eave, Y(RIDGE), [0, 0], C, 0.4);

    // the sacristy: a door on the south, a window to the east
    churchWalls(m, f, S, low, pl, Y(SAC_EAVE), C, {
        s: (w) => churchDoor(w, w.len / 2, by(w, w.len / 2), Math.max(by(w, w.len / 2) + 0.15, pl - 0.1), 1.1, 2.1, C, { plain: true, single: true }),
        e: (w) => { for (const a of [w.len * 0.28, w.len * 0.72]) churchWindow(w, a, sill, 1.2, 1.7, C, { panes: 0.42 }); },
        n: (w) => churchWindow(w, w.len / 2, sill, 1.2, 1.7, C, { panes: 0.42 }),
    }, 'w');
    churchRoof(m, f, S, Y(SAC_EAVE), Y(SAC_RIDGE), [0, 4.6], C, 0.35);

    // the tower
    const te = Y(HOOD[0]![1]), tg = ground(T.u0 - 1, (T.v0 + T.v1) / 2), bell = (w: CladWall) => churchWindow(w, w.len / 2, te - 5.6, 1.75, 3.35, C, { rise: 0.55, louvres: true });
    const lowWindow = (w: CladWall) => { churchWindow(w, w.len / 2, sill, wd, high, C, { panes: 0.42 }); bell(w); };
    churchWalls(m, f, T, low, pl, te, C, {
        w: (w) => {
            const a = w.len / 2, at = Math.max(tg + 0.3, pl - 0.05);
            // the white surround with its small cornice, the doors and the round fanlight in it
            for (const d of [-1, 1]) w.block(a + d * 1.32 - 0.24, a + d * 1.32 + 0.24, tg, at + 4.2, 0, 0.1, C.trim);
            churchDoor(w, a, tg, at, 1.9, 2.85, C, { main: true });
            w.block(a - 1.7, a + 1.7, at + 4.2, at + 4.6, 0, 0.16, C.trim);
            w.block(a - 1.85, a + 1.85, at + 4.6, at + 4.74, 0, 0.34, C.trim);
            w.block(a - 0.5, a + 0.5, at + 5.15, at + 6.5, 0, 0.07, TABLET);
            roundWindow(w, a, at + 8.6, 0.95, C);
            bell(w);
        },
        n: lowWindow, s: lowWindow, e: bell,
    });
    cornice(m, f, T, te - 1.15, te - 0.85, 0.12, C);
    cornice(m, f, T, te - 0.5, te - 0.22, 0.24, C);
    const u = (T.u0 + T.u1) / 2, v = (T.v0 + T.v1) / 2, foot = Y(HOOD.at(-1)![1]), le = Y(LANTERN_EAVE);
    frameBox(m, f, u - 5.16, u + 5.16, v - 5.16, v + 5.16, te - 0.22, te + 0.01, C.trim);
    manySided(m, f, u, v, 4, HOOD.map(([h, y]) => [h, Y(y)]), C.roof, FacadeStyle.Sheet);
    // the lantern: white, a small window under a clock on each side but the east one, which looks over the nave's roof
    const L = { u0: u - LANTERN, u1: u + LANTERN, v0: v - LANTERN, v1: v + LANTERN };
    churchWalls(m, f, L, foot - 0.5, foot - 0.5, le, WHITE);
    for (const w of sideWalls(m, f, u, v, 4, LANTERN)) {
        const a = w.len / 2;
        w.rect(a - 0.42, a + 0.42, foot + 0.45, foot + 1.75, 0.03, C.glass);
        for (const [a0, a1, y0, y1] of [[a - 0.03, a + 0.03, foot + 0.45, foot + 1.75], [a - 0.42, a + 0.42, foot + 0.85, foot + 0.9], [a - 0.42, a + 0.42, foot + 1.3, foot + 1.35]] as const) w.rect(a0, a1, y0, y1, 0.05, C.sash);
        clockFace(w, a, foot + 2.6, 0.62, { ...C, gold: HAND }, 10.15);
        w.done();
    }
    frameBox(m, f, u - 1.66, u + 1.66, v - 1.66, v + 1.66, le - 0.35, le - 0.12, C.trim);
    manySided(m, f, u, v, 4, [[1.92, le - 0.12], [1.92, le + 0.02], [0.25, Y(LANTERN_TOP)], [0.32, Y(LANTERN_TOP) + 0.1], [0.3, Y(LANTERN_TOP) + 0.55], [0, Y(LANTERN_TOP) + 0.65]], C.roof, FacadeStyle.Sheet);
    ballAndCross(m, f, u, v, Y(LANTERN_TOP) + 0.55, Y(TOP), C, 0.16);
}

export default detail('Pjätteryds kyrka', (s) => church(s.m, s.g, s.low, groundIn(s, new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, s.g.base), s.g.base)));

/** What is solid: the nave and the sacristy to half their roofs, the tower to its hood. */
export function collider(g: GenBuilding): { vertices: Float32Array; indices: Uint32Array } {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, g.base), k = new Color(0, 0, 0), low = (g.ground ?? g.base) - g.base - 1;
    for (const [b, top] of [[NAVE, (EAVE + RIDGE) / 2], [SACRISTY, (SAC_EAVE + SAC_RIDGE) / 2], [TOWER, 161]] as const) frameBox(m, f, b.u0, b.u1, b.v0, b.v1, low, top - g.base, k);
    return m.trimesh();
}

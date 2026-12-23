// Hallaryds kyrka (OSM w361199972): the stone church of 1862-63, white rough render with smooth bands on a dark plinth, dark
// sheet roofs. A pediment stands before the middle of each long side with a door under a round arch of blocks, three tall
// arched windows on each side of it; the same portal, higher, in the west tower, whose hood rises over a clock on each side
// and bears an open red lantern under green copper. The sacristy is half round. Built of the kit's church parts. The plan is
// OSM's, the heights are measured, the rest was seen in photos (refs.md).
import { Color } from 'three';
import {
    CladWall, FacadeStyle, LocalFrame, MeshBuilder, archHead, ballAndCross, chancelEnd, churchDoor, churchLook, churchRoof, churchWalls, churchWindow, clockDormer, cornice,
    downpipe, frameBox, gabledPorch, groundIn, manySided, roundWindow, type GenBuilding,
} from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { BALL, CHURCH, EAVE, HOOD, LANTERN, LANTERN_EAVE, LANTERN_TOP, NAVE, RIDGE, SACRISTY, SAC_EAVE, SAC_RIDGE, TOP, TOWER } from './church.ts';

const C = churchLook({ render: '#efeee9', plinth: '#4b4845', trim: '#f6f5f1', sash: '#7a7256', glass: '#343c42', louvre: '#857a50', roof: '#4c5257', under: '#e6e4de', door: '#6f6340', gold: '#c9a227', clock: '#2f3331' });
const PIPE = new Color('#35231f'), RED = new Color('#7c2b22'), COPPER = new Color('#5d8475'), TABLET = new Color('#1c1f24'), SEAM = new Color('#c9c8c3');

/** `ground(u, v)`: the ground's height above the base, in the church's frame. */
export function church(m: MeshBuilder, g: GenBuilding, low: number, ground: (u: number, v: number) => number) {
    const f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, g.base), N = NAVE, T = TOWER, S = SACRISTY, Y = (y: number) => y - g.base;
    const eave = Y(EAVE), gy = ground(0, N.v1 + 1), pl = gy + 0.45, sill = gy + 1.5, wd = 1.75, high = 2.9;
    const by = (w: CladWall, a: number) => ground(w.ou + w.tu * a + w.nu, w.ov + w.tv * a + w.nv);

    // a door under a round arch, framed by blocks from the plinth up and round; `tablet`: what is between the two
    const portal = (at: number, main: boolean, tablet: Color) => (w: CladWall) => {
        const a = w.len / 2, s = Math.max(at + 0.3, pl - 0.1), top = s + 4.15;
        for (const d of [-1, 1]) {
            w.block(a + d * 1.32 - 0.26, a + d * 1.32 + 0.26, pl, top, 0, 0.05, C.trim);
            for (let y = pl + 0.42; y < top; y += 0.42) w.rect(a + d * 1.32 - 0.26, a + d * 1.32 + 0.26, y, y + 0.03, 0.06, SEAM);
        }
        archHead(w, a, top, 3.16, 1.58, 0.05, C.trim, 14);
        for (let i = 1; i < 9; i++) {
            const t = (i / 9) * Math.PI, c = Math.cos(t), q = Math.sin(t), p = (r: number, k: number) => w.at(a + c * r - q * k, top + q * r + c * k, 0.06);
            m.quad(p(1.08, -0.015), p(1.58, -0.015), p(1.58, 0.015), p(1.08, 0.015), SEAM, w.n);
        }
        archHead(w, a, top + 0.06, 2.06, 1.03, 0.07, C.sash, 12);
        archHead(w, a, top + 0.14, 1.8, 0.88, 0.09, C.glass, 12);
        churchDoor(w, a, at, s, 1.95, 3.1, C, { plain: true, main });
        w.rect(a - (main ? 0.68 : 0.95), a + (main ? 0.68 : 0.95), s + 3.32, s + 4, 0.07, tablet);
        // smooth bands at the corners
        for (const d of [0.32, w.len - 0.32]) w.block(d - 0.3, d + 0.3, pl, eave - 0.3, 0, 0.04, C.trim);
    };

    // the nave: three windows, the portal under its pediment, three windows
    const side = (w: CladWall) => {
        const mid = w.len / 2;
        for (const d of [-1, 1]) {
            for (const k of [5.2, 9.8, 14.4]) {
                churchWindow(w, mid + d * k, sill, wd, high, C, { panes: 0.42 });
                w.block(mid + d * k - 1.05, mid + d * k + 1.05, sill - 0.1, sill, 0, 0.1, C.sash);
            }
            for (const k of [3.3, 17.4]) downpipe(w, mid + d * k, by(w, mid + d * k), eave - 0.4, PIPE);
        }
        w.block(0, w.len, eave - 0.85, eave - 0.5, 0, 0.1, C.trim);
        w.block(0, w.len, eave - 0.5, eave - 0.2, 0, 0.3, C.trim);
        gabledPorch(m, w, mid, 6, low, pl, eave - 0.05, eave + 1.75, 0.28, 3.2, C, portal(by(w, mid), false, C.under));
    };
    churchWalls(m, f, N, low, pl, eave, C, { s: side, n: side });
    churchRoof(m, f, N, eave, Y(RIDGE), [0, 0], C, 0.45);
    frameBox(m, f, 14.9, 15.9, 0.6, 1.5, Y(RIDGE) - 1.2, Y(RIDGE) + 1.1, COPPER);

    // the sacristy, half round
    chancelEnd(m, f, S.u, S.v, S.r, 1, 8, low, pl, Y(SAC_EAVE), Y(SAC_RIDGE), C, (w, i) => { if (i === 2 || i === 5) churchWindow(w, w.len / 2, sill, 1.3, 2.2, C, { panes: 0.42 }); });

    // the tower
    const te = Y(HOOD[0]![1]), tg = ground(T.u0 - 1, (T.v0 + T.v1) / 2);
    const high3 = (w: CladWall, round: boolean) => {
        if (round) roundWindow(w, w.len / 2, tg + 10.9, 0.72, C);
        churchWindow(w, w.len / 2, tg + 15.4, 1.5, 2.5, C, { louvres: true });
    };
    const flank = (w: CladWall) => { churchWindow(w, w.len / 2, sill, wd, high, C, { panes: 0.42 }); high3(w, true); };
    churchWalls(m, f, T, low, pl, te, C, {
        w: (w) => { high3(w, true); gabledPorch(m, w, w.len / 2, 6.2, low, pl, eave + 0.1, eave + 2, 0.4, 0.4, C, portal(tg, true, TABLET)); },
        n: flank, s: flank, e: (w) => high3(w, false),
    });
    cornice(m, f, T, te - 0.45, te - 0.1, 0.22, C);
    const u = (T.u0 + T.u1) / 2, v = (T.v0 + T.v1) / 2, foot = Y(HOOD.at(-1)![1]), le = Y(LANTERN_EAVE);
    manySided(m, f, u, v, 4, HOOD.map(([h, y]) => [h, Y(y)]), C.roof, FacadeStyle.Sheet);
    // a clock on each side, in a round gable over the eaves
    const faces: [number, number, number, number, number][] = [[T.u0, T.v0, 0, 1, T.v1 - T.v0], [T.u0, T.v1, 1, 0, T.u1 - T.u0], [T.u1, T.v1, 0, -1, T.v1 - T.v0], [T.u1, T.v0, -1, 0, T.u1 - T.u0]];
    for (const [ou, ov, tu, tv, len] of faces) {
        const w = new CladWall(m, f, ou - tv * 0.26, ov + tu * 0.26, tu, tv, -tv, tu, len);
        clockDormer(w, len / 2, te - 0.35, 1.15, 1.9, C.render, C, { arched: true });
    }

    // the lantern: open between six red posts, a round arch between each two, under green copper
    const n = 6, R = (h: number) => h / Math.cos(Math.PI / n), corner = (i: number, h: number): [number, number] => { const t = ((i + 0.5) / n) * Math.PI * 2; return [u + Math.cos(t) * R(h), v + Math.sin(t) * R(h)]; };
    manySided(m, f, u, v, n, [[LANTERN + 0.25, foot - 0.4], [LANTERN + 0.25, foot + 0.2], [LANTERN + 0.05, foot + 0.3], [LANTERN + 0.05, foot + 1.2], [LANTERN + 0.18, foot + 1.25], [LANTERN + 0.18, foot + 1.4], [0, foot + 1.4]], RED);
    for (let i = 0; i < n; i++) {
        const [a, b] = corner(i, LANTERN - 0.2), p = f.sub(a, b, ((i + 0.5) / n) * Math.PI * 2), [q, r] = corner(i, LANTERN + 0.35);
        frameBox(m, p, -0.2, 0.2, -0.2, 0.2, foot + 1.4, le - 0.7, RED, { top: false, under: false });
        frameBox(m, p, -0.27, 0.27, -0.27, 0.27, le - 1.45, le - 1.3, C.trim);
        frameBox(m, f, q - 0.03, q + 0.03, r - 0.03, r + 0.03, le + 0.1, le + 0.95, C.gold);
        frameBox(m, f, q - 0.03, q + 0.03, r - 0.2, r + 0.2, le + 0.6, le + 0.66, C.gold);
    }
    manySided(m, f, u, v, n, [[0, le - 0.95], [LANTERN - 0.05, le - 0.95], [LANTERN + 0.05, le - 0.5], [LANTERN + 0.3, le - 0.15], [LANTERN + 0.3, le]], RED);
    manySided(m, f, u, v, n, [[LANTERN + 0.45, le], [LANTERN + 0.45, le + 0.12], [1.1, Y(LANTERN_TOP) - 0.6], [0.45, Y(LANTERN_TOP)], [0.28, Y(BALL) - 0.4], [0, Y(BALL) - 0.3]], COPPER, FacadeStyle.Sheet);
    ballAndCross(m, f, u, v, Y(BALL), Y(TOP), C, 0.3);
}

export default detail('Hallaryds kyrka', (s) => church(s.m, s.g, s.low, groundIn(s, new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, s.g.base), s.g.base)));

/** What is solid: the nave to half its roof, the sacristy, the tower to its hood. */
export function collider(g: GenBuilding): { vertices: Float32Array; indices: Uint32Array } {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, g.base), k = new Color(0, 0, 0), low = (g.ground ?? g.base) - g.base - 1, S = SACRISTY;
    for (const [b, top] of [[NAVE, (EAVE + RIDGE) / 2], [TOWER, 125]] as const) frameBox(m, f, b.u0, b.u1, b.v0, b.v1, low, top - g.base, k);
    manySided(m, f, S.u, S.v, 12, [[S.r - 0.05, low], [S.r - 0.05, SAC_EAVE - g.base], [0, SAC_RIDGE - g.base]], k);
    return m.trimesh();
}

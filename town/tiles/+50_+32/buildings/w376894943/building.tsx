// Virestads kyrka (OSM w376894943): the neoclassical stone church of 1799-1800, white render on a grey plinth.
// The nave under a copper roof with tall round-arched windows; the west tower, through whose ground floor the
// main door goes, with louvred openings near its top, a balustrade round a drum with the clock, a copper hood
// and a small lantern; the sacristy behind the straight chancel wall in the east, with its own door on the
// south. The plan is OSM's ring; heights, colours, windows and the tower's top are guessed (refs.md).
import { Color } from 'three';
import { CladWall, LocalFrame, MeshBuilder, addGable, archWindow, frameBox, frustum, hipRoof, steps, wallFan, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { CHURCH, DRUM, EAVE, HOOD, LANTERN, NAVE, RISE, SACRISTY, SAC_EAVE, SAC_RISE, TOWER, TOWER_TOP, type Box } from './church.ts';

const RENDER = new Color('#f1f0ea'), PLINTH = new Color('#8e8c86'), TRIM = new Color('#e6e4dc'), SASH = new Color('#f4f3ef');
const GLASS = new Color('#2c3640'), LOUVRE = new Color('#8d9091'), COPPER = new Color('#5f8a76'), UNDER = new Color('#d9d7cf');
const STONE = new Color('#9a978f'), DOOR = new Color('#6b4b33'), GOLD = new Color('#c9a227'), CLOCK = new Color('#1d1f22');
/** the plinth's top */
const PL = 0.6;

const arched = (w: CladWall, a: number, sill: number, wd: number, h: number, fill = GLASS, rows?: number) =>
    archWindow(w, a, sill, wd, h, { casing: TRIM, sash: fill === GLASS ? SASH : fill, sashes: fill === GLASS ? 2 : 1, grid: [1, rows ?? Math.max(1, Math.round(h / 0.55) - 1)], recess: 0.2, transom: null }, TRIM, fill);

/** A box's four walls, each from `low` to `top`, rendered over the plinth; `open` adds what is on each
 *  (side: 'n', 'e', 's', 'w'); `skip` leaves a side out (where it stands against another part). */
function walls(m: MeshBuilder, f: LocalFrame, b: Box, low: number, top: number, open: Partial<Record<'n' | 'e' | 's' | 'w', (w: CladWall) => void>>, skip: string[] = []) {
    const side = (k: 'n' | 'e' | 's' | 'w', u0: number, v0: number, u1: number, v1: number, nu: number, nv: number) => {
        if (skip.includes(k)) return;
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open[k]?.(w);
        w.plain(0, L, low, PL, PLINTH);
        w.plain(0, L, PL, top, RENDER);
        w.done();
    };
    // each wall runs with the outside on its left as seen from outside: the face's `a` grows to the right
    side('s', b.u0, b.v1, b.u1, b.v1, 0, 1);
    side('e', b.u1, b.v1, b.u1, b.v0, 1, 0);
    side('n', b.u1, b.v0, b.u0, b.v0, 0, -1);
    side('w', b.u0, b.v0, b.u0, b.v1, -1, 0);
}

/** A gable roof over a box, its ridge along u (alongU) or v, at `eave` with `rise`; `open`: which ends show a gable. */
function gable(m: MeshBuilder, f: LocalFrame, b: Box, eave: number, rise: number, alongU: boolean, open: [boolean, boolean]) {
    const [x, , z] = f.P((b.u0 + b.u1) / 2, (b.v0 + b.v1) / 2, 0);
    const len = alongU ? b.u1 - b.u0 : b.v1 - b.v0, W = (alongU ? b.v1 - b.v0 : b.u1 - b.u0) / 2;
    addGable(m, { cx: x, cz: z, angle: alongU ? f.angle : f.angle + Math.PI / 2, u0: -len / 2, u1: len / 2, W, h: rise, open }, f.base + eave,
        { roof: COPPER, wall: RENDER, trim: TRIM, gutter: TRIM, over: 0.45, gableOver: 0.25 });
}

/** `ground(x, z)`: the ground's height above the base at a world point. The ground falls about 2 m to the north
 *  and west, so each door stands a step or two over the ground in front of it, not on the plinth. */
export function church(m: MeshBuilder, g: GenBuilding, low: number, ground: (x: number, z: number) => number) {
    const f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, g.base);
    const N = NAVE, T = TOWER, S = SACRISTY;
    const gAt = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ground(x, z); };

    // the nave: five tall round-arched windows on each long side
    const five = (w: CladWall) => { const step = w.len / 5; for (let i = 0; i < 5; i++) arched(w, step * (i + 0.5), 2.4, 1.7, 4.2); };
    walls(m, f, N, low, EAVE, {
        s: five, n: five,
        // the chancel wall over the sacristy's roof: a round window high up
        e: (w) => { wallFan(w, w.len / 2, EAVE - 0.4, 0.9, 0, Math.PI * 2, 0.03, TRIM, 20); wallFan(w, w.len / 2, EAVE - 0.4, 0.75, 0, Math.PI * 2, 0.06, GLASS, 20); },
    });
    gable(m, f, N, EAVE, RISE, true, [true, true]);

    // the sacristy: its own door on the south, a window to the east, a hipped roof
    walls(m, f, S, low, SAC_EAVE, {
        s: (w) => {
            const a = w.len / 2, gy = gAt((S.u0 + S.u1) / 2, S.v1 + 1), sill = Math.min(PL, gy + 0.34);
            w.door(a, sill, 1.1, 2.2, { colour: DOOR, casing: TRIM, casingW: 0.14, crown: true });
            steps(w, a - 0.8, a + 0.8, gy, sill, STONE);
        },
        e: (w) => arched(w, w.len / 2, 1.4, 1.1, 1.9),
    }, ['w']);
    const sf = f.sub((S.u0 + S.u1) / 2, (S.v0 + S.v1) / 2, Math.PI / 2), hw = (S.u1 - S.u0) / 2, hl = (S.v1 - S.v0) / 2;
    hipRoof(m, sf, { u0: -hl, u1: hl, W: hw, eave: SAC_EAVE, ridge: SAC_EAVE + SAC_RISE, over: 0.35, colour: COPPER, under: UNDER, fascia: TRIM });

    // the tower: the main door to the west under a fanlight, a window over it, a louvred opening near the top on
    // each face (the east one over the nave's ridge), a cornice
    const louvre = (w: CladWall) => arched(w, w.len / 2, TOWER_TOP - 4.2, 1.3, 2.6, LOUVRE, 9);
    walls(m, f, T, low, TOWER_TOP, {
        w: (w) => {
            const a = w.len / 2, gy = gAt(T.u0 - 1, (T.v0 + T.v1) / 2), sill = Math.min(PL, gy + 0.17);
            // the way in: the church's place has this door, not the sacristy's nearer its point
            w.door(a, sill, 1.8, 2.9, { colour: DOOR, casing: TRIM, casingW: 0.18, double: true, crown: false, main: true });
            steps(w, a - 1.4, a + 1.4, gy, sill, STONE, 0.6);
            wallFan(w, a, sill + 2.9, 1.05, 0, Math.PI, 0.03, TRIM, 14);
            wallFan(w, a, sill + 2.9, 0.88, 0, Math.PI, 0.05, GLASS, 14);
            arched(w, a, 7.5, 1.2, 2.6);
            louvre(w);
        },
        n: (w) => { arched(w, w.len / 2, 7.5, 1.2, 2.6); louvre(w); },
        s: (w) => { arched(w, w.len / 2, 7.5, 1.2, 2.6); louvre(w); },
        e: louvre,
    });
    frameBox(m, f, T.u0 - 0.3, T.u1 + 0.3, T.v0 - 0.3, T.v1 + 0.3, TOWER_TOP - 0.35, TOWER_TOP, TRIM);

    // its top: a balustrade round the edge, a drum inside it with the clock on each face, a copper hood bending in
    // to the lantern, the lantern with an opening on each face, its small roof, a ball and a cross
    const tu = (T.u0 + T.u1) / 2, tv = (T.v0 + T.v1) / 2, su = T.u1 - T.u0, sv = T.v1 - T.v0;
    const rail = (u0: number, v0: number, u1: number, v1: number) => {
        const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(2, Math.round(L / 0.45));
        for (let i = 0; i <= n; i++) {
            const t = i / n, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t;
            frameBox(m, f, u - 0.07, u + 0.07, v - 0.07, v + 0.07, TOWER_TOP, TOWER_TOP + 0.85, TRIM);
        }
    };
    const e = 0.15;
    rail(T.u0 + e, T.v0 + e, T.u1 - e, T.v0 + e); rail(T.u0 + e, T.v1 - e, T.u1 - e, T.v1 - e);
    rail(T.u0 + e, T.v0 + e, T.u0 + e, T.v1 - e); rail(T.u1 - e, T.v0 + e, T.u1 - e, T.v1 - e);
    for (const [a, b] of [[T.v0, T.v0 + 0.3], [T.v1 - 0.3, T.v1]]) frameBox(m, f, T.u0, T.u1, a, b, TOWER_TOP + 0.85, TOWER_TOP + 1.0, TRIM);
    for (const [a, b] of [[T.u0, T.u0 + 0.3], [T.u1 - 0.3, T.u1]]) frameBox(m, f, a, b, T.v0, T.v1, TOWER_TOP + 0.85, TOWER_TOP + 1.0, TRIM);
    const di = DRUM.inset, du = su - 2 * di, dv = sv - 2 * di;
    frameBox(m, f, T.u0 + di, T.u1 - di, T.v0 + di, T.v1 - di, TOWER_TOP, DRUM.top - 0.1, RENDER);
    for (const [nu, nv, half] of [[1, 0, dv / 2], [-1, 0, dv / 2], [0, 1, du / 2], [0, -1, du / 2]] as const) {
        const hu = du / 2, hv = dv / 2;
        // a wall on the drum's face, so the clock lies on it
        const w = new CladWall(m, f, tu + nu * hu - nv * hu, tv + nv * hv + nu * hv, nv, -nu, nu, nv, 2 * half);
        const cy = (TOWER_TOP + 1.0 + DRUM.top) / 2;
        wallFan(w, half, cy, 0.62, 0, Math.PI * 2, 0.04, GOLD, 22);
        wallFan(w, half, cy, 0.55, 0, Math.PI * 2, 0.06, CLOCK, 22);
        w.block(half - 0.03, half + 0.03, cy, cy + 0.42, 0.07, 0.08, GOLD);
        w.block(half, half + 0.3, cy - 0.03, cy + 0.03, 0.07, 0.08, GOLD);
    }
    frameBox(m, f, T.u0 + di - 0.15, T.u1 - di + 0.15, T.v0 + di - 0.15, T.v1 - di + 0.15, DRUM.top - 0.2, DRUM.top, TRIM);
    // the hood: bending in, in four steps (a bell's curve, roughly)
    const s0 = Math.min(du, dv) + 0.3, s1 = 2 * LANTERN.half + 0.2, bend = [0, 0.3, 0.6, 0.85, 1];
    for (let i = 0; i + 1 < bend.length; i++) {
        const t0 = bend[i]!, t1 = bend[i + 1]!, k = (t: number) => s1 + (s0 - s1) * (1 - t) * (1 - t);
        frustum(m, f, tu, tv, k(t0), k(t1), DRUM.top + (HOOD - DRUM.top) * Math.sqrt(t0), DRUM.top + (HOOD - DRUM.top) * Math.sqrt(t1), COPPER);
    }
    const H = LANTERN.half;
    frameBox(m, f, tu - H, tu + H, tv - H, tv + H, HOOD, LANTERN.top - 0.6, RENDER);
    for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const w = new CladWall(m, f, tu + nu * H - nv * H, tv + nv * H + nu * H, nv, -nu, nu, nv, 2 * H);
        arched(w, H, HOOD + 0.25, 0.7, 0.95, LOUVRE, 3);
    }
    frameBox(m, f, tu - H - 0.12, tu + H + 0.12, tv - H - 0.12, tv + H + 0.12, LANTERN.top - 0.6, LANTERN.top - 0.45, TRIM);
    frustum(m, f, tu, tv, 2 * H + 0.3, 0.25, LANTERN.top - 0.45, LANTERN.top + 0.6, COPPER);
    frustum(m, f, tu, tv, 0.15, 0.45, LANTERN.top + 0.6, LANTERN.top + 0.85, GOLD);
    frustum(m, f, tu, tv, 0.45, 0.15, LANTERN.top + 0.85, LANTERN.top + 1.1, GOLD);
    frameBox(m, f, tu - 0.04, tu + 0.04, tv - 0.04, tv + 0.04, LANTERN.top + 1.1, LANTERN.top + 2.4, GOLD);
    frameBox(m, f, tu - 0.04, tu + 0.04, tv - 0.3, tv + 0.3, LANTERN.top + 1.95, LANTERN.top + 2.05, GOLD);
}

export default detail('Virestads kyrka', (s) => {
    const c = Math.cos(s.f.angle), sn = Math.sin(s.f.angle);
    church(s.m, s.g, s.low, (x, z) => { const dx = x - s.f.cx, dz = z - s.f.cz; return s.ground(dx * c + dz * sn, -dx * sn + dz * c); });
});

/** What is solid: the nave and the sacristy to half their roofs, the tower to its hood. */
export function collider(g: GenBuilding): { vertices: Float32Array; indices: Uint32Array } {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, g.base), k = new Color(0, 0, 0), low = (g.ground ?? g.base) - g.base - 1;
    for (const [b, top] of [[NAVE, EAVE + RISE / 2], [SACRISTY, SAC_EAVE + SAC_RISE / 2], [TOWER, HOOD]] as const) frameBox(m, f, b.u0, b.u1, b.v0, b.v1, low, top, k);
    return m.trimesh();
}

// Loshults kyrka (OSM w1091653494): white render on a grey plinth under a dark grey standing-seam roof, a nave
// with five tall round-arched windows on each long side, cross arms at its east end with a round window high
// in each gable and an arched window under it, and the tower of 1861-63 at the west end: round-arched louvred
// openings, two on each face near the top, a low hipped roof, a pale lantern with arched windows and a clock
// on each face, a dark spire, a gilded ball and cross. Sizes are estimates: refs.md.
import { Color, Mesh } from 'three';
import { CladWall, LocalFrame, MeshBuilder, addGable, archWindow, createBuildingMaterial, frameBox, frustum, wallFan } from '@elmhood/town-kit';
import type { SiteContext, SiteMade } from '../../../apps/client/src/world/light/siteBuild.ts';
import { ARMS, CHURCH, EAVE, GATE, NAVE, RISE, TOWER, TOWER_TOP, W, YARD } from './church.ts';

const RENDER = new Color('#efeee8'), PLINTH = new Color('#9c9a94'), TRIM = new Color('#e4e2da'), SASH = new Color('#f3f2ee'), GLASS = new Color('#2c3640');
const ROOF = new Color('#3d4246'), LANTERN = new Color('#d9dbd8'), GOLD = new Color('#c9a227'), CLOCK = new Color('#1d1f22');
const DOOR = new Color('#e6e3da'), BELFRY = new Color('#1e2124');
const WALL_STONES = [new Color('#8a857b'), new Color('#7b776e'), new Color('#99948a'), new Color('#6f6b63')];
const STONES = [new Color('#8e8f8c'), new Color('#a3a4a0'), new Color('#6c6e6c'), new Color('#7f7a72')];
const LOW = -1;

const arched = (w: CladWall, a: number, sill: number, wd: number, h: number, fill = SASH, panes = true) =>
    archWindow(w, a, sill, wd, h, { casing: TRIM, sash: fill, sashes: panes ? 2 : 1, grid: [1, Math.max(1, Math.round(h / 0.5) - 1)], recess: 0.18, transom: null }, TRIM, panes ? GLASS : fill);
const round = (w: CladWall, a: number, y: number, r: number) => { wallFan(w, a, y, r + 0.12, 0, Math.PI * 2, 0.03, TRIM, 16); wallFan(w, a, y, r, 0, Math.PI * 2, 0.05, GLASS, 16); };

type Open = (w: CladWall) => void;

function church(y: number): MeshBuilder {
    const m = new MeshBuilder(), f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, y);
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, top: number, open?: Open) => {
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open?.(w);
        w.plain(0, L, LOW, 0.5, PLINTH);
        w.plain(0, L, 0.5, top, RENDER);
        w.done();
    };
    // the nave: five windows on each long side
    const N = NAVE, A = ARMS, T = TOWER;
    const side = (n: number): Open => (w) => { for (let i = 0; i < n; i++) arched(w, (w.len / n) * (i + 0.5), 1.6, 1.4, 3.3); };
    wall(N.u0, N.v1, N.u1, N.v1, 0, 1, EAVE, side(5));
    wall(N.u1, N.v0, N.u0, N.v0, 0, -1, EAVE, side(4));      // the north side has four (the photo from the north)
    wall(N.u0, N.v0, N.u0, N.v1, -1, 0, EAVE);              // the west gable, the tower against it
    // the cross arms: a gable at each end with a round window high up and an arched window under it; the east wall
    const gable: Open = (w) => { round(w, w.len / 2, EAVE + 1.2, 0.55); arched(w, w.len / 2, 1.6, 1.4, 3.3); };
    wall(A.u0, A.v1, A.u1, A.v1, 0, 1, EAVE, gable);
    wall(A.u1, A.v0, A.u0, A.v0, 0, -1, EAVE, (w) => {
        // the north one: two arched windows, a low door between them, the round window lower
        for (const a of [w.len * 0.25, w.len * 0.75]) arched(w, a, 1.6, 1.4, 3.3);
        w.door(w.len / 2, 0, 1.2, 2.2, { colour: DOOR, casing: TRIM, casingW: 0.15, crown: false });
        round(w, w.len / 2, 4.6, 0.55);
    });
    wall(A.u1, A.v1, A.u1, A.v0, 1, 0, EAVE, (w) => { arched(w, w.len * 0.3, 1.6, 1.4, 3.3); arched(w, w.len * 0.7, 1.6, 1.4, 3.3); });
    wall(A.u0, N.v1, A.u0, A.v1, -1, 0, EAVE);
    wall(A.u0, A.v0, A.u0, N.v0, -1, 0, EAVE);
    // the roofs: the nave's ridge runs into the cross arms' at the same height
    const roof = (cu: number, cv: number, alongU: boolean, len: number, W: number, open: [boolean, boolean]) => {
        const [x, , z] = f.P(cu, cv, 0);
        addGable(m, { cx: x, cz: z, angle: alongU ? CHURCH.angle : CHURCH.angle + Math.PI / 2, u0: -len / 2, u1: len / 2, W, h: RISE, open }, y + EAVE,
            { roof: ROOF, wall: RENDER, trim: TRIM, gutter: null, over: 0.4, gableOver: 0.25 });
    };
    const mid = (A.u0 + A.u1) / 2;
    roof((N.u0 + mid) / 2, 0, true, mid - N.u0, (N.v1 - N.v0) / 2, [true, false]);
    roof(mid, 0, false, A.v1 - A.v0, (A.u1 - A.u0) / 2, [true, true]);
    return m;
}

/** The tower: its body, the louvres and the door, the low roof, the lantern, the spire, the ball and the cross. */
function tower(m: MeshBuilder, y: number) {
    const f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, y), T = TOWER;
    const top: Open = (w) => { for (const a of [w.len * 0.3, w.len * 0.7]) arched(w, a, TOWER_TOP - 4.2, 1.3, 2.1, BELFRY, false); };
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, open: Open) => {
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open(w);
        w.plain(0, L, LOW, 0.5, PLINTH);
        w.plain(0, L, 0.5, TOWER_TOP, RENDER);
        w.done();
    };
    // the west face: the door, a round window over it; the long sides a round window part way up
    wall(T.u0, T.v0, T.u0, T.v1, -1, 0, (w) => {
        const a = w.len / 2;
        w.door(a, 0, 1.6, 2.8, { colour: DOOR, casing: TRIM, casingW: 0.18, crown: false });
        wallFan(w, a, 2.8, 0.95, 0, Math.PI, 0.03, TRIM, 12);
        round(w, a, 6.5, 0.5);
        top(w);
    });
    wall(T.u1, T.v0, T.u0, T.v0, 0, -1, (w) => { arched(w, w.len / 2, 1.1, 1.3, 3.4); round(w, w.len / 2, 6.5, 0.45); top(w); });
    wall(T.u0, T.v1, T.u1, T.v1, 0, 1, (w) => { round(w, w.len / 2, 6.5, 0.45); top(w); });
    wall(T.u1, T.v1, T.u1, T.v0, 1, 0, top);                 // over the nave's roof
    const tu = (T.u0 + T.u1) / 2, tv = (T.v0 + T.v1) / 2, side = T.u1 - T.u0;
    frameBox(m, f, T.u0 - 0.3, T.u1 + 0.3, T.v0 - 0.3, T.v1 + 0.3, TOWER_TOP - 0.4, TOWER_TOP, TRIM);
    // the low hipped roof, the lantern on it (pale, two arched windows and a clock on each face)
    const L0 = TOWER_TOP + 1.6, L1 = L0 + 4.2, H = 1.9;
    frustum(m, f, tu, tv, side + 1.0, 2 * H + 0.4, TOWER_TOP, L0, ROOF);
    frameBox(m, f, tu - H, tu + H, tv - H, tv + H, L0, L1, LANTERN);
    for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const w = new CladWall(m, f, tu + nu * H - nv * H, tv + nv * H + nu * H, nv, -nu, nu, nv, 2 * H);
        for (const a of [H - 0.55, H + 0.55]) arched(w, a, L0 + 0.4, 0.6, 1.8, GLASS, false);
        wallFan(w, H, L1 - 0.85, 0.62, 0, Math.PI * 2, 0.06, GOLD, 20);
        wallFan(w, H, L1 - 0.85, 0.54, 0, Math.PI * 2, 0.08, CLOCK, 20);
    }
    frameBox(m, f, tu - H - 0.2, tu + H + 0.2, tv - H - 0.2, tv + H + 0.2, L1 - 0.2, L1, ROOF);
    // the spire, the gilded ball and the cross
    const S1 = L1 + 8;
    frustum(m, f, tu, tv, 2 * H + 0.3, 0.2, L1, S1, ROOF);
    frustum(m, f, tu, tv, 0.2, 0.6, S1, S1 + 0.35, GOLD);
    frustum(m, f, tu, tv, 0.6, 0.15, S1 + 0.35, S1 + 0.7, GOLD);
    frameBox(m, f, tu - 0.05, tu + 0.05, tv - 0.05, tv + 0.05, S1 + 0.7, S1 + 2.2, GOLD);
    frameBox(m, f, tu - 0.05, tu + 0.05, tv - 0.4, tv + 0.4, S1 + 1.6, S1 + 1.72, GOLD);
}

/** A steady 0..1 for a place (no Math.random: every client draws the same churchyard). */
const hash = (u: number, v: number, k = 0) => { const x = Math.sin(u * 127.1 + v * 311.7 + k * 74.7) * 43758.5453; return x - Math.floor(x); };

/** The churchyard's dry-stone wall round YARD, block by block on the ground, a gap for the gate in the west side;
 *  into `m`, and its boxes into `solid`. */
function yardWall(m: MeshBuilder, solid: MeshBuilder, heightAt: (x: number, z: number) => number) {
    const black = new Color(0, 0, 0);
    for (let i = 0; i < YARD.length; i++) {
        const [u0, v0] = YARD[i]!, [u1, v1] = YARD[(i + 1) % YARD.length]!, len = Math.hypot(u1 - u0, v1 - v0);
        const [x0, z0] = W(u0, v0), f = new LocalFrame(x0, z0, CHURCH.angle + Math.atan2(v1 - v0, u1 - u0), 0);
        for (let t = 0; t < len - 0.01; t += 1.6) {
            const t1 = Math.min(len, t + 1.6), mu = u0 + ((u1 - u0) * (t + t1)) / (2 * len), mv = v0 + ((v1 - v0) * (t + t1)) / (2 * len);
            if (u0 === u1 && u0 === YARD[0]![0] && Math.abs(mv - GATE) < 1.8) continue;     // the gate
            const [x, z] = W(mu, mv), g = heightAt(x, z), h = 0.85 + hash(mu, mv) * 0.3;
            frameBox(m, f, t, t1 - 0.04, -0.35 - hash(mu, mv, 1) * 0.1, 0.35 + hash(mu, mv, 2) * 0.1, g - 0.4, g + h, WALL_STONES[Math.floor(hash(mu, mv, 3) * 4)]!);
            frameBox(solid, f, t, t1, -0.4, 0.4, g - 0.4, g + 1, black);
        }
    }
}

/** Rows of grey headstones (no names), facing west, clear of the church, the path from the gate to the tower door and the wall. */
function headstones(m: MeshBuilder, heightAt: (x: number, z: number) => number) {
    const f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, 0);
    const near = (b: { u0: number; u1: number; v0: number; v1: number }, u: number, v: number, r: number) => u > b.u0 - r && u < b.u1 + r && v > b.v0 - r && v < b.v1 + r;
    const [[ua], , [uc, vc], [ud, vd]] = YARD as [number, number][];
    for (let u = ua + 2.5; u < 24.5; u += 2.4) for (let v = -24.2; v < 22.5; v += 1.6) {
        if (near(NAVE, u, v, 3) || near(ARMS, u, v, 3) || near(TOWER, u, v, 3)) continue;
        if (u < TOWER.u0 && Math.abs(v - GATE) < 1.6) continue;                       // the path to the tower door
        if ((u - uc) * (vd - vc) - (v - vc) * (ud - uc) > -1.6 * Math.hypot(ud - uc, vd - vc)) continue;  // 1.6 m inside the cut corner's side
        if (hash(u, v, 5) < 0.35) continue;                                            // a grave here and there
        const [x, z] = W(u, v), g = heightAt(x, z), h = 0.6 + hash(u, v, 6) * 0.5, wd = 0.25 + hash(u, v, 7) * 0.15;
        frameBox(m, f, u - 0.08, u + 0.08, v - wd, v + wd, g - 0.2, g + h, STONES[Math.floor(hash(u, v, 8) * 4)]!);
    }
}

/** What is solid of the church. */
function collider(m: MeshBuilder, y: number) {
    const f = new LocalFrame(CHURCH.x, CHURCH.z, CHURCH.angle, y), c = new Color(0, 0, 0);
    for (const [b, top] of [[NAVE, EAVE + RISE / 2], [ARMS, EAVE + RISE / 2], [TOWER, TOWER_TOP + 8]] as const)
        frameBox(m, f, b.u0, b.u1, b.v0, b.v1, LOW, top, c);
}

export function build(c: SiteContext): SiteMade {
    const m = church(c.y), solid = new MeshBuilder();
    tower(m, c.y);
    yardWall(m, solid, c.heightAt);
    headstones(m, c.heightAt);
    collider(solid, c.y);
    const trimesh = solid.trimesh(), geo = m.geometry(), mat = createBuildingMaterial(), object = new Mesh(geo, mat);
    object.castShadow = object.receiveShadow = true;
    return { object, collider: trimesh, dispose() { geo.dispose(); mat.dispose(); } };
}

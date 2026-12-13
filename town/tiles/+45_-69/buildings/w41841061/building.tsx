// Örkeneds kyrka (OSM w41841061), Lönsboda: a Gustavian church of 1786-90 in whitewashed rough-cast
// stone. A long nave under green copper, hipped at its east end, a low sacristy hipped on three sides
// east of it, and the square west tower with the main door, clocks, a flared copper skirt, a timber
// lantern with a small pediment on each face, a dark copper dome, ball and cross. See refs.md.
import { Color } from 'three';
import { CladWall, LocalFrame, MeshBuilder, archWindow, frameBox, frustum, hipRoof, lathe, wallFan, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const RENDER = new Color('#f1f0ea'), PLINTH = new Color('#c9c7bf'), COPPER = new Color('#5b8a74'), UNDER = new Color('#e6e4dc');
const DARK = new Color('#4a4641'), TIMBER = new Color('#4e3d31'), GLASS = new Color('#262d33'), SASH = new Color('#7a5536');
const DOOR = new Color('#8a5532'), STONE = new Color('#bdb9ae'), DIAL = new Color('#2e3f73'), GOLD = new Color('#c9a227');

/** The church's own frame: u east along the nave, v south across it, y above its base. */
const CX = 11325.08, CZ = 17157.51, ANGLE = 0.0046;
type Box = { u0: number; u1: number; v0: number; v1: number };
const NAVE: Box = { u0: -20.3, u1: 23.2, v0: -7.66, v1: 7.66 };
// the footprint's tower is 10.2 m across, the photos show it about as wide as it is deep: see refs.md
const TOWER: Box = { u0: -28.9, u1: -20.3, v0: -4.6, v1: 3.6 };
const SACRISTY: Box = { u0: 23.2, u1: 28.9, v0: -5.76, v1: 4.4 };
const EAVE = 7, RIDGE = 13.2, SAC_EAVE = 3.6, SAC_RIDGE = 6.4, TOWER_TOP = 17.5;

const frameOf = (g: GenBuilding) => new LocalFrame(CX, CZ, ANGLE, g.base);

export function collider(g: GenBuilding) {
    const m = new MeshBuilder(), f = frameOf(g), c = new Color(0, 0, 0);
    for (const [b, top] of [[NAVE, (EAVE + RIDGE) / 2], [SACRISTY, SAC_EAVE + 1.4], [TOWER, 28]] as const)
        frameBox(m, f, b.u0, b.u1, b.v0, b.v1, -2, top, c);
    return m.trimesh();
}

export default detail('orkeneds-kyrka', (s) => {
    const f = frameOf(s.g), m = s.m, low = s.low, P = f.P;
    /** a wall from (u0, v0) to (u1, v1) facing (nu, nv): openings first, then its render */
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, top: number, open?: (w: CladWall) => void) => {
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open?.(w);
        w.plain(0, L, low, 0.3, PLINTH);
        w.plain(0, L, 0.3, top, RENDER);
        w.done();
        return w;
    };
    const arched = (w: CladWall, a: number, sill: number, wd: number, h: number) =>
        archWindow(w, a, sill, wd, h, { casing: RENDER, sash: SASH, sashes: 2, grid: [wd > 1.5 ? 2 : 1, Math.max(1, Math.round(h / 0.55) - 1)], recess: 0.3, transom: null }, RENDER, GLASS);
    /** a round-headed sound opening with louvres */
    const louvre = (w: CladWall, a: number, sill: number, wd: number, h: number) => {
        w.block(a - wd / 2, a + wd / 2, sill, sill + h, 0, 0.02, GLASS);
        wallFan(w, a, sill + h, wd / 2, 0, Math.PI, 0.02, GLASS, 10);
        for (let y = sill + 0.3; y < sill + h; y += 0.35) w.block(a - wd / 2, a + wd / 2, y, y + 0.08, 0.02, 0.05, TIMBER);
    };
    const clock = (w: CladWall, a: number, y: number) => {
        wallFan(w, a, y, 0.62, 0, Math.PI * 2, 0.03, GOLD, 18);
        wallFan(w, a, y, 0.55, 0, Math.PI * 2, 0.05, DIAL, 18);
        w.block(a - 0.03, a + 0.03, y, y + 0.42, 0.06, 0.08, GOLD);
        w.block(a, a + 0.3, y - 0.03, y + 0.03, 0.06, 0.08, GOLD);
    };

    // the nave: five tall arched windows a side, the south door between the third and the fourth
    const windows = [5, 13, 21, 29, 37];
    wall(NAVE.u0, NAVE.v1, NAVE.u1, NAVE.v1, 0, 1, EAVE, (w) => {
        for (const a of windows) arched(w, a, 2.3, 1.7, 2.9);
        w.door(25, 0, 1.2, 2.3, { colour: DOOR, casing: STONE, casingW: 0.12, double: false, crown: false });
    });
    wall(NAVE.u1, NAVE.v0, NAVE.u0, NAVE.v0, 0, -1, EAVE, (w) => { for (const a of windows) arched(w, w.len - a, 2.3, 1.7, 2.9); });
    wall(NAVE.u1, NAVE.v1, NAVE.u1, SACRISTY.v1, 1, 0, EAVE);
    wall(NAVE.u1, SACRISTY.v0, NAVE.u1, NAVE.v0, 1, 0, EAVE);
    wall(NAVE.u1, SACRISTY.v1, NAVE.u1, SACRISTY.v0, 1, 0, EAVE);
    wall(NAVE.u0, NAVE.v0, NAVE.u0, TOWER.v0, -1, 0, EAVE);
    wall(NAVE.u0, TOWER.v1, NAVE.u0, NAVE.v1, -1, 0, EAVE);
    // the nave's west gable beside the tower
    const k = (RIDGE - EAVE) / ((NAVE.v1 - NAVE.v0) / 2), vm = (NAVE.v0 + NAVE.v1) / 2;
    for (const [va, vb] of [[NAVE.v0, TOWER.v0], [TOWER.v1, NAVE.v1]] as const) {
        const ya = EAVE + k * ((NAVE.v1 - NAVE.v0) / 2 - Math.abs(va - vm)), yb = EAVE + k * ((NAVE.v1 - NAVE.v0) / 2 - Math.abs(vb - vm));
        m.quad(P(NAVE.u0, vb, EAVE), P(NAVE.u0, va, EAVE), P(NAVE.u0, va, ya), P(NAVE.u0, vb, yb), RENDER, f.N(-1, 0, 0));
    }

    // the sacristy: the door in its east end under a stone plaque, a small window each side
    wall(SACRISTY.u0, SACRISTY.v1, SACRISTY.u1, SACRISTY.v1, 0, 1, SAC_EAVE, (w) => arched(w, w.len / 2, 1.6, 0.9, 1.3));
    wall(SACRISTY.u1, SACRISTY.v0, SACRISTY.u0, SACRISTY.v0, 0, -1, SAC_EAVE, (w) => arched(w, w.len / 2, 1.6, 0.9, 1.3));
    wall(SACRISTY.u1, SACRISTY.v1, SACRISTY.u1, SACRISTY.v0, 1, 0, SAC_EAVE, (w) => {
        w.door(w.len / 2, 0, 1.3, 2.3, { colour: DOOR, casing: STONE, casingW: 0.14, double: true, crown: false });
        w.block(w.len / 2 - 0.55, w.len / 2 + 0.55, 2.9, 3.5, 0, 0.05, STONE);
    });

    // the tower: the arched west door under a plaque, slits, a clock on three faces, a sound opening on each
    const towerFace = (w: CladWall, west: boolean, face: boolean) => {
        const a = w.len / 2;
        if (west) {
            w.door(a, 0, 1.6, 2.5, { colour: DOOR, casing: RENDER, casingW: 0.3, double: true, crown: false });
            wallFan(w, a, 2.49, 1.1, 0, Math.PI, 0.02, RENDER, 12);
            wallFan(w, a, 2.49, 0.8, 0, Math.PI, 0.05, DOOR, 12);
            w.block(a - 0.85, a + 0.85, 4.4, 5.3, 0, 0.06, STONE);
        }
        for (const y of [7, 11.2]) for (const d of [-2.3, 2.3]) w.block(a + d - 0.06, a + d + 0.06, y, y + 0.7, 0, 0.02, GLASS);
        if (face) clock(w, a, 11.6);
        louvre(w, a, 13.0, 1.6, 2.4);
    };
    wall(TOWER.u0, TOWER.v0, TOWER.u0, TOWER.v1, -1, 0, TOWER_TOP, (w) => towerFace(w, true, true));
    wall(TOWER.u0, TOWER.v1, TOWER.u1, TOWER.v1, 0, 1, TOWER_TOP, (w) => { arched(w, w.len / 2, 1.6, 1.1, 1.9); towerFace(w, false, true); });
    wall(TOWER.u1, TOWER.v0, TOWER.u0, TOWER.v0, 0, -1, TOWER_TOP, (w) => towerFace(w, false, true));
    wall(TOWER.u1, TOWER.v1, TOWER.u1, TOWER.v0, 1, 0, TOWER_TOP, (w) => louvre(w, w.len / 2, 13.0, 1.6, 2.4));
    const tu = (TOWER.u0 + TOWER.u1) / 2, tv = (TOWER.v0 + TOWER.v1) / 2, side = TOWER.u1 - TOWER.u0;
    frameBox(m, f, TOWER.u0 - 0.25, TOWER.u1 + 0.25, TOWER.v0 - 0.25, TOWER.v1 + 0.25, TOWER_TOP - 0.3, TOWER_TOP, TIMBER);

    // the copper skirt, the timber lantern with a pediment and urns, the dome, ball and cross
    frustum(m, f, tu, tv, side + 1.3, 7.2, TOWER_TOP, TOWER_TOP + 0.7, DARK);
    const l0 = TOWER_TOP + 0.7, l1 = l0 + 2.9, half = 3.3;
    frameBox(m, f, tu - half, tu + half, tv - half, tv + half, l0, l1, TIMBER);
    for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const w = new CladWall(m, f, tu + nu * half - nv * half, tv + nv * half + nu * half, nv, -nu, nu, nv, 2 * half);
        for (const a of [0.15, 2 * half - 0.15]) w.block(a - 0.12, a + 0.12, l0, l1, 0, 0.08, TIMBER);
        for (const [a, r] of [[half - 1.9, 0.3], [half, 0.4], [half + 1.9, 0.3]]) {
            w.block(a - r, a + r, l0 + 0.6, l0 + 2.0, 0, 0.02, GLASS);
            wallFan(w, a, l0 + 2.0, r, 0, Math.PI, 0.02, GLASS, 8);
        }
        // the pediment over the middle, standing on the lantern's cornice
        const A = (a: number, y: number, o: number) => f.P(tu + nu * (half + o) - nv * (a - half), tv + nv * (half + o) + nu * (a - half), y);
        const p0 = A(half - 1.9, l1, 0.12), p1 = A(half + 1.9, l1, 0.12), p2 = A(half, l1 + 1.2, 0.12);
        m.tri(p0, p1, p2, TIMBER, f.N(nu, nv, 0));
        m.quad(A(half - 1.9, l1, 0.12), A(half - 1.9, l1, -0.5), A(half, l1 + 1.2, -0.5), A(half, l1 + 1.2, 0.12), DARK, f.N(-nv * 0.8 + nu * 0.1, nu * 0.8 + nv * 0.1, 1.6));
        m.quad(A(half + 1.9, l1, -0.5), A(half + 1.9, l1, 0.12), A(half, l1 + 1.2, 0.12), A(half, l1 + 1.2, -0.5), DARK, f.N(nv * 0.8 + nu * 0.1, -nu * 0.8 + nv * 0.1, 1.6));
    }
    frameBox(m, f, tu - half - 0.25, tu + half + 0.25, tv - half - 0.25, tv + half + 0.25, l1, l1 + 0.25, TIMBER);
    for (const [du, dv] of [[-1, -1], [-1, 1], [1, -1], [1, 1]])
        lathe(m, f, tu + du * (half + 0.05), tv + dv * (half + 0.05), [[0.2, l1 + 0.25], [0.25, l1 + 0.45], [0.12, l1 + 0.7], [0.18, l1 + 1.25], [0, l1 + 1.0]], DARK, 6);
    const d0 = l1 + 0.25;
    lathe(m, f, tu, tv, [[3.0, d0], [3.0, d0 + 0.4], [2.9, d0 + 1.5], [2.55, d0 + 2.6], [1.9, d0 + 3.5], [1.0, d0 + 4.1], [0.35, d0 + 4.3], [0.35, d0 + 4.8], [0.45, d0 + 4.9], [0, d0 + 4.95]], DARK, 16);
    // the dome's standing seams
    for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
        for (const [r0, y0, r1, y1] of [[3.02, 0.4, 2.92, 1.5], [2.92, 1.5, 2.57, 2.6], [2.57, 2.6, 1.92, 3.5], [1.92, 3.5, 1.02, 4.1]])
            m.quad(f.P(tu + c * r0 - sn * 0.04, tv + sn * r0 + c * 0.04, d0 + y0), f.P(tu + c * r0 + sn * 0.04, tv + sn * r0 - c * 0.04, d0 + y0), f.P(tu + c * r1 + sn * 0.04, tv + sn * r1 - c * 0.04, d0 + y1), f.P(tu + c * r1 - sn * 0.04, tv + sn * r1 + c * 0.04, d0 + y1), TIMBER, f.N(c, sn, 0.5)); }
    const b = d0 + 4.95;
    lathe(m, f, tu, tv, [[0, b], [0.3, b + 0.1], [0.42, b + 0.4], [0.3, b + 0.7], [0, b + 0.8]], DARK, 10);
    frameBox(m, f, tu - 0.05, tu + 0.05, tv - 0.05, tv + 0.05, b + 0.8, b + 2.4, DARK);
    frameBox(m, f, tu - 0.05, tu + 0.05, tv - 0.4, tv + 0.4, b + 1.75, b + 1.87, DARK);

    // the roofs: the nave's hipped at its east end only, the sacristy's hipped on three sides
    hipEast(m, f, NAVE.u0, NAVE.u1, (NAVE.v1 - NAVE.v0) / 2, vm, EAVE, RIDGE, 0.45);
    // (its west end runs on into the nave, so the hip there is hidden behind the nave's wall)
    const sw = (SACRISTY.v1 - SACRISTY.v0) / 2, su = (SACRISTY.u0 + SACRISTY.u1) / 2;
    hipRoof(m, f.sub(su, (SACRISTY.v0 + SACRISTY.v1) / 2, 0), {
        u0: SACRISTY.u0 - su - sw, u1: SACRISTY.u1 - su, W: sw, eave: SAC_EAVE, ridge: SAC_RIDGE, over: 0.4, thick: 0.12, colour: COPPER, under: UNDER, fascia: DARK,
    });
});

/** A roof with its ridge along u at v = vm, gabled at u0 and hipped at u1, with an underside and a fascia. */
function hipEast(m: MeshBuilder, f: LocalFrame, u0: number, u1: number, W: number, vm: number, eave: number, ridge: number, over: number) {
    const k = (ridge - eave) / W, ve = W + over, ye = eave - over * k, ub = u1 + over, r1 = u1 - W, P = f.P;
    const A = P(u0, vm - ve, ye), B = P(ub, vm - ve, ye), C = P(ub, vm + ve, ye), D = P(u0, vm + ve, ye), R0 = P(u0, vm, ridge), R1 = P(r1, vm, ridge);
    const up = (p: readonly number[], d: number): [number, number, number] => [p[0], p[1] + d, p[2]];
    for (const [d, top] of [[0, true], [-0.12, false]] as const) {
        const col = top ? COPPER : UNDER;
        const q = (a: number[], b: number[], c: number[], e: number[], n: [number, number, number]) =>
            top ? m.quad(up(a, d), up(b, d), up(c, d), up(e, d), col, n) : m.quad(up(e, d), up(c, d), up(b, d), up(a, d), col, [-n[0], -n[1], -n[2]]);
        q(A, B, R1, R0, f.N(0, -k, 1));
        q(C, D, R0, R1, f.N(0, k, 1));
        if (top) m.tri(B, C, R1, col, f.N(k, 0, 1)); else m.tri(up(R1, d), up(C, d), up(B, d), col, f.N(k, 0, -1));
    }
    for (const [a, b, n] of [[A, B, [0, -1, 0]], [B, C, [1, 0, 0]], [C, D, [0, 1, 0]]] as const)
        m.quad(up(a, -0.2), up(b, -0.2), up(b, 0.02), up(a, 0.02), DARK, f.N(n[0], n[1], n[2]));
    frameBox(m, f, u0, r1, vm - 0.1, vm + 0.1, ridge - 0.02, ridge + 0.06, COPPER.clone().multiplyScalar(0.8));
}

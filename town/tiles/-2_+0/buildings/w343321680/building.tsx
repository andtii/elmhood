// Älmhults kyrka (OSM w343321680): Knut Nordenskjöld's church of 1929-30, brick rendered pale ochre
// under red tiles. A basilica: a tall nave between lower aisles under lean-to roofs, the smaller choir
// to the south hipped at its end, the sacristy west of it, and the tower in the north: an ochre body
// with the door and round windows, a dark belfry on a copper skirt, a clock stage, a copper bell cap
// and a needle spire. See refs.md.
import { Color } from 'three';
import { CladWall, SKIN, LocalFrame, MeshBuilder, addGable, archWindow, frameBox, frustum, lathe, wallFan, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';

const RENDER = new Color('#e9dca6'), PLINTH = new Color('#a9a294'), TILE = new Color('#a64a34'), TRIM = new Color('#f3efe2');
const COPPER = new Color('#5f8f7d'), DARK = new Color('#26302d'), GLASS = new Color('#2a3138'), SASH = new Color('#f3efe2');
const DOOR = new Color('#4a3a2c'), DIAL = new Color('#f1efe6'), GOLD = new Color('#c9a227'), UNDER = new Color('#d9ccb0');

/** The church's own frame: u south along the nave, v west across it, y above its base. */
const CX = -492.43, CZ = -219.11, ANGLE = 1.7254, VC = -1.89;
type Box = { u0: number; u1: number; v0: number; v1: number };
const BODY: Box = { u0: -15, u1: 13.2, v0: -10.25, v1: 6.47 };      // nave and aisles
const NAVE: Box = { u0: -15, u1: 13.2, v0: VC - 4.3, v1: VC + 4.3 }; // the tall middle
const TOWER: Box = { u0: -18, u1: -10, v0: VC - 4, v1: VC + 4 };
const CHOIR: Box = { u0: 13.2, u1: 18.05, v0: VC - 4.5, v1: VC + 4.5 };
const SACRISTY: Box = { u0: 13.2, u1: 17.6, v0: VC + 4.5, v1: 8.6 };
const AISLE_EAVE = 5.6, AISLE_TOP = 8, CLERE = 9, RIDGE = 14.2, CHOIR_EAVE = 7.4, CHOIR_RIDGE = 11.4, SAC_EAVE = 4, SAC_RISE = 2.6, TOWER_TOP = 15.4;

/** The end walls stop so far under their roofs (m): looked along from above, their edges came through as a dotted line. */
const UNDER_ROOF = 0.1;

const frameOf = (g: GenBuilding) => new LocalFrame(CX, CZ, ANGLE, g.base);

export function collider(g: GenBuilding) {
    const m = new MeshBuilder(), f = frameOf(g), c = new Color(0, 0, 0);
    for (const [b, top] of [[BODY, AISLE_EAVE + 1], [NAVE, (CLERE + RIDGE) / 2], [CHOIR, CHOIR_EAVE + 1], [SACRISTY, SAC_EAVE + 1], [TOWER, 38]] as const)
        frameBox(m, f, b.u0, b.u1, b.v0, b.v1, -2, top, c);
    return m.trimesh();
}

export default detail('almhults-kyrka', (s) => {
    const f = frameOf(s.g), m = s.m, low = s.low, P = f.P;
    /** a wall from (u0, v0) to (u1, v1) facing (nu, nv), from y0 (the ground when null) to top */
    const wall = (u0: number, v0: number, u1: number, v1: number, nu: number, nv: number, top: number, open?: (w: CladWall) => void, y0: number | null = null) => {
        const L = Math.hypot(u1 - u0, v1 - v0), w = new CladWall(m, f, u0, v0, (u1 - u0) / L, (v1 - v0) / L, nu, nv, L);
        open?.(w);
        if (y0 === null) { w.plain(0, L, low, 0.45, PLINTH); w.plain(0, L, 0.45, top, RENDER); } else w.plain(0, L, y0, top, RENDER);
        w.done();
        return w;
    };
    const arched = (w: CladWall, a: number, sill: number, wd: number, h: number) =>
        archWindow(w, a, sill, wd, h, { casing: TRIM, sash: SASH, sashes: 2, grid: [2, Math.max(1, Math.round(h / 0.6) - 1)], recess: 0.25, transom: null }, TRIM, GLASS);
    const oculus = (w: CladWall, a: number, y: number, r: number) => { wallFan(w, a, y, r + 0.14, 0, Math.PI * 2, 0.02, TRIM, 16); wallFan(w, a, y, r, 0, Math.PI * 2, 0.04, GLASS, 16); };
    const door = (w: CladWall, a: number, wd: number, h: number) => {
        w.door(a, 0, wd, h, { colour: DOOR, casing: TRIM, casingW: 0.2, double: true, crown: false });
        // the arch starts a centimetre below the leaves' top, so no pale line shows between them
        wallFan(w, a, h - 0.01, wd / 2 + 0.2, 0, Math.PI, 0.03, TRIM, 12);
        wallFan(w, a, h - 0.01, wd / 2, 0, Math.PI, 0.05, DOOR, 12);
    };

    // the aisles: six tall arched windows a side, a round one by the tower; a door under a porch on the east
    const bays = [-8.6, -4.2, 0.2, 4.6, 9];
    const side = (w: CladWall, at: (u: number) => number, east: boolean) => {
        for (const u of bays) arched(w, at(u), 1.6, 1.5, 2.6);
        oculus(w, at(-12.9), 3.4, 0.55);
        if (east) door(w, at(-12.9) - 0.2, 1.3, 2.2);
    };
    wall(BODY.u0, BODY.v1, BODY.u1, BODY.v1, 0, 1, AISLE_EAVE, (w) => side(w, (u) => u - BODY.u0, false));
    wall(BODY.u1, BODY.v0, BODY.u0, BODY.v0, 0, -1, AISLE_EAVE, (w) => side(w, (u) => BODY.u1 - u, true));
    // the aisles' ends, north (beside the tower) and south (beside the choir and the sacristy), up under their roofs
    const kA = (AISLE_TOP - AISLE_EAVE) / (NAVE.v0 - BODY.v0);
    for (const [u, nu] of [[BODY.u0, -1], [BODY.u1, 1]] as const) {
        for (const [va, vb] of [[BODY.v0, NAVE.v0], [NAVE.v1, BODY.v1]] as const) {
            const [a, b] = nu < 0 ? [vb, va] : [va, vb];
            if (nu < 0) wall(u, b, u, a, nu, 0, AISLE_EAVE); else wall(u, a, u, b, nu, 0, AISLE_EAVE);
            const ya = (v: number) => AISLE_EAVE + kA * Math.min(Math.abs(v - BODY.v0), Math.abs(BODY.v1 - v));
            m.quad(P(u, a, AISLE_EAVE), P(u, b, AISLE_EAVE), P(u, b, Math.max(AISLE_EAVE, ya(b) - UNDER_ROOF)), P(u, a, Math.max(AISLE_EAVE, ya(a) - UNDER_ROOF)), RENDER, f.N(nu, 0, 0));
        }
    }
    // the nave's ends up to its eaves: beside the tower in the north (the tower is narrower than the nave),
    // over the choir's roof in the south
    wall(NAVE.u0, NAVE.v0, NAVE.u0, NAVE.v1, -1, 0, CLERE);
    wall(NAVE.u1, NAVE.v1, NAVE.u1, NAVE.v0, 1, 0, CLERE);
    // the clerestory: the nave's walls above the aisles' roofs
    wall(NAVE.u0, NAVE.v1, NAVE.u1, NAVE.v1, 0, 1, CLERE, undefined, AISLE_TOP - 0.2);
    wall(NAVE.u1, NAVE.v0, NAVE.u0, NAVE.v0, 0, -1, CLERE, undefined, AISLE_TOP - 0.2);
    // the aisles' lean-to roofs, with their undersides (the tiles a little over the walls' tops, as addGable's)
    for (const [vo, vi] of [[BODY.v0, NAVE.v0], [BODY.v1, NAVE.v1]] as const) {
        const d = Math.sign(vo - vi), o = 0.45, yo = AISLE_EAVE - o * kA;
        const q = [P(BODY.u0 - o, vo + d * o, yo), P(BODY.u1 + o, vo + d * o, yo), P(BODY.u1 + o, vi, AISLE_TOP), P(BODY.u0 - o, vi, AISLE_TOP)];
        const t = [P(BODY.u0 - o, vo + d * o, yo + SKIN), P(BODY.u1 + o, vo + d * o, yo + SKIN), P(BODY.u1 + o, vi, AISLE_TOP + SKIN), P(BODY.u0 - o, vi, AISLE_TOP + SKIN)];
        const n = f.N(0, d * kA, 1), nd = f.N(0, -d * kA, -1);
        if (d < 0) { m.quad(t[0], t[1], t[2], t[3], TILE, n); m.quad(q[3], q[2], q[1], q[0], UNDER, nd); }
        else { m.quad(t[3], t[2], t[1], t[0], TILE, n); m.quad(q[0], q[1], q[2], q[3], UNDER, nd); }
        frameBox(m, f, BODY.u0 - o, BODY.u1 + o, Math.min(vo + d * o, vo + d * (o - 0.12)), Math.max(vo + d * o, vo + d * (o - 0.12)), yo - 0.2, yo + SKIN + 0.02, TRIM);
    }
    // the porch on the east side
    const pu = -13.1, pv = BODY.v0;
    frameBox(m, f, pu - 1.4, pu - 1.2, pv - 1.8, pv, 0, 2.8, RENDER);
    frameBox(m, f, pu + 1.2, pu + 1.4, pv - 1.8, pv, 0, 2.8, RENDER);
    const [px, , pz] = P(pu, pv - 0.9, 0);
    addGable(m, { cx: px, cz: pz, angle: ANGLE + Math.PI / 2, u0: -1.1, u1: 1.1, W: 1.4, h: 1.1, open: [true, false] }, f.base + 2.8,
        { roof: TILE, wall: RENDER, trim: TRIM, gutter: null, over: 0.2, gableOver: 0.15 });

    // the nave's roof, its gables over the tower's and the choir's roofs
    const at = (b: Box) => P((b.u0 + b.u1) / 2, (b.v0 + b.v1) / 2, 0);
    {
        const [x, , z] = at(NAVE);
        addGable(m, { cx: x, cz: z, angle: ANGLE, u0: -(NAVE.u1 - NAVE.u0) / 2, u1: (NAVE.u1 - NAVE.u0) / 2, W: (NAVE.v1 - NAVE.v0) / 2, h: RIDGE - CLERE, open: [true, true] }, f.base + CLERE,
            { roof: TILE, wall: RENDER, trim: TRIM, gutter: null, over: 0.4, gableOver: 0.2 });
    }

    // the choir: an arched window each side, hipped at the south; the sacristy west of it, its gable to the west
    wall(CHOIR.u1, CHOIR.v0, CHOIR.u0, CHOIR.v0, 0, -1, CHOIR_EAVE, (w) => arched(w, w.len / 2, 2.4, 1.4, 2.8));
    wall(CHOIR.u1, CHOIR.v1, CHOIR.u1, CHOIR.v0, 1, 0, CHOIR_EAVE - UNDER_ROOF, (w) => oculus(w, w.len / 2, 4.6, 0.7));
    wall(SACRISTY.u1, CHOIR.v1, CHOIR.u1, CHOIR.v1, 0, 1, CHOIR_EAVE);
    wall(SACRISTY.u0, BODY.v1, SACRISTY.u0, SACRISTY.v1, -1, 0, SAC_EAVE);
    wall(SACRISTY.u0, CHOIR.v1, SACRISTY.u1, CHOIR.v1, 0, 1, CHOIR_EAVE, undefined, SAC_EAVE);
    hipEnd(m, f, CHOIR.u0, CHOIR.u1, (CHOIR.v1 - CHOIR.v0) / 2, (CHOIR.v0 + CHOIR.v1) / 2, CHOIR_EAVE, CHOIR_RIDGE, 0.4);
    wall(SACRISTY.u0, SACRISTY.v1, SACRISTY.u1, SACRISTY.v1, 0, 1, SAC_EAVE, (w) => { door(w, w.len / 2, 1.1, 2.2); });
    wall(SACRISTY.u1, SACRISTY.v1, SACRISTY.u1, SACRISTY.v0, 1, 0, SAC_EAVE, (w) => arched(w, w.len / 2, 1.4, 0.9, 1.4));
    {
        const [x, , z] = at(SACRISTY);
        addGable(m, { cx: x, cz: z, angle: ANGLE + Math.PI / 2, u0: -(SACRISTY.v1 - SACRISTY.v0) / 2, u1: (SACRISTY.v1 - SACRISTY.v0) / 2, W: (SACRISTY.u1 - SACRISTY.u0) / 2, h: SAC_RISE, open: [false, true] },
            f.base + SAC_EAVE, { roof: TILE, wall: RENDER, trim: TRIM, gutter: null, over: 0.35, gableOver: 0.2 });
    }

    // the tower: the north door under a canopy, round windows, then the copper and the dark wood
    const tu = (TOWER.u0 + TOWER.u1) / 2, tv = (TOWER.v0 + TOWER.v1) / 2, tw = TOWER.v1 - TOWER.v0;
    wall(TOWER.u0, TOWER.v0, TOWER.u0, TOWER.v1, -1, 0, TOWER_TOP, (w) => {
        door(w, w.len / 2, 1.7, 2.8);
        w.block(w.len / 2 - 1.5, w.len / 2 + 1.5, 4.0, 4.3, 0, 0.6, TRIM);
        oculus(w, w.len / 2, 8.6, 0.75);
    });
    for (const [v, nv] of [[TOWER.v0, -1], [TOWER.v1, 1]] as const) {
        const [a, b] = nv > 0 ? [TOWER.u0, BODY.u0] : [BODY.u0, TOWER.u0];
        wall(a, v, b, v, 0, nv, TOWER_TOP, (w) => oculus(w, w.len / 2, 8.6, 0.6));
        const [c, d] = nv > 0 ? [BODY.u0, TOWER.u1] : [TOWER.u1, BODY.u0];
        wall(c, v, d, v, 0, nv, TOWER_TOP, undefined, AISLE_TOP - 0.5);
    }
    wall(TOWER.u1, TOWER.v1, TOWER.u1, TOWER.v0, 1, 0, TOWER_TOP, undefined, RIDGE - 1);
    frameBox(m, f, TOWER.u0 - 0.2, TOWER.u1 + 0.2, TOWER.v0 - 0.2, TOWER.v1 + 0.2, TOWER_TOP - 0.35, TOWER_TOP, TRIM);
    frustum(m, f, tu, tv, tw + 1.0, 6.6, TOWER_TOP, TOWER_TOP + 1.0, COPPER);
    // the belfry: dark, a louvred arched opening on each face between copper pilasters
    const b0 = TOWER_TOP + 1.0, b1 = b0 + 6, bh = 3.1;
    frameBox(m, f, tu - bh, tu + bh, tv - bh, tv + bh, b0, b1, DARK);
    const faces = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
    const face = (half: number, nu: number, nv: number) => new CladWall(m, f, tu + nu * half - nv * half, tv + nv * half + nu * half, nv, -nu, nu, nv, 2 * half);
    for (const [nu, nv] of faces) {
        const w = face(bh, nu, nv);
        for (const a of [0.2, 2 * bh - 0.2]) w.block(a - 0.2, a + 0.2, b0, b1, 0, 0.1, COPPER);
        w.block(bh - 1.0, bh + 1.0, b0 + 1.2, b0 + 4.0, 0, 0.02, GLASS);
        wallFan(w, bh, b0 + 4.0, 1.0, 0, Math.PI, 0.02, GLASS, 10);
        for (let y = b0 + 1.5; y < b0 + 4.0; y += 0.4) w.block(bh - 1.0, bh + 1.0, y, y + 0.1, 0.02, 0.06, DARK);
    }
    frameBox(m, f, tu - bh - 0.35, tu + bh + 0.35, tv - bh - 0.35, tv + bh + 0.35, b1, b1 + 0.35, COPPER);
    frustum(m, f, tu, tv, 2 * bh + 0.7, 4.8, b1 + 0.35, b1 + 1.0, COPPER);
    // the clock stage
    const c0 = b1 + 1.0, c1 = c0 + 3.2, ch = 2.2;
    frameBox(m, f, tu - ch, tu + ch, tv - ch, tv + ch, c0, c1, DARK);
    for (const [nu, nv] of faces) {
        const w = face(ch, nu, nv), y = (c0 + c1) / 2;
        for (const a of [0.12, 2 * ch - 0.12]) w.block(a - 0.12, a + 0.12, c0, c1, 0, 0.08, COPPER);
        wallFan(w, ch, y, 0.95, 0, Math.PI * 2, 0.03, GOLD, 20);
        wallFan(w, ch, y, 0.85, 0, Math.PI * 2, 0.05, DIAL, 20);
        w.block(ch - 0.04, ch + 0.04, y, y + 0.6, 0.06, 0.08, DARK);
        w.block(ch - 0.04, ch + 0.45, y - 0.04, y + 0.04, 0.06, 0.08, DARK);
    }
    frameBox(m, f, tu - ch - 0.3, tu + ch + 0.3, tv - ch - 0.3, tv + ch + 0.3, c1, c1 + 0.3, COPPER);
    // the bell cap, the small lantern, the needle spire, ball and cross
    const k0 = c1 + 0.3;
    lathe(m, f, tu, tv, [[2.3, k0], [2.25, k0 + 0.4], [1.9, k0 + 1.2], [1.2, k0 + 1.9], [0.6, k0 + 2.3], [0.55, k0 + 2.5]], COPPER, 12);
    lathe(m, f, tu, tv, [[0.55, k0 + 2.5], [0.55, k0 + 3.5], [0.8, k0 + 3.6], [0.45, k0 + 3.9], [0.32, k0 + 4.2], [0.04, k0 + 13.5], [0, k0 + 13.6]], DARK, 8);
    const t = k0 + 13.6;
    lathe(m, f, tu, tv, [[0, t - 0.3], [0.22, t - 0.15], [0.22, t + 0.1], [0, t + 0.25]], GOLD, 8);
    frameBox(m, f, tu - 0.04, tu + 0.04, tv - 0.04, tv + 0.04, t + 0.25, t + 1.6, GOLD);
    frameBox(m, f, tu - 0.04, tu + 0.04, tv - 0.35, tv + 0.35, t + 1.0, t + 1.1, GOLD);
});

/** A roof with its ridge along u at v = vm, gabled at u0 and hipped at u1, with an underside and a fascia. */
function hipEnd(m: MeshBuilder, f: LocalFrame, u0: number, u1: number, W: number, vm: number, eave: number, ridge: number, over: number) {
    const k = (ridge - eave) / W, ve = W + over, ye = eave - over * k, ub = u1 + over, r1 = u1 - W, P = f.P;
    const A = P(u0, vm - ve, ye), B = P(ub, vm - ve, ye), C = P(ub, vm + ve, ye), D = P(u0, vm + ve, ye), R0 = P(u0, vm, ridge), R1 = P(r1, vm, ridge);
    const up = (p: readonly number[], d: number): [number, number, number] => [p[0], p[1] + d, p[2]];
    for (const [d, top] of [[SKIN, true], [-0.12, false]] as const) {
        const col = top ? TILE : UNDER;
        const q = (a: number[], b: number[], c: number[], e: number[], n: [number, number, number]) =>
            top ? m.quad(up(a, d), up(b, d), up(c, d), up(e, d), col, n) : m.quad(up(e, d), up(c, d), up(b, d), up(a, d), col, [-n[0], -n[1], -n[2]]);
        q(A, B, R1, R0, f.N(0, -k, 1));
        q(C, D, R0, R1, f.N(0, k, 1));
        if (top) m.tri(up(B, d), up(C, d), up(R1, d), col, f.N(k, 0, 1)); else m.tri(up(R1, d), up(C, d), up(B, d), col, f.N(k, 0, -1));
    }
    for (const [a, b, n] of [[A, B, [0, -1, 0]], [B, C, [1, 0, 0]], [C, D, [0, 1, 0]]] as const)
        m.quad(up(a, -0.2), up(b, -0.2), up(b, SKIN + 0.02), up(a, SKIN + 0.02), TRIM, f.N(n[0], n[1], n[2]));
    frameBox(m, f, u0, r1, vm - 0.1, vm + 0.1, ridge - 0.02, ridge + 0.06, TILE.clone().multiplyScalar(0.8));
}

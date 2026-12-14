// Örkeneds kyrka (OSM w41841061), Lönsboda: a Gustavian church of 1786-90 in whitewashed rough-cast
// stone. A long nave under green copper, hipped at its east end, a low sacristy hipped on three sides
// east of it. Its square west tower is the tile's landmark (../../landmark.ts), which draws it; what
// is solid of it is in the collider here. See refs.md.
import { Color } from 'three';
import { CladWall, LocalFrame, MeshBuilder, frameBox, hipRoof, type GenBuilding } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { CHURCH, TOWER, arched } from '../../landmark.ts';

const RENDER = new Color('#f1f0ea'), PLINTH = new Color('#c9c7bf'), COPPER = new Color('#5b8a74'), UNDER = new Color('#e6e4dc');
const DARK = new Color('#4a4641'), DOOR = new Color('#8a5532'), STONE = new Color('#bdb9ae');

/** The church's own frame: u east along the nave, v south across it, y above its base. */
const CX = CHURCH.x, CZ = CHURCH.z, ANGLE = CHURCH.angle;
type Box = { u0: number; u1: number; v0: number; v1: number };
const NAVE: Box = { u0: -20.3, u1: 23.2, v0: -7.66, v1: 7.66 };
const SACRISTY: Box = { u0: 23.2, u1: 28.9, v0: -5.76, v1: 4.4 };
const EAVE = 7, RIDGE = 13.2, SAC_EAVE = 3.6, SAC_RIDGE = 6.4;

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

    // the tower is the tile's landmark (../../landmark.ts), drawn near and far alike: not here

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

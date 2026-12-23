// Diö ishall from inside, but for the ice, its boards and goals (the hockey court's, ../../games.json) and the glass:
// the walkways round the rink, the players' benches, the stands, panelled walls, trusses under a light ceiling. Lit by
// the rows of lamps under the trusses, worked out once per vertex: no light source, an unlit material. All of it is
// guessed (refs.md). Heights are above the floor, the frame hall.ts'.
import { Color, type BufferGeometry } from 'three';
import { bakeLamps, beamBetween, frameBox, MeshBuilder, shadeCorners, sheet, type LocalFrame, type RoomBox, type RoomLamp } from '@elmhood/town-kit';
import { BENCHES, DOOR, EAVE, HU, HV, RIDGE, RINK, STANDS, WALL } from './hall.ts';

const C = {
    floor: new Color('#a3a6a9'), mat: new Color('#3d434b'), panel: new Color('#c39d6c'), groove: new Color('#8d6c45'), cap: new Color('#7d5e3b'), foot: new Color('#4c4f55'),
    wall: new Color('#e6eaec'), ceiling: new Color('#eef1f2'), truss: new Color('#66707a'), lamp: new Color('#fffdf2'), housing: new Color('#8b9299'), bench: new Color('#c08f58'), low: new Color('#e9e8e2'),
    step: new Color('#b3b5b8'), nose: new Color('#e2b63e'), seatA: new Color('#f2c14e'), seatB: new Color('#34457a'), rail: new Color('#5d636b'), door: new Color('#79818a'), pane: new Color('#2b3138'),
};
const IU = HU - WALL, IV = HV - WALL, B = RINK.wid / 2;
/** How high the panelling goes, and how far the ceiling hangs under the roof (any less and the two flicker). */
const PANEL = 2.4, CEILING = 0.38, FALL = (RIDGE - EAVE) / HV;
const top = (v: number) => EAVE + (HV - Math.abs(v)) * FALL - CEILING;
/** The ways up between the seats, across the stands (u). */
const AISLES = [-7.4, 7.4], AISLE_W = 1.2;

/** In parts of a few ms each (world/steps.ts). */
export function* hallInside(f: LocalFrame): Generator<void, { lit: BufferGeometry; glow: BufferGeometry }> {
    const m = new MeshBuilder(), glow = new MeshBuilder(), lamps: RoomLamp[] = [], up = f.N(0, 0, 1);
    const flat = (u0: number, u1: number, v0: number, v1: number, y: number, c: Color, cell = 2) => sheet(m, f.P(u0, v0, y), f.N(u1 - u0, 0, 0), f.N(0, v1 - v0, 0), c, up, cell);

    // the floor, but for what lies under the ice, and rubber mats from the door along the benches, for the skates
    const a = RINK.len / 2 - 2.5, b = B - 2.5;
    flat(-IU, IU, -IV, -b, 0.01, C.floor); flat(-IU, IU, b, IV, 0.01, C.floor); flat(-IU, -a, -b, b, 0.01, C.floor); flat(a, IU, -b, b, 0.01, C.floor);
    flat(DOOR.u - DOOR.w / 2, DOOR.u + DOOR.w / 2, -IV, -17.1, 0.02, C.mat);
    flat(DOOR.u - DOOR.w / 2, BENCHES[1]!.u1, -17.1, -B - 1.8, 0.02, C.mat);
    for (const p of BENCHES) {
        flat(p.u0, p.u1, -B - 1.7, -B - 0.14, 0.02, C.mat, 1);
        frameBox(m, f, p.u0 + 0.2, p.u1 - 0.2, -B - 1.55, -B - 1.15, 0.4, 0.46, C.bench);
        for (let u = p.u0 + 0.5; u < p.u1; u += 2) frameBox(m, f, u - 0.04, u + 0.04, -B - 1.5, -B - 1.2, 0, 0.4, C.rail, { under: false });
        frameBox(m, f, p.u0, p.u1, -B - 1.8, -B - 1.7, 0, 1.0, C.low, { under: false });
        frameBox(m, f, p.u0 - 0.02, p.u1 + 0.02, -B - 1.82, -B - 1.68, 1.0, 1.05, C.cap);
    }
    yield;

    // the stands: concrete steps with a yellow edge, seats in stretches of two metres, two ways up between them
    const S = STANDS, aisle = (u0: number, u1: number) => AISLES.some((x) => u0 < x + AISLE_W / 2 && u1 > x - AISLE_W / 2);
    for (let r = 0; r < S.rows; r++) {
        const v0 = S.v0 + r * S.depth, v1 = r + 1 < S.rows ? v0 + S.depth : IV, y = (r + 1) * S.rise;
        flat(S.u0, S.u1, v0, v1, y, C.step);
        sheet(m, f.P(S.u0, v0, y - S.rise), f.N(S.u1 - S.u0, 0, 0), f.N(0, 0, S.rise), C.step, f.N(0, -1, 0), 2);
        for (const [u, s] of [[S.u0, -1], [S.u1, 1]] as const) m.quad(f.P(u, v0, 0), f.P(u, IV, 0), f.P(u, IV, y), f.P(u, v0, y), C.step, f.N(s, 0, 0));
        for (const x of AISLES) frameBox(m, f, x - AISLE_W / 2, x + AISLE_W / 2, v0 - 0.005, v0 + 0.07, y - 0.05, y + 0.005, C.nose, { under: false });
        for (let u = S.u0 + 0.3; u < S.u1 - 0.4; u += 0.72) {
            if (aisle(u, u + 0.68)) continue;
            const c = r % 2 ? C.seatB : C.seatA;
            frameBox(m, f, u, u + 0.68, v0 + 0.34, v0 + 0.72, y + 0.36, y + 0.42, c);
            frameBox(m, f, u + 0.3, u + 0.38, v0 + 0.5, v0 + 0.62, y, y + 0.36, C.rail, { under: false });
        }
        yield;
    }
    // its rail, open at the ways up
    const ends = [S.u0, ...AISLES.flatMap((x) => [x - AISLE_W / 2, x + AISLE_W / 2]), S.u1];
    for (let i = 0; i < ends.length; i += 2) {
        const u0 = ends[i]!, u1 = ends[i + 1]!, n = Math.ceil((u1 - u0) / 2.5);
        for (let k = 0; k < n; k++) for (const y of [0.52, 0.97]) frameBox(m, f, u0 + ((u1 - u0) * k) / n, u0 + ((u1 - u0) * (k + 1)) / n, S.v0 - 0.06, S.v0 - 0.01, y, y + 0.05, C.rail);
        for (let k = 0; k <= n; k++) { const u = u0 + ((u1 - u0) * k) / n; frameBox(m, f, u - 0.03, u + 0.03, S.v0 - 0.06, S.v0 - 0.01, 0, 0.97, C.rail, { under: false }); }
    }
    yield;

    // the walls: wooden panels with a cap and a dark foot, light sheets above up to the ceiling
    const wall = (from: readonly [number, number], to: readonly [number, number], n: readonly [number, number], hole?: readonly [number, number]) => {
        const len = Math.hypot(to[0] - from[0], to[1] - from[1]), tu = (to[0] - from[0]) / len, tv = (to[1] - from[1]) / len, face = f.N(n[0], n[1], 0);
        const at = (d: number, y: number, o = 0) => f.P(from[0] + tu * d + n[0] * o, from[1] + tv * d + n[1] * o, y), head = (d: number) => top(from[1] + tv * d);
        const part = (d0: number, d1: number, y0: number, y1: number, o: number, c: Color, cell: number) => sheet(m, at(d0, y0, o), f.N(tu * (d1 - d0), tv * (d1 - d0), 0), f.N(0, 0, y1 - y0), c, face, cell);
        for (const [d0, d1] of hole ? [[0, hole[0]], [hole[1], len]] as const : [[0, len]] as const) {
            part(d0, d1, 0, PANEL, 0, C.panel, 1.2);
            for (let d = d0 + 1.2; d < d1 - 0.3; d += 1.2) part(d - 0.012, d + 0.012, 0.15, PANEL, 0.004, C.groove, 1.2);
            part(d0, d1, 0, 0.15, 0.02, C.foot, 2.4); part(d0, d1, PANEL - 0.04, PANEL + 0.06, 0.03, C.cap, 2.4);
            sheet(m, at(d0, PANEL + 0.06), f.N(tu * (d1 - d0), tv * (d1 - d0), 0), f.N(n[0] * 0.03, n[1] * 0.03, 0), C.cap, up, 2.4);
        }
        const nd = Math.ceil(len / 2.4), cut = (i: number) => (len * i) / nd;
        for (let i = 0; i < nd; i++) for (let j = 0; j < 3; j++) {
            const p = cut(i), q = cut(i + 1), y = (d: number, k: number) => PANEL + ((head(d) - PANEL) * k) / 3;
            m.quad(at(p, y(p, j)), at(q, y(q, j)), at(q, y(q, j + 1)), at(p, y(p, j + 1)), C.wall, face);
        }
        if (hole) part(hole[0], hole[1], DOOR.h, PANEL + 0.2, 0.002, C.wall, 1.2);
    };
    const door = IU - DOOR.u;
    wall([IU, -IV], [-IU, -IV], [0, 1], [door - DOOR.w / 2, door + DOOR.w / 2]);
    wall([-IU, IV], [IU, IV], [0, -1]);
    yield;
    wall([IU, IV], [IU, -IV], [-1, 0]);
    wall([-IU, -IV], [-IU, IV], [1, 0]);
    // the door to the low white house at the gable, where the visitors come in: shut
    for (const s of [-1, 1]) {
        const v = -8 + s * 0.5;
        frameBox(m, f, IU - 0.06, IU, v - 0.48, v + 0.48, 0, 2.1, C.door);
        frameBox(m, f, IU - 0.07, IU - 0.06, v - 0.22, v + 0.22, 1.2, 1.8, C.pane);
    }
    yield;

    // the ceiling, the trusses under it and the lamps under them
    for (const s of [-1, 1]) sheet(m, f.P(-IU, 0, RIDGE - CEILING), f.N(2 * IU, 0, 0), f.N(0, s * IV, top(IV) - (RIDGE - CEILING)), C.ceiling, f.N(0, -s * FALL, -1), 2.8);
    for (let u = -IU + 3.4; u < IU; u += 6) {
        for (let v = -IV; v < IV - 0.1; v += IV / 4) frameBox(m, f, u - 0.1, u + 0.1, v, v + IV / 4, EAVE - 0.75, EAVE - 0.55, C.truss);
        const p = f.P(u, 0, 0);
        for (const s of [-1, 1]) {
            const q = f.P(u, s * IV, 0);
            beamBetween(m, [p[0], p[2]], [q[0], q[2]], f.base + RIDGE - 0.62, f.base + top(IV) - 0.32, 0.18, 0.2, C.truss);
            for (const k of [0.25, 0.5, 0.75]) { const v = s * IV * k; frameBox(m, f, u - 0.05, u + 0.05, v - 0.05, v + 0.05, EAVE - 0.55, top(v) - 0.3, C.truss); }
        }
        if (Math.abs(u) < RINK.len / 2 + 1) for (const v of [-8, -2.7, 2.7, 8]) {
            frameBox(m, f, u - 0.66, u + 0.66, v - 0.3, v + 0.3, EAVE - 0.86, EAVE - 0.75, C.housing);
            frameBox(glow, f, u - 0.6, u + 0.6, v - 0.25, v + 0.25, EAVE - 0.95, EAVE - 0.86, C.lamp);
            if (Math.abs(v) > 5) lamps.push({ at: f.P(u, v, EAVE - 1.1), reach: 12, light: [0.36, 0.36, 0.35] });
        }
    }
    yield;
    const lit = yield* m.geometryParts();
    bakeLamps(lit, lamps, [0.56, 0.575, 0.6]);
    yield;
    const box: RoomBox = {
        u0: -IU, u1: IU, v0: -IV, v1: IV, y0: 0, y1: top(IV),
        stands: [{ u0: S.u0, u1: S.u1, v0: S.v0, v1: IV }, ...BENCHES.map((p) => ({ u0: p.u0, u1: p.u1, v0: -B - 1.8, v1: -B - 1.1 }))],
    };
    return { lit: shadeCorners(lit, f, box, 0.3, 1.1), glow: glow.geometry() };
}

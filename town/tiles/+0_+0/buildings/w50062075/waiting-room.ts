// The waiting hall as drawn (vänthallen, hall.ts): its walls, floor and ceiling and what stands in it, in the light of its
// own lamps, worked out once per vertex: no light source, no shadows. All of the furnishing is guessed (refs.md).
import { Color, type BufferGeometry } from 'three';
import { bakeLamps, cornerCuts, frameBox, LocalFrame, MeshBuilder, PubFurniture, radiator, roomWall, shadeCorners, type GenBuilding, type RoomBox, type RoomHole, type RoomLamp } from '@elmhood/town-kit';
import { GABLE_N, hallLayout, PILASTERS, TERRACE_H, townBays, WALL_T } from './hall.ts';

const C = {
    floorA: new Color('#c9c4b8'), floorB: new Color('#8f8a80'), panel: new Color('#4b6b57'), plaster: new Color('#efe6cf'), rail: new Color('#6b4529'),
    skirting: new Color('#4a3020'), trim: new Color('#f4efe2'), ceiling: new Color('#f6f2e8'), wood: new Color('#9a6538'), iron: new Color('#1c1d1e'),
    heater: new Color('#e9e5da'), groove: new Color('#bdb8ab'), mat: new Color('#565b60'), cork: new Color('#b98d5c'), bin: new Color('#3b4148'),
};
const PAPERS = ['#f7f4ea', '#f2d98a', '#bcd7e6', '#f0b7a4', '#f7f4ea', '#cfe0b8'].map((c) => new Color(c));
const WARM = [0.52, 0.45, 0.33] as const;

/** In parts of a few ms each (a building's build: world/steps.ts). */
export function* waitingRoom(g: GenBuilding): Generator<void, { lit: BufferGeometry; glow: BufferGeometry }> {
    const f = LocalFrame.of(g), h = hallLayout(g), { u0, u1, v0, v1, floor: fy, ceiling: cy } = h, L = g.obb.len / 2;
    const m = new MeshBuilder(), glow = new MeshBuilder(), lamps: RoomLamp[] = [], stands: { u0: number; u1: number; v0: number; v1: number }[] = [];

    /** An old waiting-room bench along u: slatted seat, high back on the `back` side (±1 in v), iron ends. */
    const bench = (uc: number, vc: number, len: number, back: number) => {
        const ua = uc - len / 2, ub = uc + len / 2, d = 0.42, vb = vc + back * (d / 2);
        const box = (a0: number, a1: number, b0: number, b1: number, y0: number, y1: number, c: Color) => frameBox(m, f, a0, a1, Math.min(b0, b1), Math.max(b0, b1), fy + y0, fy + y1, c);
        for (let k = 0; k < 4; k++) box(ua, ub, vc - d / 2 + (k * d) / 4 + 0.01, vc - d / 2 + ((k + 1) * d) / 4 - 0.01, 0.44, 0.48, C.wood);
        for (let k = 0; k < 3; k++) box(ua, ub, vb, vb + back * 0.04, 0.6 + k * 0.17, 0.72 + k * 0.17, C.wood);
        for (const ue of [ua + 0.08, uc, ub - 0.08]) {
            box(ue - 0.03, ue + 0.03, vc - d / 2, vc + d / 2, 0, 0.46, C.iron);
            box(ue - 0.03, ue + 0.03, vb + back * 0.01, vb + back * 0.05, 0, 1.1, C.iron);
        }
        stands.push({ u0: ua, u1: ub, v0: vc - d / 2, v1: vc + d / 2 });
    };
    const mid = (u0 + u1) / 2 + 0.8;
    // two back-to-back benches down the middle, two along the track wall
    for (const du of [-2.2, 2.2]) { bench(mid + du, -0.3, 3.4, 1); bench(mid + du, 0.3, 3.4, -1); }
    for (const du of [-2.6, 2.6]) bench(mid + du, v1 - 0.35, 3.0, 1);
    // lamps in two rows
    const things = new PubFurniture({ m, glow, lamps }, f, fy);
    for (const u of [u0 + 3, mid + 1.6, u1 - 2]) for (const v of [-2.6, 2.6]) things.pendant(u, v, cy - fy, cy - fy - 1.35, { kind: 'globe', shade: C.iron, inside: new Color('#fff0c9'), light: WARM, reach: 7.5, size: 1.7 });

    yield;
    // the walls: the windows are where building.tsx has them outside
    const look = { plaster: C.plaster, skirting: C.skirting, trim: C.trim, cornice: C.trim, bars: true, panel: { h: 1.05, colour: C.panel, rail: C.rail } };
    const town: RoomHole[] = townBays(L).filter((a) => a > u0 + 0.7 && a < u1 - 0.7 && Math.abs(a - h.door) > 1.3 && !PILASTERS.some((p) => Math.abs(a - p) < 0.9))
        .map((a) => ({ a0: a - 0.575 - u0, a1: a + 0.575 - u0, y0: TERRACE_H + 1.15, y1: TERRACE_H + 3.3 }));
    const door: RoomHole = { a0: h.door - h.doorW / 2 - u0, a1: h.door + h.doorW / 2 - u0, y0: fy, y1: fy + h.doorH };
    roomWall(m, f, [u0, v0], [u1, v0], [0, 1], fy, cy, look, [door, ...town], WALL_T);
    const track: RoomHole[] = [];
    for (let a = -L + 2.2; a <= L - 2.2; a += 3.0) if (-a > u0 + 0.7 && -a < u1 - 0.7 && Math.abs(a - GABLE_N) >= 1.6) track.push({ a0: u1 + a - 0.575, a1: u1 + a + 0.575, y0: 1.1, y1: 3.2 });
    roomWall(m, f, [u1, v1], [u0, v1], [0, -1], fy, cy, look, track, WALL_T);
    const south: RoomHole[] = [-3.2, 3.2].map((v) => ({ a0: v - v0 - 0.55, a1: v - v0 + 0.55, y0: TERRACE_H + 1.15, y1: TERRACE_H + 3.25 }));
    roomWall(m, f, [u1, v0], [u1, v1], [-1, 0], fy, cy, look, south, WALL_T);
    roomWall(m, f, [u0, v1], [u0, v0], [1, 0], fy, cy, look);
    // a radiator under each window that has room for one
    for (const w of town) radiator(m, f, u0 + (w.a0 + w.a1) / 2, v0 + 0.02, [0, 1], fy, 1.1, 0.6, C.heater, C.groove);
    for (const w of south) radiator(m, f, u1 - 0.02, v0 + (w.a0 + w.a1) / 2, [-1, 0], fy, 1.1, 0.6, C.heater, C.groove);

    // a notice board between the south windows, a bin by the door, a mat inside it
    const by = fy + 1.35;
    frameBox(m, f, u1 - 0.05, u1, -1.15, 1.15, by, by + 1.15, C.rail);
    frameBox(m, f, u1 - 0.056, u1 - 0.05, -1.08, 1.08, by + 0.07, by + 1.08, C.cork);
    for (const [i, [v, y, w, t]] of ([[-0.82, 0.55, 0.3, 0.42], [-0.42, 0.62, 0.3, 0.21], [-0.4, 0.2, 0.21, 0.3], [0.02, 0.45, 0.42, 0.52], [0.5, 0.66, 0.21, 0.3], [0.8, 0.25, 0.3, 0.42]] as const).entries())
        frameBox(m, f, u1 - 0.06, u1 - 0.055, v - w / 2, v + w / 2, by + y - t / 4, by + y + (t * 3) / 4 - 0.02, PAPERS[i]!);
    const bu = h.door + h.doorW / 2 + 0.6;
    frameBox(m, f, bu - 0.17, bu + 0.17, v0 + 0.06, v0 + 0.36, fy, fy + 0.72, C.bin);
    frameBox(m, f, bu - 0.19, bu + 0.19, v0 + 0.04, v0 + 0.38, fy + 0.72, fy + 0.76, C.groove);
    stands.push({ u0: bu - 0.17, u1: bu + 0.17, v0: v0 + 0.06, v1: v0 + 0.36 });
    frameBox(m, f, h.door - 0.85, h.door + 0.85, v0 + 0.12, v0 + 1.0, fy + 0.012, fy + 0.026, C.mat, { under: false });

    yield;
    // floor tiles, a 0.6 m chequer: cut in four where something stands on them, for its shade
    const T = 0.6, up = f.N(0, 0, 1), y = fy + 0.012;
    for (let u = u0, i = 0; u < u1 - 1e-6; u += T, i++) for (let v = v0, j = 0; v < v1 - 1e-6; v += T, j++) {
        const n = stands.some((s) => u < s.u1 + 0.4 && u + T > s.u0 - 0.4 && v < s.v1 + 0.4 && v + T > s.v0 - 0.4) ? 2 : 1;
        const ue = Math.min(u + T, u1), ve = Math.min(v + T, v1), c = (i + j) % 2 ? C.floorA : C.floorB;
        for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
            const p = u + ((ue - u) * a) / n, q = u + ((ue - u) * (a + 1)) / n, r = v + ((ve - v) * b) / n, s = v + ((ve - v) * (b + 1)) / n;
            m.quad(f.P(p, r, y), f.P(q, r, y), f.P(q, s, y), f.P(p, s, y), c, up);
        }
    }
    const us = cornerCuts(u1 - u0, 1), vs = cornerCuts(v1 - v0, 1), down = f.N(0, 0, -1);
    for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < vs.length; j++)
        m.quad(f.P(u0 + us[i]!, v0 + vs[j]!, cy), f.P(u0 + us[i + 1]!, v0 + vs[j]!, cy), f.P(u0 + us[i + 1]!, v0 + vs[j + 1]!, cy), f.P(u0 + us[i]!, v0 + vs[j + 1]!, cy), C.ceiling, down);

    const room: RoomBox = { u0, u1, v0, v1, y0: fy, y1: cy, stands };
    yield;
    const lit = yield* m.geometryParts();
    bakeLamps(lit, lamps, [0.5, 0.49, 0.47]);
    yield;
    return { lit: shadeCorners(lit, f, room), glow: glow.geometry() };
}

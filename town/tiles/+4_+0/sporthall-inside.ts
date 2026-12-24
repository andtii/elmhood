// Haganäs sporthall from inside, in steps (hall/room.ts), and the dark pane in its doorway while it isn't drawn. A light floor (the court's own
// lines lie on it, basket/model.ts), padded blue walls, pale blue-grey above (the hoops' white boards show against it), wall bars, steel beams under a grey ceiling. Its light is its own
// lamps', worked out once per vertex: no light source, an unlit material, the same at every hour. Nobody has seen the inside: a guess (refs.md).
import { BufferGeometry, Color } from 'three';
import { bakeLamps, frameBox, MeshBuilder, roomWall, shadeCorners, sheet, type RoomBox, type RoomHole, type RoomLamp } from '@elmhood/town-kit';
import { CEIL, D0, D1, DOOR_H, f, FLOOR, OV0, U0, U1, V0, V1 } from './sporthall.ts';

const C = (h: string) => new Color(h);
const BOARDS = [C('#d9a66a'), C('#d3a064'), C('#dcab71')], SEAM = C('#b98a52'), PAD = C('#3d6f9e'), JOINT = C('#2f587f'), PALE = C('#b9c6cd'), CEILING = C('#a3a9ad'), STEEL = C('#6b7278'), LAMP = C('#fbfaf2'), HOUSING = C('#7f868b'), BARS = C('#c99a5e'), JAMB = C('#5b6166'), DARK = C('#23262a');
/** How high the pads go. */
const PADS = 2.4;
/** The lamps, in rows across the hall. */
const LAMPS: [number, number][] = [];
for (let u = U0 + 4; u < U1 - 2; u += 6) for (let v = V0 + 4; v < V1 - 2; v += 7) LAMPS.push([u, v]);
/** The wall bars along the south wall (u of their left sides). */
const RIBS = Array.from({ length: 8 }, (_, i) => -112 + i * 4.5);

export function lid(): BufferGeometry {
    const m = new MeshBuilder(), y1 = FLOOR + DOOR_H + 0.05, v = V0 - 0.1;
    m.quad(f.P(D0, v, FLOOR), f.P(D1, v, FLOOR), f.P(D1, v, y1), f.P(D0, v, y1), DARK, f.N(0, -1, 0));
    return m.geometry();
}

const box: RoomBox = { u0: U0, u1: U1, v0: V0, v1: V1, y0: FLOOR, y1: CEIL, stands: RIBS.map((u) => ({ u0: u, u1: u + 0.9, v0: V1 - 0.2, v1: V1 })) };
const lit = (m: MeshBuilder) => shadeCorners(bakeLamps(m.geometry(), LAMPS.map(([u, v]): RoomLamp => ({ at: f.P(u, v, CEIL - 0.9), reach: 15, light: [0.27, 0.265, 0.25] })), [0.46, 0.465, 0.48]), f, box, 0.32, 1.1);

export const roomSteps = (add: (kind: 'lit' | 'glow', g: BufferGeometry) => void) => [
    // the floor: broad boards the long way, a hair of dark between some
    () => {
        const m = new MeshBuilder(), n = Math.round((V1 - V0) / 1.2), d = (V1 - V0) / n;
        for (let i = 0; i < n; i++) {
            sheet(m, f.P(U0, V0 + i * d, FLOOR), f.N(U1 - U0, 0, 0), f.N(0, d, 0), BOARDS[(i * 5) % 3]!, [0, 1, 0], 1.5);
            if (i) sheet(m, f.P(U0, V0 + i * d - 0.008, FLOOR + 0.004), f.N(U1 - U0, 0, 0), f.N(0, 0.016, 0), SEAM, [0, 1, 0], 3);
        }
        frameBox(m, f, D0, D1, OV0, V0, FLOOR - 0.05, FLOOR, BOARDS[0]!, { under: false });
        add('lit', lit(m));
    },
    // the walls, the door's reveal in the north one
    () => {
        const m = new MeshBuilder(), look = { plaster: PALE, skirting: DARK, trim: JAMB, panel: { h: PADS, colour: PAD, rail: JOINT } };
        const wall = (a: [number, number], b: [number, number], n: [number, number], holes: RoomHole[] = []) => {
            roomWall(m, f, a, b, n, FLOOR, CEIL, look, holes, V0 - OV0);
            const len = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / len, (b[1] - a[1]) / len] as const, k = Math.round(len / 1.5);
            // the joints between the pads
            for (let i = 1; i < k; i++) {
                const s = (len * i) / k;
                if (holes.some((h) => s > h.a0 - 0.15 && s < h.a1 + 0.15)) continue;
                sheet(m, f.P(a[0] + t[0] * (s - 0.012) + n[0] * 0.006, a[1] + t[1] * (s - 0.012) + n[1] * 0.006, FLOOR + 0.13), f.N(t[0] * 0.024, t[1] * 0.024, 0), f.N(0, 0, PADS - 0.16), JOINT, f.N(n[0], n[1], 0), 1.2);
            }
        };
        wall([U0, V0], [U1, V0], [0, 1], [{ a0: D0 - U0, a1: D1 - U0, y0: FLOOR, y1: FLOOR + DOOR_H }]);
        wall([U0, V1], [U1, V1], [0, -1]);
        wall([U0, V0], [U0, V1], [1, 0]);
        wall([U1, V0], [U1, V1], [-1, 0]);
        add('lit', lit(m));
    },
    // the ceiling with its beams, the lamps' housings, the wall bars
    () => {
        const m = new MeshBuilder(), glow = new MeshBuilder();
        sheet(m, f.P(U0, V0, CEIL), f.N(U1 - U0, 0, 0), f.N(0, V1 - V0, 0), CEILING, [0, -1, 0], 1.6);
        for (let u = U0 + 7; u < U1 - 2; u += 6) for (let i = 0; i < 10; i++) frameBox(m, f, u - 0.11, u + 0.11, V0 + ((V1 - V0) * i) / 10, V0 + ((V1 - V0) * (i + 1)) / 10, CEIL - 0.6, CEIL, STEEL, { top: false });
        for (const [u, v] of LAMPS) {
            frameBox(m, f, u - 1.66, u + 1.66, v - 0.26, v + 0.26, CEIL - 0.7, CEIL - 0.58, HOUSING);
            for (const e of [-1.2, 1.2]) frameBox(m, f, u + e - 0.015, u + e + 0.015, v - 0.015, v + 0.015, CEIL - 0.58, CEIL, STEEL, { top: false, under: false });
            glow.quad(f.P(u - 1.6, v - 0.2, CEIL - 0.705), f.P(u + 1.6, v - 0.2, CEIL - 0.705), f.P(u + 1.6, v + 0.2, CEIL - 0.705), f.P(u - 1.6, v + 0.2, CEIL - 0.705), LAMP, [0, -1, 0]);
        }
        for (const u of RIBS) {
            for (const du of [0, 0.9]) frameBox(m, f, u + du - 0.04, u + du + 0.04, V1 - 0.16, V1 - 0.03, FLOOR, FLOOR + 2.6, BARS);
            for (let y = FLOOR + 0.25; y < FLOOR + 2.6; y += 0.25) frameBox(m, f, u, u + 0.9, V1 - 0.15, V1 - 0.11, y - 0.02, y + 0.02, BARS);
        }
        add('lit', lit(m)); add('glow', glow.geometry());
    },
];

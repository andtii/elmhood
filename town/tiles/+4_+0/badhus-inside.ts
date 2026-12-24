// What Haganäsbadet's room looks like from inside, in steps (hall/room.ts): walls and floor, what stands and hangs in it,
// what shines, and the dark pane in its doorway while it isn't drawn. Its light is its own lamps' and a little from the water, worked out once per
// vertex (an unlit material); its windows go by the day (panes). Its measures are badhus.ts'. All of it made up (refs.md).
import { BufferGeometry, Color } from 'three';
import { bakeLamps, frameBox, MeshBuilder, roomTiles, roomWall, shadeCorners, sheet, type LocalFrame, type RoomBox, type RoomHole, type RoomLamp } from '@elmhood/town-kit';
import { BENCHES, CEIL, CHAIR, D0, D1, DOOR_H, FLOOR, OU1, P0, P1, Q0, Q1, RACK, ROUND, U0, U1, V0, V1, f } from './badhus.ts';

const DECK = new Color('#c4cfd2'), TILES = new Color('#e4ecec'), BAND = new Color('#5f9fb8'), UPPER = new Color('#f0eee7'), CEILING = new Color('#d8c3a0'), BEAM = new Color('#b98d5c'), JAMB = new Color('#5b6166');
const WOOD = new Color('#c9a071'), LEG = new Color('#7b8488'), DOOR = new Color('#6f97a5'), PANE = new Color('#dbe8ee'), LAMP = new Color('#fffaf0'), DRAIN = new Color('#8fa3aa'), JOINT = new Color('#b7c3c7'), YELLOW = new Color('#e9b93a'), RED = new Color('#d8483f'), WHITE = new Color('#f4f4f1');

/** The dark panes in the doorway while the room isn't drawn. */
export function lid(): BufferGeometry {
    const m = new MeshBuilder(), y0 = FLOOR, y1 = FLOOR + DOOR_H + 0.05;
    m.quad(f.P(U1 + 0.1, D0, y0), f.P(U1 + 0.1, D1, y0), f.P(U1 + 0.1, D1, y1), f.P(U1 + 0.1, D0, y1), LEG, f.N(1, 0, 0));
    return m.geometry();
}

/** The lamps under the ceiling, and the windows high up in the south wall: [u0, u1]. */
const LAMPS: [number, number][] = [], WINDOWS: [number, number][] = [], W0 = FLOOR + 2.5, W1 = CEIL - 0.7;
for (let v = V0 + 5.5; v < V1 - 1; v += 5) for (let u = U0 + 4; u < U1 - 1; u += 5.6) LAMPS.push([u, v]);
for (let u = U0 + 2; u < U1 - 4; u += 7) WINDOWS.push([u, u + 4.8]);

/** What the room is lit by: its lamps, and the light the water throws back. */
const lamps = (f: LocalFrame): RoomLamp[] => [
    ...LAMPS.map(([u, v]): RoomLamp => ({ at: f.P(u, v, CEIL - 0.25), reach: 9, light: [0.42, 0.41, 0.38] })),
    ...[0.2, 0.5, 0.8].flatMap((a) => [0.25, 0.75].map((b): RoomLamp => ({ at: f.P(P0 + (P1 - P0) * b, Q0 + (Q1 - Q0) * a, FLOOR + 0.2), reach: 8, light: [0.02, 0.16, 0.2] }))),
];
const box: RoomBox = {
    u0: U0, u1: U1, v0: V0, v1: V1, y0: FLOOR, y1: CEIL,
    stands: [...BENCHES.map(([u0, u1, v0, v1]) => ({ u0, u1, v0, v1 })), { u0: CHAIR.u - 0.36, u1: CHAIR.u + 0.36, v0: CHAIR.v - 0.36, v1: CHAIR.v + 0.36 }, { u0: RACK.u - 0.3, u1: RACK.u + 0.3, v0: RACK.v - 1, v1: RACK.v + 1 }],
};
const lit = (m: MeshBuilder) => shadeCorners(bakeLamps(m.geometry(), lamps(f), [0.66, 0.67, 0.68]), f, box, 0.28, 0.9);

/** The room in steps (hall/room.ts): the floor; walls and ceiling; what stands and hangs in it; what shines. */
export const roomSteps = (add: (kind: 'lit' | 'glow', g: BufferGeometry) => void) => [
    () => { const m = new MeshBuilder(); floor(m, f); add('lit', lit(m)); },
    () => { const m = new MeshBuilder(); shell(m, f); add('lit', lit(m)); },
    () => { const m = new MeshBuilder(); things(m, f); add('lit', lit(m)); },
    () => { const m = new MeshBuilder(); for (const [u, v] of LAMPS) frameBox(m, f, u - 1.3, u + 1.3, v - 0.12, v + 0.12, CEIL - 0.1, CEIL, LAMP, { top: false }); add('glow', m.geometry()); },
];

/** The frosted panes of its windows, seen from inside: as light as it is outside (tile.tsx). */
export function panes(): BufferGeometry {
    const m = new MeshBuilder();
    for (const [a, b] of WINDOWS) m.quad(f.P(a, V1 + 0.22, W0), f.P(b, V1 + 0.22, W0), f.P(b, V1 + 0.22, W1), f.P(a, V1 + 0.22, W1), PANE, f.N(0, -1, 0));
    return m.geometry();
}

function floor(m: MeshBuilder, f: LocalFrame) {
    const pale = DECK.clone().lerp(TILES, 0.35);
    for (const [u0, u1, v0, v1] of ROUND) roomTiles(m, f, { ...box, u0, u1, v0, v1 }, { size: 0.8, colour: (i, j) => ((i * 7 + j * 5) % 11 < 3 ? pale : DECK), joint: { colour: JOINT, width: 0.018 } });
    // the drain along the pool, a step from its rim
    const line = (u0: number, u1: number, v0: number, v1: number) => sheet(m, f.P(u0, v0, FLOOR + 0.01), f.N(u1 - u0, 0, 0), f.N(0, v1 - v0, 0), DRAIN, [0, 1, 0], 2);
    for (const s of [0, 1]) { const u = s ? P1 + 0.75 : P0 - 0.75, v = s ? Q1 + 0.75 : Q0 - 0.75; line(u - 0.1, u + 0.1, Q0 - 0.85, Q1 + 0.85); line(P0 - 0.65, P1 + 0.65, v - 0.1, v + 0.1); }
    frameBox(m, f, U1, OU1, D0, D1, FLOOR - 0.05, FLOOR, DECK, { under: false });
}
function shell(m: MeshBuilder, f: LocalFrame) {
    const look = { plaster: UPPER, skirting: DRAIN, trim: WHITE, bars: true, panel: { h: 1.9, colour: TILES, rail: BAND } };
    /** Tiles up to a blue band, paint above it, and the joints between the tiles' rows. */
    const wall = (a: [number, number], b: [number, number], n: [number, number], holes: RoomHole[], depth: number) => {
        roomWall(m, f, a, b, n, FLOOR, CEIL, look, holes, depth);
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / len, (b[1] - a[1]) / len] as const;
        const along = (y0: number, y1: number, o: number, c: Color) => {
            const door = holes.find((h) => h.y0 <= FLOOR && h.y1 > y0);
            for (const [p, q] of door ? [[0, door.a0 - 0.1], [door.a1 + 0.1, len]] as const : [[0, len]] as const)
                sheet(m, f.P(a[0] + t[0] * p + n[0] * o, a[1] + t[1] * p + n[1] * o, y0), f.N(t[0] * (q - p), t[1] * (q - p), 0), f.N(0, 0, y1 - y0), c, f.N(n[0], n[1], 0), 1.2);
        };
        along(FLOOR + 1.93, FLOOR + 2.2, 0.012, BAND);
        for (const y of [0.42, 0.72, 1.02, 1.32, 1.62]) along(FLOOR + y, FLOOR + y + 0.014, 0.006, JOINT);
    };
    wall([U0, V0], [U0, V1], [1, 0], [], 0.2);
    wall([U0, V0], [U1, V0], [0, 1], [], 0.2);
    wall([U0, V1], [U1, V1], [0, -1], WINDOWS.map(([a, b]) => ({ a0: a - U0, a1: b - U0, y0: W0, y1: W1 })), 0.22);
    wall([U1, V0], [U1, V1], [-1, 0], [{ a0: D0 - V0, a1: D1 - V0, y0: FLOOR, y1: FLOOR + DOOR_H }], OU1 - U1);
    sheet(m, f.P(U0, V0, CEIL), f.N(U1 - U0, 0, 0), f.N(0, V1 - V0, 0), CEILING, [0, -1, 0], 1.4);
    // glued wooden beams across, over the pool, in lengths for the light to fade along them
    for (let v = V0 + 3; v < V1 - 1; v += 5) for (let i = 0; i < 12; i++) frameBox(m, f, U0 + ((U1 - U0) * i) / 12, U0 + ((U1 - U0) * (i + 1)) / 12, v - 0.12, v + 0.12, CEIL - 0.55, CEIL, BEAM, { top: false });
}
function things(m: MeshBuilder, f: LocalFrame) {
    for (const [u0, u1, v0, v1, y0, y1] of BENCHES) {
        frameBox(m, f, u0, u1, v0, v1, y1 - 0.06, y1, WOOD);
        const long = v1 - v0 > u1 - u0;
        for (let d = 0.4; d < (long ? v1 - v0 : u1 - u0); d += 1.7) long ? frameBox(m, f, u0 + 0.05, u1 - 0.05, v0 + d, v0 + d + 0.05, y0, y1 - 0.06, LEG) : frameBox(m, f, u0 + d, u0 + d + 0.05, v0 + 0.05, v1 - 0.05, y0, y1 - 0.06, LEG);
    }
    // two doors to the changing rooms, always shut, in the wall opposite
    for (const v of [47, 60]) { frameBox(m, f, U0 + 0.04, U0 + 0.07, v - 0.6, v + 0.6, FLOOR, FLOOR + 2.2, JAMB); frameBox(m, f, U0 + 0.07, U0 + 0.1, v - 0.5, v + 0.5, FLOOR, FLOOR + 2.1, DOOR); frameBox(m, f, U0 + 0.1, U0 + 0.16, v + 0.34, v + 0.4, FLOOR + 1, FLOOR + 1.06, LEG); }
    // the high chair: four legs, a seat with a back, rungs up its side
    {
        const { u, v } = CHAIR, h = FLOOR + 1.7;
        for (const a of [-0.36, 0.36]) for (const b of [-0.36, 0.36]) frameBox(m, f, u + a - 0.03, u + a + 0.03, v + b - 0.03, v + b + 0.03, FLOOR, a > 0 ? h + 0.65 : h, WHITE);
        frameBox(m, f, u - 0.4, u + 0.4, v - 0.4, v + 0.4, h - 0.06, h, BAND); frameBox(m, f, u + 0.34, u + 0.4, v - 0.36, v + 0.36, h + 0.2, h + 0.65, BAND);
        for (let y = FLOOR + 0.35; y < h - 0.2; y += 0.35) frameBox(m, f, u - 0.36, u + 0.36, v - 0.38, v - 0.34, y - 0.02, y + 0.02, WHITE);
    }
    // kickboards on their edges in a rack of three shelves
    {
        const { u, v } = RACK;
        for (const y of [0.1, 0.5, 0.9, 1.3]) frameBox(m, f, u - 0.3, u + 0.3, v - 1, v + 1, FLOOR + y - 0.04, FLOOR + y, LEG);
        for (const e of [-1, 0.96]) frameBox(m, f, u - 0.3, u + 0.3, v + e, v + e + 0.04, FLOOR, FLOOR + 1.3, LEG);
        for (let k = 0; k < 3; k++) for (let i = 0; i < 14; i++) if ((i * 7 + k * 5) % 9) frameBox(m, f, u - 0.24, u + 0.22, v - 0.9 + i * 0.13, v - 0.85 + i * 0.13, FLOOR + 0.1 + k * 0.4, FLOOR + 0.4 + k * 0.4, [RED, YELLOW, BAND][(i + k) % 3]!);
    }
    // lifebuoys on the long walls: rings of eight pieces, red and white
    for (const [u, s, v] of [[U0 + 0.09, 1, 50], [U1 - 0.09, -1, 51]] as const) for (let i = 0; i < 8; i++) {
        const P = (r: number, k: number) => f.P(u, v + Math.cos((k * Math.PI) / 4) * r, FLOOR + 1.5 + Math.sin((k * Math.PI) / 4) * r);
        m.quad(P(0.2, i), P(0.36, i), P(0.36, i + 1), P(0.2, i + 1), i % 2 ? RED : WHITE, f.N(s, 0, 0));
    }
}

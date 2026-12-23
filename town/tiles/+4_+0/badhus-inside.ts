// What Haganäsbadet's room looks like from inside, in steps (hall/room.ts): walls and floor, what stands and hangs in it,
// what shines, and the dark pane in its doorway while it isn't drawn. Its measures are badhus.ts'. All of it made up (refs.md).
import { BufferGeometry, Color } from 'three';
import { frameBox, MeshBuilder, type LocalFrame } from '@elmhood/town-kit';
import { BENCHES, CEIL, CHAIR, D0, D1, DOOR_H, EAST_WALL, FLOOR, OU1, P0, P1, Q0, Q1, RACK, ROUND, U0, U1, V0, V1, f } from './badhus.ts';

const DECK = new Color('#c4cfd2'), TILES = new Color('#e4ecec'), BAND = new Color('#5f9fb8'), UPPER = new Color('#f0eee7'), CEILING = new Color('#d8c3a0'), BEAM = new Color('#b98d5c'), JAMB = new Color('#5b6166');
const WOOD = new Color('#c9a071'), LEG = new Color('#7b8488'), DOOR = new Color('#6f97a5'), PANE = new Color('#dbe8ee'), LAMP = new Color('#fffaf0'), DRAIN = new Color('#8fa3aa'), JOINT = new Color('#b7c3c7'), YELLOW = new Color('#e9b93a'), RED = new Color('#d8483f'), WHITE = new Color('#f4f4f1');

/** The dark panes in the doorway while the room isn't drawn. */
export function lid(): BufferGeometry {
    const m = new MeshBuilder(), y0 = FLOOR, y1 = FLOOR + DOOR_H + 0.05;
    m.quad(f.P(U1 + 0.1, D0, y0), f.P(U1 + 0.1, D1, y0), f.P(U1 + 0.1, D1, y1), f.P(U1 + 0.1, D0, y1), LEG, f.N(1, 0, 0));
    return m.geometry();
}

/** The room in steps (hall/room.ts): walls and floor; then what stands and hangs in it; then what shines. */
export const roomSteps = (add: (kind: 'lit' | 'glow', g: BufferGeometry) => void) => [
    () => { const m = new MeshBuilder(); shell(m, f); add('lit', m.geometry()); },
    () => { const m = new MeshBuilder(); things(m, f); add('lit', m.geometry()); },
    () => { const m = new MeshBuilder(); lights(m, f); add('glow', m.geometry()); },
];

const shade = (c: Color, k: number) => c.clone().multiplyScalar(k);
function shell(m: MeshBuilder, f: LocalFrame) {
    const T = 0.04, B0 = FLOOR + 1.9, B1 = FLOOR + 2.2;
    for (const [u0, u1, v0, v1] of ROUND) frameBox(m, f, u0, u1, v0, v1, FLOOR - 0.05, FLOOR, DECK, { under: false });
    frameBox(m, f, U0, U1, V0, V1, CEIL, CEIL + 0.05, CEILING, { top: false });
    /** Tiles up to a blue band, painted over it; each wall a little lighter or darker, so the corners show. */
    const lining = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, k: number) => {
        for (const [a, b, c] of [[FLOOR, B0, TILES], [B0, B1, BAND], [B1, CEIL, UPPER]] as const) if (Math.min(b, y1) > Math.max(a, y0)) frameBox(m, f, u0, u1, v0, v1, Math.max(a, y0), Math.min(b, y1), shade(c, k));
    };
    lining(U0, U0 + T, V0, V1, FLOOR, CEIL, 0.96); lining(U0, U1, V0, V0 + T, FLOOR, CEIL, 0.9); lining(U0, U1, V1 - T, V1, FLOOR, CEIL, 0.86);
    for (const [v0, v1, y0, y1] of EAST_WALL) lining(U1 - T, U1, Math.max(V0, v0), Math.min(V1, v1), y0, y1, 0.92);
    for (const [v0, v1] of [[D0 - 0.05, D0], [D1, D1 + 0.05]]) frameBox(m, f, U1 - T, OU1, v0, v1, FLOOR, FLOOR + DOOR_H + 0.05, JAMB);
    frameBox(m, f, U1 - T, OU1, D0, D1, FLOOR + DOOR_H, FLOOR + DOOR_H + 0.05, JAMB); frameBox(m, f, U1 - T, OU1, D0, D1, FLOOR - 0.05, FLOOR, DECK, { under: false });
    // big tiles: thin joints every other metre, and the drain along the pool, a step from its rim
    const line = (u0: number, u1: number, v0: number, v1: number, c: Color, y = FLOOR + 0.006) => m.quad(f.P(u0, v0, y), f.P(u1, v0, y), f.P(u1, v1, y), f.P(u0, v1, y), c, [0, 1, 0]);
    for (const [u0, u1, v0, v1] of ROUND) {
        for (let u = Math.ceil(u0 / 2) * 2; u < u1; u += 2) line(u - 0.015, u + 0.015, v0, v1, JOINT);
        for (let v = Math.ceil(v0 / 2) * 2; v < v1; v += 2) line(u0, u1, v - 0.015, v + 0.015, JOINT);
    }
    for (const s of [0, 1]) { const u = s ? P1 + 0.75 : P0 - 0.75, v = s ? Q1 + 0.75 : Q0 - 0.75; line(u - 0.1, u + 0.1, Q0 - 0.85, Q1 + 0.85, DRAIN, FLOOR + 0.01); line(P0 - 0.65, P1 + 0.65, v - 0.1, v + 0.1, DRAIN, FLOOR + 0.01); }
    // glued wooden beams across, over the pool
    for (let v = V0 + 3; v < V1 - 1; v += 5) frameBox(m, f, U0, U1, v - 0.12, v + 0.12, CEIL - 0.55, CEIL, BEAM, { top: false });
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
function lights(m: MeshBuilder, f: LocalFrame) {
    for (let v = V0 + 5.5; v < V1 - 1; v += 5) for (let u = U0 + 4; u < U1 - 1; u += 5.6) frameBox(m, f, u - 1.3, u + 1.3, v - 0.12, v + 0.12, CEIL - 0.1, CEIL, LAMP, { top: false });
    // frosted panes where the south wall has its windows, high up
    for (let u = U0 + 2; u < U1 - 4; u += 7) frameBox(m, f, u, u + 4.8, V1 - 0.07, V1 - 0.04, FLOOR + 2.5, CEIL - 0.7, PANE);
}

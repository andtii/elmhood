// The picture the rooms behind the shops' panes are read from (paneRooms.ts), painted once when the first of them comes near: for each kind of
// room a row with its back wall and a row with what stands before it on the floor (see-through beside the things), and last a row that says how
// high the far side of the street stands in the glass. Each row runs on into itself. Made up, the same for everybody.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

export const KINDS = ['plain', 'goods', 'tables'] as const;
/** The picture's rows: how high one is and how long it runs before it comes again (m). */
export const ROW_H = 2.56, PER = 10.24, SKY_ROW = KINDS.length * 2, ROWS = SKY_ROW + 1;
/** Which row a kind has: its wall, and what stands before it. */
export const rowOf = (kind: (typeof KINDS)[number], front: boolean) => KINDS.indexOf(kind) * 2 + +front;
/** Dots a metre. */
const DOTS = 100;

const GOODS = ['#c2604c', '#5a86b0', '#cfa85a', '#6d9c70', '#cdc6b8', '#8f7a66', '#d8d2c4', '#7f6aa0'];

export function paneRoomPicture(): CanvasTexture {
    const c = document.createElement('canvas');
    c.width = PER * DOTS; c.height = ROWS * ROW_H * DOTS;
    const g = c.getContext('2d')!;
    let seed = 7;
    const chance = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296), one = <T>(l: readonly T[]) => l[Math.floor(chance() * l.length)]!;
    let foot = 0;
    /** from metre x, `up` metres over the floor, so wide and high; what goes over the end comes in again at the start */
    const box = (x: number, up: number, w: number, h: number, colour: string) => {
        g.fillStyle = colour;
        for (const o of [0, -PER]) g.fillRect((x + o) * DOTS, foot - (up + h) * DOTS, w * DOTS, h * DOTS);
    };
    /** shelves from x, w long, boards at `ups`, goods of a kind for a stretch of each */
    const shelves = (x: number, w: number, ups: readonly number[], room: number) => {
        for (const up of ups) {
            for (let a = x + 0.03; a < x + w - 0.1;) {
                const colour = one(GOODS), each = 0.08 + 0.1 * chance(), h = room * (0.5 + 0.38 * chance()), n = 3 + Math.floor(chance() * 5);
                for (let i = 0; i < n && a < x + w - each; i++, a += each) {
                    const k = h * (0.92 + 0.08 * chance());
                    box(a, up + 0.02, each - 0.012, k, colour);
                    box(a, up + 0.02 + k * 0.3, each - 0.012, k * 0.22, i % 2 ? '#e9e4d8' : '#d9d3c5');
                }
                a += 0.05;
            }
            box(x, up - 0.02, w, 0.04, '#b9b4a8');
        }
    };
    const row = (kind: (typeof KINDS)[number], front: boolean) => { foot = (rowOf(kind, front) + 1) * ROW_H * DOTS; };

    // ---- a plain room: a light wall with doors, pictures and a cupboard; a desk and a plant before it
    row('plain', false);
    box(0, 0, PER, ROW_H, '#b3aa9b'); box(0, 0, PER, 0.1, '#8d8478');
    for (const x of [1.1, 6.4]) { box(x - 0.06, 0, 1.02, 2.1, '#cfc8bb'); box(x, 0, 0.9, 2.04, '#8a6446'); box(x + 0.76, 0.98, 0.07, 0.05, '#d8d2c4'); }
    for (const [x, w, colour] of [[2.9, 0.7, '#6f8aa0'], [3.9, 0.5, '#b3785c'], [8.4, 1.1, '#7f957c']] as const) { box(x - 0.03, 1.27, w + 0.06, 0.66, '#5a4a3c'); box(x, 1.3, w, 0.6, colour); box(x, 1.3, w, 0.2, '#d9d0bd'); }
    box(4.9, 0, 1.0, 1.9, '#9c8a70'); for (const y of [0.45, 0.92, 1.4]) box(4.9, y, 1.0, 0.02, '#6b5c48');
    row('plain', true);
    box(2.2, 0, 1.9, 0.98, '#8b6a49'); box(2.14, 0.98, 2.02, 0.05, '#c9b697'); box(2.5, 1.03, 0.42, 0.3, '#2f3234');
    for (const [x, h] of [[5.6, 1.35], [9.3, 1.1]] as const) {
        box(x - 0.14, 0, 0.28, 0.34, '#d3cdbf');
        for (let i = 0; i < 26; i++) { const a = (chance() - 0.5) * 0.62, y = 0.36 + chance() * (h - 0.4); box(x + a - 0.05, y, 0.11, 0.16, one(['#4f7a4a', '#3f683f', '#6b9258'])); }
    }

    // ---- a shop: shelves along the wall up to a head's height; lower ones out on the floor, and a few things on stands
    row('goods', false);
    box(0, 0, PER, ROW_H, '#c4bdae'); box(0, 0, PER, 2.02, '#7d766a');
    for (let x = 0; x < PER - 0.1; x += PER / 5) { shelves(x, PER / 5 - 0.06, [0.12, 0.5, 0.88, 1.26, 1.64], 0.34); box(x + PER / 5 - 0.06, 0, 0.06, 2.04, '#a49e92'); }
    row('goods', true);
    for (const x of [0.5, 5.4]) { box(x, 0, 2.2, 1.24, '#6e675c'); shelves(x, 2.2, [0.12, 0.5, 0.88], 0.32); box(x - 0.04, 0, 0.05, 1.3, '#a49e92'); box(x + 2.19, 0, 0.05, 1.3, '#a49e92'); }
    for (const x of [3.3, 4.3, 8.2, 9.2]) { const w = 0.3 + 0.2 * chance(), h = 0.45 + 0.3 * chance(); box(x, 0, 0.62, h, '#d8d2c4'); box(x + 0.31 - w / 2, h, w, 0.2 + 0.4 * chance(), one(GOODS)); }

    // ---- a café: boards half way up, a counter's shelf of bottles; tables with chairs under lamps
    row('tables', false);
    box(0, 0, PER, ROW_H, '#d8c4a6'); box(0, 0, PER, 1.06, '#b08e6c'); box(0, 1.04, PER, 0.05, '#c4a582');
    for (let x = 0; x < PER; x += 0.32) box(x, 0, 0.015, 1.04, '#96765a');
    for (const x of [0.8, 6.1]) { box(x, 1.22, 2.3, 0.86, '#6b4a30'); shelves(x, 2.3, [1.26, 1.66], 0.34); }
    for (const [x, colour] of [[3.8, '#7f957c'], [4.7, '#b3785c'], [9.2, '#6f8aa0']] as const) { box(x - 0.03, 1.32, 0.56, 0.66, '#4d3a2a'); box(x, 1.35, 0.5, 0.6, colour); }
    row('tables', true);
    for (const x of [1.1, 3.1, 5.3, 7.4, 9.3]) {
        for (const s of [-1, 1]) { const k = x + s * 0.62; box(k - 0.2, 0.43, 0.4, 0.05, '#3d2b20'); box(k + s * 0.2 - 0.025, 0, 0.05, 0.92, '#3d2b20'); box(k - s * 0.17 - 0.02, 0, 0.04, 0.45, '#3d2b20'); }
        box(x - 0.04, 0, 0.08, 0.72, '#6b4d33'); box(x - 0.42, 0.72, 0.84, 0.05, '#d6b68c');
        for (const k of [-0.2, 0.16]) box(x + k, 0.77, 0.08, 0.09, '#efe9dc');
        box(x - 0.008, 2.0, 0.016, 0.56, '#3a332c');
        for (let i = 0; i < 9; i++) box(x - 0.09 - i * 0.013, 1.98 - i * 0.02, 0.18 + i * 0.026, 0.021, '#fff3d6');
    }

    // ---- the far side of the street: round crowns and a roof here and there, as grey as it is high
    const y = SKY_ROW * ROW_H * DOTS;
    for (let i = 0; i < c.width; i++) {
        const u = i / c.width, turn = Math.PI * 2 * u, crown = (n: number, o: number) => { const k = ((u * n + o) % 1) * 2 - 1; return 1 - k * k; };
        const high = 0.34 + 0.16 * Math.sin(turn * 2 + 1) + 0.1 * Math.sin(turn * 5) + 0.2 * Math.max(crown(17, 0), 0.8 * crown(23, 0.4)) + (((u * 6) % 1) < 0.22 ? 0.16 : 0);
        const k = Math.round(255 * Math.pow(Math.min(1, Math.max(0, high)), 1 / 2.2));
        g.fillStyle = `rgb(${k},${k},${k})`;
        g.fillRect(i, y, 1, ROW_H * DOTS);
    }
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping;
    t.anisotropy = 4;
    return t;
}

// Shared by the small attract loop and the non-WebGL fallback.
import { clear, NEON } from './kit.ts';
export type Cell = [number, number];
export const NX = 13,
    NY = 15;
const C = 18,
    OY = 26;
export function forest(g: CanvasRenderingContext2D, t: number, body: Cell[], trees: Cell[], berry: Cell, gold = false) {
    clear(g, '#04100a');
    g.fillStyle = '#0a1d12';
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) if ((x + y) % 2) g.fillRect(x * C, OY + y * C, C, C);
    for (const [x, y] of trees) {
        g.fillStyle = '#1f5a34';
        g.beginPath();
        g.moveTo(x * C + C / 2, OY + y * C + 1);
        g.lineTo(x * C + C - 2, OY + y * C + C - 3);
        g.lineTo(x * C + 2, OY + y * C + C - 3);
        g.fill();
        g.fillStyle = '#4a2a1a';
        g.fillRect(x * C + C / 2 - 1, OY + y * C + C - 4, 2, 3);
    }
    const [bx, by] = berry;
    g.fillStyle = gold ? '#ffb900' : '#ff364c';
    g.beginPath();
    g.arc(bx * C + C / 2, OY + by * C + C / 2, 4 + Math.sin(t * 6), 0, Math.PI * 2);
    g.fill();
    body.forEach(([x, y], i) => {
        g.fillStyle = i === 0 ? '#c8935a' : i % 2 ? NEON.green : '#2bc77a';
        g.fillRect(x * C + 2, OY + y * C + 2, C - 4, C - 4);
    });
    // the antlers on the head
    const [hx, hy] = body[0]!;
    g.strokeStyle = NEON.amber;
    g.lineWidth = 2;
    const cx = hx * C + C / 2,
        cy = OY + hy * C + C / 2;
    g.beginPath();
    g.moveTo(cx - 3, cy - 3);
    g.lineTo(cx - 8, cy - 8);
    g.moveTo(cx + 3, cy - 3);
    g.lineTo(cx + 8, cy - 8);
    g.stroke();
}

const path: Cell[] = [];
for (let x = 2; x < 10; x++) path.push([x, 4]);
for (let y = 4; y < 11; y++) path.push([10, y]);
for (let x = 10; x > 2; x--) path.push([x, 11]);
for (let y = 11; y > 4; y--) path.push([2, y]);

export const ALGEN_CABINET = {
    id: 'algen',
    title: 'Älgen',
    tag: '1P',
    colour: NEON.green,
    seats: 1,
    blurb: 'Samla lingon och led flocken genom fyra årstider',
    preview(g: CanvasRenderingContext2D, t: number) {
        const i = Math.floor(t * 6);
        forest(
            g,
            t,
            Array.from({ length: 7 }, (_, j) => path[(i + path.length - j) % path.length]!),
            [
                [1, 2],
                [5, 6],
                [8, 8],
                [6, 9],
                [9, 1],
                [11, 13],
                [3, 12],
            ],
            path[(i - (i % 6) + 6) % path.length]!,
        );
    },
};

// IKEA's name in solid letters on a wall, and the boards of the centre's tall sign, drawn by hand.
import type { Color } from 'three';
import type { CladWall, SignStyle } from '@elmhood/town-kit';

type P = readonly [number, number];
/** Each letter as four-sided pieces, one unit tall, with how wide it is. */
const GLYPHS: readonly (readonly [number, readonly (readonly [P, P, P, P])[]])[] = [
    [0.32, [[[0, 0], [0.32, 0], [0.32, 1], [0, 1]]]],
    [0.94, [[[0, 0], [0.3, 0], [0.3, 1], [0, 1]], [[0.28, 0.36], [0.46, 0.46], [0.9, 1], [0.54, 1]], [[0.36, 0.54], [0.58, 0], [0.94, 0], [0.56, 0.66]]]],
    [0.74, [[[0, 0], [0.3, 0], [0.3, 1], [0, 1]], [[0.3, 0], [0.74, 0], [0.74, 0.24], [0.3, 0.24]], [[0.3, 0.4], [0.64, 0.4], [0.64, 0.61], [0.3, 0.61]], [[0.3, 0.76], [0.72, 0.76], [0.72, 1], [0.3, 1]]]],
    [0.98, [[[0, 0], [0.28, 0], [0.56, 1], [0.32, 1]], [[0.66, 0], [0.98, 0], [0.64, 1], [0.4, 1]], [[0.24, 0.2], [0.72, 0.2], [0.66, 0.4], [0.3, 0.4]]]],
];
const GAP = 0.1, WIDE = GLYPHS.reduce((s, [w]) => s + w, 0) + GAP * 3;

/** IKEA in letters standing out from wall w, from a0 to a1 and y0 to y1. */
export function ikeaLetters(w: CladWall, a0: number, a1: number, y0: number, y1: number, colour: Color, out = 0.28) {
    const ka = (a1 - a0) / WIDE, ky = y1 - y0;
    let x = a0;
    for (const [wd, quads] of GLYPHS) {
        for (const q of quads) {
            const p = q.map(([px, py]): P => [x + px * ka, y0 + py * ky]), [A, B, C, D] = p.map(([a, y]) => w.at(a, y, out));
            w.m.quad(A, B, C, D, colour, w.n);
            for (let i = 0; i < 4; i++) {
                const [pa, py] = p[i], [qa, qy] = p[(i + 1) % 4], na = qy - py, ny = pa - qa, L = Math.hypot(na, ny) || 1;
                w.m.quad(w.at(pa, py, 0.02), w.at(qa, qy, 0.02), w.at(qa, qy, out), w.at(pa, py, out), colour, w.f.N((w.tu * na) / L, (w.tv * na) / L, ny / L));
            }
        }
        x += (wd + GAP) * ka;
    }
}

type Ctx = CanvasRenderingContext2D;
const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';
function text(c: Ctx, s: string, x: number, y: number, px: number, max: number, colour: string, font = `900 ${px}px ${SANS}`) {
    c.fillStyle = colour; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font; c.fillText(s, x, y, max);
}
/** The same letters on a drawn board. */
function drawIkea(c: Ctx, x0: number, y0: number, w: number, h: number, colour: string) {
    c.fillStyle = colour;
    const k = w / WIDE;
    let x = x0;
    for (const [wd, quads] of GLYPHS) {
        for (const q of quads) { c.beginPath(); for (const [i, [px, py]] of q.entries()) { const X = x + px * k, Y = y0 + (1 - py) * h; if (i) c.lineTo(X, Y); else c.moveTo(X, Y); } c.fill(); }
        x += (wd + GAP) * k;
    }
}

export const ikeaBoard: SignStyle = { bg: '#1247a0', draw: (c, w, h) => drawIkea(c, w * 0.1, h * 0.18, w * 0.8, h * 0.64, '#f8c51b') };
export const centreBoard: SignStyle = { bg: '#b01f3a', draw: (c, w, h) => { text(c, 'älmhults', w / 2, h * 0.34, h * 0.4, w * 0.8, '#ffffff', `700 ${h * 0.4}px "Trebuchet MS", ${SANS}`); text(c, 'handelsplats', w / 2, h * 0.72, h * 0.26, w * 0.75, '#f6e9ea', `400 ${h * 0.26}px "Trebuchet MS", ${SANS}`); } };
export const willysBoard: SignStyle = { bg: '#f4f4f1', draw: (c, w, h) => text(c, 'WILLY:S', w / 2, h * 0.53, h * 0.62, w * 0.84, '#d6142a') };
export const lidlBoard: SignStyle = { bg: '#0050aa', draw: (c, w, h) => {
    const r = Math.min(w, h) * 0.43, x = w / 2, y = h / 2;
    c.fillStyle = '#e1051e'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffef00'; c.beginPath(); c.arc(x, y, r * 0.91, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#0050aa'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.font = `900 ${r * 0.62}px ${SANS}`;
    c.fillText('L', x - r * 0.58, y); c.fillText('D', x + r * 0.12, y); c.fillText('L', x + r * 0.6, y);
    c.fillStyle = '#e1051e'; c.fillText('i', x - r * 0.24, y);
} };
/** The big summer poster: garden furniture in orange on white. */
export const poster: SignStyle = { bg: '#f1efec', draw: (c, w, h) => {
    c.fillStyle = '#d8342c'; c.fillRect(w * 0.06, h * 0.06, w * 0.13, h * 0.22);
    c.fillStyle = '#26282b'; for (const [y, l] of [[0.36, 0.42], [0.45, 0.34]]) c.fillRect(w * 0.06, h * y, w * l, h * 0.055);
    c.fillStyle = '#e8593a'; c.beginPath(); c.moveTo(w * 0.04, h * 0.94); c.lineTo(w * 0.24, h * 0.6); c.lineTo(w * 0.46, h * 0.94); c.fill();
    c.strokeStyle = '#e8593a'; c.lineWidth = w * 0.02;
    for (const [x0, y0, x1, y1] of [[0.6, 0.12, 0.56, 0.55], [0.82, 0.12, 0.78, 0.55], [0.6, 0.14, 0.82, 0.14], [0.6, 0.26, 0.82, 0.26], [0.54, 0.56, 0.8, 0.56], [0.78, 0.56, 0.56, 0.92], [0.56, 0.56, 0.82, 0.92], [0.26, 0.14, 0.52, 0.14], [0.28, 0.14, 0.5, 0.3], [0.5, 0.14, 0.28, 0.3]]) { c.beginPath(); c.moveTo(w * x0, h * y0); c.lineTo(w * x1, h * y1); c.stroke(); }
    c.fillStyle = '#1247a0'; c.fillRect(w * 0.84, h * 0.86, w * 0.12, h * 0.08);
} };
/** A car park's row signs: white letters on red. */
export const rowSign = (letter: string): SignStyle => ({ bg: '#cf2430', draw: (c, w, h) => { text(c, letter, w / 2, h * 0.42, h * 0.62, w * 0.8, '#ffffff'); } });

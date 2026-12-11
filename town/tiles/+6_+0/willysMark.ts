// The Willy:s letters: heavy black slabs with the two Ls in red, drawn as shapes so they look the
// same on every device.
import type { SignStyle } from '@elmhood/town-kit';

const INK = '#1f2022', RED = '#d8232a';
type C = CanvasRenderingContext2D;

/** Draws the word into a w x h box. */
export function drawWillys(c: C, w: number, h: number) {
    c.save();
    c.scale(w / 100, h / 24);
    const box = (x: number, y: number, ww: number, hh: number) => c.fillRect(x, y, ww, hh);
    const poly = (...p: number[]) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
    const disc = (x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
    c.fillStyle = INK;
    // W
    box(0, 2, 8.5, 3.6); box(10.5, 2, 7.5, 3.6); box(20.6, 2, 8, 3.6);
    poly(1.8, 4, 7.4, 4, 10.4, 16.5, 12.6, 5, 16.4, 5, 18.4, 16.5, 21.4, 4, 26.8, 4, 21.6, 23.2, 15.8, 23.2, 14.3, 14, 12.8, 23.2, 7, 23.2);
    // i
    disc(34.2, 4, 3.1); box(30.2, 8.6, 6.8, 3.4); box(31.8, 9, 5.2, 13); box(29.8, 19.6, 9.2, 3.6);
    // L L
    c.fillStyle = RED;
    for (const x of [40.4, 53]) { box(x, 2, 8.4, 3.6); box(x + 1.7, 2, 5.2, 21); box(x, 19.2, 11.4, 4); box(x + 8.6, 15.4, 2.8, 5); }
    c.fillStyle = INK;
    // Y
    box(63.6, 2, 7.8, 3.5); box(74.4, 2, 7.4, 3.5);
    poly(65, 4, 70.8, 4, 73, 10.4, 75.4, 4, 80.6, 4, 75.8, 15, 75.8, 21, 70.2, 21, 70.2, 15); box(67.6, 19.6, 10.8, 3.6);
    // :
    disc(83.4, 10.4, 2.5); disc(83.4, 20.2, 2.6);
    // S
    c.strokeStyle = INK; c.lineWidth = 4.9; c.lineCap = 'butt'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(96.6, 8.4); c.bezierCurveTo(95.6, 3.2, 88.6, 3, 89, 8); c.bezierCurveTo(89.4, 13, 97.6, 11.6, 97, 17.2); c.bezierCurveTo(96.4, 22, 89, 21.6, 88.6, 16.6); c.stroke();
    box(95.4, 2, 3, 7.2); box(86.6, 15.8, 3, 7.4);
    c.restore();
}

/** The sign: the word in the middle of its board (or on the wall itself), `pad` of the height left round it. */
export const willysSign = (bg: string | null = null, pad = 0.04): SignStyle => ({
    bg, draw: (c, w, h) => {
        const p = h * pad, tw = Math.min(w - 2 * p, (h - 2 * p) * (100 / 24)), th = tw * 0.24;
        c.translate((w - tw) / 2, (h - th) / 2);
        drawWillys(c, tw, th);
    },
});

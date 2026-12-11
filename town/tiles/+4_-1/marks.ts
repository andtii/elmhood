// Signs as drawings on a canvas, made by hand (not their artwork).
import type { SignStyle } from '@elmhood/town-kit';

/** Friskis&Svettis's badge: the name in round white letters in a ring, on red. */
export const friskis: SignStyle = { bg: '#d2312b', draw: (c, w, h) => {
    const r = Math.min(w, h) * 0.42;
    c.strokeStyle = '#f6f3ee'; c.fillStyle = '#f6f3ee'; c.lineJoin = 'round';
    for (const [k, t] of [[1, 0.05], [0.9, 0.025]]) { c.lineWidth = r * t; c.beginPath(); c.arc(w / 2, h / 2, r * k, 0, Math.PI * 2); c.stroke(); }
    c.save();
    c.translate(w / 2, h / 2); c.rotate(-0.12);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = r * 0.03;
    c.font = `italic 800 ${r * 0.5}px "Cooper Black", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`;
    for (const [t, y] of [['Friskis', -0.3], ['&', 0.06], ['Svettis', 0.38]] as const) { const p = t === '&' ? -r * 0.62 : t === 'Svettis' ? r * 0.12 : 0; c.strokeText(t, p, r * y, r * 1.5); c.fillText(t, p, r * y, r * 1.5); }
    c.restore();
} };

/** The map of the town on its notice board. */
export const townMap: SignStyle = { bg: '#e8e6da', draw: (c, w, h) => {
    c.fillStyle = '#c9d8b4'; c.fillRect(w * 0.05, h * 0.16, w * 0.6, h * 0.78);
    c.strokeStyle = '#d98f4e'; c.lineWidth = h * 0.03;
    for (const [x0, y0, x1, y1] of [[0.05, 0.4, 0.65, 0.7], [0.2, 0.16, 0.4, 0.94], [0.45, 0.16, 0.55, 0.94]]) { c.beginPath(); c.moveTo(w * x0, h * y0); c.lineTo(w * x1, h * y1); c.stroke(); }
    c.fillStyle = '#7fb0d0'; c.beginPath(); c.arc(w * 0.28, h * 0.6, h * 0.1, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#555'; for (let y = 0.2; y < 0.9; y += 0.08) c.fillRect(w * 0.7, h * y, w * 0.24, h * 0.025);
    c.fillStyle = '#2f5d8a'; c.fillRect(0, 0, w, h * 0.12);
} };

// The shops' signs as drawings on a canvas, made by hand (not their artwork): Lidl's disc, the
// golden M, Sibylla's red letters, and the boards that stand about the car parks.
import type { SignStyle } from '@elmhood/town-kit';

type Ctx = CanvasRenderingContext2D;
const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';

function text(c: Ctx, s: string, x: number, y: number, px: number, max: number, colour: string, weight = 800, font = SANS) {
    c.fillStyle = colour; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${weight} ${px}px ${font}`; c.fillText(s, x, y, max);
}

/** Lidl's yellow disc, its middle at (x, y). */
function disc(c: Ctx, x: number, y: number, r: number) {
    c.fillStyle = '#e1051e'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffef00'; c.beginPath(); c.arc(x, y, r * 0.91, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#0050aa'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.font = `900 ${r * 0.62}px ${SANS}`;
    c.fillText('L', x - r * 0.58, y + r * 0.03); c.fillText('D', x + r * 0.12, y + r * 0.03); c.fillText('L', x + r * 0.6, y + r * 0.03);
    c.fillStyle = '#e1051e'; c.fillText('i', x - r * 0.24, y - r * 0.02);
}

export const lidl: SignStyle = { bg: '#0050aa', draw: (c, w, h) => disc(c, w / 2, h / 2, Math.min(w, h) * 0.43) };
/** A Lidl poster: a green field under a blue sky, the disc in the corner. */
export const lidlPoster: SignStyle = { bg: '#6fa8dc', draw: (c, w, h) => {
    c.fillStyle = '#5b9a3c'; c.fillRect(0, h * 0.62, w, h * 0.38);
    for (const [i, col] of ['#d8483b', '#e8b93a', '#8e4fa0', '#e07b3a', '#f2e6c8'].entries()) { c.fillStyle = col; c.beginPath(); c.arc(w * (0.52 + i * 0.095), h * (0.72 - 0.05 * (i % 2)), h * 0.16, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#0050aa'; c.fillRect(w * 0.06, h * 0.3, w * 0.36, h * 0.12); c.fillRect(w * 0.06, h * 0.48, w * 0.26, h * 0.1);
    disc(c, w * 0.09, h * 0.14, h * 0.11);
} };

/** The golden M. */
export function goldenM(c: Ctx, w: number, h: number) {
    c.strokeStyle = '#ffbc0d'; c.lineWidth = w * 0.135; c.lineCap = 'butt'; c.beginPath();
    c.moveTo(w * 0.08, h); c.bezierCurveTo(w * 0.1, -h * 0.28, w * 0.42, -h * 0.28, w * 0.5, h * 0.86);
    c.bezierCurveTo(w * 0.58, -h * 0.28, w * 0.9, -h * 0.28, w * 0.92, h); c.stroke();
}
export const bigM: SignStyle = { draw: goldenM };
/** The menu by the terrace. */
export const menu: SignStyle = { bg: '#232526', draw: (c, w, h) => {
    c.save(); c.translate(w * 0.34, h * 0.05); goldenM(c, w * 0.32, h * 0.14); c.restore();
    for (const [i, col] of ['#c98b3f', '#8f5a2c', '#d8b36a', '#a5432f'].entries()) { c.fillStyle = col; c.fillRect(w * (0.08 + 0.45 * (i % 2)), h * (0.27 + 0.36 * Math.floor(i / 2)), w * 0.39, h * 0.26); }
} };

/** Sibylla's name in red letters with a white edge. */
export function drawSibylla(c: Ctx, w: number, h: number) {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.font = `italic 900 ${h * 0.72}px "Cooper Black", "Arial Rounded MT Bold", "Trebuchet MS", ${SANS}`;
    for (const [col, k] of [['#2b2b2b', 0.2], ['#ffffff', 0.13]] as const) { c.strokeStyle = col; c.lineWidth = h * k; c.strokeText('Sibylla', w / 2, h * 0.52, w * 0.9); }
    c.fillStyle = '#d6202a'; c.fillText('Sibylla', w / 2, h * 0.52, w * 0.9);
}
export const sibylla: SignStyle = { draw: drawSibylla };
export const sibyllaWhite: SignStyle = { bg: '#eeeeea', draw: drawSibylla };
/** The big red sign at the way in: the name over three arrows. */
export const sibyllaIn: SignStyle = { bg: '#d2232a', draw: (c, w, h) => {
    c.save(); c.translate(w * 0.04, h * 0.05); drawSibylla(c, w * 0.92, h * 0.3); c.restore();
    c.strokeStyle = '#f4f4f1'; c.lineWidth = w * 0.06; c.lineJoin = 'miter';
    for (const x of [0.16, 0.42, 0.68]) { c.beginPath(); c.moveTo(w * (x + 0.16), h * 0.45); c.lineTo(w * x, h * 0.67); c.lineTo(w * (x + 0.16), h * 0.89); c.stroke(); }
} };
/** The drive-in's red pillars. */
export const sibyllaPillar: SignStyle = { bg: '#d2232a', draw: (c, w, h) => {
    c.save(); c.translate(w * 0.05, h * 0.03); drawSibylla(c, w * 0.9, h * 0.14); c.restore();
    c.fillStyle = '#e9c98a'; c.fillRect(w * 0.12, h * 0.24, w * 0.76, h * 0.26); c.fillStyle = '#f4f4f1'; for (let i = 0; i < 4; i++) c.fillRect(w * 0.14, h * (0.58 + i * 0.07), w * (0.66 - 0.12 * (i % 2)), h * 0.025);
} };
/** Its tall flags on the grass. */
export const beachFlag: SignStyle = { bg: '#8cc152', draw: (c, w, h) => {
    c.fillStyle = '#4aa3df'; c.fillRect(0, h * 0.12, w, h * 0.5); c.fillStyle = '#f2c230'; c.beginPath(); c.arc(w * 0.5, h * 0.5, w * 0.32, 0, Math.PI * 2); c.fill();
    c.save(); c.translate(w * 0.5, h * 0.84); c.rotate(-0.25); c.translate(-w * 0.45, -w * 0.18); drawSibylla(c, w * 0.9, w * 0.36); c.restore();
} };
/** The grill's poster on its wall. */
export const burgerPoster: SignStyle = { bg: '#2a1f2e', draw: (c, w, h) => {
    c.fillStyle = '#c98b3f'; c.beginPath(); c.ellipse(w * 0.22, h * 0.45, w * 0.15, h * 0.24, 0, Math.PI, 0); c.fill(); c.fillRect(w * 0.08, h * 0.62, w * 0.29, h * 0.14);
    c.fillStyle = '#5b9a3c'; c.fillRect(w * 0.06, h * 0.47, w * 0.32, h * 0.06); c.fillStyle = '#6b3a1e'; c.fillRect(w * 0.07, h * 0.53, w * 0.31, h * 0.09);
    text(c, 'eSPORT', w * 0.68, h * 0.34, h * 0.26, w * 0.54, '#f2c230', 900); text(c, 'BURGARE', w * 0.68, h * 0.64, h * 0.24, w * 0.54, '#f4f4f1', 900);
} };

/** The two restaurants' black boards. */
export const linnea: SignStyle = { bg: '#1b1c1d', draw: (c, w, h) => {
    text(c, 'LINNEA', w * 0.4, h * 0.36, h * 0.3, w * 0.6, '#f0f0ee', 700, '"Futura", "Gill Sans", Helvetica, sans-serif'); text(c, 'B', w * 0.84, h * 0.34, h * 0.4, w * 0.2, '#3f9b4f', 600, 'Georgia, serif');
    text(c, '& BASILIKA', w * 0.5, h * 0.68, h * 0.28, w * 0.86, '#f0f0ee', 700, '"Futura", "Gill Sans", Helvetica, sans-serif');
} };
export const sushi: SignStyle = { bg: '#1b1c1d', draw: (c, w, h) => {
    c.strokeStyle = '#f0f0ee'; c.lineWidth = h * 0.06; c.beginPath(); c.arc(w * 0.22, h * 0.46, h * 0.25, 0.1, Math.PI - 0.1); c.stroke();
    c.strokeStyle = '#d8552e'; c.lineWidth = h * 0.04; for (const x of [0.17, 0.24]) { c.beginPath(); c.moveTo(w * x, h * 0.42); c.lineTo(w * (x + 0.06), h * 0.14); c.stroke(); }
    text(c, 'A&M', w * 0.68, h * 0.4, h * 0.36, w * 0.48, '#e07a3a', 700, 'Georgia, serif'); text(c, 'SUSHI BAR', w * 0.68, h * 0.68, h * 0.17, w * 0.46, '#d8552e', 700);
} };

/** The centre's tall sign: the shops under each other. */
export const totem: SignStyle = { bg: '#4a4e52', draw: (c, w, h) => {
    const rows: [string, string, string, number][] = [['älmhults', '#c8262b', '#ffffff', 1.5], ['IKEA', '#1553a0', '#f7d000', 1], ['LIVE!', '#2c2f33', '#e8c21e', 0.7], ['WILLY:S', '#f2f1ee', '#c8262b', 0.7], ['157', '#2c2f33', '#f2f1ee', 0.7], ['LIDL', '#0050aa', '#ffef00', 0.9], ['PADEL', '#f2f1ee', '#333333', 0.7], ['JEM & FIX', '#f2f1ee', '#c8262b', 0.7], ['SUSHI', '#f2f1ee', '#333333', 0.7], ['välkommen', '#c8262b', '#ffffff', 1.2]];
    const all = rows.reduce((s, r) => s + r[3], 0);
    let y = 0;
    for (const [t, bg, fg, k] of rows) { const rh = (h * k) / all; c.fillStyle = bg; c.fillRect(0, y, w, rh * 0.94); text(c, t, w / 2, y + rh * 0.5, rh * 0.56, w * 0.86, fg); y += rh; }
} };
/** One of IKEA's tall flags. */
export const ikeaFlag = (bg: string, fg: string): SignStyle => ({ bg, draw: (c, w, h) => { c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2); text(c, 'IKEA', 0, 0, w * 0.82, h * 0.86, fg, 900); } });

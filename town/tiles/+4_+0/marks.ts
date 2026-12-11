// Haganässkolan's signs as drawings on a canvas, made by hand (not their artwork).
import type { SignStyle } from '@elmhood/town-kit';

const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif';

/** The school's sign: a cross of coloured arrows over its name. */
export const schoolSign: SignStyle = { bg: '#f3f3f0', draw: (c, w, h) => {
    const x = w / 2, y = h * 0.4, r = Math.min(w, h) * 0.3;
    c.lineWidth = r * 0.26; c.lineJoin = 'miter'; c.lineCap = 'butt';
    for (const [i, col] of ['#7d3f98', '#1a9a8c', '#e2562d', '#8dbf3f'].entries()) {
        c.save(); c.translate(x, y); c.rotate((i * Math.PI) / 2);
        c.strokeStyle = col; c.beginPath(); c.moveTo(-r * 0.75, -r); c.lineTo(0, -r * 0.3); c.lineTo(r * 0.75, -r); c.stroke();
        c.restore();
    }
    c.fillStyle = '#2b2d2f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.14}px ${SANS}`; c.fillText('Haganässkolan', x, h * 0.87, w * 0.92);
} };

/** The swimming hall's name in dark green letters. */
export const badet: SignStyle = { draw: (c, w, h) => {
    c.fillStyle = '#2d4a3a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${h * 0.75}px ${SANS}`; c.fillText('Haganäsbadet', w / 2, h / 2, w * 0.98);
} };

/** The figure on the brick wall: a dark cloud with a clock in it over two portholes. */
export const bigFace: SignStyle = { draw: (c, w, h) => {
    c.fillStyle = '#3c3733';
    for (const [x, y, r] of [[0.3, 0.3, 0.16], [0.5, 0.2, 0.18], [0.68, 0.3, 0.2], [0.5, 0.42, 0.24], [0.76, 0.45, 0.16], [0.26, 0.46, 0.14]]) { c.beginPath(); c.arc(w * x, h * y, h * r, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#f2f0e8'; c.beginPath(); c.arc(w * 0.42, h * 0.4, h * 0.14, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#2a2725'; c.lineWidth = h * 0.02; c.beginPath(); c.moveTo(w * 0.42, h * 0.3); c.lineTo(w * 0.42, h * 0.4); c.lineTo(w * 0.49, h * 0.43); c.stroke();
    for (const x of [0.36, 0.78]) { c.fillStyle = '#e8e6df'; c.beginPath(); c.arc(w * x, h * 0.84, h * 0.13, 0, Math.PI * 2); c.fill(); c.fillStyle = '#2b3136'; c.beginPath(); c.arc(w * x, h * 0.84, h * 0.095, 0, Math.PI * 2); c.fill(); }
} };
/** The no-smoking sign at the school's gates. */
export const noSmoking: SignStyle = { bg: '#f0c11c', draw: (c, w, h) => {
    c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, h * 0.4, w * 0.36, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#222'; c.fillRect(w * 0.28, h * 0.38, w * 0.44, h * 0.05);
    c.strokeStyle = '#cf2027'; c.lineWidth = w * 0.09; c.beginPath(); c.arc(w / 2, h * 0.4, w * 0.36, 0, Math.PI * 2); c.moveTo(w * 0.25, h * 0.22); c.lineTo(w * 0.75, h * 0.58); c.stroke();
    c.fillStyle = '#222'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${h * 0.15}px ${SANS}`; c.fillText('Skola', w / 2, h * 0.86);
} };

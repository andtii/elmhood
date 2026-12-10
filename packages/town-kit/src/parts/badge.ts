import type { SignStyle } from './signs.ts';

/** A round window decal: a ring, a big word in the middle and a smaller line on a ribbon. */
export const badge = (word: string, ribbon: string, colour = '#ffffff', script = 'Georgia, serif'): SignStyle => ({
    draw: (c, w, h) => {
        const r = Math.min(w, h) / 2 - 3;
        c.strokeStyle = colour; c.fillStyle = colour; c.lineWidth = r * 0.06;
        c.beginPath(); c.arc(w / 2, h / 2, r, 0, Math.PI * 2); c.stroke();
        c.beginPath(); c.arc(w / 2, h / 2, r * 0.86, 0, Math.PI * 2); c.lineWidth = r * 0.02; c.stroke();
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.font = `italic 700 ${r * 0.62}px ${script}`;
        c.fillText(word, w / 2, h / 2 - r * 0.14);
        // ribbon
        const rw = r * 2.2, rh = r * 0.3, ry = h / 2 + r * 0.38;
        c.fillRect(w / 2 - rw / 2, ry - rh / 2, rw, rh);
        c.fillStyle = 'rgba(30,30,30,0.9)';
        c.font = `700 ${rh * 0.55}px Helvetica, Arial, sans-serif`;
        c.fillText(ribbon, w / 2, ry + rh * 0.04, rw * 0.92);
    },
});

// Drawing Folkets Hus' posters and programme board on a canvas. A poster is a lit showcase: the
// picture the house's site shows for it (from our server) over a strip with the day and time; until
// that has come, or without one, our own template: a band in the colour of what it is (the screen or
// the stage), the title large, the day and time, the house's address. The board lists the week. Without a programme both say where to find it.
import type { FolkanShow } from '@elmhood/protocol';
import { fit, wrap } from '../events/screen.ts';
import { KIND_WORD, moreTimes, posterDate, type BoardRow } from './pick.ts';
import { clock } from '../events/format.ts';

const FONT = 'Fredoka, Nunito, system-ui, sans-serif';
const PAPER = '#f4eddb', INK = '#231c1a', SOFT = '#6b5f57';
const GOLD = '#f3c64a', NIGHT = '#1c1a1c', CREAM = '#f2efe6', SOFT_DARK = '#b9b0a4';
export const KIND_COLOUR: Record<FolkanShow['kind'], string> = { film: '#8c2b27', scen: '#1f5a5e' };
export const SITE = 'folketshusalmhult.se';

type Box = { x: number; y: number; w: number; h: number };

function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
}

/** Letters spread out ("P Å  D U K E N" in effect), centred at x. */
function spaced(g: CanvasRenderingContext2D, s: string, x: number, y: number, gap: number) {
    const widths = [...s].map((ch) => g.measureText(ch).width);
    let at = x - (widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1)) / 2;
    g.textAlign = 'left';
    [...s].forEach((ch, i) => { g.fillText(ch, at, y); at += widths[i] + gap; });
}

/** The motif behind the title: a film reel for the screen, a curtain's folds for the stage. */
function motif(g: CanvasRenderingContext2D, kind: FolkanShow['kind'], b: Box) {
    g.save();
    g.globalAlpha = 0.09;
    g.fillStyle = KIND_COLOUR[kind];
    g.strokeStyle = KIND_COLOUR[kind];
    if (kind === 'film') {
        const r = b.w * 0.42, cx = b.x + b.w * 0.72, cy = b.y + b.h * 0.42;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        // the holes in the paper's colour: a cleared canvas is black on the wall
        g.globalAlpha = 1;
        g.fillStyle = PAPER;
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            g.beginPath(); g.arc(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.2, 0, Math.PI * 2); g.fill();
        }
        g.beginPath(); g.arc(cx, cy, r * 0.08, 0, Math.PI * 2); g.fill();
    } else {
        const n = 7, fw = b.w / n;
        for (let i = 0; i < n; i++) {
            g.beginPath();
            g.moveTo(b.x + i * fw, b.y);
            g.quadraticCurveTo(b.x + (i + 0.5) * fw, b.y + b.h * 0.08, b.x + (i + 1) * fw, b.y);
            g.lineTo(b.x + (i + 0.85) * fw, b.y + b.h * 0.7);
            g.lineTo(b.x + (i + 0.15) * fw, b.y + b.h * 0.7);
            g.closePath();
            g.fill();
        }
    }
    g.restore();
}

/** The title as large as it fits in `lines` lines of `max` px, from `big` px down. */
function title(g: CanvasRenderingContext2D, s: string, max: number, big: number, lines: number): { lines: string[]; size: number } {
    for (let size = big; ; size = Math.round(size * 0.9)) {
        g.font = `700 ${size}px ${FONT}`;
        const out = wrap(g, s, max, lines);
        const whole = out.join(' ') === s && out.every((l) => g.measureText(l).width <= max);
        if (whole || size < big * 0.4) return { lines: out, size };
    }
}

/** One poster in `b`: a show, or (null) the house's own with the address of its programme. */
export function drawPoster(g: CanvasRenderingContext2D, b: Box, show: FolkanShow | null, week: FolkanShow[], pic: CanvasImageSource & { width: number; height: number } | null = null) {
    const u = b.w / 100;                                       // the poster's own unit
    g.save();
    g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
    g.fillStyle = PAPER; g.fillRect(b.x, b.y, b.w, b.h);
    g.textBaseline = 'middle';
    if (show && pic) { pictured(g, b, show, week, pic, u); g.restore(); return; }
    if (!show) {
        g.fillStyle = NIGHT; g.fillRect(b.x, b.y, b.w, b.h);
        g.fillStyle = GOLD; g.font = `700 ${12 * u}px ${FONT}`;
        spaced(g, 'FOLKETS', b.x + b.w / 2, b.y + b.h * 0.3, u);
        spaced(g, 'HUS', b.x + b.w / 2, b.y + b.h * 0.3 + 14 * u, u);
        g.fillStyle = CREAM; g.font = `500 ${6.2 * u}px ${FONT}`; g.textAlign = 'center';
        g.fillText('Bio · Scen · Bar & bistro', b.x + b.w / 2, b.y + b.h * 0.56);
        g.font = `600 ${6.4 * u}px ${FONT}`;
        g.fillText('Program:', b.x + b.w / 2, b.y + b.h * 0.76);
        g.fillStyle = GOLD; g.fillText(fit(g, SITE, b.w * 0.9), b.x + b.w / 2, b.y + b.h * 0.76 + 9 * u);
        g.restore();
        return;
    }
    const colour = KIND_COLOUR[show.kind];
    const band = 17 * u;
    motif(g, show.kind, { x: b.x, y: b.y + band, w: b.w, h: b.h - band });
    g.fillStyle = colour; g.fillRect(b.x, b.y, b.w, band);
    g.fillStyle = CREAM; g.font = `700 ${8.5 * u}px ${FONT}`;
    spaced(g, KIND_WORD[show.kind], b.x + b.w / 2, b.y + band * 0.5, 1.6 * u);
    // the title
    const t = title(g, show.title, b.w - 14 * u, 15 * u, 4);
    g.fillStyle = INK; g.textAlign = 'left';
    const lh = t.size * 1.08;
    let y = b.y + band + 12 * u + t.size / 2;
    for (const l of t.lines) { g.fillText(l, b.x + 7 * u, y); y += lh; }
    // the site's tag, as a sticker
    if (show.label) {
        g.font = `600 ${5.6 * u}px ${FONT}`;
        const s = fit(g, show.label, b.w - 20 * u), w = g.measureText(s).width + 6 * u;
        g.save();
        g.translate(b.x + 7 * u + w / 2, y + 4 * u);
        g.rotate(-0.04);
        g.fillStyle = GOLD; round(g, -w / 2, -4.6 * u, w, 9.2 * u, 2 * u); g.fill();
        g.fillStyle = INK; g.textAlign = 'center'; g.fillText(s, 0, 0.3 * u);
        g.restore();
    }
    // when
    const foot = b.y + b.h - 10 * u;
    const when = foot - 26 * u;
    g.fillStyle = colour; g.fillRect(b.x + 7 * u, when - 9 * u, 16 * u, 0.9 * u);
    g.textAlign = 'left';
    g.fillStyle = INK; g.font = `700 ${10 * u}px ${FONT}`;
    g.fillText(posterDate(show.at), b.x + 7 * u, when);
    g.fillStyle = colour; g.font = `700 ${10 * u}px ${FONT}`;
    g.textAlign = 'right'; g.fillText(clock(show.at), b.x + b.w - 7 * u, when);
    const more = moreTimes(week, show);
    if (more) {
        g.textAlign = 'left'; g.fillStyle = SOFT; g.font = `500 ${5.4 * u}px ${FONT}`;
        g.fillText(fit(g, `Även ${more}`, b.w - 14 * u), b.x + 7 * u, when + 10 * u);
    }
    // the house
    g.fillStyle = NIGHT; g.fillRect(b.x, foot - 5 * u, b.w, b.y + b.h - foot + 5 * u + 1);
    g.fillStyle = GOLD; g.font = `600 ${5.2 * u}px ${FONT}`; g.textAlign = 'left';
    g.fillText('FOLKETS HUS', b.x + 7 * u, foot + 2.5 * u);
    g.fillStyle = CREAM; g.font = `500 ${4.4 * u}px ${FONT}`; g.textAlign = 'right';
    g.fillText(SITE, b.x + b.w - 7 * u, foot + 2.5 * u);
    g.restore();
}

/** The programme board in `b`: the week's rows, or (none) where to find the programme. */
export function drawBoard(g: CanvasRenderingContext2D, b: Box, rows: BoardRow[], more: number) {
    const u = b.h / 100;
    g.save();
    g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
    g.fillStyle = NIGHT; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = GOLD; g.lineWidth = 0.8 * u;
    g.strokeRect(b.x + 2.5 * u, b.y + 2.5 * u, b.w - 5 * u, b.h - 5 * u);
    g.textBaseline = 'middle';
    g.fillStyle = GOLD; g.font = `700 ${9 * u}px ${FONT}`;
    spaced(g, rows.length ? 'PÅ FOLKAN I VECKAN' : 'FOLKETS HUS', b.x + b.w / 2, b.y + 12 * u, 1.2 * u);
    if (!rows.length) {
        g.fillStyle = CREAM; g.font = `500 ${8 * u}px ${FONT}`; g.textAlign = 'center';
        g.fillText('Bio · Scen · Bar & bistro', b.x + b.w / 2, b.y + 42 * u);
        g.font = `600 ${9 * u}px ${FONT}`;
        g.fillText('Program:', b.x + b.w / 2, b.y + 62 * u);
        g.fillStyle = GOLD; g.fillText(SITE, b.x + b.w / 2, b.y + 75 * u);
        g.restore();
        return;
    }
    const top = b.y + 24 * u, bottom = b.y + b.h - 13 * u;
    const lh = Math.min(11 * u, (bottom - top) / rows.length);
    const xDay = b.x + 7 * u, xTime = b.x + 7 * u + b.w * 0.17, xTitle = xTime + b.w * 0.09, xTag = b.x + b.w - 7 * u;
    rows.forEach((r, i) => {
        const y = top + lh * (i + 0.5);
        if (i % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.045)'; g.fillRect(b.x + 4 * u, y - lh / 2, b.w - 8 * u, lh); }
        g.textAlign = 'left';
        g.fillStyle = GOLD; g.font = `600 ${lh * 0.52}px ${FONT}`; g.fillText(fit(g, r.day, xTime - xDay - 2 * u), xDay, y);
        g.fillStyle = CREAM; g.font = `500 ${lh * 0.52}px ${FONT}`; g.fillText(r.time, xTime, y);
        // the tag, then the title in what is left
        g.font = `700 ${lh * 0.36}px ${FONT}`;
        const tag = r.kind === 'film' ? 'FILM' : 'SCEN', tw = g.measureText(tag).width + 3 * u;
        g.fillStyle = KIND_COLOUR[r.kind]; round(g, xTag - tw, y - lh * 0.3, tw, lh * 0.6, lh * 0.12); g.fill();
        g.fillStyle = CREAM; g.textAlign = 'center'; g.fillText(tag, xTag - tw / 2, y + 0.2 * u);
        g.textAlign = 'left'; g.font = `600 ${lh * 0.56}px ${FONT}`;
        g.fillText(fit(g, r.title, xTag - tw - 3 * u - xTitle), xTitle, y);
    });
    g.fillStyle = SOFT; g.font = `500 ${4.6 * u}px ${FONT}`; g.textAlign = 'center';
    g.fillStyle = '#b9ada3';
    g.fillText(`${more > 0 ? `och ${more} till · ` : ''}Biljetter och hela programmet: ${SITE}`, b.x + b.w / 2, b.y + b.h - 7.5 * u);
    g.restore();
}

/** The house's own poster for the show (its picture from the site) over a strip with when, in the
 *  house's colours. The picture fills the poster above the strip, cut to fit. */
function pictured(g: CanvasRenderingContext2D, b: Box, show: FolkanShow, week: FolkanShow[], pic: CanvasImageSource & { width: number; height: number }, u: number) {
    const colour = KIND_COLOUR[show.kind];
    const strip = 30 * u;
    const ph = b.h - strip;
    g.fillStyle = NIGHT; g.fillRect(b.x, b.y, b.w, b.h);
    const k = Math.max(b.w / pic.width, ph / pic.height);
    const w = pic.width * k, h = pic.height * k;
    g.save();
    g.beginPath(); g.rect(b.x, b.y, b.w, ph); g.clip();
    g.drawImage(pic, b.x + (b.w - w) / 2, b.y + (ph - h) / 2, w, h);
    g.restore();
    // the strip: film or stage, the day and the time, other times
    const top = b.y + ph;
    g.fillStyle = colour; g.fillRect(b.x, top, b.w, 9 * u);
    g.fillStyle = CREAM; g.font = `700 ${5.6 * u}px ${FONT}`;
    spaced(g, KIND_WORD[show.kind], b.x + b.w / 2, top + 4.6 * u, 1.2 * u);
    g.textAlign = 'left'; g.fillStyle = CREAM; g.font = `700 ${9 * u}px ${FONT}`;
    g.fillText(posterDate(show.at), b.x + 6 * u, top + 17 * u);
    g.textAlign = 'right'; g.fillStyle = GOLD;
    g.fillText(clock(show.at), b.x + b.w - 6 * u, top + 17 * u);
    const more = moreTimes(week, show);
    g.textAlign = 'left'; g.fillStyle = SOFT_DARK; g.font = `500 ${4.8 * u}px ${FONT}`;
    g.fillText(fit(g, more ? `Även ${more}` : show.label || 'folketshusalmhult.se', b.w - 12 * u), b.x + 6 * u, top + 25.5 * u);
}

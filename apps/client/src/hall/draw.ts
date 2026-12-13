// Drawing the boards in Idéverkstan on canvases: Planeras (a green magnet board with a card per
// planned wish), Byggs nu (a queue display) and Nytt (the big screen). Each in its own units, as on
// the design canvas; a canvas is drawn only when what it shows changes (Screens.tsx).
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-ext-600.css';
import '@fontsource/nunito/latin-600.css';
import '@fontsource/nunito/latin-ext-600.css';
import type { DotsReply, News, Wish, WishBoard } from '@elmhood/protocol';
import { cardRects, CARDS_MOST, dayText, dotText, newsNext, PLANNED, type Row } from './boards.ts';

type G = CanvasRenderingContext2D;
export type Size = { w: number; h: number };
/** The units each is drawn in. */
export const UNITS: Record<'planned' | 'building' | 'news', Size> = { planned: PLANNED, building: { w: 1600, h: 360 }, news: { w: 1600, h: 900 } };

export const HEAD = 'Fredoka, system-ui, sans-serif', BODY = 'Nunito, system-ui, sans-serif';
export const INK = '#1B2440', CREAM = '#F6EFE4', RED = '#C9503A', GOLD = '#F2C14E';
/** The notes' own colours, for the tickets' tags. */
const TAGS = ['#FFE873', '#9FD3FF', '#A8E6A1', '#FFC98A'];
const tag = (n: number) => TAGS[n % TAGS.length]!;

let fonts: Promise<unknown> | null = null;
/** Once the fonts are here (a canvas doesn't wait for them by itself). */
export const fontsReady = () => (fonts ??= Promise.all([document.fonts.load(`600 40px ${HEAD}`, 'Åäö'), document.fonts.load(`600 40px ${BODY}`, 'Åäö')]).catch(() => null));

/** Words broken into at most `most` lines no wider than `width`; the last one cut with "…". */
export function lines(g: G, text: string, width: number, most: number): string[] {
    const out: string[] = [];
    let line = '';
    const words = text.split(' ');
    for (let i = 0; i < words.length; i++) {
        const next = line ? `${line} ${words[i]}` : words[i]!;
        if (g.measureText(next).width <= width || !line) line = next;
        else { out.push(line); line = words[i]!; }
        if (out.length === most) break;
    }
    if (out.length < most) out.push(line);
    else {
        let last = `${out[most - 1]}…`;
        while (g.measureText(last).width > width && last.length > 2) last = `${last.slice(0, -2).trimEnd()}…`;
        out[most - 1] = last;
    }
    // a word wider than the line
    return out.map((l) => { let s = l; while (g.measureText(s).width > width && s.length > 2) s = `${s.slice(0, -2)}…`; return s; });
}

/** Text in the largest of `sizes` that fits in `height`; returns where it ends. */
export function block(g: G, text: string, x: number, y: number, width: number, height: number, sizes: number[], font: string, lead = 1.1): number {
    for (const s of sizes) {
        g.font = `600 ${s}px ${font}`;
        const most = Math.max(1, Math.floor(height / (s * lead))), l = lines(g, text, width, most);
        if (s !== sizes.at(-1) && l.at(-1)!.endsWith('…')) continue;
        l.forEach((t, i) => g.fillText(t, x, y + s * 0.82 + i * s * lead));
        return y + l.length * s * lead;
    }
    return y;
}

const disc = (g: G, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };

function card(g: G, w: Wish, r: { x: number; y: number; w: number; h: number }, dots: number, mine: boolean, aimed: boolean) {
    const k = r.w / 470, pad = 26 * k;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 14 * k; g.shadowOffsetY = 6 * k;
    g.fillStyle = '#FFFFFF'; g.fillRect(r.x, r.y, r.w, r.h);
    g.restore();
    if (aimed) { g.strokeStyle = GOLD; g.lineWidth = 12; g.strokeRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8); }
    // the ticket, and the magnet that holds the card
    g.font = `600 ${34 * k}px ${HEAD}`;
    const number = String(w.of ?? w.n), tw = g.measureText(number).width + 28 * k;
    g.fillStyle = tag(w.of ?? w.n); g.fillRect(r.x + pad, r.y + 22 * k, tw, 46 * k);
    g.fillStyle = INK; g.fillText(number, r.x + pad + 14 * k, r.y + 57 * k);
    disc(g, r.x + r.w / 2, r.y + 16 * k, 17 * k, '#2E3A5C');
    disc(g, r.x + r.w / 2 - 5 * k, r.y + 11 * k, 5 * k, '#8E9AC0');
    const foot = r.y + r.h - 74 * k;
    g.fillStyle = INK;
    block(g, w.title, r.x + pad, r.y + 88 * k, r.w - pad * 2, foot - r.y - 98 * k, [44 * k, 38 * k, 32 * k], HEAD);
    g.strokeStyle = '#A9B0BF'; g.lineWidth = 2; g.setLineDash([8, 6]);
    g.beginPath(); g.moveTo(r.x + pad, foot); g.lineTo(r.x + r.w - pad, foot); g.stroke(); g.setLineDash([]);
    // the dots, your own first with a ring; then how many
    const R = 15 * k, show = Math.min(dots, 5), y = foot + 40 * k;
    g.font = `600 ${30 * k}px ${HEAD}`;
    const count = dots ? String(dots) : '', cw = count ? g.measureText(count).width : 0;
    let x = r.x + r.w - pad - cw;
    g.fillStyle = INK; if (count) g.fillText(count, x, y + 10 * k);
    x -= 12 * k + R;
    for (let i = show - 1; i >= 0; i--) {
        disc(g, x, y, R, i === 0 && mine ? INK : '#FFFFFF');
        disc(g, x, y, R - 3 * k, i === 0 && mine ? GOLD : RED);
        x -= R * 1.5;
    }
    if (w.by) {
        g.font = `600 ${26 * k}px ${BODY}`; g.fillStyle = INK;
        g.fillText(lines(g, w.by, Math.max(40, x - r.x - pad), 1)[0]!, r.x + pad, y + 9 * k);
    }
}

export function drawPlanned(g: G, b: WishBoard, dots: DotsReply, aimed: number) {
    const { w, h } = PLANNED;
    g.fillStyle = '#D9B98A'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2F5A47'; g.fillRect(18, 18, w - 36, h - 36);
    g.fillStyle = '#FFFFFF'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.font = `600 92px ${HEAD}`; g.fillText('Planeras', 66, 132);
    g.font = `600 32px ${BODY}`; g.textAlign = 'right';
    const more = b.planned.length - CARDS_MOST;
    g.fillText(b.planned.length ? 'Vill du också ha något av det här?' : 'Här sitter det som ska byggas härnäst.', 1534, 98);
    g.fillText(b.planned.length ? `Sätt din prick på kortet.${more > 0 ? ` Och ${more} till väntar.` : ''}` : 'Sätt upp din idé på idéväggen så länge.', 1534, 138);
    g.textAlign = 'left';
    const rects = cardRects(b.planned.length);
    b.planned.slice(0, CARDS_MOST).forEach((x, i) => card(g, x, rects[i]!, dots.counts[x.n] ?? 0, dots.mine.includes(x.n), aimed === x.n));
}

/** A dot display's text, right-aligned at `x` when `right`; `size` is a dot's pitch. */
function matrix(g: G, text: string, x: number, y: number, size: number, colour: string, right = false) {
    const x0 = right ? x - (text.length * 6 - 1) * size : x;
    // the dots that aren't lit show a little, as on the real thing
    g.fillStyle = '#23262E';
    for (let c = 0; c < text.length; c++) for (let i = 0; i < 35; i++) { g.beginPath(); g.arc(x0 + (c * 6 + (i % 5) + 0.5) * size, y + (Math.floor(i / 5) + 0.5) * size, size * 0.4, 0, 7); g.fill(); }
    g.fillStyle = colour;
    for (const [cx, cy] of dotText(text)) { g.beginPath(); g.arc(x0 + (cx + 0.5) * size, y + (cy + 0.5) * size, size * 0.45, 0, 7); g.fill(); }
}

export function drawBuilding(g: G, rows: Row[]) {
    const { w, h } = UNITS.building;
    g.fillStyle = '#2A2D34'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#14161B'; g.fillRect(14, 14, w - 28, h - 28);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = CREAM; g.font = `600 46px ${HEAD}`; g.fillText('Byggs nu', 54, 76);
    if (!rows.length) {
        g.font = `600 40px ${BODY}`; g.fillText('Inget just nu. Sätt upp en idé på väggen så kanske den syns här.', 54, 216);
        return;
    }
    g.fillStyle = '#B9BEC9'; g.font = `600 26px ${BODY}`; g.textAlign = 'right'; g.fillText('Lucka', w - 54, 72); g.textAlign = 'left';
    rows.forEach((r, i) => {
        const y = 96 + i * 122;
        g.fillStyle = '#3A3E48'; g.fillRect(54, y, w - 108, 2);
        matrix(g, r.number, 54, y + 20, 12.4, '#FFC23D');
        matrix(g, r.desk, w - 54, y + 20, 12.4, '#FFC23D', true);
        let right = w - 190;
        if (r.testing) {
            g.font = `600 28px ${HEAD}`;
            const tw = g.measureText('Testas').width + 40;
            right -= tw + 24;
            g.fillStyle = '#6FD08C'; g.beginPath(); g.roundRect(w - 190 - tw, y + 36, tw, 52, 26); g.fill();
            g.fillStyle = '#14161B'; g.fillText('Testas', w - 190 - tw + 20, y + 72);
        }
        g.fillStyle = CREAM;
        const x = 54 + Math.max(3, r.number.length) * 6 * 12.4 + 22;
        g.font = `600 38px ${BODY}`;
        const l = lines(g, r.title, right - x, 2);
        l.forEach((t, k) => g.fillText(t, x, y + (l.length === 1 ? 75 : 53 + k * 44)));
    });
}

export function drawNews(g: G, up: News | null, all: News[], told: WishBoard['told'], picture: HTMLImageElement | null, key: string) {
    const { w, h } = UNITS.news;
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = INK; g.fillRect(0, 0, w, h);
    if (!up) {
        g.fillStyle = CREAM; g.font = `600 104px ${HEAD}`; g.fillText('Nytt', 72, 400);
        g.font = `600 38px ${BODY}`; g.fillText('Här visas det som är nytt i Elmhood.', 72, 480);
        return;
    }
    const bar = h - 168;
    if (picture) {
        // the picture fills the screen above the bar; the text's side is darkened over it
        const k = Math.max(w / picture.naturalWidth, bar / picture.naturalHeight), pw = picture.naturalWidth * k, ph = picture.naturalHeight * k;
        g.save(); g.beginPath(); g.rect(0, 0, w, bar); g.clip();
        g.drawImage(picture, w - pw + (pw - w) / 2, (bar - ph) / 2, pw, ph);
        const shade = g.createLinearGradient(0, 0, w * 0.72, 0);
        shade.addColorStop(0, 'rgba(27,36,64,0.96)'); shade.addColorStop(0.6, 'rgba(27,36,64,0.82)'); shade.addColorStop(1, 'rgba(27,36,64,0)');
        g.fillStyle = shade; g.fillRect(0, 0, w, bar);
        g.restore();
    }
    g.font = `600 38px ${HEAD}`;
    const nw = g.measureText('Nytt').width + 48;
    g.fillStyle = RED; g.beginPath(); g.roundRect(72, 60, nw, 62, 14); g.fill();
    g.fillStyle = '#FFFFFF'; g.fillText('Nytt', 96, 104);
    g.fillStyle = '#C9D6EA'; g.font = `600 30px ${BODY}`; g.fillText(dayText(Date.parse(up.date)), 72 + nw + 22, 102);
    const wished = up.wish !== undefined, room = wished ? 380 : 500;
    g.fillStyle = CREAM;
    const y = block(g, up.title, 72, 160, 700, Math.min(330, room - 120), [104, 88, 74, 62], HEAD, 1.0) + 16;
    g.fillStyle = '#E4E9F2';
    block(g, up.text, 72, y, 660, 160 + room - y + 20, [33, 29, 26], BODY, 1.32);
    if (wished) {
        g.save(); g.translate(120, 640); g.rotate(-0.07);
        g.fillStyle = tag(up.wish!); g.fillRect(-48, -48, 96, 96);
        g.fillStyle = '#2B2B2B'; g.textAlign = 'center'; g.font = `600 34px ${HEAD}`; g.fillText(String(up.wish), 0, 12);
        g.restore();
        const t = told[up.wish!];
        g.fillStyle = '#FFFFFF'; g.font = `600 28px ${BODY}`;
        g.fillText('Önskat på idéväggen', 190, 634);
        if (t?.by) g.fillText(`av ${t.by} den ${dayText(t.at)}`, 190, 671);
    }
    // the bar: what else is new, and the way there
    g.fillStyle = CREAM; g.fillRect(0, bar, w, h - bar);
    const next = newsNext(all, up);
    if (next.length) {
        g.fillStyle = '#A83B27'; g.font = `600 24px ${HEAD}`; g.fillText('Också nytt', 72, bar + 48);
        g.fillStyle = INK; g.font = `600 27px ${BODY}`;
        next.forEach((n, i) => lines(g, n.title, 300, 2).forEach((l, k) => g.fillText(l, 72 + i * 340, bar + 88 + k * 34)));
    }
    if (up.at) {
        g.font = `600 36px ${HEAD}`;
        const label = 'Ta mig dit', bw = g.measureText(label).width + (key ? 134 : 60), x = w - 72 - bw;
        g.fillStyle = '#2E3A5C'; g.beginPath(); g.roundRect(x, bar + 38, bw, 92, 20); g.fill();
        if (key) {
            g.fillStyle = GOLD; g.beginPath(); g.roundRect(x + 30, bar + 56, 56, 56, 12); g.fill();
            g.fillStyle = INK; g.textAlign = 'center'; g.font = `600 34px ${HEAD}`; g.fillText(key, x + 58, bar + 96); g.textAlign = 'left';
        }
        g.fillStyle = '#FFFFFF'; g.font = `600 36px ${HEAD}`; g.fillText(label, x + (key ? 104 : 30), bar + 97);
    }
}

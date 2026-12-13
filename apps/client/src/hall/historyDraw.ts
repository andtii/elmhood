// Drawing Historiken on canvases (History.tsx): a part of the timeline wall, in centimetres (history.ts
// WALL), and the kiosk's screen, in its own units. Drawn only when what it shows changes.
import type { News } from '@elmhood/protocol';
import { block, BODY, CREAM, GOLD, HEAD, INK } from './draw.ts';
import { cardRect, KINDS, kindOf, shortDay, WALL, type Column } from './history.ts';

type G = CanvasRenderingContext2D;
type Pic = (id: string) => HTMLImageElement | null;

/** The wall behind the cards, and the line of time through the band at the top. */
const BACK = '#1E2A47', LINE = '#C9A24A';

/** A picture filling a box, cut to its shape. */
function cover(g: G, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), pw = img.naturalWidth * k, ph = img.naturalHeight * k;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.drawImage(img, x + (w - pw) / 2, y + (h - ph) / 2, pw, ph);
    g.restore();
}

/**
 * One part of the wall, `w` x `h` centimetres: the band with the line of time and the days on it, a
 * card per piece (its small picture, its kind, its title, its day). `start`: the column the line
 * starts at on this part (-1: it starts on a later part, so none here); `last`: it ends on this
 * part. `aimed`: the card looked at; `more`: the older pieces left out, said where the line starts.
 */
export function drawWall(g: G, w: number, h: number, cols: Column[], pic: Pic, o: { start: number; last: boolean; aimed: string; more: number }) {
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = BACK; g.fillRect(0, 0, w, h);
    const ly = WALL.head * 0.62;
    if (o.start >= 0) {
        const x0 = o.start > 0 || o.more ? cardRect(o.start, 0).x : WALL.margin, x1 = o.last ? w - WALL.margin : w;
        g.fillStyle = LINE;
        g.fillRect(x0, ly - 0.6, x1 - x0, 1.2);
        if (o.last) { g.beginPath(); g.moveTo(w - WALL.margin + 3, ly); g.lineTo(w - WALL.margin - 2, ly - 3); g.lineTo(w - WALL.margin - 2, ly + 3); g.fill(); }
    }
    cols.forEach((c, i) => {
        const r = cardRect(i, 0);
        if (c.head) {
            g.fillStyle = GOLD; g.beginPath(); g.arc(r.x + 3, ly, 2.6, 0, 7); g.fill();
            g.fillStyle = BACK; g.beginPath(); g.arc(r.x + 3, ly, 1.1, 0, 7); g.fill();
            g.fillStyle = CREAM; g.font = `600 7px ${HEAD}`; g.fillText(c.head, r.x + 8, ly - 3.2);
        }
        c.items.forEach((n, k) => card(g, n, cardRect(i, k), pic(n.id), o.aimed === n.id));
    });
    if (o.start >= 0 && o.more > 0) {
        g.fillStyle = '#AEB8CF'; g.font = `600 4.4px ${BODY}`;
        g.fillText(`${o.more} äldre finns i kiosken`, cardRect(o.start, 0).x, h - 4);
    }
    if (o.start < 0 && o.last) {
        // nothing at all yet
        g.fillStyle = '#AEB8CF'; g.font = `600 8px ${HEAD}`; g.fillText('Historiken laddas…', WALL.margin, h / 2);
    }
}

function card(g: G, n: News, r: { x: number; y: number; w: number; h: number }, img: HTMLImageElement | null, aimed: boolean) {
    const kind = KINDS[kindOf(n)], ph = (r.w * 9) / 16;
    if (aimed) { g.fillStyle = GOLD; g.beginPath(); g.roundRect(r.x - 1.4, r.y - 1.4, r.w + 2.8, r.h + 2.8, 2.6); g.fill(); }
    g.fillStyle = '#FBF8F2'; g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 1.6); g.fill();
    if (img) cover(g, img, r.x + 1, r.y + 1, r.w - 2, ph - 1);
    else { g.fillStyle = kind.colour; g.fillRect(r.x + 1, r.y + 1, r.w - 2, ph - 1); }
    // the kind, on the picture's corner
    g.font = `600 3.2px ${HEAD}`;
    const kw = g.measureText(kind.label).width + 3.2;
    g.fillStyle = kind.colour; g.beginPath(); g.roundRect(r.x + 2, r.y + 2, kw, 5, 1); g.fill();
    g.fillStyle = '#FFFFFF'; g.fillText(kind.label, r.x + 3.6, r.y + 5.6);
    g.fillStyle = INK;
    block(g, n.title, r.x + 2.4, r.y + ph + 1.4, r.w - 4.8, r.h - ph - 7.4, [4.6, 4, 3.5], HEAD, 1.08);
    g.fillStyle = '#6A7187'; g.font = `600 3px ${BODY}`;
    g.fillText(shortDay(n.date), r.x + 2.4, r.y + r.h - 2);
    if (n.at) { g.textAlign = 'right'; g.fillStyle = kind.colour; g.fillText('Ta mig dit ›', r.x + r.w - 2.4, r.y + r.h - 2); g.textAlign = 'left'; }
}

/** The kiosk's screen, in these units. */
export const KIOSK_UNITS = { w: 1000, h: 640 };

/** The kiosk's screen: the piece `up` with its picture, how many there are, and how to browse. */
export function drawKiosk(g: G, up: News | null, count: number, since: string, img: HTMLImageElement | null, key: string) {
    const { w, h } = KIOSK_UNITS;
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = INK; g.fillRect(0, 0, w, h);
    g.fillStyle = CREAM; g.font = `600 64px ${HEAD}`; g.fillText('Historiken', 48, 92);
    g.fillStyle = '#AEB8CF'; g.font = `600 26px ${BODY}`;
    g.fillText(count ? `${count} nyheter${since ? ` sedan ${since}` : ''}` : 'Allt som har byggts i Elmhood', 48, 132);
    if (up) {
        const px = 48, py = 162, pw = 470, ph = (pw * 9) / 16;
        if (img) cover(g, img, px, py, pw, ph);
        else { g.fillStyle = KINDS[kindOf(up)].colour; g.fillRect(px, py, pw, ph); }
        const kind = KINDS[kindOf(up)];
        g.font = `600 24px ${HEAD}`;
        const kw = g.measureText(kind.label).width + 28;
        g.fillStyle = kind.colour; g.beginPath(); g.roundRect(548, 162, kw, 40, 10); g.fill();
        g.fillStyle = '#FFFFFF'; g.fillText(kind.label, 562, 190);
        g.fillStyle = '#C9D6EA'; g.font = `600 24px ${BODY}`; g.fillText(shortDay(up.date), 548 + kw + 16, 190);
        g.fillStyle = CREAM;
        const y = block(g, up.title, 548, 222, 404, 140, [44, 38, 32], HEAD, 1.05);
        g.fillStyle = '#E4E9F2';
        block(g, up.text, 548, y + 10, 404, 440 - y, [24, 21], BODY, 1.3);
    }
    // the way in
    g.fillStyle = '#2E3A5C'; g.beginPath(); g.roundRect(48, h - 116, w - 96, 76, 18); g.fill();
    g.font = `600 32px ${HEAD}`;
    const label = key ? 'bläddra, sök och åk dit' : 'Tryck här för att bläddra', lw = g.measureText(label).width;
    let x = (w - lw - (key ? 74 : 0)) / 2;
    if (key) {
        g.fillStyle = GOLD; g.beginPath(); g.roundRect(x, h - 102, 50, 50, 10); g.fill();
        g.fillStyle = INK; g.textAlign = 'center'; g.fillText(key, x + 25, h - 66); g.textAlign = 'left';
        x += 74;
    }
    g.fillStyle = '#FFFFFF'; g.fillText(label, x, h - 66);
}

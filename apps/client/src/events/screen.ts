// What the billboard's LED screen shows: one slide at a time on a 2D canvas (SCREEN_PX), redrawn
// only when the slide changes (Billboard.tsx), never per frame. Big type for reading across the
// square; a dot pattern over everything so it reads as an LED wall.
import type { TownEvent } from '@elmhood/protocol';
import { SCREEN_PX } from './place.ts';
import { clock, dayLabel, parts, shortDay, shortMonth, styleOf, timeLabel, type Slide } from './format.ts';

const NAVY = '#0d1630', INK = '#f6efe4', GOLD = '#f2c14e', SOFT = '#aab4d4';
const FONT = 'Fredoka, Nunito, system-ui, sans-serif';

let dots: HTMLCanvasElement | null = null;
/** The LED pattern: dark gaps between round pixels, drawn once and laid over every slide. */
function ledPattern(): HTMLCanvasElement {
    if (dots) return dots;
    const c = document.createElement('canvas');
    c.width = SCREEN_PX.w; c.height = SCREEN_PX.h;
    const g = c.getContext('2d')!;
    const tile = document.createElement('canvas');
    tile.width = 4; tile.height = 4;
    const t = tile.getContext('2d')!;
    t.fillStyle = 'rgba(0,0,0,0.42)'; t.fillRect(0, 0, 4, 4);
    t.clearRect(0, 0, 3, 3);
    t.fillStyle = 'rgba(0,0,0,0.16)'; t.fillRect(0, 0, 1, 1); t.fillRect(2, 0, 1, 1); t.fillRect(0, 2, 1, 1); t.fillRect(2, 2, 1, 1);
    g.fillStyle = g.createPattern(tile, 'repeat')!;
    g.fillRect(0, 0, c.width, c.height);
    dots = c;
    return c;
}

/** Text cut to `max` px wide with "…", on one line. */
function fit(g: CanvasRenderingContext2D, s: string, max: number): string {
    if (g.measureText(s).width <= max) return s;
    let lo = 0, hi = s.length;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (g.measureText(s.slice(0, mid) + '…').width <= max) lo = mid; else hi = mid - 1; }
    return s.slice(0, lo).trimEnd() + '…';
}

/** Up to `lines` lines of `s` in `max` px, the last one cut with "…". */
function wrap(g: CanvasRenderingContext2D, s: string, max: number, lines: number): string[] {
    const out: string[] = [];
    let line = '';
    const words = s.split(' ');
    for (let i = 0; i < words.length; i++) {
        const next = line ? `${line} ${words[i]}` : words[i];
        if (g.measureText(next).width <= max || !line) { line = next; continue; }
        if (out.length === lines - 1) { out.push(fit(g, `${line} ${words.slice(i).join(' ')}`, max)); return out; }
        out.push(line);
        line = words[i];
    }
    if (line) out.push(out.length === lines - 1 ? fit(g, line, max) : line);
    return out.slice(0, lines);
}

function header(g: CanvasRenderingContext2D, now: number, sample: boolean, from: string) {
    const W = SCREEN_PX.w;
    g.fillStyle = '#182448'; g.fillRect(0, 0, W, 74);
    g.fillStyle = GOLD; g.font = `600 38px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillText('På gång i Älmhult', 30, 39);
    g.textAlign = 'right'; g.fillStyle = INK; g.font = `500 36px ${FONT}`;
    g.fillText(`${shortDay(now)} ${parts(now).d} ${shortMonth(now)}  ${clock(now)}`, W - 30, 39);
    g.textAlign = 'left';
    // the source along the bottom edge
    g.fillStyle = '#182448'; g.fillRect(0, SCREEN_PX.h - 46, W, 46);
    g.font = `500 24px ${FONT}`; g.fillStyle = sample ? GOLD : SOFT;
    g.fillText(sample ? 'EXEMPEL · inte riktiga evenemang' : `Källa: ${from}`, 30, SCREEN_PX.h - 23);
    g.textAlign = 'right'; g.fillStyle = SOFT;
    g.fillText('Gå fram till skärmen för alla evenemang', W - 30, SCREEN_PX.h - 23);
    g.textAlign = 'left';
}

/** A date tile: weekday, day of month and month, in the category's colour. */
function dateTile(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, e: TownEvent, now: number) {
    const s = styleOf(e);
    g.fillStyle = s.colour;
    g.beginPath(); g.roundRect(x, y, w, h, 22); g.fill();
    const p = parts(Math.max(e.start, now));
    g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = `600 ${Math.round(h * 0.17)}px ${FONT}`;
    g.fillText(shortDay(Math.max(e.start, now)).toUpperCase(), x + w / 2, y + h * 0.2);
    g.font = `700 ${Math.round(h * 0.42)}px ${FONT}`;
    g.fillText(String(p.d), x + w / 2, y + h * 0.54);
    g.font = `600 ${Math.round(h * 0.17)}px ${FONT}`;
    g.fillText(shortMonth(Math.max(e.start, now)).toUpperCase(), x + w / 2, y + h * 0.85);
    g.textAlign = 'left';
}

/** `pic` cover-fitted into a rounded box. */
function picture(g: CanvasRenderingContext2D, pic: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number) {
    const k = Math.max(w / pic.width, h / pic.height), sw = w / k, sh = h / k;
    g.save();
    g.beginPath(); g.roundRect(x, y, w, h, 22); g.clip();
    g.drawImage(pic, (pic.width - sw) / 2, (pic.height - sh) / 2, sw, sh, x, y, w, h);
    g.restore();
}

/** An event's picture, loaded (or null): drawn when there is one. */
export type PictureOf = (e: TownEvent) => (CanvasImageSource & { width: number; height: number }) | null;

function eventSlide(g: CanvasRenderingContext2D, e: TownEvent, now: number, pictureOf: PictureOf) {
    const W = SCREEN_PX.w, top = 100;
    const pic = pictureOf(e);
    // with a picture: the picture on the left (16:10), a small date tile on its corner
    if (pic) {
        picture(g, pic, 34, top + 6, 400, 250);
        dateTile(g, 46, top + 6 + 250 - 130, 106, 118, e, now);
    } else dateTile(g, 34, top + 6, 230, 260, e, now);
    const x = pic ? 466 : 300, max = W - x - 34;
    const s = styleOf(e);
    g.fillStyle = s.colour; g.font = `600 30px ${FONT}`;
    g.fillText(fit(g, `${s.icon}  ${(e.categories[0] ?? 'Evenemang').toUpperCase()}`, max), x, top + 24);
    g.fillStyle = INK; g.font = `600 64px ${FONT}`;
    const lines = wrap(g, e.title, max, 2);
    lines.forEach((l, i) => g.fillText(l, x, top + 92 + i * 70));
    const y = top + 92 + lines.length * 70 + 8;
    g.fillStyle = GOLD; g.font = `600 44px ${FONT}`;
    g.fillText(fit(g, `${dayLabel(Math.max(e.start, now), now)} ${timeLabel(e)}`, max), x, y);
    if (e.place) {
        g.fillStyle = SOFT; g.font = `500 40px ${FONT}`;
        g.fillText(fit(g, `📍 ${e.place}`, max), x, y + 56);
    }
}

function listSlide(g: CanvasRenderingContext2D, list: TownEvent[], now: number) {
    const W = SCREEN_PX.w;
    g.fillStyle = GOLD; g.font = `600 34px ${FONT}`;
    g.fillText('Snart', 34, 114);
    list.slice(0, 4).forEach((e, i) => {
        const y = 150 + i * 92;
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.beginPath(); g.roundRect(28, y, W - 56, 80, 16); g.fill();
        g.fillStyle = styleOf(e).colour;
        g.beginPath(); g.roundRect(28, y, 14, 80, 7); g.fill();
        g.fillStyle = GOLD; g.font = `600 32px ${FONT}`;
        g.fillText(fit(g, `${dayLabel(Math.max(e.start, now), now)} ${e.allDay ? '' : clock(e.start)}`, 250), 60, y + 41);
        g.fillStyle = INK; g.font = `600 38px ${FONT}`;
        g.fillText(fit(g, e.title, W - 56 - 320), 320, y + 41);
    });
}

/** Draw `slide` (or a quiet "nothing planned") on the screen's canvas. */
export function drawSlide(g: CanvasRenderingContext2D, slide: Slide, now: number, sample: boolean, from: string, index: number, count: number, pictureOf: PictureOf = () => null) {
    const W = SCREEN_PX.w, H = SCREEN_PX.h;
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, NAVY); bg.addColorStop(1, '#1b2a57');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.textBaseline = 'middle';
    header(g, now, sample, from);
    if (slide.kind === 'event') eventSlide(g, slide.e, now, pictureOf);
    else if (slide.kind === 'list') listSlide(g, slide.events, now);
    else {
        g.fillStyle = INK; g.font = `600 56px ${FONT}`; g.textAlign = 'center';
        g.fillText('Inga evenemang just nu', W / 2, H / 2 - 20);
        g.fillStyle = SOFT; g.font = `500 34px ${FONT}`;
        g.fillText('Titta in igen snart!', W / 2, H / 2 + 40);
        g.textAlign = 'left';
    }
    // where in the loop we are
    if (count > 1) {
        const dw = 18, gap = 10, x0 = W / 2 - (count * (dw + gap) - gap) / 2;
        for (let i = 0; i < count; i++) {
            g.fillStyle = i === index ? GOLD : 'rgba(255,255,255,0.22)';
            g.beginPath(); g.roundRect(x0 + i * (dw + gap), H - 66, dw, 8, 4); g.fill();
        }
    }
    g.drawImage(ledPattern(), 0, 0);
}

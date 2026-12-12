// What the boards in Idéverkstan show and where on them (pure, tested): the cards on Planeras, the
// rows on Byggs nu, which piece of news is up, and how far a note's wish has come. Drawn by draw.ts.
import { activeWork, type News, type Work, type WishBoard } from '@elmhood/protocol';

/** Planeras in its own units (draw.ts draws in them): as the design canvas. */
export const PLANNED = { w: 1600, h: 1000, left: 66, right: 1534, top: 184, bottom: 942 } as const;
/** At most this many cards; the rest are counted below the title. */
export const CARDS_MOST = 20;

export type Rect = { x: number; y: number; w: number; h: number };

/** Where `n` cards go: six large ones, then more and smaller. */
export function cardRects(n: number): Rect[] {
    const m = Math.min(n, CARDS_MOST);
    const [cols, rows] = m <= 6 ? [3, 2] : m <= 12 ? [4, 3] : [5, 4];
    const gap = cols === 3 ? 30 : 22;
    const w = (PLANNED.right - PLANNED.left - gap * (cols - 1)) / cols, h = (PLANNED.bottom - PLANNED.top - gap * (rows - 1)) / rows;
    return Array.from({ length: m }, (_, i) => ({ x: PLANNED.left + (i % cols) * (w + gap), y: PLANNED.top + Math.floor(i / cols) * (h + gap), w, h }));
}

/** The card at (u, v) of the board (0..1, v up), or -1. */
export function cardAt(n: number, u: number, v: number): number {
    const x = u * PLANNED.w, y = (1 - v) * PLANNED.h;
    return cardRects(n).findIndex((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
}

/** Which of `n` things is up at `now` when each stays for `every` ms: the same for everyone. */
export const turnAt = (n: number, now: number, every: number) => (n > 0 ? Math.floor(now / every) % n : 0);

/** The news the screen goes through: the newest few. */
export const NEWS_MOST = 6, NEWS_EVERY = 12_000;
export const newsUp = (news: News[], now: number): News | null => news[turnAt(Math.min(news.length, NEWS_MOST), now, NEWS_EVERY)] ?? null;
/** The next ones after `up`, for "Också nytt". */
export function newsNext(news: News[], up: News, most = 3): News[] {
    const l = news.slice(0, NEWS_MOST), i = l.indexOf(up);
    return l.map((_, k) => l[(i + 1 + k) % l.length]!).slice(0, Math.min(most, l.length - 1));
}

export type Row = { number: string; title: string; desk: string; testing: boolean };
export const ROWS = 2, ROWS_EVERY = 8_000;

/** The rows up at `now`: two at a time, each with the desk it is called to (its place in the list). */
export function rowsUp(b: WishBoard, now: number): Row[] {
    const all = activeWork(b, now);
    const page = turnAt(Math.ceil(all.length / ROWS), now, ROWS_EVERY);
    return all.slice(page * ROWS, page * ROWS + ROWS).map((w: Work, i) => ({ number: w.n ? String(w.n) : 'NY', title: w.title, desk: String(page * ROWS + i + 1), testing: w.state === 'testing' }));
}

export const STAGES = ['Idéväggen', 'Planeras', 'Byggs nu', 'Nytt'] as const;
export type Ticket = { n: number; stage: 0 | 1 | 2 | 3; what: string };

/** A note's ticket: its number and how far it has come; a note with several wishes counts as its furthest. Null: no number yet. */
export function ticketOf(note: string, b: WishBoard, news: News[], now: number): Ticket | null {
    const n = b.notes[note];
    if (!n) return null;
    // the wish itself, and those planned out of it
    const parts = new Set([n, ...b.planned.filter((w) => w.of === n).map((w) => w.n)]);
    const is = news.find((x) => x.wish !== undefined && parts.has(x.wish));
    if (is) return { n, stage: 3, what: is.title };
    const work = activeWork(b, now).find((w) => w.n !== undefined && parts.has(w.n));
    if (work) return { n, stage: 2, what: work.state === 'testing' ? 'Testas' : '' };
    return { n, stage: b.planned.some((w) => parts.has(w.n)) ? 1 : 0, what: '' };
}

/** "9 december" in Älmhult. */
export const dayText = (ms: number) => new Date(ms).toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', timeZone: 'Europe/Stockholm' });

/** A 5 x 7 dot display's characters, a row per string. */
const DOTS: Record<string, string> = {
    0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00110 01000 10000 11111',
    3: '01110 10001 00001 00110 00001 10001 01110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
    6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110',
    9: '01110 10001 10001 01111 00001 00010 01100', N: '10001 11001 10101 10101 10011 10001 10001', Y: '10001 10001 01010 00100 00100 00100 00100',
    ':': '00000 00100 00100 00000 00100 00100 00000', '-': '00000 00000 00000 11111 00000 00000 00000', ' ': '00000 00000 00000 00000 00000 00000 00000',
};

/** The lit dots of `text` on a dot display: [column, row], each character six columns apart. */
export function dotText(text: string): [number, number][] {
    return [...text].flatMap((c, i) => (DOTS[c] ?? DOTS['-']!).split(' ').flatMap((row, y) => [...row].flatMap((d, x): [number, number][] => (d === '1' ? [[i * 6 + x, y]] : []))));
}

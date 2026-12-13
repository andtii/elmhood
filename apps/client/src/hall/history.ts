// Historiken in kommunhuset (AGENTS.md section 41): every piece of news there has been, the news
// told when it went live and the history told afterwards (`history` in its file). What it holds,
// sorted and grouped by day or month, by kind and by words; where the cards hang on the timeline
// wall; when the kiosk is in reach. Pure, tested; drawn by historyDraw.ts and History.tsx, browsed
// in HistoryView.tsx.
import type { News, NewsKind } from '@elmhood/protocol';

/** What each kind is called on the chips and the cards, and its colour. */
export const KINDS: Record<NewsKind, { label: string; colour: string }> = {
    game: { label: 'Spel', colour: '#C9503A' },
    place: { label: 'Platser', colour: '#3C7A5A' },
    vehicle: { label: 'Fordon', colour: '#2F6FB0' },
    sound: { label: 'Ljud och radio', colour: '#8A4FB5' },
    voice: { label: 'Röst och vänner', colour: '#D07A1E' },
    life: { label: 'Folk och djur', colour: '#6E8B2E' },
    sky: { label: 'Väder och ljus', colour: '#2C8C99' },
    play: { label: 'Att spela', colour: '#5C6478' },
};
export const KIND_ORDER = Object.keys(KINDS) as NewsKind[];
/** A piece that doesn't say: it is about playing. */
export const kindOf = (n: News): NewsKind => n.kind ?? 'play';

const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
const ymd = (d: string) => d.split('-').map(Number) as [number, number, number];
/** "8 december" */
export const dayLabel = (d: string) => { const [, m, day] = ymd(d); return `${day} ${MONTHS[m - 1]}`; };
/** "december 2026" */
export const monthLabel = (d: string) => { const [y, m] = ymd(d); return `${MONTHS[m - 1]} ${y}`; };
/** "8 dec" */
export const shortDay = (d: string) => { const [, m, day] = ymd(d); return `${day} ${MONTHS[m - 1]!.slice(0, 3)}`; };

export type Period = 'day' | 'month';
/** Days while the history spans a month or less, then months. */
export const DAYS_MOST = 31;

/** Newest first; two of a day by name (as sortNews), so every client has the same order. */
export const newestFirst = (l: readonly News[]) => [...l].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));

export function periodOf(list: readonly News[]): Period {
    if (list.length < 2) return 'day';
    const ds = list.map((n) => Date.parse(n.date)).filter(Number.isFinite);
    return (Math.max(...ds) - Math.min(...ds)) / 86_400_000 <= DAYS_MOST ? 'day' : 'month';
}

export type Section = { key: string; label: string; short: string; items: News[] };

/** The sections newest first, each with its pieces newest first. */
export function sections(list: readonly News[], by: Period = periodOf(list)): Section[] {
    const out: Section[] = [];
    for (const n of newestFirst(list)) {
        const key = by === 'day' ? n.date : n.date.slice(0, 7);
        let s = out.at(-1);
        if (!s || s.key !== key) {
            s = { key, label: by === 'day' ? dayLabel(n.date) : monthLabel(n.date), short: by === 'day' ? shortDay(n.date) : monthLabel(n.date).replace(/^(\p{L}{3})\p{L}*/u, '$1'), items: [] };
            out.push(s);
        }
        s.items.push(n);
    }
    return out;
}

/** Text compared without case or accents (but å, ä and ö are letters of their own). */
export function fold(s: string): string {
    return [...s.toLowerCase().normalize('NFC')].map((c) => (c === 'å' || c === 'ä' || c === 'ö' ? c : c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))).join('')
        .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** Whether every word of `q` is in the piece (its title, text, kind or day). */
export function matches(n: News, q: string): boolean {
    const words = fold(q).split(' ').filter(Boolean);
    if (!words.length) return true;
    const hay = ` ${fold(`${n.title} ${n.text} ${KINDS[kindOf(n)].label} ${dayLabel(n.date)} ${monthLabel(n.date)}`)} `;
    return words.every((w) => hay.includes(w));
}

export type Filter = { kind?: NewsKind | ''; q?: string; section?: string };

/** What the kiosk shows: by kind and words; `section` picks one day or month of what is left. */
export function browse(list: readonly News[], f: Filter): { all: Section[]; shown: Section[]; counts: Record<string, number> } {
    const by = periodOf(list);
    const found = list.filter((n) => matches(n, f.q ?? ''));
    const counts: Record<string, number> = { '': found.length };
    for (const n of found) counts[kindOf(n)] = (counts[kindOf(n)] ?? 0) + 1;
    const all = sections(found.filter((n) => !f.kind || kindOf(n) === f.kind), by);
    return { all, shown: f.section ? all.filter((s) => s.key === f.section) : all, counts };
}

// ---- the timeline wall ----------------------------------------------------------------------

/** The wall in its own units, centimetres: a card, the gaps, the band at the top with the days. */
export const WALL = { card: { w: 52, h: 46 }, gap: 6, margin: 12, head: 36 } as const;

/** How many columns and rows of cards a pane `w` x `h` metres holds. */
export function paneGrid(w: number, h: number): { cols: number; rows: number } {
    const { card, gap, margin, head } = WALL;
    return {
        cols: Math.max(0, Math.floor((w * 100 - 2 * margin + gap) / (card.w + gap))),
        rows: Math.max(0, Math.floor((h * 100 - head - margin + gap) / (card.h + gap))),
    };
}

/** A column of cards on the wall; `head` is its section's name on the first of its columns, else ''. */
export type Column = { head: string; key: string; items: News[] };

/**
 * The columns of the panes, in their order along the wall: oldest first, so the wall reads as a
 * timeline left to right, each section starting a column of its own, and the newest at the wall's
 * far end (the panes before the first piece stand empty: empty columns). When they don't all fit,
 * the oldest are left out (the kiosk has them) and `more` says how many pieces.
 */
export function wallColumns(list: readonly News[], panes: readonly { cols: number; rows: number }[]): { panes: Column[][]; more: number } {
    const rows = Math.min(...panes.map((p) => p.rows).filter((r) => r > 0), Infinity);
    if (!panes.length || !Number.isFinite(rows)) return { panes: panes.map(() => []), more: list.length };
    const cols: Column[] = [];
    for (const s of sections(list).reverse()) {
        const items = [...s.items].reverse();
        for (let i = 0; i < items.length; i += rows) cols.push({ head: i ? '' : s.label, key: s.key, items: items.slice(i, i + rows) });
    }
    const room = panes.reduce((t, p) => t + p.cols, 0);
    const kept = cols.slice(Math.max(0, cols.length - room));
    if (kept[0] && !kept[0].head) kept[0] = { ...kept[0], head: sections(list).find((s) => s.key === kept[0]!.key)!.label };
    const more = cols.slice(0, cols.length - kept.length).reduce((t, c) => t + c.items.length, 0);
    const all: Column[] = [...Array.from({ length: room - kept.length }, () => ({ head: '', key: '', items: [] })), ...kept];
    const out: Column[][] = [];
    let at = 0;
    for (const p of panes) { out.push(all.slice(at, at + p.cols)); at += p.cols; }
    return { panes: out, more };
}

/** Where the line of time starts: the first pane with a card, and its first column with one. */
export function wallStart(panes: readonly Column[][]): { pane: number; col: number } {
    for (let p = 0; p < panes.length; p++) {
        const c = panes[p]!.findIndex((x) => x.items.length);
        if (c >= 0) return { pane: p, col: c };
    }
    return { pane: -1, col: 0 };
}

export type Rect = { x: number; y: number; w: number; h: number };
/** Where card `row` of column `col` is on its pane, in its units (y down from the top). */
export const cardRect = (col: number, row: number): Rect => ({
    x: WALL.margin + col * (WALL.card.w + WALL.gap), y: WALL.head + row * (WALL.card.h + WALL.gap), w: WALL.card.w, h: WALL.card.h,
});

/** The piece whose card is at (u, v) of a pane `w` x `h` metres (0..1, v up), or null. */
export function wallCardAt(cols: readonly Column[], w: number, h: number, u: number, v: number): News | null {
    const x = u * w * 100, y = (1 - v) * h * 100;
    for (let c = 0; c < cols.length; c++) {
        for (let r = 0; r < cols[c]!.items.length; r++) {
            const b = cardRect(c, r);
            if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return cols[c]!.items[r]!;
        }
    }
    return null;
}

// ---- the kiosk -----------------------------------------------------------------------------

/** How near one stands to the kiosk to use it (m), and how squarely one faces it (cos). */
export const KIOSK_REACH = 2.6, KIOSK_FACING = 0.35;

/**
 * Whether a player at (x, z) looking along yaw (forward (−sin, −cos)) can use a kiosk whose screen's
 * middle is at (cx, cz) and faces (nx, nz): in front of it, near, and turned towards it.
 */
export function kioskInReach(x: number, z: number, yaw: number, cx: number, cz: number, nx: number, nz: number): boolean {
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz);
    if (d > KIOSK_REACH || dx * nx + dz * nz < 0.2) return false;
    return d < 0.05 || (-Math.sin(yaw) * -dx + -Math.cos(yaw) * -dz) / d > KIOSK_FACING;
}

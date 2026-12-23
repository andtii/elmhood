// What Idéverkstan's boards know (AGENTS.md section 41): where the wishes are (/wishes), the dots on
// the planned ones (/api/dots, accounts only) and the news (in the build). Asked for only near a
// hall that has such boards.
import { signal } from 'sigx';
import { DOTS_PATH, freshNews, NEWS_PATH, NO_WISHES, readBoard, WISHES_PATH, type DotsReply, type News, type WishBoard } from '@elmhood/protocol';
import { poll } from '../net/poll.ts';
import { canSignIn, isAccount } from '../account/store.ts';
import { askToJoin } from '../account/members.ts';

export const wishes = signal({
    board: NO_WISHES as WishBoard,
    dots: { counts: {}, mine: [], can: false } as DotsReply,
    /** the news told when it went live, newest first: Nytt, the town on the table, the notes' tickets */
    news: [] as News[],
    /** and the history told afterwards too: Historiken */
    all: [] as News[],
    /** why the last dot didn't go on, for a moment */
    note: '',
});
/** bumped when any of it changes, so the scene can draw its boards anew without watching signals */
export const wishesRev = { v: 0 };
/** as wishesRev, when the notes' tickets have changed: all that the notes themselves show of it */
export const ticketsRev = { v: 0 };

/** What you look at on them; written by Screens (the scene), read by ScreenHud (the page). */
export const screenUi = signal({
    /** whether it is one of them at all */
    looking: false,
    /** the planned wish whose card you look at, or 0 */
    wish: 0,
    /** the piece of news on the big screen you look at, or '' */
    news: '',
});

const changed = <T>(was: T, is: T) => JSON.stringify(was) !== JSON.stringify(is);

async function refresh(): Promise<void> {
    const get = async (url: string) => { try { const r = await fetch(url, { cache: 'no-store', credentials: 'same-origin' }); return r.ok ? await r.json() as unknown : null; } catch { return null; } };
    const [b, d] = await Promise.all([get(WISHES_PATH), get(DOTS_PATH)]);
    const board = readBoard(b);
    if (board && changed(wishes.board, board)) { if (changed(wishes.board.notes, board.notes)) ticketsRev.v++; wishes.board = board; wishesRev.v++; }
    takeDots(d);
}

function takeDots(d: unknown) {
    const r = d as Partial<DotsReply> | null;
    // no accounts on this server: no dots to see
    if (!r || typeof r.counts !== 'object' || !Array.isArray(r.mine)) return;
    const dots = { counts: r.counts!, mine: r.mine, can: !!r.can };
    if (changed(wishes.dots, dots)) { wishes.dots = dots; wishesRev.v++; }
}

let newsAsked = false;
/** The news, once (it is in the build, so it changes only with a new page). */
export async function loadNews() {
    if (newsAsked) return;
    newsAsked = true;
    try {
        const r = await fetch(`${NEWS_PATH}/news.json`);
        const l = r.ok ? await r.json() as News[] : [];
        if (Array.isArray(l) && l.length) { wishes.news = freshNews(l); wishes.all = l; wishesRev.v++; }
    } catch { newsAsked = false; }
}

/** Starts asking while `near()`; returns a stop function. */
export function watchWishes(near: () => boolean): () => void {
    return poll(async () => { void loadNews(); await refresh(); }, () => (near() ? 30_000 : Infinity)).stop;
}

let noteTimer = 0;
function say(text: string) {
    wishes.note = text;
    clearTimeout(noteTimer);
    noteTimer = window.setTimeout(() => { wishes.note = ''; }, 5000);
}

/** Puts your dot on a wish, or takes it off. It shows at once, and goes back if the server says no. */
export async function toggleDot(wish: number): Promise<void> {
    const was = wishes.dots;
    if (!was.can) { if (canSignIn() && !isAccount()) askToJoin('dots'); else say('Skapa ett konto i menyn så kan du sätta prickar.'); return; }
    const on = !was.mine.includes(wish), n = (was.counts[wish] ?? 0) + (on ? 1 : -1);
    wishes.dots = { ...was, counts: { ...was.counts, [wish]: Math.max(0, n) }, mine: on ? [...was.mine, wish] : was.mine.filter((x) => x !== wish) };
    wishesRev.v++;
    const back = (why: string) => { wishes.dots = was; wishesRev.v++; say(why); };
    try {
        const r = await fetch(DOTS_PATH, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ wish, on }) });
        const j = await r.json() as DotsReply & { error?: string };
        if (r.ok) takeDots(j); else back(j.error ?? 'Det gick inte.');
    } catch { back('Ingen kontakt med servern.'); }
}

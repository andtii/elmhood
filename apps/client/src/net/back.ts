// Playing goes on after the page started over. A phone short of memory throws a page away and loads it
// again; a player may reload it too. While somebody plays, this device keeps a line that says so
// (`elmhood:playing`, every BEAT ms), and the next page reads it: was the game cut off just now, and does
// this page go straight back in (title/Gate.tsx) instead of to the title? mobile/Trouble.tsx says so when it was the
// browser that threw the page away. The rules are pure (cameBack), tested.
import { loadJson, save, saveJson, tabMark } from '../storage.ts';

const KEY = 'elmhood:playing';

/** What a page that plays writes down. */
export type Playing = {
    /** when it went into town, and when it last wrote (ms since 1970) */
    from: number; at: number;
    /** the tab it is in */
    tab: string;
    /** the page was closed or left as pages are (a page thrown away never says so) */
    closed: boolean;
    /** it was behind another page or app then */
    hidden: boolean;
    /** how many times in a row it has come back and died young (SHORT) before this */
    quick: number;
    /** what it knew: the errors so far, and a line on what it was doing */
    errors: string[]; doing: string;
};

/** Straight back in within this long after the last line (ms). */
export const BACK_FOR = 30 * 60_000;
/** A page that dies this soon after going in (ms) counts as died young; after TRIES of those in a row, the title. */
export const SHORT = 60_000, TRIES = 2;
/** How often the line is written (ms); another tab whose line is younger than ALIVE (ms) is still playing. */
const BEAT = 5000;
export const ALIVE = 15_000;

export type Back = {
    /** go straight into town */
    in: boolean;
    /** the browser threw the page away while it was played: what it knew */
    died: Playing | null;
    /** carried on in this page's own line */
    quick: number;
};

/** What the line `was` from the page before means for a page loaded at `now` in tab `tab`; `reload`: the browser says this
 *  is a reload. */
export function cameBack(was: Playing | null, now: number, tab: string, reload: boolean): Back {
    const no: Back = { in: false, died: null, quick: 0 };
    if (!was || now < was.at || now - was.at > BACK_FOR) return no;
    // closed, or gone somewhere else: left on purpose, unless it is the same tab loading the page again
    if (was.closed) return reload && was.tab === tab ? { in: true, died: null, quick: 0 } : no;
    // another tab: it may be playing still (one in the background writes seldom, or never)
    if (was.tab !== tab && (was.hidden || now - was.at < ALIVE)) return no;
    const quick = was.at - was.from < SHORT ? was.quick + 1 : 0;
    // thrown away in the background is nothing out of the ordinary
    return { in: quick < TRIES, died: was.hidden ? null : was, quick };
}

const isPlaying = (v: unknown): v is Playing => {
    const p = v as Playing | null;
    return !!p && typeof p.from === 'number' && typeof p.at === 'number' && typeof p.tab === 'string' && Array.isArray(p.errors);
};
const reloadedNow = () => {
    try { return (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload'; } catch { return false; }
};

/** The page before this one, read once as this one starts. */
export const back: Back = (() => {
    const was = loadJson(KEY), b = cameBack(isPlaying(was) ? was : null, Date.now(), tabMark(), reloadedNow());
    // a line of this tab's is used up now; another's is its own
    if (isPlaying(was) && (was.tab === tabMark() || b.in)) save(KEY, null);
    return b;
})();

let line: Playing | null = null;

/** Goes on writing the line from now on. `what`: the errors so far and what the player is doing. */
export function keepPlaying(what: () => { errors: string[]; doing: string }) {
    if (line) return;
    const now = Date.now(), l: Playing = line = { from: now, at: now, tab: tabMark(), closed: false, hidden: document.hidden, quick: back.quick, errors: [], doing: '' };
    const write = (closed = false) => {
        if (line !== l) return;
        Object.assign(l, { at: Date.now(), closed, hidden: document.hidden }, what());
        saveJson(KEY, l);
    };
    // (a page going away says it is hidden after it has said it closes: that doesn't open it again)
    const still = () => { if (!l.closed) write(); };
    write();
    setInterval(still, BEAT);
    addEventListener('pagehide', () => write(true));
    addEventListener('pageshow', () => write());
    document.addEventListener('visibilitychange', still);
}

/** Left for good (signed out, put out): the next page is the title. */
export function stopPlaying() { line = null; save(KEY, null); }

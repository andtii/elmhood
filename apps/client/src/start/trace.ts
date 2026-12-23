// Where the page died, when it dies before one stands in town (#1540: Edge on an Xbox; a phone short of memory): from its
// very first script this device keeps a line with the last step the start came to (`elmhood:start`; the page's own
// <script> in index.html writes the first), taken away once one stands in town, the title has stood a while, or the
// page is left as pages are. A line still there when a page starts is a page that was thrown away: this one gets the
// lightest picture (device.ts), says so (mobile/Trouble.tsx), and after TRIES in a row nothing is started but a plain
// page that says what happened (start/Stopped.tsx), so no page dies again and again. The rule is pure (diedBefore),
// tested. What dies once one stands in town is net/back.ts's.
import { ALIVE, back, BACK_FOR } from '../net/back.ts';
import { keepHere, loadJson, save, saveJson, seeHere, tabMark } from '../storage.ts';

const KEY = 'elmhood:start', LIGHTEST = 'elmhood:lightest';
/** This many pages in a row that died before one stood in town: the plain page. */
export const TRIES = 2;
/** A title screen that has stood this long (ms) is no start under way. */
const RESTS = 60_000;
/** How often the line says that the page lives (ms). */
const BEAT = 5000;

export type Start = {
    /** when the page was opened, and when it last wrote (ms since 1970) */
    from: number; at: number;
    /** the tab it is in ('': its own scripts hadn't run yet) */
    tab: string;
    /** the last step it came to, in words */
    step: string;
    /** it was behind another page or app then */
    hidden: boolean;
    /** how many pages in a row had died before it */
    tries: number;
};
export type Before = { died: Start | null; tries: number };

/** What the line `was` means for a page opened at `now` in tab `tab`. */
export function diedBefore(was: Start | null, now: number, tab: string): Before {
    const no: Before = { died: null, tries: 0 };
    if (!was || now < was.at || now - was.at > BACK_FOR) return no;
    // another tab that is starting right now
    if (was.tab !== tab && now - was.at < ALIVE) return no;
    // thrown away behind something else is nothing out of the ordinary
    return was.hidden ? no : { died: was, tries: was.tries + 1 };
}

const isStart = (v: unknown): v is Start => {
    const s = v as Start | null;
    return !!s && typeof s.from === 'number' && typeof s.at === 'number' && typeof s.tab === 'string' && typeof s.step === 'string' && typeof s.tries === 'number';
};
/** (a worker, or a tool in Node with a document of its own making, may read device.ts too: neither starts anything) */
const page = typeof document !== 'undefined' && typeof window !== 'undefined' && typeof addEventListener === 'function';

/** The page before this one, read once as this one starts. */
export const before: Before = (() => {
    // the line is this page's own when there was none before it (index.html)
    const was = !page || (window as { __elmhoodStart?: string }).__elmhoodStart === 'own' ? null : loadJson(KEY);
    return diedBefore(isStart(was) ? was : null, Date.now(), page ? tabMark() : '');
})();

/** The lightest picture there is: a page was thrown away before this one, or before another one in this tab. */
export const lightest = page && (!!before.died || !!back.died || seeHere(LIGHTEST) === '1');
if (lightest) keepHere(LIGHTEST, '1');
/** The next page gets the picture the device gets else. */
export const usualPicture = () => keepHere(LIGHTEST, '');

let line: Start | null = null, rest = 0, beat: ReturnType<typeof setInterval> | undefined;
const write = () => {
    // (a test whose page has been taken from under it: there is nothing more to write)
    if (typeof document === 'undefined') { clearInterval(beat); return; }
    if (line) saveJson(KEY, Object.assign(line, { at: Date.now(), hidden: document.hidden }));
};
/** One stands in town, or nothing is starting: a page thrown away from here on didn't die starting. */
export function started(): void { line = null; clearInterval(beat); beat = undefined; save(KEY, null); }

/** The start has come to `step`. */
export function stepped(step: string, rests = false): void {
    if (!page) return;
    line ??= { from: Math.round(performance.timeOrigin), at: 0, tab: tabMark(), step, hidden: false, tries: before.tries };
    line.step = step;
    write();
    beat ??= setInterval(write, BEAT);
    clearTimeout(rest);
    if (rests) rest = window.setTimeout(started, RESTS);
}

if (page) {
    stepped('sidans skript');
    addEventListener('pagehide', started);
    document.addEventListener('visibilitychange', write);
}

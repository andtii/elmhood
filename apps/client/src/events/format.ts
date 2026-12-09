// Dates, groups and colours for the billboard and the events view (pure, tested in format.test.ts).
// Swedish words, Swedish local time (Europe/Stockholm) whatever the player's own time zone is.
import { toSwedish, type TownEvent } from '@elmhood/protocol';

const DAY = 86400000;
const DAYS = ['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag'];
const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];

/** The Swedish calendar day of a moment (days since 1970-01-01). */
export const localDay = (ms: number) => Math.floor(toSwedish(ms) / DAY);

/** Weekday (0 = Sunday), day of month and month (0..11) of a moment in Sweden. */
export function parts(ms: number): { wd: number; d: number; m: number; hh: number; mm: number } {
    const t = new Date(toSwedish(ms));
    return { wd: t.getUTCDay(), d: t.getUTCDate(), m: t.getUTCMonth(), hh: t.getUTCHours(), mm: t.getUTCMinutes() };
}

const two = (n: number) => (n < 10 ? `0${n}` : `${n}`);
/** "19:00" */
export function clock(ms: number): string { const p = parts(ms); return `${two(p.hh)}:${two(p.mm)}`; }
/** "ons" */
export const shortDay = (ms: number) => DAYS[parts(ms).wd].slice(0, 3);
/** "dec" */
export const shortMonth = (ms: number) => MONTHS[parts(ms).m].slice(0, 3);
/** "onsdag 9 december" */
export function longDate(ms: number): string { const p = parts(ms); return `${DAYS[p.wd]} ${p.d} ${MONTHS[p.m]}`; }

/** "Idag", "Imorgon", "Lördag" (within the week ahead) or "Lör 19 dec". */
export function dayLabel(ms: number, now: number): string {
    const dd = localDay(ms) - localDay(now);
    if (dd === 0) return 'Idag';
    if (dd === 1) return 'Imorgon';
    const p = parts(ms);
    const name = DAYS[p.wd];
    if (dd > 1 && dd < 7) return name[0].toUpperCase() + name.slice(1);
    return `${name[0].toUpperCase()}${name.slice(1, 3)} ${p.d} ${MONTHS[p.m].slice(0, 3)}`;
}

/** "19:00–21:00", "19:00", or "Hela dagen". */
export function timeLabel(e: TownEvent): string {
    if (e.allDay) return 'Hela dagen';
    if (e.end > e.start && localDay(e.end - 1) === localDay(e.start)) return `${clock(e.start)}–${clock(e.end)}`;
    return clock(e.start);
}

/** On right now (started, not over). */
export const isOn = (e: TownEvent, now: number) => e.start <= now && now < (e.end > e.start ? e.end : e.start + 2 * 3600000);

export type When = 'today' | 'week' | 'later';
export const WHEN_LABEL: Record<When, string> = { today: 'Idag', week: 'I veckan', later: 'Längre fram' };

/** Today, the rest of this week (to Sunday), or later. */
export function whenOf(e: TownEvent, now: number): When {
    const d0 = localDay(now), d = localDay(Math.max(e.start, now));
    if (d <= d0) return 'today';
    const wd = (parts(now).wd + 6) % 7;            // 0 = Monday
    return d - d0 <= 6 - wd ? 'week' : 'later';
}

/** The events by when, each group sorted by start, empty groups left out. */
export function groups(events: TownEvent[], now: number): { when: When; events: TownEvent[] }[] {
    const out: { when: When; events: TownEvent[] }[] = [];
    for (const when of ['today', 'week', 'later'] as When[]) {
        const list = events.filter((e) => whenOf(e, now) === when);
        if (list.length) out.push({ when, events: list });
    }
    return out;
}

/** The events by Swedish calendar day (for the timeline), in order. */
export function byDay(events: TownEvent[], now: number): { day: number; label: string; events: TownEvent[] }[] {
    const out: { day: number; label: string; events: TownEvent[] }[] = [];
    for (const e of events) {
        const d = localDay(Math.max(e.start, now));
        let g = out[out.length - 1];
        if (!g || g.day !== d) { g = { day: d, label: dayLabel(Math.max(e.start, now), now), events: [] }; out.push(g); }
        g.events.push(e);
    }
    return out;
}

/** A colour and a symbol for a category, by keywords in its name ("Musik och konserter"). */
export type Style = { colour: string; icon: string; key: string };
const STYLES: [RegExp, Style][] = [
    [/jul|advent|lucia|påsk|midsommar|högtid|valborg|nationaldag/i, { colour: '#3E9B62', icon: '🎄', key: 'jul' }],
    [/film|bio/i, { colour: '#8C6BD8', icon: '🎬', key: 'film' }],
    [/musik|konsert|kör/i, { colour: '#C9503A', icon: '🎵', key: 'musik' }],
    [/humor|standup|stand up|teater|scen|dans|show/i, { colour: '#D9659B', icon: '🎭', key: 'scen' }],
    [/barn|familj|ungdom|lov/i, { colour: '#E8A92C', icon: '🧸', key: 'barn' }],
    [/marknad|loppis|handel|mat|dryck/i, { colour: '#E07A2F', icon: '🧺', key: 'marknad' }],
    [/sport|idrott|motion|hälsa|natur|friluft|vandring/i, { colour: '#4C9F5A', icon: '🌲', key: 'natur' }],
    [/föreläs|samtal|guid|kurs|utställ|konst|kultur|museum|bibliotek/i, { colour: '#4A8BC8', icon: '💬', key: 'kultur' }],
];
const OTHER: Style = { colour: '#7F8CB0', icon: '✨', key: 'ovrigt' };

/** The style of one category name. */
export function styleOfCategory(c: string): Style {
    for (const [re, s] of STYLES) if (re.test(c)) return s;
    return OTHER;
}

export function styleOf(e: TownEvent): Style {
    for (const c of e.categories) for (const [re, s] of STYLES) if (re.test(c)) return s;
    for (const [re, s] of STYLES) if (re.test(e.title)) return s;
    return OTHER;
}

/** The categories in the list, by how many events have them (for the filter chips), at most `max`. */
export function topCategories(events: TownEvent[], max = 6): string[] {
    const n = new Map<string, number>();
    for (const e of events) for (const c of e.categories) n.set(c, (n.get(c) ?? 0) + 1);
    return [...n].toSorted((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, max).map(([c]) => c);
}

/**
 * Where the list stands, in words for the screen and the view. Only `live` shows the calendar's
 * events; `sample` (the tests' made-up events) says so; when the calendar can't be reached (`down`,
 * or our server didn't answer: `offline`) the billboard says that plainly, with no events.
 */
export type Status = {
    kind: 'live' | 'sample' | 'down' | 'loading';
    /** the view's line under its title */
    line: string;
    /** the screen's bottom edge */
    foot: string;
    /** the screen's and the view's text when there are no events */
    empty: string;
    emptySub: string;
};
export function statusOf(source: string, from: string): Status {
    if (source === 'live') return { kind: 'live', line: `Från ${from}s evenemangskalender`, foot: `Källa: ${from}`, empty: 'Inga evenemang just nu', emptySub: 'Titta in igen snart!' };
    if (source === 'sample') return { kind: 'sample', line: 'Exempel – påhittade evenemang, inte kommunens', foot: 'EXEMPEL · inte riktiga evenemang', empty: 'Inga evenemang just nu', emptySub: 'Titta in igen snart!' };
    if (source === 'down' || source === 'offline') {
        return { kind: 'down', line: `${from}s evenemangskalender går inte att nå just nu`, foot: 'Kalendern går inte att nå just nu', empty: 'Kalendern går inte att nå just nu', emptySub: `Evenemangen finns hos ${from}. Vi försöker igen snart.` };
    }
    return { kind: 'loading', line: 'Hämtar evenemangen…', foot: `Källa: ${from}`, empty: 'Hämtar evenemangen…', emptySub: '' };
}

/**
 * What the LED screen shows, slide by slide: each of the next `n` events on its own, with an
 * overview of the next four after every fourth. Empty list: one "nothing planned" slide.
 */
export type Slide = { kind: 'event'; e: TownEvent } | { kind: 'list'; events: TownEvent[] } | { kind: 'none' };
export function slides(events: TownEvent[], n = 8): Slide[] {
    if (!events.length) return [{ kind: 'none' }];
    const out: Slide[] = [];
    const next = events.slice(0, n);
    next.forEach((e, i) => {
        if (i % 4 === 0 && events.length > 1) out.push({ kind: 'list', events: events.slice(i, i + 4) });
        out.push({ kind: 'event', e });
    });
    return out;
}

// Upcoming events in Älmhult, served by the game server over HTTP (GET /events) for the event
// billboard on Stortorget and its full-screen view. The server reads the town's calendar for
// every player together (server/src/events.velt), so browsers never call the source.
//
// Source format: iCalendar (RFC 5545), the open calendar format. Älmhults kommun's calendar
// (almhult.se/upplevgora/evenemang, run on Cruncho Events) writes its events as iCalendar
// already. A list feed of it needs the kommun's go-ahead, so without EVENTS_ICS_URL the server
// serves a made-up sample (eventSample.ts) instead. See AGENTS.md, "Event billboard".
//
// Plain TypeScript that the Velt server compiles too (server/src/protocol.velt): keep it to
// simple types, loops and string methods.
import { daysFromCivil, summerTime } from '../../traffic/src/clock.ts';

/** HTTP path on the game server (same host and port as the WebSocket). */
export const EVENTS_PATH = '/events';

/** One event. Times are epoch milliseconds; texts are plain text, trimmed and length-capped. */
export type TownEvent = {
    id: string;            // the source's UID (+ start, so repeated UIDs stay apart)
    title: string;
    start: number;
    end: number;           // == start when the source gives no end
    allDay: boolean;       // a date without a time (start is Swedish local midnight)
    place: string;         // the venue ("Folkets Hus"), "" unknown
    address: string;       // the rest of the location ("Skolgatan 18, 343 31 Älmhult")
    categories: string[];  // as the source names them ("Filmer", "Jul och högtider")
    description: string;   // at most DESC_MAX characters, paragraphs separated by "\n"
    url: string;           // the event's official page (https only), "" none
    image: string;         // our server's copy of its picture ("/events?img=<id>"), "" none
};

export type EventBoard = {
    source: string;        // 'live' (the calendar feed) or 'sample' (made up, no feed configured)
    now: number;           // server clock when sent (epoch ms)
    updated: number;       // when the list was last read from the source
    note: string;          // human-readable status
    from: string;          // who publishes the calendar ("Älmhults kommun"), shown on the screen
    link: string;          // the calendar's own page, for "Alla evenemang"
    events: TownEvent[];   // upcoming, sorted by start
};

/** The official calendar page (also where the sample's events point). */
export const CALENDAR_PAGE = 'https://www.almhult.se/upplevgora/evenemang.118.html';
export const CALENDAR_FROM = 'Älmhults kommun';

export const TITLE_MAX = 120;
export const PLACE_MAX = 80;
export const DESC_MAX = 900;
/** How far ahead events are kept, and at most how many. */
export const AHEAD_MS = 90 * 86400000;
export const EVENTS_MAX = 80;

const HOUR = 3600000;
const DAY = 86400000;

/** Swedish local wall-clock time (as if it were UTC) -> the real moment. */
export function fromSwedish(local: number): number {
    return summerTime(local - 2 * HOUR) ? local - 2 * HOUR : local - HOUR;
}

/** The real moment -> Swedish local wall-clock time (as if it were UTC). */
export function toSwedish(ms: number): number {
    return ms + (summerTime(ms) ? 2 : 1) * HOUR;
}

/** The number in s[i, i + n) when all of it is digits, else -1. */
function digits(s: string, i: number, n: number): number {
    if (i + n > s.length) return -1;
    let v = 0;
    for (let k = i; k < i + n; k++) {
        const c = s.charCodeAt(k) - 48;
        if (c < 0 || c > 9) return -1;
        v = v * 10 + c;
    }
    return v;
}

export type IcsTime = { ms: number; allDay: boolean };

/**
 * An iCalendar DATE or DATE-TIME: `20261209` (a whole day), `20261209T180000Z` (UTC), or
 * `20261209T190000` with or without a TZID (read as Swedish local time: the town's calendar is
 * in Europe/Stockholm). Null when it isn't one.
 */
export function parseIcsTime(value: string): IcsTime | null {
    const v = value.trim();
    const y = digits(v, 0, 4), mo = digits(v, 4, 2), d = digits(v, 6, 2);
    if (y < 1970 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    const day = daysFromCivil(y, mo, d) * DAY;
    if (v.length == 8) return { ms: fromSwedish(day), allDay: true };
    if (v.length < 15 || v.charAt(8) != 'T') return null;
    const h = digits(v, 9, 2), mi = digits(v, 11, 2), s = digits(v, 13, 2);
    if (h < 0 || h > 24 || mi < 0 || mi > 59 || s < 0 || s > 60) return null;
    const t = day + h * HOUR + mi * 60000 + s * 1000;
    if (v.length == 16 && v.charAt(15) == 'Z') return { ms: t, allDay: false };
    if (v.length != 15) return null;
    return { ms: fromSwedish(t), allDay: false };
}

/** An iCalendar DURATION (`PT2H15M`, `P1D`, `P1W`) in ms, or -1. */
export function parseDuration(value: string): number {
    const v = value.trim();
    let i = 0;
    if (v.charAt(0) == '+') i = 1;
    if (v.charAt(i) != 'P') return -1;
    i += 1;
    let total = 0, n = -1, time = false;
    while (i < v.length) {
        const c = v.charAt(i);
        const code = v.charCodeAt(i) - 48;
        if (code >= 0 && code <= 9) {
            n = (n < 0 ? 0 : n) * 10 + code;
        } else if (c == 'T') {
            time = true;
        } else {
            if (n < 0) return -1;
            if (c == 'W') total += n * 7 * DAY;
            else if (c == 'D') total += n * DAY;
            else if (c == 'H' && time) total += n * HOUR;
            else if (c == 'M' && time) total += n * 60000;
            else if (c == 'S' && time) total += n * 1000;
            else return -1;
            n = -1;
        }
        i += 1;
    }
    return n < 0 ? total : -1;
}

/** An iCalendar TEXT value's escapes: \n \N \, \; \\. */
export function unescapeText(v: string): string {
    let out = '';
    let i = 0;
    while (i < v.length) {
        const c = v.charAt(i);
        if (c == '\\' && i + 1 < v.length) {
            const e = v.charAt(i + 1);
            out += e == 'n' || e == 'N' ? '\n' : e;
            i += 2;
        } else {
            out += c;
            i += 1;
        }
    }
    return out;
}

/** Split a TEXT list (CATEGORIES) on commas that aren't escaped; each part unescaped and trimmed. */
function splitList(v: string): string[] {
    const out: string[] = [];
    let start = 0;
    let i = 0;
    while (i <= v.length) {
        if (i == v.length || (v.charAt(i) == ',' && (i == 0 || v.charAt(i - 1) != '\\'))) {
            const part = clean(unescapeText(v.slice(start, i)), false);
            if (part != '') out.push(part);
            start = i + 1;
        }
        i += 1;
    }
    return out;
}

/** Plain text: no control characters (newlines kept when `lines`), no runs of blank lines or
 *  spaces, trimmed. */
export function clean(s: string, lines: boolean): string {
    let out = '';
    let blank = 0;
    let space = false;
    for (let i = 0; i < s.length; i++) {
        const c = s.charAt(i);
        const code = s.charCodeAt(i);
        if (c == '\n' || c == '\r') {
            if (c == '\r') continue;
            if (!lines) { space = true; continue; }
            // (spaces are only written before a following character, so `out` never ends in one)
            blank += 1;
            if (blank <= 2 && out != '') out += '\n';
            space = false;
            continue;
        }
        if (code < 32 || code == 127 || c == ' ' || c == '\t' || code == 160) {
            space = true;
            continue;
        }
        if (space && out != '' && !out.endsWith('\n')) out += ' ';
        space = false;
        blank = 0;
        out += c;
    }
    return out.trim();
}

/** At most `max` characters, cut at a word with "…" when it had to be cut. */
export function cap(s: string, max: number): string {
    if (s.length <= max) return s;
    let cut = s.slice(0, max - 1);
    const sp = cut.lastIndexOf(' ');
    if (sp > max * 0.6) cut = cut.slice(0, sp);
    return cut.trimEnd() + '…';
}

/** A link we may show: https, no spaces, not absurdly long. */
export function safeUrl(u: string): string {
    const v = u.trim();
    if (!v.startsWith('https://') || v.length > 600 || v.indexOf(' ') >= 0 || v.indexOf('"') >= 0 || v.indexOf('<') >= 0) return '';
    return v;
}

/** The first https link in a text, or "". */
function firstLink(s: string): string {
    const i = s.indexOf('https://');
    if (i < 0) return '';
    let j = i;
    while (j < s.length) {
        const c = s.charAt(j);
        if (c == ' ' || c == '\n' || c == '\t' || c == '"' || c == '<' || c == '>') break;
        j += 1;
    }
    return safeUrl(s.slice(i, j));
}

/** The lines of an iCalendar text with folded lines joined (a line starting with a space or tab
 *  continues the one before). */
export function unfold(text: string): string[] {
    const out: string[] = [];
    for (const raw of text.split('\n')) {
        const line = raw.endsWith('\r') ? raw.slice(0, raw.length - 1) : raw;
        if ((line.startsWith(' ') || line.startsWith('\t')) && out.length > 0) {
            out[out.length - 1] = out[out.length - 1] + line.slice(1);
        } else {
            out.push(line);
        }
    }
    return out;
}

/** One content line split: NAME (upper case), the parameters (";KEY=V" kept as text) and the value. */
type IcsLine = { name: string; params: string; value: string };

function splitLine(line: string): IcsLine {
    // the value starts after the first ':' outside a quoted parameter value
    let q = false;
    let colon = -1;
    for (let i = 0; i < line.length; i++) {
        const c = line.charAt(i);
        if (c == '"') q = !q;
        else if (c == ':' && !q) { colon = i; break; }
    }
    if (colon < 0) return { name: '', params: '', value: '' };
    const head = line.slice(0, colon);
    const semi = head.indexOf(';');
    const name = (semi < 0 ? head : head.slice(0, semi)).toUpperCase();
    return { name, params: semi < 0 ? '' : head.slice(semi).toUpperCase(), value: line.slice(colon + 1) };
}

type Draft = {
    uid: string; title: string; start: IcsTime | null; end: IcsTime | null; dur: number;
    location: string; categories: string[]; description: string; url: string; cancelled: boolean;
};

function newDraft(): Draft {
    return { uid: '', title: '', start: null, end: null, dur: -1, location: '', categories: [], description: '', url: '', cancelled: false };
}

/** A finished VEVENT -> a TownEvent, or null when it has no title or start. */
function finish(d: Draft): TownEvent | null {
    const st = d.start;
    if (st == null || d.title == '' || d.cancelled) return null;
    let end = st.ms;
    const en = d.end;
    if (en != null && en.ms >= st.ms) end = en.ms;
    else if (d.dur >= 0) end = st.ms + d.dur;
    else if (st.allDay) end = st.ms + DAY;
    // LOCATION: the venue on its first line (or before the first comma), the address after it
    const loc = clean(d.location, true);
    let place = loc;
    let address = '';
    const nl = loc.indexOf('\n');
    if (nl >= 0) {
        place = loc.slice(0, nl).trim();
        address = clean(loc.slice(nl + 1), false);
    } else {
        const comma = loc.indexOf(',');
        if (comma > 0) { place = loc.slice(0, comma).trim(); address = loc.slice(comma + 1).trim(); }
    }
    // the link: URL, else the first https link in the description (Cruncho writes
    // "Länk till evenemanget:\n\n<url>"), which then leaves the description
    let desc = clean(d.description, true);
    let url = safeUrl(d.url);
    const inDesc = firstLink(desc);
    if (url == '') url = inDesc;
    if (inDesc != '' && inDesc == url) {
        desc = clean(desc.replace(url, '').replace('Länk till evenemanget:', ''), true);
    }
    return {
        id: cap(d.uid != '' ? d.uid : d.title, 100) + '@' + `${st.ms}`,
        title: cap(clean(d.title, false), TITLE_MAX),
        start: st.ms,
        end,
        allDay: st.allDay,
        place: cap(place, PLACE_MAX),
        address: cap(address, PLACE_MAX),
        categories: d.categories.slice(0, 4),
        description: cap(desc, DESC_MAX),
        url,
        image: '',
    };
}

/**
 * Every VEVENT of an iCalendar text, as TownEvents (unsorted, unfiltered). Recurrence rules are
 * not expanded: a repeating event shows at its first date (the town's calendar writes each date
 * as an event of its own). Cancelled events are left out.
 */
export function parseIcs(text: string): TownEvent[] {
    const out: TownEvent[] = [];
    let d: Draft | null = null;
    let depth = 0;           // inside a nested component of the event (VALARM)
    for (const line of unfold(text)) {
        const l = splitLine(line);
        if (l.name == 'BEGIN') {
            const what = l.value.trim().toUpperCase();
            if (what == 'VEVENT') { d = newDraft(); depth = 0; }
            else if (d != null) depth += 1;
            continue;
        }
        if (l.name == 'END') {
            const what = l.value.trim().toUpperCase();
            if (what == 'VEVENT' && d != null) {
                const e = finish(d);
                if (e != null) out.push(e);
                d = null;
            } else if (d != null && depth > 0) {
                depth -= 1;
            }
            continue;
        }
        if (d == null || depth > 0) continue;
        const v = l.value;
        if (l.name == 'UID') d.uid = v.trim();
        else if (l.name == 'SUMMARY') d.title = unescapeText(v);
        else if (l.name == 'DTSTART') d.start = parseIcsTime(v);
        else if (l.name == 'DTEND') d.end = parseIcsTime(v);
        else if (l.name == 'DURATION') d.dur = parseDuration(v);
        else if (l.name == 'LOCATION') d.location = unescapeText(v);
        else if (l.name == 'DESCRIPTION') d.description = unescapeText(v);
        else if (l.name == 'URL') d.url = v.trim();
        else if (l.name == 'STATUS') d.cancelled = v.trim().toUpperCase() == 'CANCELLED';
        else if (l.name == 'CATEGORIES') {
            for (const c of splitList(v)) {
                if (d.categories.indexOf(c) < 0) d.categories.push(c);
            }
        }
    }
    return out;
}

/**
 * The events a board shows at `now`: not over yet (one without an end: until two hours after
 * its start), starting within AHEAD_MS, each id once,
 * sorted by start (then title), at most EVENTS_MAX.
 */
export function upcoming(events: TownEvent[], now: number): TownEvent[] {
    const seen = new Set<string>();
    const keep: TownEvent[] = [];
    for (const e of events) {
        // an event without an end counts as on for two hours
        const end = e.end > e.start ? e.end : e.start + 2 * HOUR;
        if (end < now || e.start > now + AHEAD_MS || seen.has(e.id)) continue;
        seen.add(e.id);
        keep.push(e);
    }
    keep.sort((a, b) => a.start != b.start ? a.start - b.start : a.title < b.title ? -1 : a.title > b.title ? 1 : 0);
    return keep.length > EVENTS_MAX ? keep.slice(0, EVENTS_MAX) : keep;
}

// Älmhults kommun's calendar page (www.almhult.se/upplevgora/evenemang.118.html) read as a list
// of events: the default source of the event billboard (server/src/events.velt). The page is the
// kommun's Cruncho Events calendar written out as HTML: per event a title linking to the event's
// page, a picture, a date ("onsdag 9 dec"), a time ("19.00"), a place and categories.
//
// Only what robots.txt allows is read: the list page with `?page=N` (the first 12 × (N + 1)
// events in one answer), and the pictures. Each event's own page is disallowed (`/*?sv*`), so
// there are no descriptions: the billboard links to the event's page instead.
//
// Plain TypeScript that the Velt server compiles too: simple string scanning, no DOM, no regex.
import { cap, clean, fromSwedish, toSwedish, TITLE_MAX, PLACE_MAX, type TownEvent } from './events.ts';
import { daysFromCivil } from '../../traffic/src/clock.ts';

export const ALMHULT_SITE = 'https://www.almhult.se';
/** The list page; `?page=4` answers the first 60 events (about two weeks). */
export const ALMHULT_LIST = '/upplevgora/evenemang.118.html?page=4';
export const ALMHULT_PAGE = 'https://www.almhult.se/upplevgora/evenemang.118.html';
/** Who we are, to the kommun's web server. */
export const USER_AGENT = 'ElmhoodBot/1.0 (+https://elmhood.com; the game server of Elmhood, a 3D model of Almhult, Sweden; reads the events list at most every 30 minutes)';

const DAY = 86400000;
const HOUR = 3600000;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];

/** One event as the list page writes it. */
export type AlmhultItem = {
    id: string;          // Cruncho's event id (24 hex digits), from the link
    title: string;
    link: string;        // the event's page on almhult.se (absolute)
    image: string;       // the picture's path on almhult.se ("/appresource/…/image?token=…"), "" none
    date: string;        // "onsdag 9 dec"
    time: string;        // "19.00"
    place: string;
    categories: string[];
};

/** HTML entities in text: named ones the page uses and numeric ones. */
export function decodeEntities(s: string): string {
    if (s.indexOf('&') < 0) return s;
    let out = '';
    let i = 0;
    while (i < s.length) {
        const c = s.charAt(i);
        const semi = c == '&' ? s.indexOf(';', i) : -1;
        if (semi > i && semi - i <= 10) {
            const name = s.slice(i + 1, semi);
            let rep = '';
            if (name == 'amp') rep = '&';
            else if (name == 'quot') rep = '"';
            else if (name == 'apos' || name == '#39') rep = "'";
            else if (name == 'lt') rep = '<';
            else if (name == 'gt') rep = '>';
            else if (name == 'nbsp') rep = ' ';
            else if (name.startsWith('#')) {
                let n = 0;
                let ok = name.length > 1;
                const hex = name.length > 2 && (name.charAt(1) == 'x' || name.charAt(1) == 'X');
                for (let k = hex ? 2 : 1; k < name.length; k++) {
                    const ch = name.charCodeAt(k);
                    let d = -1;
                    if (ch >= 48 && ch <= 57) d = ch - 48;
                    else if (hex && ch >= 97 && ch <= 102) d = ch - 87;
                    else if (hex && ch >= 65 && ch <= 70) d = ch - 55;
                    if (d < 0) { ok = false; break; }
                    n = n * (hex ? 16 : 10) + d;
                }
                if (ok && n > 31 && n < 0x110000 && !(n >= 0xd800 && n < 0xe000)) rep = String.fromCodePoint(n);
            }
            if (rep != '') { out += rep; i = semi + 1; continue; }
        }
        out += c;
        i += 1;
    }
    return out;
}

/** Text without tags, entities decoded, spaces collapsed. */
function text(html: string): string {
    let out = '';
    let tag = false;
    for (let i = 0; i < html.length; i++) {
        const c = html.charAt(i);
        if (c == '<') { tag = true; out += ' '; continue; }
        if (c == '>') { tag = false; continue; }
        if (!tag) out += c;
    }
    return clean(decodeEntities(out), false);
}

/** The inner HTML of the first element with class `cls` in `html` (by its class attribute's
 *  start), up to the next `</tag>` of the same name: enough for the page's flat leaf elements. */
function inner(html: string, cls: string): string {
    const at = html.indexOf(`class="${cls}`);
    if (at < 0) return '';
    const open = html.lastIndexOf('<', at);
    const start = html.indexOf('>', at);
    if (open < 0 || start < 0) return '';
    let n = open + 1;
    while (n < html.length && html.charAt(n) != ' ' && html.charAt(n) != '>') n += 1;
    const tag = html.slice(open + 1, n);
    const end = html.indexOf(`</${tag}>`, start);
    return end < 0 ? '' : html.slice(start + 1, end);
}

/** An attribute's value in the first tag starting at `from` (entities decoded), "" none. */
function attr(html: string, from: number, name: string): string {
    const end = html.indexOf('>', from);
    if (from < 0 || end < 0) return '';
    const tagText = html.slice(from, end);
    const at = tagText.indexOf(` ${name}="`);
    if (at < 0) return '';
    const v0 = at + name.length + 3;
    const v1 = tagText.indexOf('"', v0);
    return v1 < 0 ? '' : decodeEntities(tagText.slice(v0, v1));
}

/** Cruncho's event id from a link (`id=` followed by 24 hex digits), "" none. */
function idOf(link: string): string {
    const at = link.indexOf('id=');
    if (at < 0) return '';
    const id = link.slice(at + 3, at + 27);
    if (id.length != 24) return '';
    for (let i = 0; i < id.length; i++) {
        const c = id.charCodeAt(i);
        if (!((c >= 48 && c <= 57) || (c >= 97 && c <= 102))) return '';
    }
    return id;
}

/** Every event in the list page, in the page's order. Items without a title or an id are left out. */
export function parseList(html: string): AlmhultItem[] {
    const out: AlmhultItem[] = [];
    const marker = 'class="lp-cruncho-item ';
    let at = html.indexOf(marker);
    while (at >= 0) {
        const next = html.indexOf(marker, at + marker.length);
        const item = html.slice(at, next < 0 ? html.length : next);
        at = next;
        const t = item.indexOf('class="lp-cruncho-item__title"');
        const a = t < 0 ? -1 : item.indexOf('<a ', t);
        if (a < 0) continue;
        const href = attr(item, a, 'href');
        const id = idOf(href);
        // only links to the kommun's own event pages
        if (id == '' || !href.startsWith('/upplevgora/evenemang/')) continue;
        const title = cap(text(item.slice(item.indexOf('>', a) + 1, item.indexOf('</a>', a))), TITLE_MAX);
        if (title == '') continue;
        const img = item.indexOf('<img ');
        const src = img < 0 ? '' : attr(item, img, 'src');
        const cats: string[] = [];
        for (const c of text(inner(item, 'lp-cruncho-item__metadata__categories')).split(',')) {
            const v = c.trim();
            if (v != '' && cats.length < 4 && cats.indexOf(v) < 0) cats.push(v);
        }
        out.push({
            id,
            title,
            link: ALMHULT_SITE + href,
            image: src.startsWith('/appresource/') && src.length < 2000 ? src : '',
            date: text(inner(item, 'lp-cruncho-date"')),
            time: text(inner(item, 'lp-cruncho-time')),
            place: cap(text(inner(item, 'lp-cruncho-item__metadata__location')), PLACE_MAX),
            categories: cats,
        });
    }
    return out;
}

/**
 * "onsdag 9 dec" (or "9 dec 2027") and "19.00" -> the start in ms and whether it is a whole day
 * ("00.00" or no time: the page writes events without a time that way). No year: the date's next
 * time from the day before `now` (the page lists what is coming). Null when it isn't a date.
 */
export function parseWhen(date: string, time: string, now: number): { ms: number; allDay: boolean } | null {
    const words = date.toLowerCase().split(' ');
    let day = -1, month = -1, year = -1;
    for (const w of words) {
        const v = w.trim().replace('.', '');
        if (v == '') continue;
        const n = Number(v);
        const isNum = v.length <= 4 && !(n != n) && n == Math.floor(n);
        if (isNum && day < 0 && n >= 1 && n <= 31) day = n;
        else if (isNum && day >= 0 && month >= 0 && n >= 2000 && n < 2200) year = n;
        else if (month < 0 && v.length >= 3) {
            const m = MONTHS.indexOf(v.slice(0, 3));
            if (m >= 0) month = m + 1;
        }
    }
    if (day < 0 || month < 0) return null;
    // the time: "19.00", "19:00", "kl 19.00"
    let h = -1, mi = 0;
    const t = time.replace('kl', '').replace(':', '.').trim();
    const dot = t.indexOf('.');
    if (dot > 0) {
        const hh = Number(t.slice(0, dot)), mm = Number(t.slice(dot + 1, dot + 3));
        if (hh == Math.floor(hh) && hh >= 0 && hh < 24 && mm == Math.floor(mm) && mm >= 0 && mm < 60) { h = hh; mi = mm; }
    }
    const allDay = h < 0 || (h == 0 && mi == 0);
    const localNow = toSwedish(now);
    let y = year;
    if (y < 0) {
        const t0 = new Date(localNow);
        y = t0.getUTCFullYear();
        if (daysFromCivil(y, month, day) < Math.floor(localNow / DAY) - 1) y += 1;
    }
    const local = daysFromCivil(y, month, day) * DAY + (allDay ? 0 : h * HOUR + mi * 60000);
    return { ms: fromSwedish(local), allDay };
}

/** The list's items as events (an all-day event lasts the day; one with a time, until two hours
 *  after its start, as the page gives no end). `image` is left "" for the server to fill in. */
export function toEvents(items: AlmhultItem[], now: number): TownEvent[] {
    const out: TownEvent[] = [];
    for (const it of items) {
        const w = parseWhen(it.date, it.time, now);
        if (w == null) continue;
        out.push({
            id: `${it.id}@${w.ms}`,
            title: it.title,
            start: w.ms,
            end: w.allDay ? w.ms + DAY : w.ms,
            allDay: w.allDay,
            place: it.place,
            address: '',
            categories: it.categories,
            description: '',
            url: it.link,
            image: '',
        });
    }
    return out;
}

/** The Cruncho id of an event's id ("<id>@<start>"). */
export const itemIdOf = (eventId: string) => eventId.slice(0, eventId.indexOf('@') < 0 ? eventId.length : eventId.indexOf('@'));

/**
 * Whether robots.txt lets us fetch `path` (with its query), as RFC 9309 reads it: the group
 * naming "ElmhoodBot" if there is one, else the `*` group; its longest matching Allow / Disallow
 * rule wins (Allow on a tie); `*` in a rule matches anything, a final `$` ends the path.
 */
export function robotsAllows(robots: string, path: string): boolean {
    // [allow, length] of the best match in our own groups and in the `*` groups
    const mine = { seen: false, best: -1, allow: true }, any = { seen: false, best: -1, allow: true };
    let forMine = false, forAny = false, sawRule = false;
    for (const raw of robots.split('\n')) {
        const hash = raw.indexOf('#');
        const line = (hash >= 0 ? raw.slice(0, hash) : raw).trim();
        const colon = line.indexOf(':');
        if (colon < 0) continue;
        const key = line.slice(0, colon).trim().toLowerCase();
        const val = line.slice(colon + 1).trim();
        if (key == 'user-agent') {
            // a new group starts at the first user-agent line after rules
            if (sawRule) { forMine = false; forAny = false; sawRule = false; }
            const ua = val.toLowerCase();
            if (ua == '*') { forAny = true; any.seen = true; }
            if (ua == 'elmhoodbot') { forMine = true; mine.seen = true; }
            continue;
        }
        if (key != 'allow' && key != 'disallow') continue;
        sawRule = true;
        if (val == '' || !ruleMatches(val, path)) continue;
        for (const g of [forMine ? mine : null, forAny ? any : null]) {
            if (g && (val.length > g.best || (val.length == g.best && key == 'allow'))) {
                g.best = val.length;
                g.allow = key == 'allow';
            }
        }
    }
    return mine.seen ? mine.allow : any.allow;
}

function ruleMatches(rule: string, path: string): boolean {
    // glob with * and a trailing $, from the start of the path
    const anchored = rule.endsWith('$');
    const r = anchored ? rule.slice(0, rule.length - 1) : rule;
    return globAt(r, 0, path, 0, anchored);
}

function globAt(r: string, i: number, p: string, j: number, anchored: boolean): boolean {
    while (i < r.length) {
        const c = r.charAt(i);
        if (c == '*') {
            for (let k = j; k <= p.length; k++) {
                if (globAt(r, i + 1, p, k, anchored)) return true;
            }
            return false;
        }
        if (j >= p.length || p.charAt(j) != c) return false;
        i += 1;
        j += 1;
    }
    return !anchored || j == p.length;
}

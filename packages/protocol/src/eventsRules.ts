// The rules for reading Älmhults kommun's calendar page: how often, how long a list is kept, how
// large a picture may be, and the board each outcome gives. Two readers follow them: the Worker
// on elmhood.com (eventsFeed.ts) and the Velt server (server/src/events.velt), which compiles
// this file too.
import { parseList, toEvents } from './almhult.ts';
import { upcoming, CALENDAR_FROM, CALENDAR_PAGE, type EventBoard } from './events.ts';

export const SITE_REFRESH_MS = 30 * 60000;
/** Nobody has asked for /events for this long: read nothing. */
export const IDLE_MS = 10 * 60000;
export const SITE_MAX_BACKOFF_MS = 4 * 3600000;
export const ROBOTS_MS = 24 * 3600000;
/** The last good list is served this long. */
export const KEEP_MS = 6 * 3600000;
export const IMAGES_PER_ROUND = 24;
export const IMAGE_GAP_MS = 3000;
/** One picture at most (the site's are about 35 kB; a Durable Object stores at most 128 KiB a value). */
export const IMAGE_MAX_BYTES = 120000;
export const IMAGES_MAX_BYTES = 8000000;
/** A page larger than this is refused. */
export const PAGE_MAX_BYTES = 4000000;

/** The board before the calendar has been read. */
export function loadingBoard(now: number): EventBoard {
    return { source: 'loading', now, updated: 0, note: 'the calendar has not been read yet', from: CALENDAR_FROM, link: CALENDAR_PAGE, events: [] };
}

/** The board when the calendar can't be read: no events, and why. */
export function downBoard(now: number, why: string): EventBoard {
    return { source: 'down', now, updated: now, note: why, from: CALENDAR_FROM, link: CALENDAR_PAGE, events: [] };
}

/** The list page -> the board. Throws when the page isn't the calendar any more (its markup changed). */
export function siteBoard(html: string, now: number): EventBoard {
    if (html.indexOf('lp-cruncho') < 0) throw new Error('the calendar page has no events list (has it changed?)');
    const all = toEvents(parseList(html), now);
    return { source: 'live', now, updated: now, note: `${all.length} events on almhult.se`, from: CALENDAR_FROM, link: CALENDAR_PAGE, events: upcoming(all, now) };
}

/**
 * After a failed read: the last live list while it is younger than KEEP_MS (with the failure in
 * its note), else `down`: no events, never made-up ones.
 */
export function afterFailure(b: EventBoard, now: number, why: string): EventBoard {
    if (b.source === 'live' && now - b.updated < KEEP_MS) return { ...b, note: `kept from ${Math.round((now - b.updated) / 60000)} min ago: ${why}` };
    return downBoard(now, `the calendar can't be read: ${why}`);
}

/** The wait after `fails` failures in a row (fails ≥ 1): SITE_REFRESH_MS, doubling, at most SITE_MAX_BACKOFF_MS. */
export function siteBackoff(fails: number): number {
    let w = SITE_REFRESH_MS;
    for (let i = 1; i < fails && w < SITE_MAX_BACKOFF_MS; i++) w *= 2;
    return Math.min(w, SITE_MAX_BACKOFF_MS);
}

/** A picture's type from its first bytes (WebP, JPEG, PNG), '' for anything else. */
export function imageType(b: Uint8Array): string {
    if (b.length >= 12 && b[0] === 82 && b[1] === 73 && b[2] === 70 && b[3] === 70 && b[8] === 87 && b[9] === 69 && b[10] === 66 && b[11] === 80) return 'image/webp';
    if (b.length >= 3 && b[0] === 255 && b[1] === 216 && b[2] === 255) return 'image/jpeg';
    if (b.length >= 8 && b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71) return 'image/png';
    return '';
}

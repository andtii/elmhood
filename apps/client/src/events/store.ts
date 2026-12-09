// The town's upcoming events for the billboard and the events view: polled from our own game
// server (GET /events, see packages/protocol/src/events.ts) every POLL_MS while the player is near
// Stortorget or the view is open, and the page is visible. The server reads the calendar for
// everyone together, so the browser never calls the source. Only real events: when the calendar
// can't be read (`down`) or our server doesn't answer (`offline`) the billboard says so, with no
// events, and asks again a minute later (the server decides when the calendar is read).
import { signal } from 'sigx';
import { EVENTS_PATH, CALENDAR_FROM, CALENDAR_PAGE, upcoming, type TownEvent } from '@elmhood/protocol';
import { SERVER_URL } from '../config.ts';
import { serverNow } from '../trains/timetable.ts';
import { me } from '../state.ts';
import { SPOT } from './place.ts';

const POLL_MS = 5 * 60000;
/** Within this distance (m) of the billboard the events are kept fresh. */
const WATCH_M = 450;
const url = SERVER_URL.replace(/^ws/, 'http').replace(/\/ws$/, EVENTS_PATH);

export const eventsData = signal({
    events: [] as TownEvent[],
    source: 'none' as string,       // 'live', 'sample' (tests), 'loading', 'down', 'offline', or 'none' before the first answer
    note: '',
    from: CALENDAR_FROM,
    link: CALENDAR_PAGE,
    version: 0,
});

/** The view and the prompt (EventsView.tsx), and the billboard's state for the probe. */
export const eventsUi = signal({
    /** standing in front of the screen, facing it: the button shows */
    near: false,
    open: false,
    /** slides the screen has drawn (the probe checks it draws) */
    drawn: 0,
});

/** The events still on at `now` (the list can be minutes old). */
export const currentEvents = (now = serverNow()) => upcoming(eventsData.events, now);

let last = 0, busy = false;
async function poll() {
    busy = true;
    try {
        const r = await fetch(url, { cache: 'no-store' });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const b = await r.json();
        eventsData.events = Array.isArray(b.events) ? b.events : [];
        eventsData.source = typeof b.source === 'string' ? b.source : 'none';
        eventsData.note = b.note ?? '';
        eventsData.from = b.from || CALENDAR_FROM;
        eventsData.link = b.link || CALENDAR_PAGE;
        // not read yet, or can't be: ask again in a minute
        last = eventsData.source === 'live' || eventsData.source === 'sample' ? Date.now() : Date.now() - POLL_MS + 60000;
    } catch {
        // no answer from our server: say so (a list we have stays); try again in a minute
        if (eventsData.source !== 'live') {
            eventsData.events = [];
            eventsData.source = 'offline';
            eventsData.note = 'the game server did not answer';
        }
        last = Date.now() - POLL_MS + 60000;
    } finally {
        busy = false;
        eventsData.version++;
    }
}

function tick() {
    if (busy || document.visibilityState !== 'visible') return;
    const near = Math.hypot(me.position.x - SPOT.x, me.position.z - SPOT.z) < WATCH_M;
    if ((near || eventsUi.open) && Date.now() - last > POLL_MS) void poll();
}

/** Keep the events fresh while the billboard is mounted; returns a function that stops it. */
export function watchEvents(): () => void {
    tick();
    const t = window.setInterval(tick, 5000);
    return () => clearInterval(t);
}

/** Fetch now (opening the view with a list older than a minute). */
export function refreshEvents() { if (!busy && Date.now() - last > 60000) void poll(); }

const base = url.slice(0, url.length - EVENTS_PATH.length);
/** An event's picture on our server ("" none): the server fetches and keeps them, so the
 *  browser never asks the calendar's site. */
export const pictureUrl = (e: TownEvent) => typeof e.image === 'string' && e.image.startsWith(`${EVENTS_PATH}?img=`) ? base + e.image : '';

const pictures = new Map<string, HTMLImageElement | null>();
/** An event's picture once it has loaded (null until then, or without one); asking starts the
 *  load, and a finished load counts as new data (the screen redraws). CORS-clean, so the screen's
 *  canvas stays usable as a texture. */
export function pictureOf(e: TownEvent): HTMLImageElement | null {
    const u = pictureUrl(e);
    if (!u) return null;
    const have = pictures.get(u);
    if (have !== undefined) return have && have.complete && have.naturalWidth > 0 ? have : null;
    if (pictures.size > 120) pictures.clear();
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => { eventsData.version++; };
    img.onerror = () => { pictures.set(u, null); };
    pictures.set(u, img);
    img.src = u;
    return null;
}

/** The screen's rectangle on the page (CSS px) right now, for the view's opening zoom; null when
 *  it is behind the camera or the billboard isn't placed. Set by the mounted billboard. */
export const screenOnPage: { rect: (() => { x: number; y: number; w: number; h: number } | null) | null } = { rect: null };

// Opening and closing the events view (EventsView.tsx): from the prompt, O or the gamepad's B
// (player/Player.tsx), Esc or the close button.
import { closePanel } from '../hud/panels.ts';
import { eventsUi, refreshEvents, screenOnPage } from './store.ts';

/** How long the closing animation runs (events.css `ev-unzoom`). */
const CLOSE_MS = 260;

/** Where the view grows from: insets (px) of the screen's rectangle on the page (`has`: the
 *  screen was in view; otherwise it grows from the middle). */
export const zoomFrom = { t: 0, r: 0, b: 0, l: 0, has: false };
let closing = 0;

export function openEvents() {
    if (eventsUi.open) return;
    const r = screenOnPage.rect?.();
    const vw = window.innerWidth, vh = window.innerHeight;
    if (r && r.w > 8 && r.h > 8) {
        zoomFrom.t = Math.max(0, r.y); zoomFrom.l = Math.max(0, r.x);
        zoomFrom.r = Math.max(0, vw - r.x - r.w); zoomFrom.b = Math.max(0, vh - r.y - r.h);
        zoomFrom.has = true;
    } else {
        zoomFrom.t = vh * 0.3; zoomFrom.b = vh * 0.3; zoomFrom.l = vw * 0.3; zoomFrom.r = vw * 0.3; zoomFrom.has = false;
    }
    closePanel();
    document.exitPointerLock?.();
    refreshEvents();
    eventsUi.open = true;
}

export function closeEvents() {
    if (!eventsUi.open || closing) return;
    document.querySelector('.ev-view')?.classList.add('closing');
    const ms = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : CLOSE_MS;
    closing = window.setTimeout(() => { closing = 0; eventsUi.open = false; }, ms);
}

/** O / the gamepad's B: open in front of the screen, close when open (not while typing an "o"). */
export function eventsKey() {
    const el = document.activeElement as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    if (eventsUi.open) closeEvents();
    else if (eventsUi.near) openEvents();
}

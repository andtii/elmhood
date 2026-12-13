// What Historiken's scene (History.tsx) and the page (HistoryView.tsx, ScreenHud.tsx) share: whether
// the kiosk is in reach, whether its view is open, and the card on the wall you look at.
import { signal } from 'sigx';
import { closePanel } from '../hud/panels.ts';
import { jumpWait, teleport } from '../state.ts';
import { wishes } from './wishes.ts';

export const historyUi = signal({
    /** in front of a kiosk, facing it */
    near: false,
    /** the full-screen view is open */
    open: false,
    /** the piece of news whose card on the wall you look at (one with a place to go to), or '' */
    card: '',
    /** the piece shown whole in the view, or '' */
    sel: '',
});

/** Where to stand to use the first kiosk found (2 m in front of it, facing it), for checks and links; null until a tile has one. */
export const kioskSpot: { at: { x: number; z: number; yaw: number } | null } = { at: null };

export function openHistory() {
    if (historyUi.open) return;
    closePanel();
    document.exitPointerLock?.();
    historyUi.open = true;
}

let closedAt = -1e9;
export function closeHistory() {
    if (historyUi.open) closedAt = performance.now();
    historyUi.open = false;
}

/**
 * O / the gamepad's B in the town: open in front of the kiosk. While it is open the view takes the
 * keys itself (HistoryView.tsx); the same press that closed it doesn't open it again.
 */
export function historyKey() {
    const el = document.activeElement as HTMLElement | null;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    if (!historyUi.open && historyUi.near && performance.now() - closedAt > 400) openHistory();
}

/** "Ta mig dit": to where a piece of news is, as Nytt does (a moment later if you have just jumped: one a second). */
export function goToNews(id: string) {
    const at = wishes.all.find((n) => n.id === id)?.at;
    if (!at) return;
    closeHistory();
    const go = () => teleport(at.x, at.z, at.yaw ?? 0, 'spot');
    const wait = jumpWait();
    if (wait > 0) window.setTimeout(go, wait); else go();
}

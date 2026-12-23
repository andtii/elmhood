// What this device remembers: the only place that touches localStorage. A browser can refuse it
// (blocked cookies, a full disk, some private windows) by throwing on any use, even a read; then
// things are remembered until the page is closed.

const held = new Map<string, string | null>();

/** What is kept under `key`, or null. */
export function load(key: string): string | null {
    const h = held.get(key);
    if (h !== undefined) return h;
    try { return localStorage.getItem(key); } catch { return null; }
}

/** Keeps `value` under `key`; null forgets it. */
export function save(key: string, value: string | null) {
    try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
        held.delete(key);
    } catch { held.set(key, value); }
}

/** The JSON kept under `key`, or null when there is none, or it can't be read. */
export function loadJson(key: string): unknown {
    try { return JSON.parse(load(key) ?? 'null'); } catch { return null; }
}

/** This tab's own mark: the same after the page is loaded again in it, another one in every other tab. */
export function tabMark(): string {
    if (mark) return mark;
    try { mark = sessionStorage.getItem('elmhood:tab') ?? ''; } catch { /* refused: the page's own */ }
    if (!mark) {
        mark = Math.random().toString(36).slice(2, 12);
        try { sessionStorage.setItem('elmhood:tab', mark); } catch { /* as above */ }
    }
    return mark;
}
let mark = '';

/** Keeps `value` for this tab only, over a page of somebody else's (Google's) and back. */
export function keepHere(key: string, value: string) {
    try { sessionStorage.setItem(key, value); } catch { /* refused: forgotten */ }
}

/** What keepHere kept, and it stays; '' when there is nothing. */
export function seeHere(key: string): string {
    try { return sessionStorage.getItem(key) ?? ''; } catch { return ''; }
}

/** What keepHere kept, once; '' when there is nothing. */
export function takeHere(key: string): string {
    try {
        const v = sessionStorage.getItem(key) ?? '';
        sessionStorage.removeItem(key);
        return v;
    } catch { return ''; }
}

export const saveJson = (key: string, value: unknown) => save(key, JSON.stringify(value));

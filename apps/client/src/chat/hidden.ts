// The players whose chat lines this device doesn't show (pure, tested): by public id (`pid`), which
// stays a player's own through reloads and reconnects, kept in localStorage (store.ts). Without
// accounts (`pnpm dev`) a player has only this connection's number: hidden until it ends.

/** `key`: the pid, or `#<connection id>`; `name`: what they were called then, for the list of them. */
export type HiddenPlayer = { key: string; name: string };

/** Most we keep: the oldest go first. */
export const MAX_HIDDEN = 200;

export const keyOf = (id: number, pid: string | undefined) => pid || `#${id}`;
/** Whether a key outlives the connection. */
export const lasts = (key: string) => !key.startsWith('#');

export const isHidden = (list: HiddenPlayer[], key: string) => list.some((h) => h.key === key);
export const show = (list: HiddenPlayer[], key: string) => list.filter((h) => h.key !== key);
export const hide = (list: HiddenPlayer[], key: string, name: string) => [...show(list, key), { key, name }].slice(-MAX_HIDDEN);

/** What is kept in localStorage, and back. */
export const toSaved = (list: HiddenPlayer[]) => JSON.stringify(list.filter((h) => lasts(h.key)));
export function fromSaved(text: string | null): HiddenPlayer[] {
    let list: unknown;
    try { list = JSON.parse(text ?? '[]'); } catch { return []; }
    if (!Array.isArray(list)) return [];
    return list.filter((h) => typeof h?.key === 'string' && typeof h.name === 'string' && h.key && lasts(h.key))
        .map((h) => ({ key: h.key, name: h.name })).slice(-MAX_HIDDEN);
}

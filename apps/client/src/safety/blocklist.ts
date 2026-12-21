// Whom this player blocks or mutes (pure, tested; docs/design/accounts-and-profiles.md 7.2). An
// account's list is the Worker's (D1, through /api/friends); this device keeps its own as well
// (localStorage, store.ts): a guest's, where guests may block (members-only off), and whoever was
// hidden in the chat before blocking came. Both count. By public id (`pid`), which stays a player's
// own through reloads, reconnects and new names; without accounts (`pnpm dev`) a player has only this
// connection's number: blocked until it ends.

/** `key`: the pid, or `#<connection id>`; `name`: what they were called then, for the list;
 *  `mute`: only their voice isn't played. */
export type Kept = { key: string; name: string; mute?: true };
/** The account's lists, as the Worker has them (FriendsReply's `blocked` and `muted`). */
export type ServerLists = { blocked: { pid: string; name: string }[]; muted: { pid: string; name: string }[] } | null;

/** Most we keep on the device: the oldest go first. */
export const MAX_KEPT = 200;

export const keyOf = (id: number, pid: string | undefined) => pid || `#${id}`;
/** Whether a key outlives the connection. */
export const lasts = (key: string) => !key.startsWith('#');

/** Blocked: what they write isn't shown, nor they heard, nor can they call or invite us. */
export const isBlocked = (list: Kept[], server: ServerLists, key: string) =>
    list.some((h) => h.key === key && !h.mute) || !!server?.blocked.some((p) => p.pid === key);
/** Muted only (not blocked): their voice isn't played. */
export const isMuted = (list: Kept[], server: ServerLists, key: string) =>
    !isBlocked(list, server, key) && (list.some((h) => h.key === key && h.mute) || !!server?.muted.some((p) => p.pid === key));
/** Whether their voice is played: neither blocked nor muted. */
export const silenced = (list: Kept[], server: ServerLists, key: string) => isBlocked(list, server, key) || isMuted(list, server, key);

const without = (list: Kept[], key: string) => list.filter((h) => h.key !== key);
/** Blocks them (a mute of them becomes the block). */
export const block = (list: Kept[], key: string, name: string): Kept[] => [...without(list, key), { key, name }].slice(-MAX_KEPT);
/** Mutes them, unless they are blocked already. */
export const mute = (list: Kept[], key: string, name: string): Kept[] =>
    list.some((h) => h.key === key) ? list : [...list, { key, name, mute: true as const }].slice(-MAX_KEPT);
/** Takes a block or a mute away (`mute`: which). */
export const lift = (list: Kept[], key: string, mute: boolean) => list.filter((h) => !(h.key === key && !!h.mute === mute));

/** Every one blocked, the account's and the device's, for the lists in the panels. */
export function allBlocked(list: Kept[], server: ServerLists): Kept[] {
    const out = list.filter((h) => !h.mute);
    for (const p of server?.blocked ?? []) if (!out.some((h) => h.key === p.pid)) out.push({ key: p.pid, name: p.name });
    return out;
}

/** Every one muted (and not blocked), the account's and the device's. */
export function allMuted(list: Kept[], server: ServerLists): Kept[] {
    const out = list.filter((h) => h.mute && !isBlocked(list, server, h.key));
    for (const p of server?.muted ?? []) if (!out.some((h) => h.key === p.pid) && !isBlocked(list, server, p.pid)) out.push({ key: p.pid, name: p.name, mute: true });
    return out;
}

/** The public ids the game server must know we block, from both lists. */
export const blockedPids = (list: Kept[], server: ServerLists) => new Set(allBlocked(list, server).map((h) => h.key).filter(lasts));

/** What to tell the game server: who has been blocked and who no longer is since we last told it. */
export function toTell(want: ReadonlySet<string>, told: ReadonlySet<string>): { block: string[]; unblock: string[] } {
    return { block: [...want].filter((p) => !told.has(p)), unblock: [...told].filter((p) => !want.has(p)) };
}

/** What is kept in localStorage, and back. */
export const toSaved = (list: Kept[]) => JSON.stringify(list.filter((h) => lasts(h.key)));
export function fromSaved(text: string | null): Kept[] {
    let list: unknown;
    try { list = JSON.parse(text ?? '[]'); } catch { return []; }
    if (!Array.isArray(list)) return [];
    return list.filter((h) => typeof h?.key === 'string' && typeof h.name === 'string' && h.key && lasts(h.key))
        .map((h): Kept => (h.mute === true ? { key: h.key, name: h.name, mute: true } : { key: h.key, name: h.name })).slice(-MAX_KEPT);
}

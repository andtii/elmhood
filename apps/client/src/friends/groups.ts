// This player's groups and their kept chat (packages/protocol/src/groups.ts): the list and the open
// group's lines from the Worker (/api/groups), new lines told live by `notice group` (the game server
// passes it to the members online), and what we have read, kept on this device to count the unread.
import { signal } from 'sigx';
import { GROUPS_PATH, type GroupInfo, type GroupLine, type GroupRequest, type GroupsReply } from '@elmhood/protocol';
import { sendMessage } from '../net/net.ts';
import { loadJson, saveJson } from '../storage.ts';
import { handPass } from './store.ts';

export const groups = signal({
    list: null as GroupInfo[] | null,
    /** the group shown in the panel, or null */
    open: null as number | null,
    /** making a new group in the panel */
    making: false,
    /** the open group's lines, oldest first */
    lines: [] as GroupLine[],
    note: '',
    busy: false,
    /** bumps when what we have read changes (the badge) */
    seenVersion: 0,
});

const SEEN = 'elmhood:group-seen';
/** group id -> the last line read */
let seen: Record<string, number> = {};
{ const s = loadJson(SEEN); if (s && typeof s === 'object') seen = s as Record<string, number>; }

function markSeen(id: number, n: number) {
    if ((seen[id] ?? 0) >= n) return;
    seen = { ...seen, [id]: n };
    saveJson(SEEN, seen);
    groups.seenVersion++;
}

/** New lines in group `g` we haven't read. */
export const unreadIn = (g: GroupInfo) => { void groups.seenVersion; return Math.max(0, g.last - (seen[g.id] ?? 0)); };
/** New lines in all our groups: the menu's badge. */
export const unread = () => (groups.list ?? []).reduce((n, g) => n + unreadIn(g), 0);

function take(b: GroupsReply) {
    groups.list = b.groups;
    if (b.pass) handPass(b.pass);
    if (b.group !== undefined && b.group === groups.open && b.lines) {
        const have = new Set(groups.lines.map((l) => l.n));
        groups.lines = [...groups.lines, ...b.lines.filter((l) => !have.has(l.n))].sort((a, b) => a.n - b.n).slice(-200);
        const last = groups.lines.at(-1)?.n ?? 0;
        markSeen(b.group, last);
    }
    if (groups.open !== null && !b.groups.some((g) => g.id === groups.open)) { groups.open = null; groups.lines = []; }
}

async function ask(init?: RequestInit, query = ''): Promise<boolean> {
    try {
        const r = await fetch(GROUPS_PATH + query, { credentials: 'same-origin', ...init });
        const b = (await r.json().catch(() => ({}))) as GroupsReply & { error?: string };
        if (r.ok && Array.isArray(b.groups)) { take(b); return true; }
        if (init) groups.note = b.error ?? `Det gick inte (${r.status}).`;
        return false;
    } catch {
        if (init) groups.note = 'Kunde inte nå servern. Försök igen.';
        return false;
    }
}

const lastLine = () => groups.lines.at(-1)?.n ?? 0;
/** The list, and the open group's new lines. */
export const refreshGroups = () => groups.open !== null ? ask(undefined, `?id=${groups.open}&after=${lastLine()}`) : ask();

export function openGroup(id: number | null) {
    groups.open = id;
    groups.making = false;
    groups.lines = [];
    groups.note = '';
    if (id !== null) void ask(undefined, `?id=${id}&after=0`);
}

async function post(r: GroupRequest): Promise<boolean> {
    if (groups.busy) return false;
    groups.busy = true;
    groups.note = '';
    const ok = await ask({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(r) });
    groups.busy = false;
    return ok;
}

/** Write a line in the open group; its members online hear of it at once. */
export async function say(text: string): Promise<boolean> {
    const id = groups.open;
    if (id === null || !text.trim()) return false;
    // the reply brings every line after the last we have, ours among them
    const before = lastLine();
    const ok = await post({ act: 'say', group: id, text });
    if (ok) {
        sendMessage({ type: 'notice', to: '', kind: 'group', game: id });
        if (lastLine() === before) void refreshGroups();
    }
    return ok;
}

/** Make a group of friends; it opens. */
export async function makeGroup(name: string, pids: string[]) {
    const had = new Set((groups.list ?? []).map((g) => g.id));
    if (await post({ act: 'make', name, pids })) {
        const made = groups.list?.find((g) => !had.has(g.id));
        // its members' lists change: they look again when told
        for (const p of pids) sendMessage({ type: 'notice', to: p, kind: 'list' });
        if (made) openGroup(made.id);
    }
}

export async function groupAct(r: GroupRequest) {
    const ok = await post(r);
    if (ok && r.pid) sendMessage({ type: 'notice', to: r.pid, kind: 'list' });
    return ok;
}

/** `notice group` (a new line): the open group's lines, or the counts. `notice list` reaches here
 *  too (a group made or changed with us in it). */
export function onGroupNotice() { void refreshGroups(); }

export function groupsReset() { groups.list = null; groups.open = null; groups.lines = []; groups.making = false; }

// the open group's lines are read as they come in
export function readOpen() { if (groups.open !== null) markSeen(groups.open, lastLine()); }

// Muting, blocking and reporting another player (docs/design/accounts-and-profiles.md 7.2; AGENTS.md
// section 20). An account's blocks and mutes are kept by the Worker (through /api/friends, as the
// friends panel's blocks always were); a guest's on this device, where guests may block (members-only
// off); a guest where members-only holds is shown the account panel. The page tells the game server
// whom it blocks (`block {pids}`, after `hello` and after each change), which then lets no voice, ring
// or invite between the two. Mutes are this page's alone: their voice isn't played. Whoever is blocked
// isn't told; what they write and say isn't shown, and they are drawn as a plain grey figure.
import { signal } from 'sigx';
import { REPORT_PATH, type CharacterLook, type ReportReason, type ReportRequest } from '@elmhood/protocol';
import { load, save } from '../storage.ts';
import { peers, remotes, sendMessage } from '../net/net.ts';
import { me } from '../state.ts';
import { openPanel } from '../hud/panels.ts';
import { isAccount } from '../account/store.ts';
import { isHeldBack, stopGuest, type MembersOnly } from '../account/members.ts';
import { friendAct, friends } from '../friends/store.ts';
import { allBlocked, allMuted, block, blockedPids, fromSaved, isBlocked, isMuted, keyOf, lasts, lift, mute, toSaved, toTell, type Kept, type ServerLists } from './blocklist.ts';
import { noteNear, recentNear } from './nearby.ts';

/** The chat's hidden players of before are blocks now: the same key. */
const KEY = 'elmhood:chat-hidden';
const saved = () => fromSaved(load(KEY));

export const safety = signal({
    /** this device's blocks and mutes */
    kept: saved() as Kept[],
    /** the player the report form is about */
    report: null as { pid: string; name: string; about?: ReportAbout } | null,
    /** how the last report went */
    note: '',
    busy: false,
});

/** A blocked player's figure, as only the one who blocked them sees it. */
export const GREY: CharacterLook = {
    skin: '#9A9A9A', style: 'buzz', hair: '#7E7E7E', top: 'tshirt', jacket: '#8C8C8C', bottom: 'trousers', trousers: '#767676',
    hat: 'none', knit: '#8C8C8C', accessories: [],
};
/** What the blocked are called over their heads. */
export const BLOCKED_TAG = 'blockerad';

const server = (): ServerLists => (isAccount() && friends.list ? { blocked: friends.list.blocked, muted: friends.list.muted ?? [] } : null);

/** How a player is known here: their public id, else (dev without accounts) this connection's number. */
export const keyFor = (id: number) => keyOf(id, peers.get(id)?.pid ?? remotes.get(id)?.pid);
export const blockedKey = (key: string) => isBlocked(safety.kept, server(), key);
export const mutedKey = (key: string) => isMuted(safety.kept, server(), key);
// asked for every player every frame: worked out again only when a list changes
let made: { kept: Kept[]; list: unknown; account: boolean; blocked: Set<string>; silenced: Set<string> } | null = null;
function sets() {
    const list = friends.list, account = isAccount();
    if (made?.kept !== safety.kept || made.list !== list || made.account !== account) {
        const s = server(), blocked = new Set(allBlocked(safety.kept, s).map((h) => h.key));
        made = { kept: safety.kept, list, account, blocked, silenced: new Set([...blocked, ...allMuted(safety.kept, s).map((h) => h.key)]) };
    }
    return made;
}
/** Player `id` (a connection) is blocked: nothing they write or say reaches us. */
export const isBlockedId = (id: number) => sets().blocked.has(keyFor(id));
/** Player `id`'s voice isn't played: blocked or muted. */
export const silencedId = (id: number) => silencedKey(keyFor(id));
/** The same by their public id: wherever they are in town, or not here at all. */
export const silencedKey = (pid: string) => sets().silenced.has(pid);
/** Everyone blocked, and everyone muted, for the panels' lists. */
export const blockedList = () => allBlocked(safety.kept, server());
export const mutedList = () => allMuted(safety.kept, server());
/** Whether "Anmäl" is offered: to an account, and to a guest where an account can be made (it is asked to make one). */
export const mayReport = () => isAccount() || isHeldBack();

function keep(change: (list: Kept[]) => Kept[]) {
    // from what is kept, which another tab may have changed
    safety.kept = change([...saved(), ...safety.kept.filter((h) => !lasts(h.key))]);
    save(KEY, toSaved(safety.kept));
}

/** Where a new block or mute goes: the account's, this device's, or nowhere (a guest where members-only holds). */
function where(why: MembersOnly): 'account' | 'device' | null {
    if (isAccount()) return 'account';
    return stopGuest(why) ? null : 'device';
}

/** Block (`on`) or stop blocking player `key`. Lifting one always works, also for a guest. */
export async function setBlocked(key: string, name: string, on: boolean) {
    if (on) {
        const w = where('block');
        if (!w) return;
        if (w === 'account' && lasts(key)) { await friendAct({ act: 'block', pid: key }); keep((l) => lift(l, key, true)); }
        else keep((l) => block(l, key, name));
    } else {
        if (server()?.blocked.some((p) => p.pid === key)) await friendAct({ act: 'unblock', pid: key });
        keep((l) => lift(l, key, false));
    }
    syncBlocks();
}

/** Mute (`on`) or stop muting player `key`: only their voice. */
export async function setMuted(key: string, name: string, on: boolean) {
    if (on) {
        const w = where('mute');
        if (!w) return;
        if (w === 'account' && lasts(key)) await friendAct({ act: 'mute', pid: key });
        else keep((l) => mute(l, key, name));
    } else {
        if (server()?.muted.some((p) => p.pid === key)) await friendAct({ act: 'unmute', pid: key });
        keep((l) => lift(l, key, true));
    }
}

let connected = false;
let told = new Set<string>();
/** Tells the game server what changed in whom we block. After every change, and from the friends' store with each new list. */
export function syncBlocks() {
    if (!connected) return;
    const want = blockedPids(safety.kept, server());
    const t = toTell(want, told);
    if (t.block.length) sendMessage({ type: 'block', pids: t.block });
    if (t.unblock.length) sendMessage({ type: 'unblock', pids: t.unblock });
    told = want;
}

/** A new connection: the server knows nothing yet. */
export function safetyOnWelcome() { connected = true; told = new Set(); syncBlocks(); }
/** The connection is gone; connection numbers are dealt out anew. */
export function safetyOnClose() {
    connected = false;
    if (safety.kept.some((h) => !lasts(h.key))) safety.kept = safety.kept.filter((h) => lasts(h.key));
}

/** Opens the report form about a player (an account), or the account panel (a guest). */
/** What the form is begun with, when it is about something of theirs (a tag on the graffiti wall). */
export type ReportAbout = { reason: ReportReason; text: string };
export function openReport(pid: string, name: string, about?: ReportAbout) {
    if (stopGuest('report') || !isAccount() || !pid) return;
    safety.report = { pid, name, about };
    safety.note = '';
    openPanel('report');
}

const seen = new Map<string, number>();
/** Sends the report: who it is about, why, the note and who stood near lately. True when it went. */
export async function sendReport(reason: ReportReason, note: string): Promise<boolean> {
    const r = safety.report;
    if (!r || safety.busy) return false;
    safety.busy = true;
    safety.note = '';
    const body: ReportRequest = { target_pid: r.pid, reason, note, nearby: recentNear(seen, Date.now()) };
    try {
        const res = await fetch(REPORT_PATH, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        const b = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        safety.note = res.ok ? 'Tack. En moderator tittar på det.' : b.error ?? `Det gick inte (${res.status}).`;
        return res.ok;
    } catch {
        safety.note = 'Kunde inte nå servern. Försök igen.';
        return false;
    } finally {
        safety.busy = false;
    }
}

/** Who stood near, every few seconds (nearby.ts). Once, at start. */
let timer = 0;
export function startSafety() {
    if (timer) return;
    timer = window.setInterval(() => {
        const near: { pid: string; x: number; z: number }[] = [];
        for (const r of remotes.values()) {
            const e = r.samples[r.samples.length - 1]?.e;
            if (e && r.pid && !r.test) near.push({ pid: r.pid, x: e.x, z: e.z });
        }
        noteNear(seen, near, me.position.x, me.position.z, Date.now());
    }, 5000);
}

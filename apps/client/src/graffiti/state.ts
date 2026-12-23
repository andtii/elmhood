// The graffiti wall on the page: its tags from /api/graffiti, asked for only near it; making one, taking
// one's own away, and a moderator's wiping. What X offers, for the player and the HUD.
import { signal } from 'sigx';
import { GRAFFITI_PATH, GRAFFITI_EVERY_MS, type GraffitiReply, type GraffitiRequest, type Tag, type TagPart } from '@elmhood/protocol';
import { poll, type Poller } from '../net/poll.ts';
import { openPanel } from '../hud/panels.ts';

export const graffiti = signal({
    tags: [] as Tag[],
    can: false,
    done: false,
    /** one stands before the wall, and nothing else is offered there (player/Player.tsx) */
    prompt: false,
    /** the server has answered: there is a wall to write on (accounts are on) */
    known: false,
    busy: false,
    /** what the server said last, when it said no */
    note: '',
});
/** Bumped when the tags have changed, for the wall's picture. */
export const wallRev = { v: 0 };

export const openWall = () => { graffiti.note = ''; openPanel('graffiti'); asks?.refresh(3000); };

function take(r: Partial<GraffitiReply> | null) {
    if (!r || !Array.isArray(r.tags)) return false;
    if (JSON.stringify(graffiti.tags) !== JSON.stringify(r.tags)) { graffiti.tags = r.tags; wallRev.v++; }
    graffiti.can = !!r.can; graffiti.done = !!r.done; graffiti.known = true;
    return true;
}
/** how many changes have been sent: an answer asked for before one of them is older than its own */
let sent = 0;
async function ask(): Promise<void> {
    const was = sent;
    try {
        const r = await fetch(GRAFFITI_PATH, { cache: 'no-store', credentials: 'same-origin' });
        const j = r.ok ? await r.json() as GraffitiReply : null;
        if (was === sent) take(j);
    } catch { /* the next time */ }
}
let asks: Poller | null = null;
/** Asks while `near()`; returns a stop function. */
export function watchWall(near: () => boolean): () => void {
    const p = asks = poll(ask, () => (near() ? GRAFFITI_EVERY_MS : Infinity));
    return () => { p.stop(); if (asks === p) asks = null; };
}

/** Sends a change; true when the server took it. */
async function send(path: string, body: object): Promise<boolean> {
    if (graffiti.busy) return false;
    graffiti.busy = true; graffiti.note = ''; sent++;
    try {
        const r = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
        const j = await r.json() as Partial<GraffitiReply> & { error?: string };
        if (!r.ok) graffiti.note = j.error ?? 'Det gick inte. Försök igen.';
        // (somebody was there first, a staff's answer without the list: see how the wall is now)
        if (!take(j)) await ask();
        return r.ok;
    } catch { graffiti.note = 'Ingen kontakt med servern.'; return false; } finally { graffiti.busy = false; }
}
export const spray = (slot: number, parts: TagPart[]) => send(GRAFFITI_PATH, { act: 'spray', slot, parts } satisfies GraffitiRequest);
export const takeAway = (id: number) => send(GRAFFITI_PATH, { act: 'remove', id } satisfies GraffitiRequest);
/** For moderators and admins, signed in with their passkey (the server's rule: admin.ts). */
export const wipe = (id: number) => send('/api/admin/tag', { id });

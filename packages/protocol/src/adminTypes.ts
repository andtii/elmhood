// The admin page (/admin/, /api/admin): what the page and the Worker share. The Worker's side is
// admin.ts, which the page doesn't import. Design: docs/design/admin.md.
import type { PlayCount } from './plays.ts';
import type { Role } from './accounts.ts';
import type { PlayerKind } from './jointoken.ts';
import type { Tag } from './graffiti.ts';
import type { Note } from './notes.ts';

export const ADMIN_PATH = '/api/admin';

/** The longest a moderator bans for, and what throwing someone out is (minutes). */
export const MODERATOR_BAN = 7 * 24 * 60;
export const THROW_OUT = 10;
/** `bannedUntil` of a ban without an end (unix s: the year 2200). */
export const FOREVER = 7_258_118_400;
export const WHY = { min: 3, max: 200 } as const;

/** A player as staff see them: never an email address. */
export type AdminPlayer = {
    pid: string; kind: PlayerKind; name: string; role: Role;
    /** the game's owner: nobody acts on them */
    owner: boolean;
    /** unix s, null: not banned (or no longer) */
    bannedUntil: number | null;
    bannedWhy: string;
    /** pid of whoever banned them */
    bannedBy: string;
    lastSeen: number;
    online: boolean;
};

/** Something a member of staff did. `detail`: the reason, the new name, the note's text, a load
 *  test's setup. */
export type LogEntry = { at: number; byPid: string; byName: string; act: LogAct; pid: string; name: string; detail: string };
export type LogAct = 'ban' | 'unban' | 'rename' | 'note' | 'tag' | 'role' | 'load' | 'load-stop';

/** GET /api/admin/plays: how many times each song has been played, the most first (plays.ts) */
export type AdminPlays = { plays: PlayCount[] };

/** GET /api/admin. `online` null: the game server doesn't answer. */
export type AdminView = {
    me: { pid: string; name: string; role: Role };
    online: AdminPlayer[] | null;
    banned: AdminPlayer[];
    notes: Note[];
    /** the tags on the graffiti wall, the newest first */
    tags: Tag[];
    /** for admins only */
    staff?: AdminPlayer[];
    log?: LogEntry[];
};

/** The answer to everything staff do. `dropped` false: done, but the game server didn't answer, so
 *  the player may still be in the game. */
export type AdminDone = { ok: true; dropped: boolean };

/** `sign-in`: staff sign in with their passkey first; `reauth`: once more, for this. */
export type AdminError = { error: string; code?: 'sign-in' | 'reauth' };

/** Whether `me` may act on `them` at all: never on oneself or the owner, and only an admin on staff. */
export function mayAct(me: { pid: string; role: Role }, them: { pid: string; role: Role; owner?: boolean }): boolean {
    if (me.pid === them.pid || them.owner) return false;
    return me.role === 'admin' || (me.role === 'moderator' && them.role === '');
}

/** A running ban is its maker's, or any admin's, to change or lift. */
export function mayChangeBan(me: { pid: string; role: Role }, them: { bannedUntil: number | null; bannedBy: string }, nowSec: number): boolean {
    return me.role === 'admin' || (them.bannedUntil ?? 0) <= nowSec || them.bannedBy === me.pid;
}

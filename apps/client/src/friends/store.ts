// This player's friends (docs/design/friends.md): the list from the Worker (/api/friends,
// packages/protocol/src/friends.ts), handed to the game server as a signed pass so we may invite
// them, kept fresh by notices (a request, a yes, a removal: `notice list`) and a slow poll. Accounts
// only: a guest sees why not.
import { signal } from 'sigx';
import { FRIENDS_PATH, type FriendRequest, type FriendsReply, type GameInfo, type ServerMessage } from '@elmhood/protocol';
import { sendMessage } from '../net/net.ts';
import { poll, type Poller } from '../net/poll.ts';
import { canSignIn, isAccount } from '../account/store.ts';
import { askToJoin } from '../account/members.ts';
import { openPanel } from '../hud/panels.ts';
import { play } from '../games/state.ts';
import { hub } from '../games/hub.ts';
import { inviteFriend } from '../games/invite.ts';
import { lobbyScreen } from '../games/lobbyScreen.ts';
import { roster } from '../map/store.ts';
import { friendRows } from './rules.ts';
import { onGroupNotice, refreshGroups } from './groups.ts';
import { syncBlocks } from '../safety/store.ts';
import { watchLost } from './watch.ts';

/** An invitation to a game, from a friend. */
export type Invite = { from: string; name: string; game: number; at: number };

export const friends = signal({
    /** the list, once fetched */
    list: null as FriendsReply | null,
    /** why there is no list: a guest, signed out, no accounts on this server, the network */
    why: '',
    /** a short answer to the last thing done ("Hen sa nej nyss…") */
    note: '',
    busy: false,
    /** invitations waiting for an answer, newest last */
    invites: [] as Invite[],
    /** the panel is choosing whom to invite to this game */
    inviting: null as GameInfo | null,
});

/** An invitation is shown this long (ms). */
export const INVITE_MS = 60_000;
/** Ask the Worker again this often while the page is visible, if nothing told us sooner (ms). */
const EVERY = 120_000;

let poller: Poller | null = null;
let connected = false;

async function ask(init?: RequestInit): Promise<boolean> {
    try {
        const r = await fetch(FRIENDS_PATH, { credentials: 'same-origin', ...init });
        const b = (await r.json().catch(() => ({}))) as FriendsReply & { error?: string; code?: string; off?: boolean };
        if (r.ok && Array.isArray(b.friends)) {
            friends.list = b;
            friends.why = '';
            if (connected) sendMessage({ type: 'friends', pass: b.pass });
            syncBlocks(); // whom we block, as the game server must know it (safety/)
            return true;
        }
        if (r.status === 404) friends.why = 'off';
        else if (b.code === 'guest') friends.why = 'guest';
        else if (init) friends.note = b.error ?? `Det gick inte (${r.status}).`;
        else friends.why = b.error ?? 'Kunde inte hämta vännerna.';
        return false;
    } catch {
        if (!init) friends.why = 'Kunde inte hämta vännerna just nu.';
        else friends.note = 'Kunde inte nå servern. Försök igen.';
        return false;
    }
}

/** Fetch the list now. */
export const refreshFriends = () => ask();

/** A new pass (a group made or changed, groups.ts): keep it and hand it over. */
export function handPass(pass: string) {
    if (friends.list) friends.list = { ...friends.list, pass };
    if (connected) sendMessage({ type: 'friends', pass });
}

/** Ask, answer, remove, block or unblock, mute or unmute; tells the other one's client (if they are
 *  online) to look, unless it was ours alone (a mute, lifting a block). */
export async function friendAct(r: FriendRequest) {
    if (friends.busy) return;
    friends.busy = true;
    friends.note = '';
    const ok = await ask({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(r) });
    friends.busy = false;
    // a block reads like a removal to the other one (their list loses us), so it is told the same way
    if (ok && r.act !== 'unblock' && r.act !== 'mute' && r.act !== 'unmute') sendMessage({ type: 'notice', to: r.pid, kind: 'list' });
}

/** Invite friend `pid` to the game we are in. */
export function invite(pid: string, game: GameInfo) {
    sendMessage({ type: 'notice', to: pid, kind: 'invite', game: game.id });
    friends.note = 'Inbjudan skickad.';
    asked = { pid, at: performance.now() };
}
/** the last invitation sent: the server says nothing when it has gone, and why when it hasn't */
let asked = { pid: '', at: -1e9 };
const NOT_SENT = ['not online', 'not a friend', 'too many notices', 'friends need an account'];
/** The server's no (`message`, `said` in Swedish) to an invitation just sent: told where it was sent from, and it can be sent again. */
export function onInviteError(message: string, said: string) {
    if (performance.now() - asked.at > 3000 || !NOT_SENT.includes(message)) return;
    friends.note = said;
    if (!lobbyScreen.open) return;
    hub.note = said;
    lobbyScreen.invited = lobbyScreen.invited.filter((p) => p !== asked.pid);
}

/** A new connection: hand the pass over again (the server keeps it only per connection). */
export function friendsOnWelcome() {
    connected = true;
    if (!isAccount()) return;
    if (friends.list) sendMessage({ type: 'friends', pass: friends.list.pass });
    void ask();
    void refreshGroups();
}

export function friendsOnClose() { connected = false; watchLost(); }

/** A notice from another player. */
export function onNotice(m: Extract<ServerMessage, { type: 'notice' }>) {
    if (m.kind === 'list') { void ask(); onGroupNotice(); return; }
    if (m.kind === 'group') { onGroupNotice(); return; }
    if (m.kind === 'invite' && m.game != null) {
        // only from a friend (the server checked the sender's pass); one per friend, the latest
        if (!friends.list?.friends.some((f) => f.pid === m.sender)) return;
        friends.invites = [...friends.invites.filter((i) => i.from !== m.sender), { from: m.sender, name: m.senderName, game: m.game, at: performance.now() }];
    }
}

/** The invitation to show now: the newest still standing whose game is still there. */
export function currentInvite(now = performance.now()): (Invite & { g: GameInfo }) | null {
    for (let i = friends.invites.length - 1; i >= 0; i--) {
        const v = friends.invites[i]!;
        const g = play.games.find((x) => x.id === v.game && x.phase !== 'over');
        if (g && now - v.at < INVITE_MS && !g.players.includes(play.myId)) return { ...v, g };
    }
    return null;
}

export function dropInvite(from: string) { friends.invites = friends.invites.filter((i) => i.from !== from); }

/** Starts the slow poll and wires the lobby's "+ Bjud in". Once, at start. */
export function startFriends() {
    poller ??= poll(async () => { if (isAccount()) { await ask(); await refreshGroups(); } }, EVERY);
    inviteFriend.fn = (g) => {
        if (!isAccount() && canSignIn()) { askToJoin('invite'); return; }
        friends.inviting = g; openPanel('friends');
    };
    // a game's own lobby lists the friends online itself (games/GameLobby.tsx)
    inviteFriend.here = () => {
        if (!isAccount()) return { list: [], why: 'Skapa ett konto för att ha vänner att bjuda in.' };
        const rows = friendRows(friends.list?.friends ?? [], roster.players, play.games, play.myId).filter((r) => r.id >= 0);
        return { list: rows.map((r) => ({ pid: r.pid, name: r.name, id: r.id, busy: r.doing })), why: friends.list?.friends.length ? 'Ingen av dina vänner är inne just nu.' : 'Du har inga vänner här än: lägg till dem under Vänner i menyn.' };
    };
    inviteFriend.send = (pid, g) => invite(pid, g);
}

/** Incoming requests waiting: the menu's badge. */
export const waiting = () => friends.list?.incoming.length ?? 0;

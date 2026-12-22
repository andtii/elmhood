# Friends, calls and groups: plan (lane core/friends)

## What the player gets

- **Becoming friends** (accounts only; a guest is told "Skapa ett konto för att få vänner"):
  - "Bli vänner" on a player's card: tap their name tag, or a name in the map's people list or the chat panel.
  - They get a banner, "Ann vill bli vänner · Ja · Nej", live if online, otherwise the next time they come.
  - Either one can remove the other.
  - "Blockera" on the same card: a blocked player can't send you requests, call you, invite you or reach you in a group. Blocking also ends a friendship and stops a request.
- **Vänner in the menu** (a panel in zone D; see the first question for its key):
  - Friends online first, with where they are (the nearest named place or street from the search index) and what they do ("spelar discgolf, hål 4").
  - Buttons: **Gå till** (the map's jump, landing 2.5 m beside them, refused while they play a game or are in a closed hall, saying why), **Ring**, and for one in a lobby **Gå med**.
  - Then the friends offline, the requests waiting, and the blocked list (with "Sluta blockera").
- **Invites:** the lobby's "+ Bjud in" (inviteFriend.fn) opens the friends online.
  - The friend gets "Ann bjuder in dig till discgolf · Gå med · Nej tack", and Gå med uses the hub's join (jump + join).
- **Group calls:**
  - Ring a friend; they accept or decline (30 s).
  - Anyone in the call can add another online friend of theirs; people join and leave; the call lasts while two are in it.
  - It's voice between the members only, wherever they are, not positional: full loudness, a little left/right by where they stand.
  - While in a call, the proximity voice is off: nobody near hears you.
  - The bottom-left voice chip turns into the call ("Samtal · 3 · Lämna").
  - **At most 6** in a call. Every member sends its voice to every other (a mesh, no server mixing), so with 6 a phone keeps 5 WebRTC connections and uploads 5 Opus streams (~32 kbit/s each, ~160 kbit/s). That holds on mobile data and on a mid-range phone's CPU. At 8 (7 up, 7 down, 7 decoders) older phones start to crackle and the relay traffic doubles. The proximity mesh already stops at 8.
- **Groups with their own chat:**
  - Friends make a group: a name (the names' rules and blocklist), members from their friends (at most 12).
  - The creator removes members; anyone leaves; the group ends when its last member leaves.
  - The group's chat reaches members wherever they are. It is kept, so you read what was said while away: the last 200 lines, none older than 30 days. A member who leaves no longer sees it.
  - "Ring gruppen" starts a call with the members online (up to 6).
  - The town chat's word filter applies, plus the rate limit (5 at once, then 0.7/s), and someone banned can't write. Moderators act on players as now (ban); they don't read group chats (admin.md: staff never see chats).
  - The privacy page gets the new data: friends, requests, blocks, groups, and group chat kept 30 days. A deleted account deletes all of it.

## How it works

- **Store:** D1 tables in a new file `deploy/cloudflare/src/friends.ts`, created on first use like players.ts:
  - `friends(a, b, since)`, `requests(from, to, at)`, `blocks(who, whom)`;
  - `groups(id, name, owner, made)`, `members(group, pid)`, `lines(group, n, pid, text, at)`.
  - Kept out of players.ts, which claude-accounts' core-admin-roles lane works in.
  - The daily cron deletes lines older than 30 days and requests older than 30 days.
- **API:** `/api/friends/*` and `/api/groups/*` in the Worker, pure handlers with a store interface in `packages/protocol/src/friends.ts` (tested on the memory store and SQLite, like accounts). Dev: a Vite middleware against a file.
  - Rules:
    - only accounts;
    - not yourself;
    - not someone blocked either way;
    - at most 20 requests an hour and 200 friends;
    - a refused request can't be sent again for a day;
    - group chat lines at most 200 characters.
- **The game server learns who is friends** through a **signed pass**: after any change the client asks `/api/friends/pass`, and the Worker signs `{pid, friends, groups}` with `JOIN_KEY` (like the join token, 5 minutes). The client hands it over in `friends {pass}` on connecting and after each change. The server keeps it per connection and allows, only between friends (or members of the group):
  - relayed notices (`notice {to, kind: request|invite|call|group}`, rate limited), so a request, an invite, a ring or a new group line arrives at once;
  - **signaling for calls** across town: today `routeSignal` refuses players outside each other's interest area, so it gets an exception for players in the same call.
  - Without accounts (dev without JOIN_KEY) none of it is on.
- **Calls on the server** (`server/src/calls.velt`, like chat.velt, tested): ring, accept, decline, add, leave; who is in which call; at most 6; it ends with fewer than 2.
- **Calls on the client:** the voice mesh's selection becomes "the call's members" while in a call (`select.ts` gets a call mode, tested), with the same peer code, ICE and TURN relay; the panner is set to non-positional for call peers.

## PRs (each under ~3000 lines, each ready when green)

1. Friends, requests, blocking, the Vänner list with Gå till and Gå med, invites from the lobby's "+ Bjud in", the pass and notices on the server, privacy page.
2. Group calls.
3. Groups with their kept chat, and "Ring gruppen".

## Questions for the owner (I'll go with the first answer unless told otherwise)

- The panel key: V for Vänner? V is the voice panel today, so instead: no key, and the menu has it at the top with a dot for a waiting request.
- Can a friend see where you are? Yes (the map shows everyone already), but "Visa inte var jag är" in the list hides your place from friends: Gå till is then refused and only Ring is offered.

## Stage 1 as built (PR 1)

- "Bli vänner" is on players in the Vänner panel's "Spelare i stan" (nearest first, with a name search), not on name tags yet: the map and the chat panel are other lanes' and the panel covers every player online.
- The notices are `list` (ask the Worker again) and `invite`; a block is told like a removal (the other one's list loses you; they can't tell the two apart).
- No key for the panel; the menu's "Vänner" tile shows "n vill" for requests waiting.
- "Visa inte var jag är" isn't built: the map already shows everyone, so friends see no more than anybody with the map open. It waits for the owner's answer.

## Stage 2 as built (PR 2): group calls

- `calls.velt` keeps calls and rings; World checks accounts, the pass (a ring only to a friend) and the rate (shared with the notices). Each client hears its call (`call {call, members, names, ringing}`) when it changes, and a ring (`ring {call, sender, senderName, size}`) once.
- At most 6 in a call, rings counted (why: `CALL_MOST` in `packages/protocol/src/calls.ts`). A ring stops after 30 s; a call with fewer than two and no ring out ends.
- The voice mesh, in a call, holds calls with its members only and answers only them; the server lets their signaling through whatever the distance. No new connection type: the same `Peer`, the same relay.
- The names come with the call state, since a member across town is in no snapshot of ours.
- "Visa inte var jag är" and "Ring gruppen" wait for stage 3 (groups).

## Stage 3 as built (PR 3): groups with their kept chat

- `/api/groups` (`groups.ts`): make, add, remove (leave), rename, say; GET the list, or a group's lines after a number. Accounts only, as friends. The D1 tables `friend_groups` (GROUPS is a word of SQL's), `group_members`, `group_lines` sit in `deploy/cloudflare/src/friends.ts`.
- The pass gains `groups` (id and members' public ids), so the game server passes a group's `notice group` to its members online and lets them ring each other; `handleFriends` signs it with the groups too, so the two replies never hand over passes that disagree.
- The rate limit is counted from the kept lines in D1 (5 in 5 s, 40 a minute), so it holds across Worker isolates without a store of its own.
- What each player has read is kept on their device, not on the server: nothing new about them is stored for it.
- "Visa inte var jag är" still waits for the owner's answer.
- Fixed on the way: a ring and a notice took tokens from one bucket by two different clocks (`Date.now()` and `performance.now()`), so after a ring a player's notices were refused; both use `Date.now()` now.

## "Säg till när hen kommer" (wish #831)

- Chosen per friend, on the device, off until then. Built on the roster the panel already goes by, asked for only when the number online changes, so the game server has nothing new to do.
- Two who come and go within the same tick leave the number as it was: that arrival isn't told of.

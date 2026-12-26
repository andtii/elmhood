# Moderators, admins and the admin page

Agreed with the owner in December 2026. Replaces the Cloudflare Access idea in
[accounts-and-profiles.md](accounts-and-profiles.md): the page uses Elmhood's own sign-in.

## Roles

| | Builder | Moderator | Admin |
|---|---|---|---|
| Photo jobs (replacing invite links) | yes | | yes |
| See who's online | | yes | yes |
| Throw out, rename, ban up to 7 days | | yes | yes |
| Take down notes, handle reports | | yes | yes |
| Ban permanently, undo any ban | | | yes |
| Give and remove roles | | | yes |
| Blocked words, message to everyone in town | | | yes |
| See the log of who did what | | | yes |

Three fixed roles, no settings per person. The owner is an admin.

## Steps

1. **Roles and the admin page** (built): players online, search, putting out, bans, names, notes, staff, the log.
2. Block and report: a player blocks another for themselves, or reports them to the moderators.
3. Builders, blocked words, messages to the town.

## How a role is protected

- **Only the passkey counts.** An account can always be opened with a mailed code, so that nobody
  is locked out of their own. A moderator's rights can't be: `/api/admin` needs a session opened
  with a passkey, 12 hours old at most, 15 minutes for banning for good and for roles. The same
  goes for changing how a moderator's account signs in, or whoever reads their mail could add a
  passkey of their own. Their last passkey can't be removed while they have the role.
- **A new phone** gets its passkey from a device that has one: "Lägg till en annan enhet" in the
  account panel, or in the menu of `/admin/`, shows a QR code that the phone reads. On the phone
  `/admin/` says so as soon as it knows who it is, and offers staff none by mail.
- **Admins give and take every role on the page**, the admin role too (December 2026, the owner's
  wish), with the passkey shown in the last 15 minutes, and in the log. The first admin is made by
  `set-admin.sh`.
- **The owner** is the admin marked so (`players.owner`, only by `set-admin.sh --owner`). Nobody acts
  on them on the page: no ban, no new name, no role taken. So however an admin goes wrong, the owner
  stays and can put it right.
- A moderator acts on players, not on other staff; an admin on anyone but the owner; nobody on themselves.

## Banning

- One thing, for any length: "Släng ut" is a ban of ten minutes. It is on the player's row
  (`banned_until`, `banned_why`, `banned_by`), the reason is for the player to read, and a moderator
  can't shorten or lift a ban an admin or another moderator gave.
- The Worker gives a banned player no join token. The tokens they have are good for 5 minutes yet,
  so the game server is told to drop the player and hold the pid out for as long.
- Coming back as somebody new: when a banned player's browser asks to join, the address it asks
  from (hashed with `JOIN_KEY`; an IPv6 household as one) makes no new guests for at most a day.
  Those who already are players there aren't touched. An account deleted while banned leaves its ways in, hashed,
  barred until the ban is over. It stops the careless, not the determined: guests are free.
- A name taken away becomes "Namnlös 1234"; the player may pick any but the old one.

## The game server

The Worker knows who may do what, the game server who is online. The Worker's Durable Object sends
it orders, `POST /orders` on the container's own port with an `x-order` header: the order as JSON
with a time it runs out, signed with `JOIN_KEY` (and marked as an order, so that no join token is one
and the reverse). Nothing routes `/orders` from outside, and without the signature it answers 403.
A game server that sleeps isn't woken: nobody is online. If it doesn't answer, the ban still holds
at the Worker and the page says the player may still be in the game.

## What staff see

Names, guest or account, when last seen, bans, notes. Not email addresses, and no chats: they
aren't kept. What staff do is logged (`staff_log`) for a year.

## Servern

How the game server is doing: `GET /api/admin/server?since=<ms>`, for all staff, with the passkey as
everything else here. Numbers only: no names, addresses or chat text. Nothing of it is in `/health`.

- **The server counts, the Durable Object remembers.** The server takes a sample a minute
  (`server/src/stats.velt`) and has the last hour in memory. The Durable Object fetches the new ones
  with a signed order (`stats`) every 5 minutes while the server is in use, just before a deploy
  stops it, and when staff look (which writes nothing). It keeps a day, one value per hour
  (`packages/protocol/src/serverKeep.ts`). A crash loses at most the last 5 minutes.
- **What the container can read of itself** (`machine.velt`): the cgroup's files, which have its own
  limits, how often it was held back and how often memory ran out. Tried in our image with 256 MiB
  and 1/16 vCPU under Docker. Without them the process's own memory and processor time, and the page
  says so. `/proc/meminfo` and `/proc/stat` tell of the whole machine, so they are never used. What
  can't be read is -1, shown as unknown.
- **Connections made, ended and refused.** A page that closes and a network that fails look the same
  to the server, so there is no count of dropped ones.
- **Every start and why**: a new version, a changed secret, woken from sleep, a crash with its exit
  code, or unknown when nobody saw it stop.
- **Looking never wakes it, and never keeps it awake.** Every way in passes the Durable Object. Once the
  server has said that nobody is connected and nothing has come since, it isn't asked again. Cloudflare
  doesn't promise what resets its sleep timer, so when that has lasted 10 minutes and somebody looks,
  the Durable Object keeps the rounds, asks once more, and stops the container itself (`Quiet`). Somebody who comes just
  then waits for the stop and gets a new server.
- **The line on top** (`strains` in `serverStats.ts`): strained when memory is over 80 %, memory has
  run out, the processor is held back in over 20 % of a minute's periods, two ticks are over 100 ms
  apart, or a source has failed 3 times in a row. The 20 % and the 3 are guesses, to be set from real days.

## The page

A menu down the left side: Översikt, Spelare (I stan nu, Sök, Avstängda), Ordning (Anmälningar, Lappar), Servern
(Läget nu, Belastningstest), Dev (Tavlan, Epics, Pull requests), Stan (Hälsningstavlan, Lyssningar) and Team (Personal, Logg). From 700 to 1100 px it is a
rail of icons whose sub-menus fly out, and on a phone a bar at the bottom and a drawer. Each page has an address
(`/admin/#lappar`; `apps/client/src/admin/pages.ts`), so back, reload and links work. A moderator's menu lacks what
only admins have; the server refuses it too.

Light or dark follows the device, until the switch at the foot of the menu says one of them (kept on that device).
Every colour is a variable in `admin.css`, one value for each.

## Dev

For admins only: the project's develop board (GitHub issues, epics, assigning, Claude), in the menu
under Dev. `/admin/#dev` opens the board and `/admin/#dev/12` opens issue 12 on it, as the mail and the banner in
the game do. Design: `docs/design/develop.md`.

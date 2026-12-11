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

# Load tests from the admin page

An admin sets up a test in /admin/ ("Belastningstest", beside "Servern"), runs it, plays in the same town meanwhile, and
compares it with another run afterwards. Status: design, nothing built.

## The test players

Real WebSocket connections, in by the same door as everybody (the town's Durable Object, then the container), so the
sockets, the JSON and the sending are measured too. What a real client sends, from `apps/client/src/net/net.ts`:

| Message | How often | A test player |
|---|---|---|
| `hello` (signed join token) | once per connection | the same |
| `state` (about 170 characters) | 15 a second, standing still too | the same, each at its own moment in the 67 ms |
| `teleport` | on a jump, at most 1 a second | a few jump, about every 2 minutes |
| `bike` take / leave | getting on and off | 1 in 10 rides, from the real stands |
| `map` | when the map is opened | only one, once, to find the player to gather round (below) |
| `bodies`, `claim` | 15 a second, only while moving a ball or crate | not sent: the test says nothing of them |
| `signal`, `chat`, `friends`, `game`, HTTP (`/trains`, `/buses`, …) | now and then | never |

They walk (3 m/s) and run (7 m/s) between doors, shops and benches, stop, wave, jump, turn back, and cross between
interest areas. One in 20 leaves after a while and comes back as the same player.

- **Where:** spread over Älmhult, or gathered within 40 m of Stortorget, the station, or an online player (where they
  are at the start, from the map's roster). Only Älmhult: it is the town whose walking network we use first.
- **Walls and ground:** they follow the townsfolk's walking and cycling networks, which keep 0.75 m from walls. The build
  writes both, with a height at every point (the tile's ground and the pavement's `lift`, points added where the ground
  bends more than 5 cm between two) and the bicycle stands, to one file of the client build. It is fetched only when a
  test starts, so the Worker's own code doesn't grow with it.

## Where they run

- **`LoadTest`**, a new Durable Object class, EU as the town. One object leads: setups, results, start and stop.
  Others hold 25 players each, so 100 players are 4 objects. Nothing exists, and no alarm is set, while no test runs.
- Cloudflare holds an object for an open outgoing connection for 15 minutes at most. The leader therefore asks every
  object for its figures every 5 seconds, which also keeps it there. That this is enough for a longer run is seen only live.
- **Is the test measuring itself?** Each object measures how late its own 15-a-second timer comes. The page shows it beside
  the server's figures, and a run where it passed 20 ms at the 95th percentile is marked "testet hann inte med". Objects of
  one class may share a thread at Cloudflare, so 25 is a guess until measured: first with 10, 25 and 50 in one object locally.
- **How late snapshots come:** the snapshot's own time `t` against its arrival, less the smallest difference that
  connection has had. It is measured beside the server, so a player's own network isn't in it.

## Rules that must hold

- **Who:** only an admin, with a passkey sign-in at most 15 minutes old (as for roles). Stopping needs no new sign-in.
  Both are in `staff_log`. No path from outside: only the Worker's admin API reaches the objects.
- **Marked:** the join token says `test: true`, so `Peer` and the map's roster say it. Names "Test 12", ids starting `t_`.
  No rows in D1, and `/api/join` and its limits aren't involved.
- **Not counted:** `online`, `/health` and the admin's list leave them out. "Servern" shows them by themselves, a new last
  column in the minutes. That column also marks the test on the curves.
- **Not called, not chatted with:** the client leaves players marked `test` out of voice calls, the chat prompt and the
  map's people list (grey dots on the map). Clients from before this would still try to call, so the server drops
  signals to a test player without an answer. The new field is left out for real players, so an old client meets nothing
  new in them, and a new client reads a missing field as a real player.
- **It stops** at its time; on Stop; when the server is too strained (on unless turned off for the run); before a deploy or
  a restart (the town's object tells the leader, and a lost server is never called back to life by the test); at the traffic
  cap; and when an object hasn't heard the leader for 20 seconds. Then every socket is closed and the leader asks the
  server how many test players are left: it must be 0, and the result says so. Tested for each of these ways.
- **Too strained** (a guess, to be set from real runs), for 15 seconds in a row: every fifth update later than 100 ms, or
  snapshots over 250 ms late at the 95th percentile, or memory over 90 % of the limit; or at once when the server doesn't
  answer twice. The first limit of "Servern" that was passed is noted with its time and number of players: "först ansträngt".
- The server goes to sleep as usual 10 minutes after the last connection. The test asks for no buses, trains or planes.

## Caps and cost

Proposed, in one place: **100 players, 30 minutes, 30 GB sent, one test at a time.**

A crowd costs the square of its size: everybody gets everybody (about 110 characters each) 15 times a second.

| An hour of | Sent by the server | Traffic, at most | Objects |
|---|---|---|---|
| 50 gathered | about 15 GB | $0.37 | $0.07 |
| 100 gathered | about 60 GB | $1.50 | $0.14 |
| 100 spread (some 10 in sight of each) | about 6 GB | $0.15 | $0.14 |

Calculated, not measured, and before what the plan includes each month (1 TB of traffic, 1 million requests, 400,000 GB-s),
which the players use too. Prices: $0.025 per GB out of a container in Europe; $0.15 per million requests, 20 incoming
WebSocket messages being one; $12.50 per million GB-s, 450 GB-s per object and hour. Cloudflare's pages don't say whether
traffic from a container to an object, or messages the town's object only passes on, are charged: both are counted here.

## Results

Each run is a row in the leader's storage (the last 50, and 20 saved setups): the setup, the game's commit, who started it,
players wanted, connected and lost, bytes a second to and from a player, snapshots' lateness, time between updates and work
in them, memory and processor, the test's own delay, first strained by what, stopped why. Two can be put side by side.

## Reused / broken out

- `townsfolk/net.ts`, `walk.ts` and `ride.ts` move from the client to `packages/walk`; the townsfolk, the build scripts and
  the test players use the same files.
- `packages/load`: the player, the group of players and the leader's rules, all pure, with the socket, clock and storage
  passed in. The Durable Objects, `pnpm dev`'s admin page and `pnpm load --players 50 --minutes 2 --where torget` (against a
  local server only) run the same code.
- The curves, the server's minutes and `strains` from "Servern"; bicycle places from `bikes/stands.ts`; the sign-in rule of
  roles. `link-soak.ts` and `traffic-live.ts` step the cars' rules without sockets, or only listen, so nothing is taken from them.

## Order of the work

1. The mark: token, `Peer`, counts, voice, chat, map. Worth having live before the first test, for clients that stay open.
2. `packages/walk`, the file with heights, `packages/load`, `pnpm load`. Measure 10, 50 and 100 locally.
3. The Durable Objects and start, watch and stop on the page. **Pull request 1** (1 to 3; the mark by itself first if it grows).
4. Saved setups, the kept results and two side by side. **Pull request 2.**

Can't be known before the first live run: whether the container's 1/16 of a core carries 50 in a crowd, what an object
carries at Cloudflare, and whether the 5-second check keeps it past 15 minutes.

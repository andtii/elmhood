# Load tests from the admin page

An admin sets up a test in /admin/ ("Belastningstest", beside "Servern"), runs it, plays in the same town meanwhile, and
compares it with another run afterwards. Status: built, not run on elmhood.com yet.

## The test players

Real WebSocket connections, in by the same door as everybody (the town's Durable Object, then the container), so the
sockets, the JSON and the sending are measured too. What a real client sends, from `apps/client/src/net/net.ts`:

| Message | How often | A test player |
|---|---|---|
| `hello` (signed join token) | once per connection | the same |
| `state` (about 170 characters) | when the last one no longer holds, at most 15 a second: five on the move, one in two seconds standing still | the same, each at its own moment in the 67 ms |
| `teleport` | on a jump, at most 1 a second | a few jump, about every 2 minutes |
| `bike` take / leave | getting on and off | 1 in 10 rides, from the real stands |
| `map` | when the map is opened | only one, once, to find the player to gather round (below) |
| `bodies`, `claim` | 15 a second, only while moving a ball or crate | not sent: the test says nothing of them |
| `signal`, `chat`, `friends`, `game`, HTTP (`/trains`, `/buses`, …) | now and then | never |

They walk (3 m/s) and run (7 m/s) between places 250 m apart at most, stop, wave, jump, turn back, and cross between
interest areas. Each has a look of its own, as real players do: what a crowd costs a phone to draw is half the question. One in 20 leaves after a while and comes back as the same player.

- **Where:** spread over Älmhult, or gathered within 40 m of Stortorget, the station, or an online player (where they
  are at the start, from the map's roster; nobody is followed, and who it was is not kept). Only Älmhult: it is the town whose walking network we use first.
- **Walls and ground:** they follow the townsfolk's walking and cycling networks, which keep 0.75 m from walls. The build
  writes both, with a height at every point (the tile's ground and the pavement's `lift`, points added where the ground
  bends more than 5 cm between two) and the bicycle stands, to one file of the client build. It is fetched only when a
  test starts, so the Worker's own code doesn't grow with it.

## Where they run

- **`LoadTest`**, a new Durable Object class, EU as the town. One object leads: setups, results, start and stop.
  Others hold 25 players each, so 100 players are 4 objects. Nothing exists, and no alarm is set, while no test runs.
- Cloudflare holds an object for an open outgoing connection for 15 minutes at most. The leader therefore asks every
  object for its figures every 5 seconds, which also keeps it there. That this is enough for a longer run is seen only live.
- A question the server doesn't answer is asked once more at once: it closes idle connections, sometimes just as one is used.
- **Is the test measuring itself?** Each object measures how late its own 15-a-second timer comes. The page shows it beside
  the server's figures, and a run where it passed 20 ms at the 95th percentile is marked "testet hann inte med". Objects of
  one class may share a thread at Cloudflare. On a Mac 100 in one process came 3 ms late at most, so 25 is careful.
- **How late snapshots come** is counted from when their update was due, and made of the steps below.

## What a message costs

Most of what the server does with players in town is sending and receiving. 50 players spread out, a whole core to itself, `VELT_RESCUE=0`,
one minute a run: three as they were (750 snapshots a second), two with a third of the snapshots, two with a third of the players'
states. The cars' step is the same work in all of them, and each run's figures are held against it, as the computer's speed changed:

| µs of processor time each | A snapshot out | A state in |
|---|---|---|
| The whole server | 24 | 39 |
| of it in the kernel | 16 | 16 |
| of it our own code | 4 | 7 to 10 |

So 42 of its 57 ms a second were messages. Docker's network is in it, and Cloudflare's may cost something else.

**Who gets a snapshot** (`server/src/snapdue.velt`): whoever it says something new. At once when it is of somebody within 80 m, at every third
update when they are farther off, and every two seconds at least. Who comes into view, goes, or has a new name, and the
games, go out at once. The same recorded walks (`traffic-walk.ts`, 3 minutes) through `World`, before and after
(`server/tests/session.bench.velt`): the cars, the games and who they are were the same to the character.

| Players, spread | Snapshots a second before | after | Characters in them before, MB | after |
|---|---|---|---|---|
| 10 | 150 | 21 | 5.1 | 1.0 |
| 25 | 374 | 103 | 26.4 | 9.5 |
| 50 | 749 | 331 | 106.0 | 60.8 |
| 100 | 1,492 | 749 | 277.9 | 163.4 |

**When a page tells its state** (`packages/protocol/src/stateSend.ts`, the page and the test players alike): when the last one no longer holds. Somebody
5 cm off the line its speed gave, turned by 6°, half a metre a second faster or slower, or doing something else, is told at once; else five times a second
on the move and every two seconds standing still. In the walks above that is 208 states a second with 50 players, not 749, nearly all of them the five a second of
those who walk and ride. The others draw them on by their speed, and each state at the time the server read it (`Entity.at`), so a simulated walker that
tells three times a second is drawn as evenly as one that tells fifteen (`apps/client/src/net/samples.test.ts`).

A test player gets its snapshots by the same rule, so one that is alone has few of them: a report's times are from those that were sent.

## The steps

Where a late snapshot lost its time. While test players are in town every snapshot to one of them carries its own steps
(`steps`, `packages/protocol/src/loadSteps.ts`); real players get one number (`ask`, below), and nothing is measured without a test.

| Step | From what |
|---|---|
| work | the server worked on an update: this one, or the one before that ran over its time |
| stood still | it was in the middle of one and got no processor: the clock less the thread's processor time |
| began late | nothing was in the way, and still the update began after it was due |
| waited for a receiver | the update before waited for its sends: one who doesn't take what is sent (over 1 MB queued) holds everybody |
| on its way out | from handed over until a task queued after its own and at most seven others' writers got its turn: each of them has been written to its socket then. Told by a later update, however long it took |
| the way | the rest until the test has it: its arrival less that, less the quickest that connection has had, and never more than its way there and back was longer ("What the clocks do isn't lateness") |

- **They add up exactly**, snapshot by snapshot. Two machines' clocks differ, so of the way only what is more than the quickest
  is known: the constant part (a ping) is in no step. If the clocks go apart during a run, that is in it too: how much they do hasn't been
  measured (next part). A Worker's clock has whole ms.
- **So these rest on two clocks:** how late snapshots come ("sent 50", "sent 95"), the way, the latest twentieth and with it the bottleneck, and the
  players' own news on its way in. (The way is held to one since: "What the clocks do isn't lateness", below.) In a container on one's own machine both ends have the same clock. Everything else is one clock's.
- **The bottleneck** is named from the latest twentieth of the snapshots, when one step has more than half of their lateness;
  else the report says that it can't be told (`bottleneck` in `packages/load/src/steps.ts`). "Stood still" also wants a sign of it:
  the kernel's count of periods held back, time taken from the machine (`steal`), or updates far longer on the clock than in processor time.
- **A server without a processor is late with everything**, also with writing out and with taking what comes in, so then the
  steps don't tell them apart. When it has no processor left (`SPENT`, below) the report names that, with what was seen inside the server and on
  the way; with only a sign of it the way, or a receiver, is never named: the report says that it can't be told, with both figures.
- **Beside them, every 5 seconds:** an update's parts on the clock and in processor time, the test players' own news on its way
  in, the processor time of reading it, of the whole server and of each kind of thread (`/proc/self/task/*/schedstat`), the processors
  the machine shows, and what waits in the network's queues (`/proc/net/tcp`). The figures of a beat are the beat's, not the last minute's.
- **In the system's kernel**: the part of the whole server's processor time that went to sockets, timers and waking threads. It cuts
  across the other rows: what an update spends in the kernel is in both.
- **What the measuring costs**: 0.5 to 1.3 ms of processor a second with 50 to 100 test players, as every report says. Following
  the writing in groups of eight is 0.06 of it at 100 players (one mark for all of them: 0.006).
- **What can't be seen:** Cloudflare runs a container in a small virtual machine, so a limit set outside it isn't visible inside
  (no limit, never held back). Whether time taken from that machine shows there as `steal`, or is counted as the server's own work, isn't
  documented. In the latter case "work" is far more than the same players cost in the table below.
- A thread's processor time is read with C's `clock_gettime`, which Velt 0.6 has nothing for: the package `server/clock`.

### There and back, on one clock

With 25 players (2026-12-16) the typical lateness on the live server climbed from 46 to 114 ms in two minutes, while 95 % stayed within 165 to 198 ms.
With 50 it stood at 165 ms for five minutes. Lateness can't say whether that was the way, the clocks or the zero it is counted from, so this is measured beside it:

- **There and back:** a test player's news says when it was sent, by the test's clock. Its next snapshot gives that back (`echo`) and when the server read it;
  the snapshot's own time and `SINCE` say when it was handed over. What is left when the server's time with it is taken away is the way in and out together,
  with all that waits on it (the sockets' queues, a server that stands still before it has read or after it has handed over). Each is counted once.
  The report has the quickest, half of them and 95 % for every 5 seconds.
- **The quickest way out, and in**, for every 5 seconds against the connection's first (`Trips`, the middle one of the connections). Each needs both clocks, so
  only the change is known. Clocks that go apart make one longer and the other as much shorter, and there and back stays. A way out that gets longer does it alone, and there and back grows with it.
- **Real players**: while a test runs their snapshots carry `ask`, the server's clock as it was handed over; the page's next state gives it back (`seen`) and how long the page
  had it (`had`). Here the server's clock measures. Sums only: who it was isn't kept. A page that is busy with a picture when a snapshot comes has that in it too.
  It costs some 12 characters out and 25 in, 15 times a second each, during a test only.

### What the clocks do isn't lateness

25 spread on the live server for two minutes (2026-12-16, version 2de7e31e): 95 % "237 ms late" in all eight rows, half of them from 55 up to 79, and 198 of the latest twentieth's
219 ms were said to be the way. There and back was 27 to 32 ms for half and at most 79 (once 95) for 95 %, all through. A snapshot's way out is a part of its way there and
back, so it can't have been 200 ms longer: the zero was wrong. It was the smallest difference between the two clocks a connection had ever had, so one wrong reading
made all after it late, for as long as the run went on. (In the two rows where the quickest way out jumped by −24 and −33 ms the quickest there and back was 0 ms, which no way can be: a clock had been
read wrong. 5 % that are always equally late are two connections of 25; the report doesn't say which, nor what made the first reading wrong.)

So now (`Follow` and `Quickest` in `packages/load/src/steps.ts`):

- **The zero** is the quickest of every two seconds, and of those the one that a quarter are below: one wrong reading doesn't move it.
- **The way is never later than there and back was longer** for that same snapshot, by the test's clock alone. One that brought nothing back (nothing new had come from its player)
  takes the longer of those before and after it. Both are at most too much, never too little, so the smaller one counts: there and back also has the way in, and what waited for the server to read it.
- The bottleneck and the stop for strain go by that lateness. **Runs from before this say too much**: "sent 50", "sent 95", the way and a bottleneck that blames it; their reports say so (`held` in a run is the new way). What was measured in a container on one
  machine had one clock and stands.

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
  answer twice. The numbers are in one place (`STRAIN` in `packages/load/src/runTypes.ts`), and the page says in plain words
  which of them stopped the test. The first limit of "Servern" that was passed is noted with its time and number of players: "först ansträngt".
- The server goes to sleep as usual 10 minutes after the last connection. The test asks for no buses, trains or planes.

## Caps and cost

Proposed, in one place: **100 players, 30 minutes, 30 GB sent, one test at a time.**

A crowd costs the square of its size: everybody gets everybody (about 110 characters each) 15 times a second.

| An hour of | Sent by the server | Traffic, at most | Objects |
|---|---|---|---|
| 50 gathered | about 15 GB | $0.37 | $0.07 |
| 100 gathered | about 60 GB | $1.50 | $0.14 |
| 100 spread (some 10 in sight of each) | about 6 GB | $0.15 | $0.14 |

Calculated (100 gathered for 2 minutes: 1.86 GB calculated, 1.82 measured), and before what the plan includes each month (1 TB of traffic, 1 million requests, 400,000 GB-s),
which the players use too. Prices: $0.025 per GB out of a container in Europe; $0.15 per million requests, 20 incoming
WebSocket messages being one; $12.50 per million GB-s, 450 GB-s per object and hour. Cloudflare's pages don't say whether
traffic from a container to an object, or messages the town's object only passes on, are charged: both are counted here.

The page says what a test will send and cost at most before it is started (`estimate` in `setup.ts`). It suggests 15 spread
players, 10 more a minute: a slow ramp finds where the strain begins in one run.

## Measured locally

15 December 2026, the server built with `--release` on an Apple M4, the test beside it (`pnpm load`), nothing lost and nobody
left in any run:

| Players | Sent to each | Server, of one core | Snapshots late, 95 % | Work per update, mean / longest |
|---|---|---|---|---|
| 25 at Stortorget | 42 kB/s | 2 to 3 % | 2 ms | 0.5 / 1.4 ms |
| 50 at Stortorget | 83 kB/s | 6.2 % | 3 ms | 1.2 / 2.4 ms |
| 100 at Stortorget | 165 kB/s | 10.8 % | 5 ms | 2.3 / 4.8 ms |
| 100 spread | 14 kB/s | 8.3 % | 7 ms | 2.3 / 21 ms |

**In a container with Cloudflare's limits** (`pnpm load --size lite`, the same server built for Linux, on the same M4; 2
minutes each, the test's own delay 2 to 3 ms). The first live runs, 50 and 100 spread on a `lite`, were all late. The
processor limit alone does that: there is no Cloudflare in these runs.

| Size | Players | Snapshots late, half / 95 % | Held back | Work per update, mean / longest | Cores used | Memory |
|---|---|---|---|---|---|---|
| `lite`: 1/16 core, 256 MB | 10 spread | 2 / 3 ms | 7 % | 1.2 / 131 ms | 0.034 | 23 MB |
| | 25 spread | 4 / 165 ms | 87 % | 21 / 331 ms | 0.050 | 23 MB |
| | 50 spread | 79 / 342 ms | 92 % | 48 / 388 ms | 0.054 | 30 MB |
| | 100 spread | 198 / 709 ms | 97 % | 78 / 363 ms | 0.056 | 27 MB |
| | 50 at Stortorget | 4 / 237 ms | 94 % | 23 / 320 ms | 0.050 | 34 MB |
| half a `lite`'s core | 10 spread | 2 / 285 ms | 96 % | 38 / 422 ms | 0.018 | 26 MB |
| `basic`: 1/4 core, 1 GB | 50 spread | 4 / 5 ms | 1 % | 2.2 / 7 ms | 0.082 | 23 MB |
| | 100 spread | 7 / 11 ms | 8 % | 4.3 / 39 ms | 0.166 | 24 MB |
| | 50 at Stortorget | 4 / 5 ms | 0 % | 1.1 / 3 ms | 0.074 | 21 MB |
| | 100 at Stortorget | 6 / 9 ms | 1 % | 2.7 / 14 ms | 0.160 | 33 MB |
| half a `basic`'s core | 50 spread | 4 / 9 ms | 35 % | 5.4 / 222 ms | 0.104 | 24 MB |
| | 100 spread | 11 / 114 ms | 89 % | 30 / 111 ms | 0.117 | 29 MB |
| | 50 at Stortorget | 2 / 5 ms | 16 % | 1.7 / 118 ms | 0.071 | 29 MB |
| | 100 at Stortorget | 7 / 114 ms | 94 % | 18 / 237 ms | 0.105 | 42 MB |

Cloudflare's core is slower than the M4's, how much isn't known: the halved rows show what half the speed does. With
snapshots within 100 ms at 95 %, a `lite` carries 10 to 25 spread players here (fewer than 10 at half the speed), a `basic` 100
(50 to 100). Memory is no limit. The wait comes all at once: a container is given its share of every 100 ms (6 ms on a
`lite`), and an update that needs more stands still until the next.

**What an update is made of**, 100 spread, two runs with timers in it, its slowest updates (some 6.6 ms): the cars 5 ms, who sees
whom 1 ms, writing the messages 0.3 ms. Players all over town have cars round each of them, so a spread crowd costs the server in
cars what a gathered one costs in messages. The single update of 21 ms didn't come back in those runs (the longest was 7.5 ms),
so it may have been the computer's own.

**How much processor the server needs, and idle worker threads.** Velt starts a worker thread per processor it sees, and on Cloudflare
it doesn't see the limit. Do idle workers use up the little a `lite` has? 50 spread, 1 minute each, in the order 1, 4, 10, 2 and
then mixed, the number of workers set by hand (`VELT_THREADS`):

| Workers | Snapshots late on a `lite`, 95 %, every run | With a whole core: cores used, two runs | Late, 95 % |
|---|---|---|---|
| 1 | 198, 198, 198, 198, 285 ms | 0.086, 0.079 | 5, 6 ms |
| 2 | 198, 237, 237 ms | | |
| 4 | 198, 237, 237 ms | 0.085, 0.078 | 6, 5 ms |
| 10 | 237, 237, 237 ms | 0.091, 0.086 | 5, 5 ms |

They cost little (10 workers some 6 ms a second more than one, the runtime's own monitor thread 4 to 5), and one worker doesn't help. What
does it is the need itself: 50 spread players take 0.08 to 0.09 of the M4's cores, a `lite` gives 0.0625. Single runs mislead:
25 players on a `lite` were from 9 to 114 ms late in seven equal runs.

**No spare workers (`VELT_RESCUE=0`).** One worker thread isn't all there is: Velt 0.6 starts up to four spare ones when a worker seems stuck
for 2 ms, which a server without a processor always seems to be. 50 spread, as it was against `VELT_RESCUE=0`, three runs of each on a `lite`, taken in turn:

| | With spare workers | `VELT_RESCUE=0` |
|---|---|---|
| The whole server, processor ms a second (a `lite` gives 62.5) | 61, 62, 62 | 58, 57, 58 |
| of it in the system's kernel | 26, 26, 27 | 20, 20, 21 |
| Worker threads | 5 | 1 |
| Held back, of the periods | 86, 92, 92 % | 56, 44, 62 % |
| Snapshots late, 95 % | 137, 137, 198 ms | 79, 46, 95 ms |
| With a whole core, one run: processor ms a second, late 95 % | 75, 27 ms | 59, 18 ms |

So the live container has it set (`deploy/cloudflare/Dockerfile`), and `pnpm load`'s has whatever is set there; `VELT_RESCUE=1 pnpm load …` measures the
other. What it costs: one long piece of work holds up everybody, for nobody else can take over. Keep long sums out of the server, or in pieces
(as pool's shots). Velt 0.7 has another scheduler: take it out then and measure anew.

**One processor.** `--size lite` and anything up to one core now runs on a single processor of the machine (`loadbox.ts`), as the live server
shows one. Over ten processors a small quota is handed out in slices that get stranded on those no longer in use.

**When the processor is used up.** The kernel's own counts in those runs and the rest of the same series (35 on a `lite`, 6 with a whole core), from when everybody was in. Every run
held back in over 75 % of its periods was late, and no other was by as much; so it was for every one that used over 85 % of its quota (the
rest goes to waste: a thread on another processor has to wait for a share of its own). These are the limits in `SPENT`:

| Players | Held back | Of its quota used | Late, 95 % |
|---|---|---|---|
| 10 on a `lite` (5 runs) | 1 to 10 % | 42 to 53 % | 2 to 3 ms |
| 25 on a `lite`, held back at most 75 % (9 runs) | 38 to 74 % | 76 to 88 % | 13 to 95 ms |
| 25 on a `lite`, more than that (1 run) | 80 % | 87 % | 114 ms |
| 50 on a `lite` (16 runs) | 76 to 92 % | 84 to 92 % | 198 to 285 ms |
| 100 on a `lite` (4 runs) | 93 to 95 % | 92 to 94 % | 342 to 591 ms |

It is no sharp line: in five runs afterwards, which the limits weren't chosen from, 50 on a `lite` were 342 ms late held back 66 % of
the time, and 25 were 237 ms late at 74 %. The steps named the processor there by themselves. Of the other three, 100 on a `lite` were past the limits (79 %, 90 % used),
100 with a way made 300 ms slower on a whole core got "the way" (269 of 284 ms), and 50 on a `basic` "none" (15 ms).

## Results

Each run is a row in the leader's storage (the last 50, and 20 saved setups): the setup, the game's commit, the real players online
during the run (how many), players wanted, connected and lost, bytes a second to and from a player, snapshots' lateness, time between updates and work
in them, memory and processor, the test's own delay, first strained by what, stopped why.

The report of each, as "Kopiera rapport" gives it, is also in D1 (`load_runs`: id, started, text; the newest 50), so that it
can be read without the page. It has the test's name and how many real players were in town, never who. The last one:

```sh
pnpm exec wrangler d1 execute elmhood --remote --json --command "SELECT text FROM load_runs ORDER BY started DESC LIMIT 1"   # in deploy/cloudflare
```

The container's limits are those of the size the Worker asks for (`sized` in `packages/protocol/src/containerSize.ts`) when the
server doesn't see them itself.

## Reused / broken out

- `townsfolk/net.ts`, `walk.ts` and `ride.ts` move from the client to `packages/walk`; the townsfolk, the build scripts and
  the test players use the same files.
- `packages/load`: the player, the group of players and the leader's rules, all pure, with the socket, clock and storage
  passed in. The Durable Objects, `pnpm dev`'s admin page and `pnpm load --players 50 --minutes 2 --where torget` (against a
  local server only) run the same code.
- The curves, the server's minutes and `strains` from "Servern"; bicycle places from `bikes/stands.ts`; the sign-in rule of
  roles. `link-soak.ts` and `traffic-live.ts` step the cars' rules without sockets, or only listen, so nothing is taken from them.

## Not known yet

Can't be known before the first live run: whether the container carries 50 in a crowd, what an object carries at Cloudflare,
and whether the 5-second check keeps it past 15 minutes.

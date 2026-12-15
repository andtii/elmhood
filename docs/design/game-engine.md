# One engine for every realtime game

**The problem.** A match runs on the page of whoever started it. The other player sees it late, only
two can play, and it dies with that page. The same code for it is written three times (courts,
badminton, arcade). **The answer.** The game server runs every match, in one engine that knows no
sport. A game fills in its rules and its drawing, nothing else.

## What a game fills in (`packages/gamekit/src/types.ts`, TypeScript that Velt compiles too)

```ts
export interface Play {                    // one match: its state, hidden in a class
  step(pads: (Pad | null)[], dt: number): Happening[];  // null: the game's own computer plays that seat
  pack(): number[];                        // the whole state, short enough to send 30 times a second
  unpack(n: number[]): boolean;            // false: not ours
  lead(seat: number, pad: Pad, dt: number): void;       // moves only what that seat steers; may do nothing
  score(): number[];
  over(): boolean;
}
export type GameDef = {
  kind: string; sides: number; seats: number;  // places for people, shared out over the sides
  hz: number; frames: number; longest: number; // steps a second, frames a second, ms at most
  make(opts: number[], seed: number): Play;    // opts: the court's size, the machine's table …
};
```

On the page a game also gives `draw(shown, seat)` and its keys. `pack` has one job in four places:
the frame on the wire, the save over a restart, what a reloaded page starts from, and what
prediction goes on from. (The computer's plans aren't in it: it makes new ones.) So a game can't get drop-out, joining or restarts wrong: it never sees them.
`num.ts` has `sin`, `cos`, `atan2` and the seeded chance, with the same bits in Velt and in the browser.

## What the engine owns

| Part | Where | What |
|---|---|---|
| The table | `gamekit/src/table.ts` (pure) | seats (who, side, away since, last pad), lobby to match, join under way (takes over a computer's seat), drop-out, the clock, pause, save and restore |
| The loop | `server/src/matches.velt` | steps and sends. Its own lock: pads go straight to it, and it never holds the world's. The world hears of starts and ends between its ticks. It starts with the first match and ends with the last |
| The follower | `gamekit/src/follow.ts` (pure) | jitter buffer, own skater ahead, easing |
| The session | `apps/client/src/court/session.ts` (each game its own until the arcade's PR makes one of them) | keys, gamepad and touch to pads, hidden tabs, the HUD's state, the end |

- **Dropping out.** The computer plays the seat from the next step; the seat is held `SEAT_HOLD_MS`
  and given back on return. With nobody present the match stands still, and ends when the seats run out.
- **Restart.** `GamesSave` gets `matches?` beside `rounds`; its version stays, so an older save is
  still read. The Worker's keeper (`gameSave.ts`) throws a save away when it has no rounds: it must
  count matches too (one line). At worst 20 s of play are lost; at a deploy hardly any, as it saves just before.
- **Full.** At most `MATCHES_MOST` at once, and no new one while the loop runs late: "Alla planer är
  upptagna just nu. Försök igen om en stund." The lobby stays.
- **Watching.** Anyone standing by a court or a machine can be sent its frames, without a seat.

## The wire: one family, `match`

| | |
|---|---|
| page → server | `pad {n, d}` (what we hold; `d` the stick to a hundredth and the buttons), `rest` (the tab is hidden: no frames, the computer plays), `back` |
| server → page | `seats {kind, opts, who, here}` when they change, before the first frame; `frame {d}`: the step, each seat's last pad and how long it has been held, the state, what happened in the last 30 steps; `end {d: score}` |

Who sits where comes from the lobby (`game` messages, as before): each player's side (`GameInfo.sides`, the `side` action), side 0 on seats 0, 2, 4 …, side 1 on 1, 3, 5 …; a player who joins under way takes a free seat of the side with fewer people.
Pads are numbered and go out when they change: a button at once, a moving stick at most 30 times a
second, once a second when nothing changes. Presses are counted, so one shorter than a step isn't
lost. A frame says which pad of each seat it has in it, so one text serves everybody. The page draws
its own player from the last frame plus its pads since (`lead`), eased over 0.1 s; everything else
from the buffer, 35–120 ms behind as the jitter asks, carried on at most 0.25 s when a frame is late.
`PROTOCOL_VERSION` goes from 3 to 4: an old page gets the new-version banner.

**The loop.** It wakes 30 times a second and takes the steps the clock asks for (two at 60 Hz, at
most 12 after a stall), then makes one text per match for all its pages; a match standing still
(counting down, nobody here) is sent twice a second. Each page has one sender: a page that can't keep
up gets the newest frame when it can, and nobody else waits for it.

## What each game drops

Lines as they are on `main`, tests not counted.

| Pull request | Goes | Stays |
|---|---|---|
| 1. Hockey, football, innebandy | `court/session.ts` 310, `frame.ts` 92, `sides.ts` 33, most of `server/src/court.velt` 123 | `team.ts` (moves to `packages/sports`), drawing, lobby |
| 2. Up to every outfield player | the two-seat limit (`TEAM_SEATS`) | choosing sides in the lobby (`side`), joining under way on a free seat, seats by side (s % 2) |
| 3. Badminton | `badminton/session.ts` 266, `frame.ts` 91, the rest of `court.velt` and its messages | `sim.ts` (moves), drawing |
| 4. Arcade: Luftpuck, Spårväxel, Dart | `arcade/link.ts` 107, the host half of `arcade/session.ts` (about 90), `server/src/arcade.velt` 209 | each game's rules, split from its drawing; machines for one stay on the page |
| 5. Pool, shuffleboard, disc golf, bangolf | five copies of seats, away, rekey, leave and join in `boardgames.velt` and the four rounds (some 400, to be counted then) | their shots, cards and clocks |

About 1,700 lines go; the engine is about 800. PR 1 stays under 3,000 changed lines, with
`team.ts` moving as it is; if it doesn't, the move is its own pull request first.

**What shouldn't move.** A turn-based game has nothing to step between shots, so it shares the table
(seats, drop-out, save, watching) and not the loop or the wire's frames. Two rules stay each game's
own: when somebody new may play (disc golf: from the next hole; pool: from the next rack), and what
an absent player's turn does (skipped, or a short clock). Pool's shot simulation keeps its budget.

## The proof

`gamekit/src/table.test.ts` has a made-up game, a tug of war, in under 100 lines. It imports nothing
but `types.ts`, and the tests take it through a drop-out, a return, a join under way, everybody gone,
and a save and restore. The same tests run in Node and in Velt. The browser check plays a hockey
match where one of two pages reloads.

## What it costs

Measured 2026-12-14 with release builds in a Linux VM on an Apple laptop, best of several
interleaved rounds with the VM kept awake (an idle VM puts timers off, and the laptop was busy:
earlier numbers here, 19 ms/s for one match, were that and not the server). CPU in ms per second;
`lite` (1/16 vCPU) has 62 a second for everything.

| | CPU ms/s |
|---|---|
| An empty Velt loop waking 60 times a second | 4–4.6 |
| The same, 30 times a second | 2.9 |
| A websocket send (mostly the kernel) | 0.026 each |
| 16 pages getting frames 30 times a second, one worker thread | 16.5 |
| Today's server, no players (traffic's `lanesFrom` searching every lane path twice a tick, fixed in its own pull request) | 8.75, then 2.9 |
| Today's server, 2 players walking, no live feeds | 12, then 9.3 |

- **The rules cost nothing**: a hockey step is 2 µs. What costs is waking up and sending, so the loop
  wakes 30 times a second, not 60, and a frame is one text for all its pages.
- The live feeds (trains, planes, buses) were not in these rows: what they cost is measured on the
  real container, whose `/health` says how the town's tick keeps its time (longest gap, its work), and
  in a daytime run here. `/health` also says how many matches run and how late their loop woke at worst.
- So `MATCHES_MOST` (`--matches`) is 2 until the container size is decided; a match is refused, with
  the lobby kept, when the loop runs late on average.
- Players in a match get the town 5 times a second instead of 15: they look at the court.
- A frame of hockey is 250–350 characters while the players stand at the face-off, more in play: about
  20 kB/s to each page with the town's snapshots (the relay was 8.7–11.3).

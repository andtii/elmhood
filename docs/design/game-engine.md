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
| The session | `apps/client/src/gamekit/session.ts` | keys, gamepad and touch to pads, reconnect, the HUD's state, the end |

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
| page → server | `sit {game or machine, side}`, `stand`, `watch`, `pad {n, d}` |
| server → page | `seats {kind, opts, seats: [{who, side, away}], you}` when they change; `frame {t, n: [last pad of each seat], d, e}`; `end {score}` |

Pads are numbered and go out when they change, at once. Presses are counted, so one shorter than a
step isn't lost. A frame says which pad of each seat it has in it, so one text serves everybody.
The page draws its own skater from the last frame plus its pads since (`lead`), eased over 0.1 s;
everything else from the buffer, 35–120 ms behind as the jitter asks, carried on at most 0.25 s when
a frame is late. `PROTOCOL_VERSION` goes up: an old page gets the new-version banner.

## What each game drops

Lines as they are on `main`, tests not counted.

| Pull request | Goes | Stays |
|---|---|---|
| 1. Hockey, football, innebandy | `court/session.ts` 310, `frame.ts` 92, `sides.ts` 33, most of `server/src/court.velt` 123 | `team.ts` (moves to `packages/sports`), drawing, lobby |
| 2. Up to every outfield player | | choosing sides, joining under way, in the lobby |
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

Measured 2026-12-14 with release builds in a Linux container on an Apple laptop that was busy with
other work, so take them as rough. CPU in ms per second; the live container (`lite`, 1/16 vCPU) has
62 a second for everything, `basic` (1/4 vCPU) has 250.

| | CPU ms/s |
|---|---|
| Today's server with traffic, 2 players | 24 |
| The same, 8 players | 40 |
| 1 hockey match, 2 pages, 60 steps and 30 frames a second | 19 |
| 4 matches, 8 pages | 22 |
| 8 matches, 16 pages | 44 |
| 8 matches, 48 pages | 44–69 |

- **The rules cost nothing**: a hockey step is 2 µs, so 8 matches at 60 steps a second take 1 ms.
  What costs is waking up and sending. So 60 steps a second stays; it is the frames that are dear.
- **`lite` carries one or two matches.** One match and its two players come to about 43 of 62; four
  with their eight to about 62, all of it. Held to 1/16 of this laptop's core, four matches alone
  stood still for up to 1.8 s at a time. A cloud core is probably slower than this one.
- **`basic` carries eight** with room to spare: about 100 of 250. Held to 1/4, the longest
  standstill was 0.3 s, and 0.15–0.2 s with no limit at all, which is this laptop's own noise.
- So `MATCHES_MOST` is 2 on `lite` and 8 on `basic`. `/health` gets how late the loop runs at worst,
  so the real container's numbers decide, not these.
- PR 1 also sends players in a match the town 5 times a second instead of 15: they don't see it.
- A frame is about 450 characters at 30 a second: some 13 kB/s to each page (today 8.7–11.3).

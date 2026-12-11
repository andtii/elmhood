# Games in Elmhood

Status: **the owner's answers are in** (2026-12-11, at the end). Nothing here is built yet, except kurragömma (below) and
the 9-hole course's tees, signs and baskets in tiles +2_-3, +2_-4 and +1_-4.

The owner's idea, like Rec Room: players standing by a board start a game together. The game is
a mode with its own controls, HUD and score, played by several players at once, and everyone is
back in the town when it ends or when they leave. The first game is disc golf on the 9-hole
course (Älmhult Discgolfpark). It is built so that the next games, at other boards and places,
reuse it.

## What is there already

Kurragömma (hide and seek, `server/src/hideseek.velt`, `apps/client/src/games/`) already has the
start of this:

- a `game` message (`create`, `join`, `start`, `found`, `leave`);
- every game in the snapshot (`GameInfo`: phase, players, time left);
- a lobby that the host starts, joining only within range of the host, and phases the server runs;
- the Lekar panel (zone D);
- the players in a round hidden from the town map.

The design below generalises that, and does not start again.

## The shared part: a game at a board

**A board is a place in the world where a game starts.** A tile declares its boards in
`town/tiles/<id>/games.json`: plain data, which the client finds by path like `halls.ts`, and the
server reads at start from `--town` like `roads.gen.json`. A board has an id, a kind
(`discgolf`), where it stands, how near you must be (8 m), and that kind's data (for disc golf the
course: tees, baskets, par, lengths, and the area of the course). The 9-hole course's board is the
course map board by tee 1 (`NINE_BOARD`). Today the course is `discgolf9.ts`. It moves into
`games.json`, or a test checks that the two agree.

**Finding a game.** Every board is on the town map (section 19): a marker with the game's name
("Discgolf, 9 hål"), and while a lobby is open there, how many are waiting ("2 av 4 väntar"). A tap
gives "Gå hit": the same jump as to a player, landing beside the board. So anyone in town can get
to a game quickly. The map's roster carries the open lobbies; there is no new message.

**Starting and joining.**

1. Walk up to a board: a prompt in zone E, "Spela discgolf".
2. Pressing it opens a lobby at that board, or joins the one already open there. Anyone within
   the board's range sees "Var med · Anna väntar (2 av 4)".
3. The one who opened it presses Starta. If they walk away, the next player becomes the host.
4. Starting needs only one player: disc golf alone is a fine game.
5. A full group (4 for disc golf) leaves the next players to open a second lobby at the same
   board.

The server keeps the list. Its checks:
- you are in at most one game;
- you are within range of the board;
- joining is possible only before the start.

**The mode.** While you play, the client is in the game's mode:
- the game's controls replace R (pick up) and the like;
- its HUD takes zone B (whose turn, the hole), zone D (the score card) and zone E (the throw);
- the menu has "Lämna spelet";
- flying and jumping to addresses are off, as in kurragömma.

You walk as usual, and everyone in the town sees you. Others don't see your HUD. They do see the
discs fly and lie.

**The end.** At the end of a round the winners are celebrated: the score card (zone D) with the
places, the winner's name large in zone B, a cheer and a burst of confetti over the basket that
everyone near sees. (AGENTS.md's "no celebrations" is about holidays; the owner wants the winners
celebrated.) Nothing is saved yet. Closing the card, or walking off, takes you back to the town,
where you stand.

**Leaving and losing connection.**

- **"Lämna spelet",** or walking 40 m outside the course's area (after a 10 s warning in zone B):
  you are out. Your strokes stay on the card, marked "lämnade".
- **Losing connection:** your place is kept for 2 minutes. Coming back with the same `pid`
  (section 20) puts you back in, with your score and your disc where it lay. Meanwhile your turns
  are skipped, so the others aren't held up. After 2 minutes you have left.
- **The host leaving** passes the host to the next player. The last player leaving ends the game.
- **The server restarting** loses games in progress, as kurragömma does today: it says so, and
  everyone is back in town.

**For the next game,** each kind is a module on the server with the same shape: `create`,
`join`, `start`, `act` (its own actions), `leave`, `tick`, and what goes into the snapshot. Each
also has a folder on the client: its mode, HUD pieces and controls. Kurragömma moves onto this
shape first, with no change to how it plays.

## Disc golf

**The bag.** Each player gets three discs, the usual kinds, which differ in speed and in how
they turn:

| Disc | Release speed | Shape of the flight |
|---|---|---|
| Driver | up to 24 m/s | far, fades left at the end |
| Midrange | up to 19 m/s | straight |
| Putter | up to 14 m/s | slow and true, for the basket |

1, 2 and 3 choose one, or a tap on the bag.

**Throwing.** On your turn you stand at your lie: the tee, or where your disc came to rest. You
walk there: it is a walk in the park, as the real game is. An arrow in zone B points to your disc
while it is yours to walk to.

- **Desktop:** aim with the camera (yaw for direction, pitch for height). Hold the mouse button
  or Space: a meter fills, and releasing sets the power. A and D tilt the disc while you hold
  (hyzer and anhyzer: it curves).
- **Phone:** drag back from the throw button like a slingshot. The length is the power, and the
  sideways part is the tilt. The camera aims as usual.
- **Gamepad:** the right trigger is the meter, and the left stick's sideways part is the tilt.

**The flight** is the thrower's to compute, like a thrown ball (stage c, section 13):

- A small pure integrator (`flight.ts`, tested) flies it with lift, drag, turn and fade from the
  disc and its tilt. It runs at the physics' 60 Hz.
- Rapier finds only what it hits on the way: a ray cast from step to step against the static
  world (ground, trunks, buildings) and the basket. Trees matter on this course.
- After a hit the disc skids on the ground, or is knocked down by a trunk or a wall and falls, in
  the same pure code (as built: no dynamic body, so every client settles the same throw alike).
  It keeps its nose's angle as it flies, so a falling disc meets the air from below and glides.
- **The basket:**
  - a disc into the chains' cylinder (as built: 0.32 m, 0.82..1.36 m up) loses its speed and drops into the
    tray;
  - a disc that comes to rest in the tray is in;
  - the band and the pole bounce it off.

**What the others see.** The thrower sends the throw once: disc, place, velocity, tilt and the
server time it left the hand. Every client flies the same disc with the same integrator, so all
see a smooth flight, as smooth as the trains and the cars. The thrower's client then reports
where it came to rest (`landed`). The others' discs move to that spot, which usually differs by
nothing; after a different tree hit, by a little.

**Turns and the score are the server's,** so nobody can cheat them:

- **Who throws** follows the real order. On the tee it is the lowest score on the last hole
  (the joining order on hole 1). After that, whoever lies farthest from the basket.
- **The strokes:** a throw adds one. A disc that lands outside the course's area, or doesn't
  come to rest within 15 s, adds one more and is played from where it was thrown (later, real
  out-of-bounds lines if the club's map has them).
- **The hole ends** when everyone's disc is in, or after 8 strokes (the card says 8).
- **What the server checks in a `landed`:**
  - it is from the player whose turn it is, after their `throw`, within 20 s;
  - it lies within the disc's longest flight (150 m) of the lie and inside the course's area;
  - "in the basket" means within 0.5 m of that hole's basket and at tray height;
  - anything else is refused, and the throw counts from the lie.

  The server can't check a flight it doesn't simulate (Velt has no physics engine, as for props),
  but a client can't move a disc into the basket or skip strokes.
- **What it keeps:** for each game, the hole, whose turn, and each player's lie, strokes per hole
  and state. It sends the card to the round's players in a message of its own when it changes
  (as built: not with every snapshot, which goes to everyone 15 times a second).

**The HUD:**
- **zone B:** "Hål 3 · par 3 · 62 m · Annas tur";
- **zone E:** the throw meter and the bag;
- **zone D:** the score card, "Protokoll": holes 1–9, par, each player's strokes, totals and
  over/under par.

It opens by itself between holes and at the end. Labels are Swedish. The end of a round
celebrates the winners (above).

**Sounds:** a disc's swish, and the chains' rattle in the basket (the client's existing sound
setup), quietly.

## What I would build first

Each step is its own pull request, with tests and a `browser-check` step where it fits.

1. **The shared part:**
   - boards in `games.json` read by the server and the client;
   - boards on the town map, with "Gå hit";
   - the prompt at a board, lobby, start, leave and host hand-over;
   - the mode and its HUD slots;
   - disconnect grace by `pid`;
   - kurragömma moved onto it, unchanged.
2. **Disc golf for one player:**
   - the bag, throwing on desktop, phone and gamepad;
   - `flight.ts` and the hits, the basket;
   - the server's strokes and lies;
   - the score card.
3. **Disc golf together:**
   - several players, turn order;
   - everyone seeing the same flight from the `throw`, the `landed` checks;
   - leaving and coming back;
   - a two-browser check (two players play hole 1).
4. **Later:** sounds, real out-of-bounds, the 18-hole course, other boards and games.

## The owner's answers (2026-12-11)

- **Getting to your disc:** walk. No button to jump there for now.
- **Finding the game:** the boards are on the town map, so anyone can get to a game quickly.
- **Group size:** at most 4 players.
- **The discs:** three different ones (driver, midrange, putter).
- **The end of a round:** celebrates the winners. Nothing is saved yet.

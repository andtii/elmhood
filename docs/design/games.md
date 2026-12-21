# Games in Elmhood

Status: **the owner's answers are in** (2026-12-11, at the end). Nothing here is built yet, except kurragömma (below) and
the 9-hole course's tees, signs and baskets.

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
course map board by tee 1. The holes are in `games.json` alone; the client draws the course from them
(`apps/client/src/discgolf/course/`).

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
can walk there using the direction arrow or choose “Gå till discen” after a throw. On entering
first person at a tee you stand in the centre of the mat facing the first bend or the basket.

- **Desktop:** throw mode releases mouse look. Drag the scenery to aim, then pull the disc
  back for power and sideways for tilt. Release to throw. Space runs the timed meter instead,
  with A and D for tilt.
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
  - as built: a DiscGolfPark Pro Target, the kind Älmhult has, with its 28 chains simulated link by link
    (`chains.ts`). The disc is a stiff plate among them: they take its speed or don't, and nothing is
    decided by a rule or by chance;
  - a disc that comes to rest in the tray or held by the chains is in; on top of the band it isn't;
  - the band, the rim and the pole bounce it off.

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

- **Getting to your disc:** walk or jump to your own confirmed lie from the landing card.
- **Finding the game:** the boards are on the town map, so anyone can get to a game quickly.
- **Group size:** at most 4 players.
- **The discs:** three different ones (driver, midrange, putter). Since round 3: six, below.
- **The end of a round:** celebrates the winners. Nothing is saved yet.

## Disc golf as Disc Golf Valley plays (the owner's round 3, 2026-12-12)

The owner wants disc golf to play like Disc Golf Valley (DGV). This plan covers how that game plays, what we build, the numbers behind it, and in what order. The mechanics come from public descriptions only (the game's patch notes and season news, reviews, its FAQ). Everything here is our own code, art and disc names.

### What DGV does, in short (from its public notes)

- **Throwing:** a slingshot. You pull back to set power, and the sideways part of the pull also sets hyzer or anhyzer. Backhand, forehand and putt are separate styles; backhand carries more power. A roller is a hard anhyzer thrown low.
- **Preview:** when you pick a disc, it shows the flight the disc makes thrown hyzer, flat or anhyzer.
- **Discs:** each has drag, lift, turn and fade. Drag runs from about 2.1 (drivers) to about 6.6 (putters), and lower drag means farther. Slower discs get more lift and less turn and fade. A bag holds 6 discs.
- **Wind:** shown on a gauge, fixed for every player on a hole. It changes both distance and line. Putters resist it more.
- **Ground:** downhill flies farther. Discs slide far after landing, a hyzer spike scoots forward, and a disc on its edge rolls.
- **Trees:** a disc may stop dead or be deflected, and leaves can knock it down.
- **Basket:** too much speed blasts through the chains or spits out, and a disc can drop in off the cage top.
- **Penalties:** a stroke for water and out of bounds; you play on from your lie.
- **Others' throws:** they fly live, with trails.

### 1. The flight model (`apps/client/src/discgolf/flight.ts`, pure, deterministic)

The step stays at 60 Hz, and every client flies the same throw alike. What changes:

- **Air-relative speed.** Lift, drag and the disc's roll use the speed through the air, `va = v − wind`.
  - That gives the real wind rules by itself: a headwind adds airspeed, so the disc turns more (flies more understable), and a tailwind takes it away, so it fades earlier (more overstable).
  - A crosswind drifts the disc and lifts or pushes down a banked one.
- **Wind near the ground is weaker:** `wind × clamp(0.45 + 0.04 × metres above the ground, 0.45, 1)`. Under the trees it is half; above 14 m it is full.
- **Lift and drag** (from frisbee wind-tunnel work, tuned to the distances in the table below):
  - `CL = CL0 + 1.9 α`, where `CL0 = 0.10 + 0.035 × glide`;
  - `CD = CD0 + 0.7 α²`, where `CD0 = 0.20 − 0.009 × speed`;
  - stall at α 0.35.
- **Turn and fade** are a roll rate, set by how fast the disc flies compared with its own best speed `v★ = 13 + speed` m/s:
  - `u = |va| / v★`;
  - `roll = hand × (−0.55 × turn × ramp(u from 0.75 to 1.0) + 0.45 × fade × ramp(u from 0.7 down to 0.3))`, in rad/s.
  - Thrown slower than its best, a disc turns less and fades sooner. That is the real reason a beginner's distance driver just hooks left.
- **Hand:** +1 for a right-handed backhand, −1 for a forehand, which mirrors turn and fade. A putt has hand 0 (no turn or fade) and only flies straight and slow.

### 2. The bag: six discs, our own names

The numbers are Innova-style speed, glide, turn and fade, shown on the disc's card.

| Key | Disc | Kind | Numbers | v★ (m/s) | Flat, calm, full power |
|---|---|---|---|---|---|
| 1 | Möckeln | putter | 2 · 3 · 0 · 1 | 15 | ~55 m |
| 2 | Lilla Sjön | midrange | 5 · 5 · 0 · 1 | 18 | ~70 m |
| 3 | Vinden | understable midrange (turns right) | 5 · 5 · −2 · 0 | 18 | ~72 m, right |
| 4 | Haganäs | fairway driver | 7 · 5 · −1 · 2 | 20 | ~85 m |
| 5 | Stormen | understable driver | 10 · 5 · −3 · 1 | 23 | ~95 m, S-curve |
| 6 | Kroken | overstable driver (hooks left) | 12 · 4 · 0 · 3 | 25 | ~95 m, hard left |

- **Arm speed:** at most 24 m/s backhand and 21.6 m/s forehand (90 %). A putt is at most 12 m/s.
- So nobody throws the fastest driver at its best speed. It flies far, but fades early unless thrown with some anhyzer, as in real life.
- The distances are a little longer than an amateur's, as DGV's are. The course's holes are 45–110 m, so the fairway driver is the everyday drive.

### 3. Wind: the same for everyone in a round, from the town's weather

- **Where it comes from:** the town's weather is already the same on every client (`environment.wind`, `windDirection`, from SMHI and the road station by the server clock). The game server doesn't read it.
- **Setting it for a hole:** when a hole starts, the first client that sees no wind on the card reports its wind (`golf {action: 'wind'}`). The server keeps the first report and clamps it to 0..14 m/s.
  - It varies the wind per hole by a hash of game and hole (±25 % strength, ±20° direction), so holes differ.
  - It multiplies by the course's shelter: a new `wind` field in its `games.json`, 0.6 for the park.
  - It puts the result on the card: `wind: {v, from}`.
- **No report** within 3 s (no forecast): a seeded 1–4 m/s.
- **During a hole the wind is steady**, with no gusts, so a throw's flight is the same for everyone and between throws.
- **HUD:** an arrow in the game bar, turned to your view, with its strength in m/s ("↗ 3,2 m/s"). It turns as you aim.

### 4. Controls

The camera aims the throw, as now: yaw is the direction, pitch the height. The throw itself:

| | Phone | Desktop | Gamepad |
|---|---|---|---|
| Power | Pull back from anywhere on the right half: the length is the power | Hold the mouse button or Space: the meter runs | Hold RT: the meter runs |
| Hyzer / anhyzer | The sideways part of the same pull (as DGV), up to ±45° | Q / E in 5° steps (or A / D while holding) | Left stick sideways |
| Style | Chips: Backhand · Forehand · Putt | F cycles them | Y |
| Disc | Tap the bag (6 discs) | 1–6 or the mouse wheel | LB / RB |
| Look and aim | Drag on the left half | Mouse | Right stick |

- **Power and accuracy.** The meter goes to 110 %. 85–100 % is the green zone.
  - Past 100 %, the release angle and direction go off by up to ±6° and ±3°.
  - It is the thrower's own randomness, decided before the throw is sent, so others fly the same throw.
- **Putts:** within 12 m of the basket the style turns to Putt by itself (the "Recommended" default, as DGV). The meter's range then covers 0–12 m/s, so a putt is fine to set.
- **Preview line:** while you aim, a dotted line on the ground shows the first 60 % of the flight for the current disc, style, angle and power.
  - It ignores wind and trees, so judging those stays the player's job. It is the same integrator, run at 10 Hz.
  - On the disc's card, a small drawing shows its line thrown hyzer, flat and anhyzer (as DGV).
- **Camera:** it follows your disc in flight (already built in #290).

### 5. Ground, trees, basket

- **Landing:**
  - A disc landing flat skids, slowing faster on grass than on a path. On a slope it slides on downhill.
  - A shallow, fast landing (under 15°, over 12 m/s) skips once.
  - A disc landing on its edge rolls: bank over 35° and over 5 m/s along the ground. It rolls the way it leans, curving tighter as it slows, faster downhill, and falls flat when its lean reaches 80° (it grows 0.6 rad/s).
- **Trunks:** as now, a hit knocks the disc back and down.
- **Crowns are new:** each tree's crown is a volume from the same tree data the drawing and the trunks use (a spruce's cone starting 1.7 m up, a broadleaf's ellipsoid).
  - For each half metre a disc passes through a crown, a hash of tree and place decides whether it hits a branch. The chance is 0.35 for spruce and 0.25 for broadleaf in leaf (0.1 bare), by the shared date.
  - A branch hit costs 65 % of the speed, deflects ±40° and drops the disc.
  - It is a hash, not chance, so every client sees the same.
- **Basket:**
  - The chains are simulated (`chains.ts`), so a spit-out, a blow-through and a disc that rattles down into
    the tray all come from how it hits them. It replaced the first version's rules (spat out above 11 m/s and
    0.18 m off the pole, in off the band below 6 m/s).
  - 24 discs a case: 4..10 m/s within 0.18 m of the pole stay 88..100 % of the time, 22 m/s 63..92 %; 0.18..0.24 m
    off, 83 % down to 4 %; farther out none.
- **Water:** +1 stroke, played from where it went in (from the tiles' water areas). Off the course stays as now (+1, from the lie).

**As built** (`flight.ts`, `around.ts`): all of the above, with these differences. Grass and paths slow a skid alike, since the ground's surface isn't in the ray casts' answer. A skip is one low hop, a few metres long and about 10 cm high, keeping 70 % of the speed. The crowns are the trees of `placeTrees`; gardens' trees (planned in the tile worker) have none. The water penalty is `landed {water: true}`, checked like any landing (within the throw's reach, on the course).

### 6. What the others see

- The throw message gains its style (`bh` / `fh` / `putt`). The card carries the hole's wind.
- With the same velocity, tilt, style, wind, ground and tree hash, every client flies the same flight, roll and branch hits, as now. The trails and beams stay.

### 7. What the server checks (`server/src/discgolf.velt`; shared numbers in `packages/protocol/src/discgolf.ts`)

- **Discs:** the six discs and their numbers in the shared file. Velt compiles it too.
- **Release speed:** at most arm speed × 1.1 for the style (24, 21.6 or 12 m/s).
- **Tilt:** within ±0.85 rad. The style must be one of the three.
- **Wind:** the first report per hole, clamped to 0..14 m/s, varied, times the course's shelter. It is sent on the card.
- **Water:** `landed` with `water: true` gives +1 stroke and a lie where it went in. The server checks that point as it checks a landing: within the longest flight of the lie and on the course.
- **Longest flight:** 150 m becomes 170 m (wind and downhill).
- **Unchanged:** turns, the order, strokes, the 8-stroke cap.

### 8. Order: three pull requests

1. **The flight and the bag:**
   - the new model and the six discs (keys 1–6 work with today's controls), wind on the card and in the HUD, the server checks;
   - tests: each disc's distance within range; headwind turns more and tailwind fades more; hyzer curves left; forehand mirrors backhand; the same throw gives the same flight.
2. **Controls and HUD:** styles, the release angle gauge, the phone slingshot, the power zone, the preview line, the disc cards with numbers and line drawings, gamepad.
3. **Ground and trees:** roll-aways, skips, slopes, crowns, spit-outs, water.

Each is tried in the dev game with two players (desktop and phone), and on the phone with `pnpm perf` during a round. The preview line is one line of 64 points. The crowns are a grid built once per tile from data already loaded, used only in a round.

### The owner's answers (2026-12-12)

- The preview line shows the first 60 % of the flight.
- The six disc names stay.
- The wind is Älmhult's real wind, softened by the trees, and shown clearly while playing: an arrow and m/s in the bar, visible while aiming.

**As built in the first pull request:** the flight model, the six discs, the throw styles (F; putts by themselves within 12 m), the wind on the card and in the bar, and the server's checks. The constants were tuned to the distances in the table: `CL0 = 0.04 + 0.025 × glide`, `CD0 = 0.175 − 0.011 × speed`, turn 0.14 and fade 0.4 rad/s a point, turn from 0.85 of the best speed, fade below 0.6 of it. A course with shelter 0 has no wind at all.

## The games hub ("Spel"), the owner's round 4 (2026-12-12)

The owner doesn't want to wait at a board: open the games, pick one, play now, alone if need be, with others dropping in.

### What the player sees

- **Opening it:** the menu's "Spel", the key L (it opens the Lekar panel today), the gamepad's Start, or walking up to any board (the hub opens on that board's game).
- **Full screen over the town:**
  - A Kuller-style scene in our own art across the top: the park, the disc golf basket, a few figures playing (the players' own figures where they are in a game).
  - Below it, the games as big cards: disc golf, kurragömma, and the next ones as they come.
  - Each card has a picture, a line on how it is played, how many play it now, and its open groups.
- **Disc golf's card:**
  - **Spela nu:** you jump to tee 1 (the same jump as the map's), and the round starts after a 3 s countdown, alone if nobody else is there. Others can drop in on your round at the next hole.
  - **Hitta en grupp:** joins the best open group: a waiting lobby with seats, else a round with seats between holes. You jump to it. With none open it says so and offers Spela nu.
  - **Ny grupp:** you jump to the board, a lobby opens with you as host, and the "+ Bjud in" places are there for friends (the shared hook). You start it when you like.
  - **Open groups:** each shows the host's name, the players' figures, seats free, where they are ("Hål 4" or "Väntar"), and Gå med (one tap).
- **Kurragömma's card:**
  - Spela nu joins the nearest open lobby (you jump to its host); with none, it makes one where you stand and waits ("Väntar på spelare", since it needs two).
  - Hitta en grupp and Ny grupp work as for disc golf.
- **After a game:** at the end of a round, or on Lämna, "Tillbaka till Spel" or "Stanna här". The choice is remembered.
- **The boards in town still work:** walking up opens the hub on that game, where Spela nu means here, now.
- **Phone, desktop, gamepad:** cards and buttons are large touch targets. Desktop clicks and keys: 1–3 pick a card, Enter plays, Esc closes. Gamepad: the d-pad moves, A picks, B closes.
- Labels are Swedish. Nothing is celebrated except the winners at the end of a round.

### What the server does (`server/src/boardgames.velt`, shared rules in `packages/protocol/src/games.ts`)

- **`game {action: 'play', board}`:**
  - It opens a game and starts it at once (a 3 s countdown, no lobby).
  - It accepts you near the board or near the course's first tee (the client jumps there first), so nobody walks.
- **Dropping in:** `join` into a disc golf round being played. The joiner is added at the start of the next hole and plays from its tee. Holes they missed show "–" on the card.
  - The winner is the lowest score against par over the holes each one played (ties: more holes played). So a drop-in is fair, and someone alone just plays their round.
- **Quick match:** a pure function `bestGroup(games, kind, boards)` chooses, shared with the client: the waiting lobby with the most players and a free seat, else a running round with a free seat between holes. The client asks for that one by id.
- **The hub's list:** the snapshot's games already go to everyone (who, which board, phase, players, host). Two fields are added:
  - `hole`, the hole a round is on;
  - `seats`, how many more can join.
- **Limits, so nobody floods it:**
  - one game per player (as now);
  - at most one open, play or create every 3 s per player;
  - at most 6 waiting lobbies per board and 60 games in all;
  - a lobby nobody starts goes after 10 minutes (as now);
  - a solo round nobody plays (no throw in 5 minutes) ends.

### Order: three pull requests (after disc golf's controls, before its ground and trees)

1. **Server:** play now, drop-in between holes, the winner by score against par over the holes played, quick match, the limits, `hole` and `seats` in `GameInfo`, tests.
2. **The hub:**
   - the full-screen view with the scene and the cards;
   - Spela nu, Hitta en grupp, Ny grupp and the open groups;
   - the jump-then-join flow and the choice after a game;
   - gamepad and keys;
   - boards opening it;
   - the HUD check (the hub covers the HUD as the map does).
3. **Trying it and fixing what feels slow or confusing,** with two and three players (desktop and phone) in the dev game, before calling it done.

Then disc golf's third PR: roll-aways, skips, slopes, crowns, spit-outs, water.

**As built in the hub's first pull request (the server):** play, join by id into a lobby or a round being played, `MISSED` holes and the winner against par, `hole` and `seats` in `GameInfo`, `bestGroup`, and the limits. Kurragömma's `play` stays the client's (join the nearest open lobby, else create).

**As built in the hub's second pull request (the screen):** the full-screen hub with its scene, cards, groups and the three ways in; the jump-then-join; the choice after a game; L, the menu's Spel, the gamepad's Start and a board's prompt open it. A board's prompt opens the hub instead of opening the lobby on approach (walking past a board shouldn't cover the screen). Ny grupp is `game {action: 'host'}`: a lobby of your own even where another waits (the board's prompt still fills the waiting one first).

## Reload-safe games, the owner's round 5 (2026-12-12)

The owner reloaded by accident in the middle of a round and lost it. A player's connection id changes on every connect, and the server took whoever's connection closed out of their game.

- **The seat is held.** When a connection closes (or a reload's new connection replaces it) and its player is in a game that isn't over, the server keeps the seat for `SEAT_HOLD_MS` (2 minutes), keyed by the player's pid (signed, so nobody takes another's seat; the name in dev mode). The player stays in the game's list (`GameInfo.away` says who is away).
- **The round goes on.** Their turn is skipped while anybody else can throw; with only those away left on a hole the round waits for them (until the hold runs out).
- **Coming back.** The same pid connecting within the hold gets the seat on its new connection id (`rekey` in `boardgames.velt`, `discgolf.velt`, `hideseek.velt`): the same game, hole, strokes and lie, host and seeker included. The page puts the player back at their disc (a jump the server allows while a round is played only to the player's own lie: `atLie`), and says "Du är tillbaka i rundan · hål n".
- **What a held seat may not do** (found in review after the first version): take the turn on coming back from a player about to throw (the turn moves only off a thrower who is away); keep a lobby's start from everybody else (an away host passes the lobby on); hold up kurragömma. The seeker is never held, so their round ends at once as before, the hiders winning; a hider who is away can't be found, and after `AWAY_GRACE` (20 s, longer than a reload) no longer keeps the round going, so the seeker wins once everyone here is found, one against one too. A moderator's drop gives up a seat already held. In dev mode a player is known only by their name, so one who comes back under another name is somebody else.
- **Given up.** A hold that runs out takes the player out as before (a round without them, a host's place passing on). A moderator's drop holds nothing.
- Finished rounds are not kept.

## Each game's own lobby, the owner's round 5 (2026-12-12)

The owner: the full-screen hub was not what was meant. You go to the disc golf sign, press play, and land in a lobby for disc golf only, with the sessions running now; kurragömma has its own; each with its own graphics, like a real game's lobby.

- **The way in is the game's place in town.** Walking up to the disc golf board shows "Spela", which opens disc golf's own lobby, full screen: the course at dusk with its basket and a disc on its way (our own SVG), the course on a little map with the wind blowing there now (the town's weather times the course's shelter), and the sessions of disc golf now (host, figures, which hole, seats) with Gå med / Hoppa in. Its buttons: Spela ensam nu, Ny runda, Hoppa in. In a lobby the same screen is the waiting room, with the friends online to invite.
- **Kurragömma's lobby** is a summer evening in town, the seeker counting at a lamp post and the others peeking out; its rules as three steps; Ny lek här, Gå med i en lek, its sessions. Its own place in town (a sign of its own) comes in a tile's `games.json`.
- **Built on one framework** (`GameLobby.tsx`, `lobbyScreen.ts`): a game declares its art, its info, its colours and its words; the screen, the sessions, the ways in, the waiting room, invites, keys and the gamepad are shared, so the next game gets a lobby of its own for the price of its drawing.
- **The hub becomes Alla spel**: a tile per game in that game's art, opening its lobby. L, the menu's Spel and the gamepad's Start open it. After a round, "Till lobbyn" goes back to that game's lobby.

## Rounds that outlive the server

A deploy, a new key or a crash restarts the game server, which kept every game in memory. Disc golf, bangolf, pool and shuffleboard now go on across a restart; kurragömma rounds and lobbies are short and still end.

- **The save** (`GamesSave` in `games.ts`): the disc golf rounds being played, each player by seat (pid, never a connection id), with hole, strokes, lie, the hole's wind, who joins on the next hole, and the host. A disc in the air isn't saved: its stroke is taken back and its thrower throws again. The server writes it for the `games` order (`World.save`).
- **Bangolf, pool and shuffleboard** are in the same save under `games` (`SavedGame`): the board, the host, the players by seat, and `state`, which the game's own class writes (`Round.save`) and reads (`restored`). A putt, a shot or a puck under way is taken back and played again, and the clock starts anew. A state is checked like a message from outside (seats, lengths, numbers): a bad one costs that game and nothing else. The save's version is the same, so an older server still reads its `rounds`.
- **Who keeps it**: the Worker's Durable Object (`gameSave.ts`, run by `worker.ts`). It asks for the rounds every 20 s while anybody plays (the alarm it shares with the events' pictures; it stops asking when no round is played, so a server nobody visits still sleeps), and once more just before it stops the server for a deploy. The last answer is in its storage.
- **Handing it back**: when a new server answers `/health`, before any connection reaches it, the Durable Object sends the save with the `restore` order, the text signed with the join key ("games:" before it, `signSave`). A save is handed back once, only within 10 minutes (`SAVE_FRESH_MS`), and the server takes one only once.
- **On the new server** (`World.restore`) each round is played on from where it was, every player's seat held for `SEAT_HOLD_MS` as after a reload (under an id no connection has); a player already back takes theirs at once. Their pages reconnect by themselves and are back in the round, with "Du är tillbaka i rundan".
- Without accounts (dev mode, no `JOIN_KEY`) nothing is saved: orders need the key.

## A calmer disc golf HUD, the owner's round 6 (2026-12-12)

The owner found the HUD "way too cluttered" next to Disc Golf Valley, and approved the boards drawn for it (phone, sideways, desktop, several players) and eleven sounds.

- **One thing at a time.** Aiming, pulling, the flight and walking each show only their own pieces. The town's toolbar is put away for the round; the menu button stays.
- **The disc is the control.** It lies at the bottom of the screen: pull it back like a slingshot and let go. The ring round it fills with the power (green from 85 %, red past 100 %), a cone and a label show the angle. Pulling right throws a hyzer, which curves left.
- **The bag is a sheet** with the six discs and the flight of the one you hold, with the basket's distance drawn across it.
- **The basket you play at is marked:** it glows through the trees and has a sign with the distance, under it on a drive and above it on a putt.
- **The way to the next hole:** the next tee's sign, with an arrow at the screen's edge while it is out of sight, and arrows on the grass. The same, in your colour, leads to your disc.
- **Several players:** a row of dots with each score, the thrower's name on yellow, a big "Din tur", and a card with everyone's result after each hole. The score card opens by itself only at the end.
- **Sounds:** the bag, the throw, the disc in the air, trunk, branches, landing, water, chains, basket, your turn, the hole done.

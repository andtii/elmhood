# Physics in Elmhood

Lane `core:physics`. Status: (a) merged (#15), (b) merged (#16), (c) merged (#19), (d) merged:
trunks (#61), players (#62), animals and commuters (#64), pick up and throw (#65).

## Where it is today

- `App.tsx` wraps the world in `<Physics>` (@sigx/three-rapier, Rapier 0.21). Nothing uses its
  `<RigidBody>`; the world has only fixed colliders.
- Tiles add fixed trimesh colliders (`Tile.tsx` / `tileMeshes.ts`): terrain (with cuts for
  underpasses), roads/kerbs/platforms/bridges, buildings, barriers (hedges, fences, walls),
  street furniture (lamp posts, signs, benches, bins, bike racks as boxes) and rail. They are
  removed with the tile.
- Trees: every tree's trunk is a closed-top hexagonal prism, all of a tile's merged into one
  more trimesh (`physics/trunks.ts`), sized from the same placement the drawing uses
  (`world/nature/placement.ts`: species, scale). Broadleaves and pines: the trunk up to where
  the crown starts (radius at scale 1: linden 0.30 m, maple 0.32, birch 0.19, pine 0.30);
  spruce 0.55 m, the stiff inner part of its skirt of low branches. At least 0.1 m radius and
  2.5 m tall, so a sapling still stops a ball and can't be hopped. The forest tile with the
  most trees has 1 296.
  Why a trimesh and not a primitive per tree: Rapier's world step grows with the number of
  colliders. Measured (`PHYS_BENCH=1` in `physics/tileColliders.test.ts`, the 3×3 tiles round
  the densest forest, 8 843 trees, a player running through for 20 s, Node on an M-series Mac
  under heavy load): tick 0.20–0.49 ms without trunks, 0.26–0.64 ms with the trimesh, 6.6–10 ms
  with one capsule each. The trimesh costs time once, when the tile loads (about 25–40 ms per
  dense forest tile there, next to ~120 ms for the whole tile's buildTile). Balls use CCD, so
  even at 40 m/s they bounce off the hollow prisms instead of tunnelling in.
- The player is a free capsule collider moved by Rapier's kinematic character controller (KCC)
  **in `useFrame` with the render delta**, with its own gravity (20 m/s²), no horizontal
  momentum (velocity = input × speed), a constant `vy = -1` when grounded, and a reset when it
  falls 5 m under the terrain.
- Trains and deer are pure functions of the server clock; they have no colliders.
- @sigx's `useFixedUpdate` keeps one accumulator per subscriber, so with several substeps in a
  frame all world steps run before all player steps: they do not interleave.

## Simulation loop

One fixed 60 Hz loop owned by `physics/loop.ts` (the `<Physics>` component is `paused` so it
never steps by itself). Each tick, in order:

1. **pre**: kinematic bodies get their next pose (trains: their pose at sim time `T + step`).
2. `world.step()` (dynamic props, kinematic trains).
3. **post**: the player moves (KCC) against the world as it now is; props owned by us are read
   back for the network.

`simTime` advances by exactly one step per tick and is kept within 250 ms of `serverNow()`
(beyond that it snaps). Rendering interpolates between the last two ticks with the loop's
`alpha`; trains are drawn at the same interpolated sim time, so a player standing on a train
roof and the train never drift apart. At most 4 substeps per frame (a slow phone slows the
simulation down instead of spiralling).

## Player

Stays a KCC (it handles steps, slopes and snapping well and is cheap), but the motion becomes a
pure, tested integrator (`physics/motor.ts`) run per fixed tick:

- real velocity state: ground acceleration 30 m/s² toward the wanted speed, braking 25 m/s²,
  air control 4 m/s², so you keep momentum off a ledge or a jump;
- gravity 9.81 m/s² × 1.6 for the player only (game feel: take-off at 5.3 m/s gives a 0.9 m
  jump of 0.68 s), terminal speed 55 m/s; coyote time 0.1 s and jump buffering 0.12 s;
- landing: impact speed is measured; above 6 m/s the player is slowed briefly and the camera
  dips (proportional, capped);
- slopes: up to 40° walkable; steeper ground (normal from a downward shape cast) is not ground:
  the player slides down it and cannot jump from it;
- kerbs and stairs up to 0.4 m: Rapier's autostep, plus our own up-across-down step when a
  grounded move is blocked (autostep misses kerbs when walking slowly or starting next to one);
  snap to ground 0.3 m, and the measured gap to the ground is closed instead of pushing down
  (a downward push with a slow walk makes Rapier's controller sink several cm into the ground);
- moving ground: a collider registered as a **carrier** (train cars) reports the rigid motion
  of its last tick; standing on it applies that motion (translation and yaw), and leaving it
  keeps its velocity. A carrier that overlaps the capsule pushes it out of its nearer long side
  (or up onto it when the feet are within 0.5 m of the top), never down (the floor of a fast
  train is under the ground) and never ahead of it, and knocks it aside with part of its speed
  (at most 6 m/s of it). Tested with a 12 m single-tick jump (a clock snap);
- the fall-through reset stays as a last resort (shouldn't fire any more).

## Trains

`physics/TrainColliders.tsx`: one kinematic body + one cuboid per car within 400 m of the
player (from the car model's bounding box), positioned from the same plan code as the drawing
(`trains/carPose.ts`, shared). Bodies are removed when the car leaves range. They are moved by
pose (`setTranslation`), not by velocity: Rapier's character controller follows platforms that
have a velocity, which carried riders twice; our carry is exact (rotation, clock snaps). Loose
props are shoved by contact rather than hit with the train's velocity.

## Dynamic props (stage b)

`physics/props/`: footballs (on pitches, some lawns, by schools), 240 l wheelie bins (beside
houses, on the side toward the nearest road), 60 cm crates (beside shops and industry) and
traffic cones (some car parks). `spawn.ts` is a pure function of `tile.gen.json`, so every
client spawns the same props with the same 24-bit ids (tile 8+8 bits, -128..127 each way so the whole region, index 8 bits), at most 40
per tile, never inside a building or water. Shapes are primitives (ball, cuboid, cone) with real
masses (0.43 to 14 kg); a ray finds the surface (pavement, kerb) under each spawn point. Bodies
start asleep and are put back to sleep once their first ground contacts exist (those wake them),
so a freshly loaded tile costs nothing; they are removed with their tile. Drawn as one
InstancedMesh per kind, interpolated between ticks. The player pushes them (the character
controller applies impulses, character mass 80 kg) and kicks them when running into them
(`kick.ts`: about 1.5x the running speed, a little upward, 0.35 s cooldown). Trains shove them by
contact. Measured: 212 sleeping props on the loaded tiles cost nothing visible (tick about
0.25 ms in a software-GL browser).

## Multiplayer authority (stage c)

**The client that last touched a body owns it; the server arbitrates and relays.**

- Unowned bodies rest at the server's last state (or their spawn). Any client simulates bodies
  locally but only the owner's state counts.
- When your player touches a body, your client starts simulating it at once (prediction) and
  sends `claim`. The server grants it if the body is unowned, or the owner has held it for at
  least 300 ms (stops ping-pong), or the owner has been silent for 1 s. A refusal sends you back
  to interpolating the owner's stream.
- The owner streams state while the body is awake (up to 15 Hz, nearer bodies first) and one
  last `sleep` update; then the server releases ownership and keeps that rest state.
- Owner disconnects or unloads the tile: the server hands each awake body to the nearest other
  client in its interest area (`own` message), or leaves it at its last state if nobody is near.
- Joining mid-game: the server keeps the last state of every body that ever moved and sends
  those in your interest area (3×3 tiles) when they enter it; bodies never moved are at spawn.
- Validation on the server: sender must be the owner; finite numbers; inside the world bounds;
  speed ≤ 40 m/s and displacement ≤ 40 m/s × dt + 2 m (the first update after a grant may be up
  to 50 m from the stored state: the new owner simulated from its own copy); seq newer
  (wrap-aware); ≤ 30 body messages/s per client; ≤ 32 bodies per message; ≤ 24 bodies owned per
  client; claims only within one tile of the body. Late packets and updates from a client that
  just lost the body are dropped quietly. The server never simulates.
- Client details: a claim waits for `own`/`deny` (relayed states naming the old owner are
  ignored meanwhile); a grant jumps our seq 1024 ahead of what we heard (states in flight);
  our own updates coming back are told from a hand-over by the highest seq we sent. Body
  messages that arrive before the physics is up are queued (the server sends each state once).
  Followed bodies are kinematic, 100 ms behind, extrapolated up to 250 ms when late.
- Rest: Rapier has no rolling resistance, so balls get 0.06 g of it, and anything crawling under
  0.15 m/s for 1.5 s is put to sleep (otherwise a ball on a gentle slope stays owned for ever).
- Why: the server stays a relay (no physics engine in Velt), the toucher feels zero latency,
  and conflicts only happen when two players touch the same thing within 300 ms.

## Wire format and future binary encoding

Encode/decode lives in one module per side: `packages/protocol/src/bodies.ts` (client) and
`server/src/bodies.velt`; game code never builds JSON for bodies. Every body message is flat:

| field | meaning | range | future quantisation |
|---|---|---|---|
| `id` | body id: `((tx+64) << 17 \| (ty+64) << 10 \| k)` | 24 bit | u24 |
| `owner` | client id (server → client only) | | u16 |
| `seq` | per-body sequence from its owner | u32, wraps | u16 delta |
| `x,y,z` | world metres | x ±2 100, z −3 300…2 600, y 0…400 | mm in bounds: 23/23/19 bit |
| `qx,qy,qz,qw` | rotation | unit | smallest-three, 3×10 bit + 2 |
| `vx,vy,vz` | m/s | ±40 | cm/s, 13 bit |
| `wx,wy,wz` | angular rad/s | ±50 | 0.01 rad/s, 14 bit |
| `sleep` | 0/1 | | 1 bit |

Messages: client → server `claim {id}`, `bodies {list: Body[]}` (owner updates),
`release {list: Body[]}`; server → client `bodies {list: Body[]}` (with `owner`),
`own {id, owner}`, `deny {id}`. Receivers drop updates whose `seq` is not newer than the last
seen for that body (wrap-aware). Rate and priority are the sender's choice (distance to the
nearest other player); the server relays by interest (tiles), the same as snapshots. A binary
switch replaces the two codec modules only.

## Other players (stage d2)

Every client moves only its own player, so people can't be ordinary obstacles: if each client's
character controller stopped dead at the others' capsules, nobody could ever be pushed, and two
clients disagreeing by 100 ms of interpolation would jam into each other. Instead:

- `physics/RemoteBodies.tsx`: each other player within 40 m gets a kinematic capsule the size
  of a player's, moved every tick to the interpolated pose the drawing uses (`net.ts` `poseAt`).
  Loose props bounce off it (a ball kicked into someone comes back). It is in collision group 1
  (`physics/groups.ts`), which the local player's character controller and ground probe leave
  out.
- `physics/crowd.ts` (pure, tested) decides how the local player meets people, as circles with a
  height range: an overlap pushes you out softly (18/s × depth, at most 4 m/s, a displacement,
  not momentum, and through the controller so never into a wall); your speed toward someone
  tapers to nothing 0.1 m deep (you stop smoothly, slide round them, or follow them if they
  walk away); someone moving into you faster than 0.8 m/s shoves you away with 0.6 of that
  speed, at most 3 m/s and never upward.
- So a runner who bumps into a standing player stops on their own screen, and on the other's,
  a moment later, shoves that player a few steps along. Velocities of others come from their
  positions over real time (`physics/track.ts`; a jump over 60 m/s is a teleport).
- `physics/movers.ts` gathers everyone the player can bump into, once per tick, into a pool that
  only grows.

## Animals and commuters (stage d3)

Deer, boar and the IKEA commuters move by the shared clock, like other players by the network:
the same rules apply (`physics/capsules.ts` is the kinematic-capsule set both use).

- Their layers draw outside `<Physics>`, so each frame they write the ones within 30 m of the
  player into a feed (`physics/feeds.ts`: plain data, pools that only grow); `MoverBodies.tsx`
  turns every feed into capsules each tick and reports them as movers. Velocities come from the
  positions over the frame times, so two ticks in one frame don't read as standing still.
- Deer and boar are two overlapping capsules along the body, in front of and behind its centre
  (sizes per species in `Deer.tsx` / `Boars.tsx`, from the models: deer radius 0.23 m and
  1.5 m high, boar 0.26 m and 0.95 m, young ones scaled down); commuters are the size of a
  player.
- They react to the player as before (deer and boar look up and run off; `?deer=calm` lets you
  walk up and bump into them). A commuter walking into you nudges you aside; a ball kicked at a
  boar bounces off.

## Pick up and throw (stage d4)

R (gamepad X, or the Pick up / Throw button on touch, shown only when something is in reach)
picks up the nearest ball, cone or crate in front of the player, and R again throws it.
Wheelie bins are too heavy: you push them. The rules are pure and tested in
`physics/props/carry.ts`; `physics/props/hands.ts` applies them each tick after the player moves.

- Picking it up is a touch (`hooks.touched`, the stage (c) claim): the prop becomes ours,
  stays a dynamic body we simulate, and is streamed like a kicked ball, so everyone sees it
  carried and thrown. If someone else's claim wins, our hands let go.
- What is in reach: within 1.8 m, between 0.6 m below the feet and 2.2 m above them, in front
  of the player or within 0.8 m behind, nearest first (straight ahead counts 0.6 m nearer). The
  look runs every 6 ticks while the hands are empty, over a pool that only grows.
- Carrying: no gravity; each tick the velocity takes it half the way to a point 0.75 m ahead
  and 1.05 m up, at most 15 m/s, and the spin dies away. It is never moved through anything:
  walls stop it. It is in collision group 2 (`physics/groups.ts`), which the player's capsule,
  controller and ground probe leave out, so it doesn't bump its carrier or count as ground or a
  kick. If it ends up 2.5 m from the hold point (stuck behind a wall, the player carried off on
  a train, a respawn) the grip slips and it drops. Flying or the frozen countdown empties the
  hands; a prop whose tile unloads is simply forgotten.
- Throwing: along the facing, tilted up by the camera pitch plus 0.3 rad (between 0.05 and
  1.1 rad up), at 14 m/s for a ball, 9 for a cone, 6 for a crate, plus the player's own
  speed (upward only while rising). The server's 40 m/s limit is far above that. The kick
  cooldown starts, so running after it doesn't kick it at once.
- Cost: `PHYS_BENCH=1` in `carry.test.ts` runs the hands with 360 props loaded (9 tiles × 40):
  17 µs per tick while looking, 5 µs while carrying (Mac M4 under heavy load).

## Performance budget

Per frame on a mid-range phone: physics ≤ 2 ms (world step + KCC + train poses). Static
colliders are already per-tile trimeshes; dynamic bodies use primitive shapes only, sleep after
~1 s at rest, and exist only on loaded tiles (≤ 40 per tile, few awake). Trains: ≤ ~40 kinematic
cuboids near the player. Other players: one kinematic capsule each within 40 m; deer and boar
two each, commuters one, within 30 m; the crowd maths only for those within 3 m. No per-frame allocation in the loop.

## Stages

- (a) fixed-step loop, player motor, carriers, trains as colliders. Tests: motor, carrier
  maths, sim clock.
- (b) dynamic props, local only. Tests: spawn determinism, ids.
- (c) networked props: codec, ownership rules, server relay + validation (velt tests),
  interpolation; two-client headless check.
- (d) the world feels solid: (1) tree trunks (tests: sizes, prism shape, a player never inside
  a trunk, a ball at up to 40 m/s and a bin bounce off; `tileColliders.test.ts` builds the
  station tile's real colliders and runs the player at its nearest town tree, garden tree, lamp
  post, bench, signs, waste basket and bike rack from four sides); (2) other players
  (`crowd.test.ts`: the shove maths; in a real world you can't walk or run through a standing
  player, a glancing run slides round them, a sprinter shoves you along at most a few m/s with
  your feet on the ground, a ball bounces off them); (3) deer, boar and commuters
  (`capsules.test.ts`: the capsule set follows its feed, reports movers with their velocity,
  substeps; the player stops at a deer side-on, a walking commuter nudges you aside, a ball
  bounces off a boar); (4) pick up and throw (`carry.test.ts`: what is in reach, the hold point,
  the throw; in a real world a carried ball follows a walking player at chest height without
  touching them, a thrown one flies in an arc and lands, a wall stops a carried crate while the
  player walks up to the wall, the grip slips when the player is carried off, the hands let go
  when someone else takes the prop, when flying and when its tile unloads; bins can't be
  picked up).
- In a real browser, on every pull request: the `browser check` CI job (`pnpm check:browser`,
  AGENTS.md section 17) plays the built game in headless Chromium: the player stops at a town
  tree, a street lamp, a building wall and another player, and a prop carried and thrown on one
  page shows on the other.

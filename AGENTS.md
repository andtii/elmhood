# AGENTS.md: rules for agents working on Elmhood

Elmhood is a multiplayer 3D model of Älmhult. Many agents work on it at once. These rules
keep their work from colliding: **each agent owns some folders and writes only inside them.**

## 1. Lanes

Every branch belongs to exactly one lane. The branch name sets the lane, and `pnpm check:scope` enforces it.

| Lane | Branch | You may change | Claim file |
|---|---|---|---|
| **Tile** | `tile/<id>` (for example `tile/+0_+0`) | `town/tiles/<id>/**` except `*.gen.json` | `claims/<id>.md` |
| **Core** | `core/<area>` (`core/client`, `core/server`, `core/pipeline`, `core/town-kit`, …) | `apps/`, `server/`, `packages/`, `tools/`, root files; **not** `town/tiles/**` or `town/sites/**` | `claims/core-<area>.md` |
| **Site** | `site/<name>` | `town/sites/<name>/**`: a site between the towns (section 44) | `claims/site-<name>.md` |
| **Vehicle** | `vehicle/<name>`, or `vehicle/<name>-<word>` for a second piece of work on it (`vehicle/blaljus-steps`) | `assets/vehicles/<name>/**` | none |

Every lane may also add its news: `news/<slug>.json` and `news/<slug>.jpg` (section 41).

- **Claims live on the `claims` branch**, not on `main`: `pnpm wt new` / `pnpm claim` commit them there for you, and `pnpm claim --list` shows who owns what. Never commit a `claims/*.md` file in a lane branch.
- **Only one core agent per area at a time.** In `packages/town-kit`, put a new component in a **new file** instead of growing a shared one.
- **Never edit `*.gen.json`.** The pipeline writes these files deterministically. To change them, fix `tools/pipeline` (core lane) and run `pnpm build-tile <id>`. A core branch may change `*.gen.json` only if the same branch also changes `tools/pipeline/`.
- **What lies outside the kommun may go**: a core branch may delete, never change or add, hand-made files of tiles and sites that lie wholly outside the kommun's border as `origin/main`'s `town/kommun.gen.json` has it (`mayDelete` in `tools/scripts/scope.ts`).
- No shared lists. The client finds tiles, `building.tsx` files and `tile.tsx` files by their paths (`apps/client/src/world/tileIndex.ts`), so adding content never touches a shared file.
- **What the server and the client both know is written once, in `packages/`.** Velt compiles TypeScript: the messages (`packages/protocol/src/messages.ts`), their limits (`limits.ts`) and the grid are the same files on both sides. Never write a message type or a shared number again in `server/`. Such a file must be TypeScript that Velt understands (no browser or Node API, no `unknown`, no regular expressions): `server/README.md`.
- How far a point is from a stretch, a line or a ring: `segDist`, `lineDist`, `edgeDist`, `outsideDist` (0 inside), the nearest point with `nearestOnSeg`, and two stretches with `segsCross` and `segSegDist`, in `packages/protocol/src/segment.ts` (where they cross: `segMeet.ts`); in a ring or not, `inRing` in `ring.ts`.
- Small sums are in `packages/protocol/src/num.ts` (`r2`, to the centimetre; the server reads it too) and `angle.ts` (`wrapAngle`, the short way round; not for Velt, which has no sin), and a steady number for a string is `hashString` in `hash.ts`: use them, and add there what a second file needs.
- Älmhult's clock and dates are worked out in one way on both sides, summer time included: `toSwedish` and `fromSwedish` (`events.ts`), `townTime` (`places.ts`: weekday and minutes), `swedishDay` ("20261216") and `civilOf` (`civil.ts`), all in `packages/protocol/src/`. `Intl` is for writing a time out, not for reckoning with one.
- Never edit or release someone else's claim, and never edit another tile's folder. If you need something from another lane, add it to your claim's notes (`pnpm claim <id> --note "…"`) or ask the human.

### One of each: reuse, and break out what is shared

The owner's rule: **nothing is made twice.** A copy is fixed in one place and stays broken in the others.

1. **Look before you write.** Search for what you are about to make, by what it does and not only by its name:
   `git grep -n` in `packages/` and `apps/client/src/`, the tables in this file, and the closest thing that already
   exists (a new court game: the other court games; a new vehicle to ride: the bicycles and skateboards).
2. **Use it.** If it nearly fits, give it what it lacks (an option, a parameter) rather than writing your own.
3. **If you make something similar to what is there, break out the common part first** and let both use it. Do it
   when the second one comes, not the fifth, and in the same piece of work: the old one is moved over too, and its
   tests still pass. Never paste code from one feature, tile or tool into another.
4. **Break out what is the same thing, not what only looks alike.** Two things that will change for different
   reasons stay apart: a shared part full of "if it is the other one" is worse than two.

Where shared things live:

| What | Where |
|---|---|
| Messages, limits, rules and numbers that the server and the client both know | `packages/protocol/` |
| Whether a point is in a ring (a footprint, an area) | `packages/protocol/src/ring.ts` (`inRing(ring, x, z)`) |
| A match over the network: seats, dropping out, joining under way, smooth movement | `packages/gamekit/` (`docs/design/game-engine.md`): a new game fills in its rules, nothing else |
| The rules of the games played on it | `packages/sports/` |
| The ground's height between the samples of a grid, as its mesh is drawn | `packages/protocol/src/gridHeight.ts` |
| Something flat laid on the ground (a path, a road out in the country): cut at the ground's own triangles, so the grass never comes up through it; a flat piece cut along a line | `apps/client/src/world/ground/cut.ts` |
| A tile as the game has it: its data with what was seen of its houses, streets and paths; the same read from `town/` by a script | `apps/client/src/world/asLoaded.ts`; `tools/scripts/loadedTiles.ts` |
| Building parts, yards, roofs, materials for anything in the town | `packages/town-kit/` (section 5) |
| A small model of three.js' shapes, each part in one colour: `painted`, `joined`, `rod` (a figure's gear, a bicycle, an animal) | `apps/client/src/world/painted.ts` |
| Cars' lanes and motion | `packages/traffic/` |
| Where each bus is at a moment, its waits at level crossings, the next departures | `packages/buses/` (section 16) |
| sin, cos, atan, acos, exp for code the server compiles too (Velt has none); a game's step has quicker ones in `packages/gamekit/src/num.ts` | `packages/protocol/src/trig.ts` |
| Boards, lobbies and invitations for games | `apps/client/src/games/` (section 36) |
| Panels, menu, prompts, banners | `apps/client/src/hud/` (section 21) |
| A vehicle people ride standing, walking about and sitting (the buses, the boat, the balloon): its frame and what is inside, the seat near, the camera kept in it (pure); its rider, and which one the player rides now (`ridden`, `seated`: ask these, not one kind's); the others drawn at their place in it (`ridesAlong`); X's prompt and the line (`vehicleUi`, `sayRide`); boxes that move as one with a floor that carries (the buses, the boat, the lifts); an open deck with a gate, getting on, off and staying aboard (the boat, the balloon) | `apps/client/src/vehicles/cabin.ts`, `rider.ts`, `along.ts`, `ui.ts`, `VehiclePrompt.tsx`; `physics/movingBoxes.ts`; `vehicles/deck.ts` |
| A closed way something drives round (the boat over Möckeln, the water skiers' boats): its corners rounded, even samples, its speed in the bends and at its calls, where it is after so many seconds; a boat's hull and its wake | `apps/client/src/vehicles/loop.ts`; `vehicles/hull.ts` |
| A search for a way: the heap it takes the nearest from, ties the same everywhere (the townsfolk's walks, the taxi's streets) | `packages/walk/src/heap.ts` |
| Points along a track or trail; a painted sign on two posts, and one with the next departures on it; taking a collider away by its handle | `apps/client/src/world/alongLine.ts`, `world/postSign.ts`, `world/timeSign.ts`; `physics/dropCollider.ts` |
| The clock, polling the server, what a device remembers | `apps/client/src/net/clock.ts`, `net/poll.ts`, `storage.ts` |
| Hour, weather, light; sounds | `environment` (section 24), `ambienceBus()` (section 26) |
| A tool's options (`--name value`); D1 on SQLite for the tests; devices with passkeys for the sign-in checks | `tools/scripts/args.ts`, `d1Sqlite.ts`, `signInDevice.ts` |

- **How it is built:** the rules pure and tested in a file of their own, the drawing and the network round them. A shared
  part knows nothing of who uses it: features import `packages/`, never the other way, and a feature that needs
  something from inside another feature is the sign that it should be broken out.
- **When the shared place is another lane's** (you are in a tile and need a part for `town-kit`): ask for it in your
  claim's notes or ask the maintainer, who gives it to a core lane first. Don't keep a copy of your own meanwhile.
- **In the pull request**, a line **"Reused / broken out:"** says what you used, what you broke out and, if you wrote something
  that resembles what exists, why. The maintainer asks for it and sends copies back.

## 2. Workflow: one worktree per lane

**`main` is protected**: it changes only through pull requests whose CI is green. Nobody pushes to
it, and nobody works in the main checkout (it may hold the owner's uncommitted work): never
`checkout`, `switch`, `pull`, `reset` or `stash` there. Every agent works in **its own worktree**,
made by `pnpm wt`, next to the main checkout (`elmhood/main` → `elmhood/tile-+0_+0`,
`elmhood/core-client`, …).

```sh
# 1. claim and get a worktree, in one step (run it from any checkout of the clone)
pnpm wt new +0_+0 --agent <your-name>        # or core:client, vehicle:tram; from a wish: --wish <issue>
#    -> claims the lane on the claims branch (fails naming the owner if it's taken: pick another),
#       creates ../tile-+0_+0 on a new branch tile/+0_+0 from origin/main, installs the pre-push
#       hook, runs pnpm install, and gives the worktree its own dev ports (.worktree.json)
cd ../tile-+0_+0

# 2. while working: commit often, rebase often (never merge main into your branch)
git fetch origin && git rebase origin/main

# 3. tell the players (section 41), then push and open a pull request (the pre-push hook runs check:scope)
pnpm news new <slug> --title "…" --text "…" && pnpm news picture <slug> --from x,z,bearing
pnpm check:scope && pnpm test
git push -u origin tile/+0_+0
gh pr create --base main --fill
#    -> CI runs, as far as your files need them (section 17): lane scope, the news, pnpm test, typecheck, lint and client build, server velt test, and the
#       browser check (the built game played in headless Chromium, section 17).

# 4. stay with the pull request until it is merged: watch it and act on every line
pnpm pr:watch                                # exits 0 once merged (see "Roles" below)

# 5. after the pull request is merged: remove the worktree and release the claim
cd ../main && pnpm wt remove +0_+0           # refuses if anything is uncommitted or unpushed
```

| Command | What it does |
|---|---|
| `pnpm wt new <lane> --agent <name>` | Claim + worktree + branch + install + dev ports |
| `pnpm wt new <lane> --agent <name> --resume` | A worktree for your existing branch (another machine, or after `remove`) |
| `pnpm wt list` | This clone's worktrees (branch, owner, ports, ahead/behind, dirty) and every claim |
| `pnpm wt remove <lane>` | Remove the worktree; release the claim once the branch is merged (`--release` to release anyway) |
| `pnpm wt release <lane>` / `pnpm claim <lane> --release` | Give the lane up without removing anything |
| `pnpm claim <lane> --wish <issue>` / `--what "Minigolf"` | What you are making in it now, for Byggs nu in the game (section 41); `pnpm wt new` takes both too |
| `pnpm claim <lane> --note "text"` | Add a line to your claim's `Notes:` (pipeline problems, requests to other lanes) |
| `pnpm claim --list` | Who owns what |
| `pnpm wt ports` | This checkout's dev ports |
| `pnpm pr:watch [--pr <n>]` | Follow your pull request: one line per CI result, conflict, comment, review; exits when merged |
| `pnpm pr:watch --all` | Every open pull request (maintainer) |
| `pnpm release [<pr>...]` | Merge ready pull requests, deploy the newest green commit of main, check the live site (maintainer) |
| `pnpm release --check` | Only check the live site, from any clone and without a login: reads only |
| (by itself, every 15 minutes) | The same check, run by GitHub (`.github/workflows/site-alarm.yml`): the alarm, below |

### Roles: one maintainer, many contributors

**Contributors** (every agent working in a lane) own their pull request from the first push until
it is merged. Nobody else fixes it for you.

- Open the pull request as soon as the work is reviewable (a draft while it isn't: `gh pr create
  --draft`, then `gh pr ready`). Say in the body what changed, how you checked it in the game, and
  what you reused or broke out (section 1).
- Run `pnpm pr:watch` (a background job or a second terminal) and react to each line it prints:

  | Line | What you do |
  |---|---|
  | `CI_FAILED … failing: <jobs>` | `gh pr checks` / `gh run view --log-failed`, fix, push |
  | `… failing: news` | Section 41: add a file in `news/`, or say in the pull request's text why there is none and run the job again |
  | `CONFLICT` or `BEHIND` | `git fetch origin && git rebase origin/main`, rerun the tests, `git push --force-with-lease` |
  | `COMMENT` / `REVIEW` | Read it (`gh pr view --comments`), do what it asks or answer why not, push |
  | `READY` | Nothing: the maintainer merges and deploys it. Keep watching |
  | `MERGED` | The watch exits. Step 5: `pnpm wt remove <lane>` |
  | `CLOSED` | Ask the maintainer why before doing anything else |

- Never merge, never push to `main`, never deploy, and never touch another contributor's branch or
  pull request (comment on it instead).
- Don't stop with a pull request that is red, conflicting or has an unanswered comment. If you have
  to stop, say so on the pull request and leave your claim's notes up to date.

**The maintainer** (exactly one, named by the human) keeps `main` moving and the site live:

- Runs `pnpm pr:watch --all` all the time. A `READY` pull request (not a draft, CI `ok` green,
  mergeable) is merged with `pnpm release <n>` without waiting to be asked: squash merge, CI on the
  new `main`, deploy, check that the live client is the new build and `/health` answers. A deploy
  that changes `server/` restarts the game server by itself. The wishes that went live are marked
  done on GitHub by the same command (section 41).
- `pnpm release` without numbers deploys the newest commit of `main` that is green and newer than what is live, at once:
  a merge whose CI isn't done doesn't hold the deploy up, and is listed as left out, for the next release. It waits only
  when there is none, and with nothing newer it stops (`--again` deploys the live one once more). With numbers it waits
  for a green commit that has those merges in it. **It checks the live site by itself when the deploy is done** (`tools/scripts/releaseCheck.ts`, tested on a made-up site) and ends with one verdict: `LIVE SITE OK`, or an error with each fault, what to do and how to go back; it never rolls anything back. It looks at the client served (the one just built), the commit and the build `/health` says, with the client's road graphs (`releaseServer.ts`: the game server restarts a little after the Worker is new, so it waits), the protocol, the game's paths, and the title screen in a browser (`releaseLook.ts`: GETs only, nobody joins; without a browser on the machine that is a warning). `--check` does the same alone, against the commit the site says it is: what the server's build should be comes from git (`serverBuild.ts`). Which commit is live is the `x-elmhood-commit` header of `/health`;
  when that is missing only the newest of `main` will do (`tools/scripts/releaseChoose.ts`, tested).
- On `CONFLICT` it asks the author to rebase (a comment on the pull request); on `CI_FAILED` it
  checks the author is on it. It doesn't fix contributors' branches unless the human asks.
- Sends a pull request back that copies what already exists (section 1, "One of each").
- Keeps lanes apart: settles claim collisions, assigns core areas, and passes cross-lane requests
  from claim notes to the lane that owns them.
- Is the only one who merges, deploys and restarts the server, and the only one besides the human who
  may release someone else's claim (after asking them).

**The alarm.** GitHub runs `pnpm release --check` every 15 minutes (without a browser: some 4 s of checking) and, when something
is wrong, once more 5 minutes later; only then does the run fail, and GitHub mails about it: once when an outage begins and every
six hours of it (`tools/scripts/siteAlarm.ts`, tested; what it remembers is in the workflow's cache). Warnings (made-up trains)
tell nobody, and a run in the middle of an outage is green with a warning: whether the site is well is in its log, not its
colour. **Who gets the mail**: the GitHub user who last changed the `cron` line, which a squash merge makes the pull request's
author, so the owner (andtii) as we work; whoever turns the workflow off and on again gets it after that. It comes if their
GitHub settings (Notifications, Actions) send mail for failed workflows. **To turn it off**: Actions, "site alarm", "…", Disable
workflow; the same menu turns it on, and "Run workflow" tries it at once. (GitHub turns it off itself after 60 days without a commit.)

**A second branch for a tile.** A tile branch may have a word after its id, `tile/-1_-2-darts` (lowercase letters and digits, words joined by single dashes, at most 24 characters): the same tile, the same scope and the same claim file (`claims/-1_-2.md`, whose `- branch:` names it). Use it when the tile's `tile/<id>` branch is already taken by merged work, never to work on one tile twice at once: `pnpm wt new -1_-2-darts --agent <you>`.

**Running things side by side.** Each worktree has its own ports: the main checkout uses client
5180 / server 8080, a worktree in slot *n* uses 5180+*n* / 8080+*n* (see `.worktree.json`).
`pnpm dev` and `pnpm run server` pick them up, and the dev client reaches its own server through the
Vite proxy (`/ws`, `/trains`, `/planes`, `/health`), so two agents' servers never meet. Stop what you started (note the
PID when you start a process, and stop only that PID). Only one agent per worktree, and only one
worktree per lane.

**Picking up someone else's lane** (they stopped, or the human reassigned it): only when the human
says so. `pnpm wt new <lane> --agent <you> --resume --force` checks out their branch; the claim
keeps the old owner until they or the human release it.

## 3. Coordinates

- World units are **metres** in a local frame anchored at Älmhult station (`town/grid.json`, SWEREF 99 TM / EPSG:3006).
- **x = east**, **z = −north** (north is −z), **y = height above sea level** (RH2000). This is not height above the ground. Use the `heightAt(x, z)` prop to find the ground.
- Tiles are 250 m squares with ids `"<tx>_<ty>"` and explicit signs, such as `+0_+0` or `-2_+3`. `tx` grows east and `ty` grows north. Tile `(tx, ty)` covers x ∈ [250·tx, 250·(tx+1)) and z ∈ (−250·(ty+1), −250·ty]. Helpers are in `packages/protocol/src/grid.ts`.
- All coordinates in a tile's files are **world** coordinates, not tile-local ones.

## 4. Finding a building

Each generated building is in `town/tiles/<id>/tile.gen.json` under `buildings[]`. A building has an `id` (the OSM id, such as `w1408876888`), and may have an `address`, a `name` and a `kind`. It also has `footprint` (an `[x, z]` ring), `base` (ground y), `height`, `levels`, `roof` and `obb`.

```sh
# one building per line, so grep prints tile + building id
grep '"address":"Stationsplan 1"' town/tiles/*/tile.gen.json | grep -o '^[^:]*\|"id":"[^"]*"'
grep -i 'drottninggatan' town/tiles/*/tile.gen.json | grep -o '"id":"[^"]*"\|"address":"[^"]*"'
grep -o '"name":"[^"]*"' town/tiles/+0_+0/tile.gen.json             # named buildings in a tile
```

You can only detail a building in a tile you have claimed. A building belongs to the tile that its pipeline output lists it in.

## 5. Detailing a building

Create `town/tiles/<id>/buildings/<osmId>/`:

**`building.tsx`.** It replaces the generated block for that building, and the client finds it automatically.

```tsx
import { component } from 'sigx';
import { Mesh, MeshStandardMaterial, Color } from 'three';
import { MeshBuilder, addWalls, addFlatRoof, wallColour } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';

export default component<BuildingDetailProps>((ctx) => {
    const b = ctx.props.gen;                     // generated data: footprint, base, height, roof, obb...
    const m = new MeshBuilder();
    addWalls(m, b.footprint, b.base - 0.5, b.base + b.height, wallColour(b));
    addFlatRoof(m, b.footprint, b.holes ?? [], b.base + b.height, new Color('#5a5a5a'));
    // ...windows, doors, signs, eaves: add triangles/quads with m.quad(...)
    const geo = m.geometry();
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const mesh = new Mesh(geo, mat);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); });
    return () => <primitive object={mesh} />;
});
```

- Start from `addBuilding(m, b)` (the generated massing) or from the lower-level `addWalls`, `addFlatRoof`, `addBoxRoof` and `addPyramidRoof`, then add detail on top. Reusable parts (window, door, facade, roof styles) go into `@elmhood/town-kit` through the core lane, each in a **new file**.
- Wall surfaces drawn by the building material: `Wall.boards`, `Wall.brick(a0, a1, y0, y1, colour)` (courses and mortar) and `Wall.panels(a0, a1, y0, y1, colour, pw, ph)` (cladding with joints, 1.2 × 0.6 m by default); `Wall.plain` for paint and render. No extra triangles.
- **Parts already there** (`packages/town-kit/src/parts/`, one per file, all from `@elmhood/town-kit`): walls `TileWall`, `wallMaker`, `ringWalls`, `footprintUV`, `clipU`, `recess`, `CladWall` (render, brick, panels, sheet metal and boards within their own heights); openings `windowWithSill`, `archWindow`, `glaze` (few triangles), `shopfront`, `steps`; roofs `hipRoof`, `flatRoof`, `mansardFace`, `mansard` (all round a ring), `barrel`, `boxDormer`, `roofWindow`, `scallopGable`, `pavilionRoof`, `eaveGutter`; things on a wall `awning`, `canopy`, `balcony`, `barRail`, `frenchRail`, `latticeRail`, `downpipe`, `wallFan`; text `SignSheet` (rows of one height), `Signs` (any size, also drawn and bent round a corner; both put all of a building's in one draw call, `Signs` in two when some are boards and some letters), `badge`; boxes `frameBox` (in a building's frame), `plainBox` (from x0 to x1 …), `openBox` (that without its underside), `standingBox` (at a place, turned along a direction); solids `cylinder`, `disc`, `frustum`, `spiralStair`, `outbuilding`, `busShelter` (the streets' too); house parts `windowRow` with `plainWindow`, `endFace` (a gable end), `gambrel`, `chimney`, `stoop`, `bigDoor` (garage and roller doors), `glassFront`, `barePole`; a pub's furniture `PubFurniture` (tables, chairs, booths, a bar, taps, bottles, lamps: drawn, solid, the light they give and where one can sit, from the same calls); `openBlock`, the generated block with one stretch of a wall open, for the collider of a house one can walk into; a shop in a retail park (`shop-house.ts`) `groundIn`, `blockWalls`, `glassEntrance`, `glassRow`, `signFace`, `solidBoxes`; a gabled row of shops (`shop-gables.ts`) `shopGableRoof`, `shopPorch`, `shopCanopy`, `shopCanopyFrame`, `postsAlong`; whole houses `buildHouse` (a villa in its colours) and `drawBlock` (a plain block with a flat roof); `willysSign`. Never import another tile's helpers.
- **The short way**: `export default detail('name', (s) => { ... })` (`apps/client/src/world/detailKit.tsx`) gives the build function a `Site` (`makeSite`): the frame `f`, one MeshBuilder `m`, `signs` and `marks`, the `walls` round the footprint, `ground(u, v)` and `gnd(wall, a)` above the base, `low` (where walls start) and `near(x, z)` (the wall nearest a world point). It draws everything in the shared building material, so windows light at night.
- **Yards and streets** (`packages/town-kit/src/yard.ts`, for a `tile.tsx`): give a `Yard` (`m` to draw in, `solid` for what collides, `y(x, z)` the ground, `month`) to `bench`, `armchairs`, `cafeTable`, `picnicTable`, `litterBin`, `sortingBin`, `bollard`, `lampPost`, `treePit`, `bed`, `beds`, `bowl`, `bikeHoops` (with `bicycle`s), `hedge`, `pickets`, `shrubs`, `patio`, `trampoline`, `swings`, `sandbox`, `playhouse`, `greenhouse`, `dryer`, `carpetRack`, `woodpile`, `compost`, `grill`, `refuseHouse`; `placeChance(x, z, k)` is a steady 0..1 per place, `summer`/`blooming` go by the month, and `lathe` turns a round thing from a profile. **A car park** (`parts/car-park.ts`, into the same `Yard`): `tallLamp`, `trolleyShelter`, `billboard`, `flagpole`, `flowerBarrel`, `planter`, `blueSign`, `freightContainer`, `timberRack`, `meshFence`, `rampWall`; `Stamps` puts one drawn sign in many places as one mesh.
- **A door that hangs gets steps by itself** (`apps/client/src/world/handSteps.ts`, tested): 0.3 m or more over what is drawn before it, once all of the tile's hand-made content stands. Your own steps, ramp or landing before the door keep them away, and so does a door more than 2.2 m up (a balcony's).
- Keep the generated footprint and height unless the photos clearly show they are wrong. If they are wrong, write it in `refs.md`, because the fix belongs in the pipeline.
- **Lay a trim on its wall, not in it**: two colours in one plane flicker. Give a corner board, a band or a sign 2 cm or more over what it lies on. `apps/client/src/world/samePlane.test.tsx` looks at every hand-made building; those that still have it stand in its list, which only gets shorter.
- Keep it cheap: merge geometry into one or a few meshes, use vertex colours or shared materials, and avoid per-frame work.

**`refs.md`.** List the references you used: Mapillary image links (`https://www.mapillary.com/app/?pKey=…`), photo jobs (section 34; by number and date, "photo job 12, 2026-12-11": those photos are private and are never committed), your own photos (commit them in the same folder, keep them small, and state the licence), and OSM/Lantmäteriet notes. You may *look at* Google Street View, but **never scrape, download, trace or commit Street View imagery**. (The owner's one exception, 2026-12-22: where an agent has no other way to look, temporary pictures of single, hand-picked views, as a person would open them, never crawled or in bulk, no tiles or images downloaded; in one temp folder outside every checkout, never traced, committed, uploaded or attached to anything, and deleted when the pull request is done, which says so. `refs.md` gets words only.) Also note what you modelled, what you guessed, and any known gaps.

**The houses nobody has detailed** (`packages/town-kit/src/house-look.ts`, `wings.ts`, `roofs.ts`, `house-details.ts`): their type (low, storey and a half, two storeys), colours, roofs over L and T shaped plans, chimney, porch, dormers and downpipes come from the building's id, and its tile's data is refined as it loads (`refineBuildings` in `tileIndex.ts`). Hand-made buildings get the pipeline's data as it is. Their front door (`doorEdge` in `facade.ts`) faces the street, but not from a wall where it would hang more than some 2 m up when another stands at the ground, nor from one across its own yard, and has steps wherever it is over the ground (down along the wall where a street or a neighbour is too near for them: `sideSteps`). Whoever needs to know where that door is asks with `site.door(b)` (`world/site.ts`), or gets another door. Where another building stands against a home's wall, the made-up window its wall would cut through isn't drawn (`cut-windows.ts`, by `against` of the same `site.door(b)`). Such a garage lies up to a metre into its house in the data (two surveys of walls that touch): built onto it, not a fault.

**Their floor** lies over the ground as it is drawn: the pipeline lays it by the measured ground, and where the drawn one (straight lines between points 5 m apart) runs more than 0.3 m over that, `floorsUp` (`floors.ts`, tested) raises it as the tile loads, the measured eaves staying where they are. Not a hand-made house's, nor one whose floor was seen.

**Trolley shelters** (`trolley-sheds.ts`, tested on every tile): a small building of Lantmäteriet's, 2.3 m wide and 5 or 10 m long, in a car park with a shop by it is one, and is drawn as `trolleyShelter`, not as a garden shed. The tile's own by hand go only where the map has none. A line in `looks.ts` wins.

**What nobody has said of such a house comes from its neighbourhood** (`packages/town-kit/src/villa-areas.ts`, pure, tested on every tile): the town is laid out in neighbourhoods some 130 m wide, each of an age (`PACKS`: old wooden houses, the 1950s, the 1960s' brick, the 1970s' low houses with garages, new houses; older towards the town's middle), and that gives type, walls, roof, trim, door, windows, boards, porch, chimney, dormers, a garage door in a wing, a bay window and painted gables (`villa-parts.ts`). The ages are made up: no open data has them. A home does as its neighbourhood does only so often (`HABIT`), and what the homes of an age have (`PACKS`) is weighed so that neighbours come out about as alike as those seen in life: `pnpm audit:town --alike` counts both; set the weights again when more streets are seen. A house tries again when it would be a near copy of a neighbour within 45 m (`nearCopy`); the homes of a row share their look. It only fills in fields that are empty, so `looks.ts` and OSM always win. Near a tile's edge, where it can't see the neighbour, it takes a look of its tile's own kind (`edgeKind`). `pnpm audit:town --kind twin-house` counts the copies left. The mid blocks (section 44) draw the same houses in the same colours (both by `world/asLoaded.ts`): whatever changes a tile's data as it loads goes there.

**One outline that is several homes** (`packages/town-kit/src/split-rows.ts`, tested in `world/splitRows.test.ts`): a row whose steps or teeth come evenly along it (each home 6..17 m wide) is cut into its homes as the tile loads (`splitRows`, before `refineBuildings`; the far view too). Each is then a building with a look, door, garden and part of the row's roof: the first keeps the outline's id, the others are `<id>~2`, `<id>~3` … Together they have the outline's own walls and ground, so nothing that reads the outline changes; the walls between homes are inside. Where the steps don't show it the map may: a shed to each home along the row, several numbers in its address, the counted rows beside it (`tools/scripts/countHomes.ts`, whose finds are in `packages/town-kit/src/homes-counted.ts`: run it after tiles are built anew; its test says when). The sheds that stand one to a home along such a row are in the same file (`ROW_SHEDS`) and share one look, the row's (`refineBuildings`); a line in `looks.ts` wins for a shed too. Any other row that doesn't come evenly, a plain box and a semi-detached house are left whole: a line in `looks.ts` says how many homes were seen there, `w1409241344: { homes: 5 }` (that is enough; `homes: 1`: it is one house), and so puts a wrong count right. The rest of the line holds for every home; what one has of its own (its door, its garden, painted walls) goes in `each`, a look a home from the left as seen from the street: `{ homes: 5, front: 103, each: [{ door: '#7a4526' }, {}, …] }`. A hand-made house, or one with a shop or another place in it, is never cut.

**Ordinary houses get a line in `looks.ts`**, not a `building.tsx`: `town/tiles/<id>/looks.ts` exports plain data (`import type { HouseLooks } from '@elmhood/town-kit'`), `export const looks: HouseLooks = { w1450111549: { wall: '#eeede8', roof: '#9a4a36', type: 'attic', walls: 'wood' } };` (all but `wall` optional; also `trim`, `plain: true` for a shed, garage or barn, and what the house looks like as seen: `roofShape` (`'gabled'`, `'hipped'`, `'flat'`, `'gambrel'`: brutet tak; the laser took its steep part for walls, so with `type: 'attic'` or `plain` a measured house keeps its ridge and gets one storey's walls), `chimney` (true or false), `dormers` (0, 1 or 2, on the side its front door faces) with `dormer` (`'gabled'`, `'frontis'`: a wide gable rising from the wall, over the door, which a broken roof's always are, or `'shed'`: a wide släpkupa; `dormerAt: { at, w, colour }` puts a single one where it was seen, metres from the front's left corner; a list, `dormerAt: [{ at: 4, w: 4.4, kind: 'shed' }, { side: 'back', at: 8, w: 1.9 }]`, is all the dormers the house has, in whichever slopes, `side` as `roofWindowSide` says it), `plinth` (how high the sockel shows, in metres: the floor is raised, or laid lower for at most 0.38), `porch` (`'gabled'` on posts, `'flat'` on posts, `'hung'` from the wall, bare `'steps'`, an open `'veranda'` with a railing, a `'glazed'` one, or a `'balcony'` with a railing over the door), `ridge` (the compass bearing the ridge runs along: the outline's axis nearest it is taken), `front` (the bearing the front with the door, porch and dormers faces), `roofHeight` (metres over the walls), `chimneys` (0, 1 or 2), `windows` (`'plain'`, `'split'` with one bar, `'cross'` with spröjs), `door` (its colour), `boards` (`'standing'` lockpanel or `'lying'` fasspont), `garage` (its door's colour, in the wing that faces as the front does; the front door is then on the wall behind it; false: none; one in the front wall itself, no wing: `garageSide`, `'left'` or `'right'` as seen from the street), `bay` (a bay window or none) `gable` (the colour of boarded gables over brick; false: none), `gableBoards` (`'standing'` or `'lying'`, where they run another way than the walls') and `sides` (walls of another colour or material than the rest, up into their gable: `{ left: { wall: '#8a4632', walls: 'brick' }, front2: { wall: '#e8e6dc' } }`; needs `front`); what stands on and by the house: `garageDoors` (2 beside each other, or `'wide'`: one as wide as two cars; one where there is no room), `carport` (`'left'` or `'right'`: at that end of the house as seen from the street, left out where something stands there; `'wing'`: the outline's wing towards the street, open instead of a garage), `upper` (the colour of boards over brick or render: the upper storey of a house of two, and the gables), `roofWindows` (how many) with `roofWindowSide` (`'left'`, `'right'` or `'back'`, when not in the slope to the street), `solar` (solar panels, `{ cols: 8, rows: 2, side: 'left', at: 6 }`: how many beside each other, in how many rows, in which slope as `roofWindowSide` says it, and their middle in metres from the front's left corner, or from the gable to the street; all but `cols` optional, fewer where there is no room) `balcony` (its railing's colour: in the gable to the street, or on a two-storey house's front) and `balconies` (instead of it, each where it was seen: `[{ wall: 'right', at: 4, w: 3, y: 2.8, deep: 1.3, colour: '#e8e6dc', bars: true, posts: true }]`, `wall` and `at` as an opening's; all but `colour` optional); the drive leads to the garage or carport by itself. `plain: 'carport'` makes a small building of the map's a roof on posts. `carportWalls: ['left', 'back']` puts walls of boards on those sides of such a one (it then needs `front`), or of a carport beside the house. A garage or shed by itself (`plain: true`) takes `garage` (its door's colour, with `garageDoors`, in the middle of its front) or `openings`, as a house does. `trim` colours the corner boards and window casings too, a garage's or shed's as well. The window bars, trim, door and boards ride in the facade style's fraction (`seen-facade.ts`): the nearest of its palettes, no bigger vertices). Such a house stays in the tile's merged mesh and keeps its garden, porch, chimney and downpipes; what a line doesn't give stays as its id makes it (`packages/town-kit/src/tile-looks.ts`, applied in `loadTile` before `refineBuildings`; `world/looks.test.ts` fails on an id not in the tile or one with a `building.tsx`). A `building.tsx` is for buildings that are special.

**A house and its garden as they were seen**, for a street that should be right house by house (all in the house's line in `looks.ts`, which then needs `front`; tested on every committed line in `world/seenHouse.test.ts`):

- `openings` (`packages/town-kit/src/seen-walls.ts`): the windows and doors of a wall, each where it is and as big as it is: `{ front: [{ at: -1.6, w: 2.4, h: 2.1, kind: 'garage', colour: '#22221f' }], front2: [{ at: 1.5, w: 1.6, h: 1.1, y: 1, panes: 2 }, { at: -0.8, w: 0.9, h: 2, kind: 'door', main: true }], right: [] }`. The walls: `front` (the foremost), `front2` (the next, set back), `left`, `right`, `back` and their `2`, as seen from the street. `at` is the opening's middle in metres from the wall's left corner as one looks at it (past the end of a wall the outline cuts in pieces: on the next piece), below 0 from its right one; heights are over the ground in front. `kind`: a window (left out), `door`, `garage` (a ribbed leaf), `gate` (two leaves of boards), `hatch`, `open`; `panes`, `bars`, `colour`, `awning` (its colour). `open`: nothing there, one goes in under the house's roof: a carport in the outline (`{ at: 2.6, w: 4.4, h: 2.2, kind: 'open' }`: the drive goes to it), or a recess or veranda, `deep` metres in, with what is in the wall behind it in `back` (openings, `at` from its own left edge, heights over its floor; a door there is the front door like any other) and a railing before it in the colour `rail`. A wall named gets nothing made up, with `[]` nothing at all; one not named keeps its made-up windows. `main`: which door is the front door.
- `battens` (upright, about every metre) and `band` (a board along the eaves): colours. `flat: { side: 'right', w: 4.3 }`: so many metres of that end have a flat roof (a garage or carport built on). `upper` with `upperFrom: 1`: the boards over the brick begin so high over the ground. `eaves`: how high the walls are in front (with `roofHeight` where the laser measured nothing). With `openings`, `eaves` or a `plinth` of at most 0.38 the floor is laid by the ground in front of the house, not by the highest round it. Where the street climbs along the wall, or the eaves are low, an opening is fitted as the tile is loaded (`openingsFit`): moved up out of the ground, or down from under the roof, and made lower only where there is no room.
- `garden` (`looks-garden.ts`; laid out by `apps/client/src/world/gardens/seen.ts`): `street`, what runs along the street from the left as seen from it, in stretches of `m` metres: `{ hedge: 1, m: 9 }` (a height, as `fence` with its `colour`, open `rails: true`, of upright iron bars `iron: true`, of wire netting `mesh: true` or slatted, on a low wall or an edge `on: { wall: 0.3, colour }` (`fence` is then the height of both), between `pillars` of a colour, `wall` with its `colour`, `stones`, `shrubs`, `bed`; `behind: 1.1`: a hedge right behind it), `{ drive: 'asphalt', m: 4 }` (or `gravel`, `slabs`, `blocks`; to the house, or `deep` metres in), `{ path: 'slabs', m: 1.5 }` (to the front door), `{ open: true, m: 3 }`; they are fitted to the plot, the drive before the garage door. `left` and `right`: the plot's sides. `walk`: a paving from the door to the drive. `plants`: `[along, out, kind, high]`, metres from the house's left corner and out from its foremost wall. All of it goes by `front`, the side to the street, also where the front door is in a side wall (a `path` then goes round the corner to it, a drive on that side as far as the door); at a corner it ends at the side street. **Nothing is made up in front of such a house**: what isn't said isn't there (`garden: {}`: open lawn). Behind it the garden is made up as before.
- Say only what a picture shows, with its date in `refs.md`, and what could not be seen; never people, cars or belongings.

**The blocks nobody has detailed** (`packages/town-kit/src/block-details.ts`): flats get balconies, stairwell doors under canopies and sometimes a low gabled roof; industry loading doors and skylights; schools, offices and shops a canopy over the entrance; every flat roof an edge, vents and plant. Their wall colours go by what they are, unless OSM has one.

**What stands round the garden of a house nobody has seen** (`packages/town-kit/src/villa-yards.ts`): to the street a fence, a hedge, a low wall, boulders with a hedge behind or nothing, in the words and as often as in the gardens seen (`STREET`); neighbours there were alike no oftener than by chance, so each home chooses for itself; only what the drives are laid with goes by the neighbourhood. The sides are a guess. `pnpm audit:town --alike` counts both: set the shares again when more are seen.

**Their gardens** (`apps/client/src/world/gardens/`): `plan.ts` (pure, tested) gives every house that isn't hand-made a plot (a box round it, cut half way to the neighbours, at the streets and 5 m from the middle of a railway track, `TRACK_CLEAR` in `world/site.ts`), a hedge, fence or wall along it, a path, a drive and the things in it (shed, trampoline, car, mailbox…), all from its id and clear of what `world/site.ts` says stands there; `models.ts` draws the things, `gardens.ts` merges them into two meshes per tile, near the camera only. A path or a drive whose street lies in the next tile goes on there: which do is worked out for the whole town as the client is built (`tools/scripts/edgeWays.ts`, beside the rest, some 3 s; `gardens/overEdges.ts`), and each tile lays its own side. A garden that was seen (`looks.ts`) and reaches over an edge is laid out whole there, by the houses and streets of both tiles, and each has the part that lies in it (`seen` in that list; one of a house in the next tile has no `id` but its `house`). A door with no straight way out gets a path round what stands there, or, with no street near, one that wears out into the grass (`gardens/doorPath.ts`). In the same list is the ground past a tile's edge where a house on it has its steps, path or mailbox (`world/pastEdge.ts`: `sampleGrid` from `world/terrain.ts` knows it). A new thing: a `ThingKind`, a model, where it goes. A building with a `building.tsx` has no generated garden: make its own in the tile. `?gardens=off` shows the town without.

## 6. Hand-placed props: `tile.tsx`

`town/tiles/<id>/tile.tsx` adds things the pipeline does not create, such as benches, signs, fences, statues, bike racks and extra trees:

```tsx
import { component } from 'sigx';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
export default component<TileLayerProps>((ctx) => {
    const y = ctx.props.heightAt(120, -40);      // world x, z -> ground height
    return () => <group>{/* meshes at world coordinates */}</group>;
});
```

`heightAt` is the terrain; a generated pavement, kerb, island or plaza lies up to 0.18 m over it.
Stand a bench, a table or a bin on the street's side with `ctx.props.topAt(x, z)`, the top of what
is there (the terrain where nothing is): a `Yard`'s `y` is usually `topAt`.

**`clearings.ts`.** Where the pipeline's filler trees must not stand: a fairway through a wood, a
clearing round a hand-placed thing. Export plain data (`import type { Clearing } from
'../../../apps/client/src/world/nature/clearings.ts'`):

```ts
export const clearings: Clearing[] = [{ pts: [[510.6, 793.7], [470.2, 840.8]], r: 3 }];  // a corridor of half-width r; one point is a circle
```

It removes only the trees the pipeline scattered over forest, parks and gardens, never trees mapped
in OSM, and only in this tile. It is applied where the tile's data is loaded, so the drawing, the
trunk colliders and the animals agree on every client. The client loads every tile's
`clearings.ts` at start: keep it to data.

**`benches.ts`.** Benches the map lacks, where one would stand in life (by a station, outside a shop):
plain data (`import type { TileBench } from '../../../apps/client/src/world/props/tileBenches.ts'`):

```ts
export const benches: TileBench[] = [{ id: 'coop', p: [11218.8, 17066.6], a: -1.53 }];   // world x, z; a: where its front faces (atan2(dx, dz))
```

They join the tile's props when its data is loaded, so they are drawn and solid like the map's,
stand on the pavement, are seats, and the townsfolk sit on them (`tools/scripts/walknet.ts` reads
them too). Keep them off paths and doors, facing something, and say in `refs.md` which are seen
(where) and which are guessed.

**`landmark.ts`.** The one thing in a tile that is seen from all over town (a water tower, a church
spire; hardly anything else), drawn up to 1150 m away, where its tile isn't loaded, with thinner
haze over it:

```ts
import type { Landmark } from '../../../apps/client/src/world/landmark.ts';
// world x and z, and the height of the ground there
export const landmark: Landmark = { x: 705.9, y: 151.2, z: 111.4, build: () => ({ object, dispose() { /* … */ } }) };
```

`apps/client/src/world/Landmarks.tsx` draws it near and far alike, and always: don't draw it in
`tile.tsx` too, but do add what is solid of it there. It can't ask for `heightAt` (its tile may not
be there): write the heights down. It is drawn all over town, on phones too: a few thousand
triangles and a couple of draw calls.

**`lifts.ts`.** Lifts people ride (a footbridge's lift towers): `export function lifts(tile): Lift[]`,
plain data (`import type { Lift } from '../../../apps/client/src/lift/types.ts'`). The tile draws
the shaft and leaves a doorway at each stop; the lift layer draws the car and the doors and runs
them (section 39).

## 7. Definition of done (tile)

- [ ] The recognisable buildings (named ones, ones with shops, landmarks) each have a `building.tsx` and a `refs.md`.
- [ ] Facades read correctly from street level: storeys, windows, doors, roof shape and colours match the references.
- [ ] Notable street furniture and signs are in `tile.tsx`.
- [ ] Nothing floats or sinks: buildings sit on `base`, and props use `heightAt`.
- [ ] `pnpm dev` loads the tile with no console errors, and frame rate is no worse than with the generated tile.
- [ ] `pnpm test` and `pnpm check:scope` pass, the branch is rebased on `origin/main`, and the pull request's CI is green, the `browser check` job included (section 17).
- [ ] Pipeline problems you found (wrong footprint, height or missing building) are in your claim's notes for a core agent (`pnpm claim <id> --note "…"`).
- [ ] You watched the pull request (`pnpm pr:watch`) and answered every failure, conflict and comment until it was merged.
- [ ] After merge: `pnpm wt remove <id>` (removes the worktree and releases the claim).

## 8. Useful commands

| Command | What it does |
|---|---|
| `pnpm dev` | Client dev server (Vite), on this checkout's port; proxies the game server paths to its `pnpm run server` |
| `pnpm run server` | Velt multiplayer server, on this checkout's port. With `run`: plain `pnpm server` is pnpm's own command and exits silently |
| `pnpm run fetch extract [--fresh]` | OpenStreetMap for the whole pipeline: one file, Geofabrik's extract of Sweden (1.1 GB, git-ignored), below |
| `pnpm run fetch [osm] [places] [dem]` | Älmhult's raw OSM data out of the extract, and terrain data (to `data/raw/`, git-ignored). With `run`: plain `pnpm fetch` is pnpm's own command |
| `pnpm run fetch lm [--dry-run]` | Lantmäteriet's ground model, the parts we need (to `data/raw/lm/`; needs `LM_USER` and `LM_PASSWORD` in `server/.env`). `docs/design/lm-ground.md` |
| `pnpm run fetch lm-houses`, `pnpm build-lm-houses <Town>...` | The buildings OSM lacks in a town, from Lantmäteriet's Byggnad, into `town/areas/<key>/houses.gen.json` (Älmhult's: `town/houses.gen.json`; what a tile there draws by hand is left out, `tools/pipeline/src/hand-drawn.ts`); then `build-tile`, `build-streets` and `build-places` with `--area`. `docs/design/lm-houses.md` |
| `pnpm build-lm-roofs [--apply] [--theirs]` | Älmhult's walls and roofs as Lantmäteriet's laser measured them, into `town/roofs.gen.json` and on the tiles (`heightSource` `laser`); `--apply` only puts them on, without the raw data, `--theirs` measures only those `build-lm-houses` has just added. `docs/design/lm-houses.md` |
| `pnpm build-places` | Regenerate `town/places.gen.json` (section 25) |
| `pnpm build-streets` | Regenerate `town/tiles/*/streets.gen.json` (section 28) |
| `pnpm build-tile <id>` | Regenerate `town/tiles/<id>/*.gen.json` (deterministic) |
| `pnpm apply-landforms [<id>...]` | Put new landforms (section 54) on the tiles already built, without the raw data |
| `pnpm test` | All tests: the client's (`pnpm test:client`), then the other packages' and `tools/scripts/*.test.ts` (`pnpm test:rest`). CI runs them side by side, the client's in two halves (`--shard 1/2`), the server's in one (`tools/scripts/server-tests.ts`: many files in one program, so a test may not count on being the first; one about what the whole program keeps goes in `ALONE`). A test that needs the ground of every tile as it is drawn goes in `world/ground/everyTile.test.ts`, which makes it once for all of them (it takes a quarter of a minute); in a loop over the town count the faults and call `expect` once, not once an item. |
| `pnpm wt new\|list\|remove\|release\|ports` | Worktrees per lane (section 2) |
| `pnpm claim <id\|core:<area>> --agent <name> [--release] [--note "…"]`, `pnpm claim --list` | Claims on the `claims` branch |
| `pnpm typecheck` | TypeScript check of the client and the town; then of `tools/` (the pipeline too), where so far only names and imports that aren't there fail and the rest is counted (`node tools/scripts/typecheck-tools.ts --all` lists it) |
| `pnpm check:browser` | Build the client and server and play the build in headless Chromium (section 17) |
| `pnpm browser:round` | Every tile, room and game's board of all towns in a browser, day and night, for errors in the console (section 17); by hand, never in CI |
| `pnpm browser:moves` | A page that runs, cycles, rides a bus and a train, jumps between the towns and plays a match, and every time it is held up over 50 ms: how long, where and by which function (section 29); by hand, never in CI |
| `pnpm photos list\|get\|compare\|done` | Photo jobs: photos of the real town to build from (section 34) |
| `pnpm perf` | What a frame draws and costs, at fixed spots (section 29) |
| `pnpm news new\|picture\|check\|list` | What players hear of your change (section 41) |
| `pnpm card` | The picture shared links show, and the icons (section 55) |
| `pnpm audit:town [<id>...]` | What looks wrong in Älmhult, found by itself, the most seen first, each with a `?pos=` link: grass in a roadway, a hedge on a pavement, a door in the air, a path that ends in nothing (`--kind <kind>`, `--top <n>`, `--json <file>`). It makes the tiles as the client does (`tools/scripts/town-audit.ts`, its rules in `townRules.ts`, pure, tested). `--alike` says how alike neighbours are, seen and made up (`alike.ts`). `--streets` lists instead, street by street, how many homes nobody has looked at in life yet, and of how many the openings and the garden are seen (`streetsLeft.ts`). `--gardens` lists instead what in the gardens can't be so: a fence through a house, a thing in a drive or on a pavement, a door no path leads to (`gardenRules.ts`); "(seen)": as a line in `looks.ts` lays it out. What is made by hand (`building.tsx`, `tile.tsx`) it builds as the client does and goes by its triangles on the drawn ground (`madeRules.ts`): air under a wall, a door in the air or the ground or with something before it, a thing that hangs, stands in a roadway or goes through a house. A list to work from, not a gate |
| `pnpm check:scope` | Check that this branch only touches its lane |
| `pnpm pr:watch` / `pnpm release` | Follow your pull request until merged / merge and deploy (maintainer), section 2 |

**OpenStreetMap comes from one downloaded file, never from a map server.** Overpass servers are run for small
questions and turn away whoever asks for whole countrysides: no script here asks one (a test sees to it), and none may.
`pnpm run fetch extract` downloads Geofabrik's extract of Sweden once to `data/raw/osm/sweden.osm.pbf` (a worktree without
one reads the main checkout's, or `OSM_EXTRACT=<path>`: one copy on a machine is enough). Everything that reads the map
then takes its part out of it (`tools/pipeline/src/osm-extract.ts`, the format in `osm-pbf.ts`, both tested); the first
to ask cuts out the region, about a minute. **To refresh something from today's map**: `pnpm run fetch extract --fresh`,
then that thing's own step and build: `pnpm run fetch osm` and `pnpm build-tile`, `pnpm run fetch places` and
`pnpm build-places` (`--area <Town>` for a town), `pnpm fetch-line` and `pnpm build-line`, `pnpm fetch-trails --force` and
`pnpm build-trails`, `pnpm fetch-region osm names --fresh` and the `build-far…` ones (section 44),
`pnpm build-kommun --force`. The file is made anew every night: once a day is often enough.

## 9. Railway and trains (core area `rail`)

| What | Where |
|---|---|
| Track graph + smoothed rail profile + terrain grading along the bed | `tools/pipeline/src/rail.ts` → `town/rail.gen.json` (written on every build) |
| Track rendering (ballast, rails, sleepers, catenary), per tile | `apps/client/src/world/rail/` (`buildRailTile`, called from `tileMeshes.ts`); the rails, in full near and plain from 90 m, of any stretch of line: `Rails` in `rails.ts` (`track(a, b)`, then `build`; tested) |
| The railway's own bridges (Linnévägen and Helge å in Diö, väg 600 and a forest track by Eneryda): what passes under each, the ground there, how wide and high (tested) | `packages/protocol/src/railBridges.ts`; drawing the decks, abutments and railings, solid: `apps/client/src/world/rail/bridges.ts`; a build stops at a `bridge` of `railway=rail` that has no line there: `tools/pipeline/src/rail-bridges.ts` |
| Platforms (slabs, edges) | `apps/client/src/world/ground/platforms.ts` (roads lane) |
| Timetable server side (Trafikverket API or sample), `GET /trains` | `server/src/trains.velt`; types in `packages/protocol/src/trains.ts`, sample pattern in `trainSample.ts` |
| The trains' GPS: when each really gets here, and the ones that pass without stopping (pure, tested) | `server/src/trainpos.velt` |
| Train simulation, HUD board (key T) | `apps/client/src/trains/` |
| The cars' models, one file per kind of train; what they follow and what is guessed | `apps/client/src/trains/cars/` (`refs.md`); building them, near and far: `build.ts`, `shapes.ts`; the one material: `material.ts`; names, marks, displays and numbers: `atlas.ts` |
| Drawing them: one draw call per type of car, near and far | `apps/client/src/trains/fleet.ts`, `Trains.tsx` |
| Making the models, outsides and insides, in a worker, so nothing stands still when the first train of a kind comes (`carModel(type)` is null until it is there; tests make them on the spot with `cars/all.ts`); a new car: its measures in `models.ts`, its maker in `cars/all.ts` | `apps/client/src/trains/modelWorker.ts`, `makeModel.ts`, `model.worker.ts` |
| What the displays inside say: the next stop, or the station it stands at (pure, tested) | `apps/client/src/trains/inside/sign.ts` |
| What is inside the cars (Krösatåg, Pågatåg, Öresundståg): each car's plan (floors, seats by number, walls; pure, tested) and the model drawn from it, made in a worker when such a train comes near and drawn in a standing train, and in the one the player rides, within 16 m of the camera (`HOLLOW`: one sees in through its panes and doorways) | `apps/client/src/trains/inside/` (`plan.ts`, `krosatag.ts`, `pagatag.ts`, `oresund.ts`; `*Room.ts`; `rooms.ts`; `refs.md`) |
| Walking about and sitting down in them, in the car's own frame (pure, tested); the others who are in a train, drawn at their place in it | `apps/client/src/trains/inside/walk.ts`; `others.ts` |
| Where in a train somebody is, as it is sent (`aboard` in their state), and whose each seat is, by the seat's name (a seat is one player's; free when they stand up, jump or leave, kept 30 s for a lost connection): shared by the server and the client, pure, tested | `packages/protocol/src/aboard.ts`, `seats.ts`; `server/src/world.velt` (`update`), `server/tests/aboard.test.velt` |
| Which cars a train has; one set or two (told by Trafikverket, else a guess, and a list of trains somebody has seen that beats it) | `apps/client/src/trains/consist.ts`, `formation.ts` (pure, tested) |
| What Trafikverket says a train is made of (`TrainComposition`): its cars in order (`order` of a call) for SJ's and Snälltåget's trains, two sets or one for some Öresundståg (`cars`); settled 10 minutes before it is due at the first station asked about, so a train never changes length in sight (pure, tested) | `packages/protocol/src/composition.ts`; `toldOf` in `server/src/trains.velt` |

- Trafikverket announces a train that doesn't stop here (SJ's fast trains and the night trains, some 40 a day) only once it has passed, so those come from its GPS (`TrainPosition`), read every 10 s while somebody plays. A train within 20 km (northwards 31 km, past the kommun's border, so that none appears out of nowhere at Eneryda) gets its arrival from its own place and speed: `arrGps` in `TrainCall`, which moves the train (`arrives`) but not the times on the boards. It isn't changed in the last 190 s, so a train on the tracks never jumps. A train that stops here is told of only within 8.4 km (the local trains also stop at Killeberg and Diö); farther off its GPS only says how soon it can be here at best, and a train that nobody has said is late is held to that (`holdOf`), or it would stand at the platform by the timetable and then be gone again. It counts from the last fix: a train whose GPS falls silent comes then. One that is due and that neither the GPS (while it tells of other trains) nor a station near us has seen is held too (`waitFor`: Öresundståg, Pågatåg and SJ, which all have GPS), at most 30 minutes past its time; the boards say `Försenat` without a time. 75 s before it comes in, while somebody asks for the trains, its arrival is settled (`came`, `packages/protocol/src/trainCame.ts`): no GPS and no report moves a train that stands at the platform. Some trains (Krösatågen) have no GPS of their own: they are seen about once a minute, at signals, and their "0 km/h" means nothing.
- **The region's towns** have tracks of their own (`town/areas/<key>/rail.gen.json`, built with the town): a tile in a town's box draws them (`world/rail/towns.ts`, fetched with the town's first tile, and again until it comes: a tile made meanwhile has no track, never Älmhult's graph, and is made again with it). Where no platform in a station has an OSM `ref` (Diö), those along a track are numbered 1, 2 … from the east; a portal leads north or south of the town's middle.
- **The line through the region** (from 3 km past the kommun's border in the north, past Eneryda, Liatorp … Diö … Älmhult, to 3 km past it in the south) is one graph of its own, `town/line.gen.json` (`pnpm fetch-line`, `pnpm build-line`; `tools/pipeline/src/line.ts`), whose stops say their station (each station numbers its own platforms). Trafikverket is asked for Älmhult and the line's other stations (`LINE_STATIONS` in `packages/protocol/src/trains.ts`) in the one request; `/trains` gives Älmhult's calls in `trains` as always and the others' in `others` (the sample makes them too). A client fetches the line only 300 m beyond Älmhult's box (`trains/lineGraph.ts`); then each train runs on along it before and after its part on Älmhult's tracks, stopping where its other stations' boards say (`trains/line.ts`, pure, tested). The line's rails are joined to both ends of Älmhult's tracks (`joined`), so every car of a train runs on over the end of them. Älmhult's part of a plan is never changed, so a client with the line and one without see the same train in Älmhult. The board (T) in Diö is Diö's. `?probe=1` adds `__elmhood.trains()`.
- **Riding a train between the towns** (`trains/ride.ts` the rules, pure, tested; `trains/riding.ts` runs them; `RidePrompt.tsx`): at an open door of a train standing at a platform of a town with ground, "Stig på tåget" (X, the gamepad's RB, a tap). In a train with an inside (Krösatåg, Pågatåg, Öresundståg) one walks about through all its cars with one's own eyes, and sits down ("Sätt dig", Z, a tap) and up; one may look into it at any such station, also when it goes on to none with ground: then one is told on the way in and again 20 s before the doors close, and put on the platform as they do. Other trains only when they call at another such station after this one: there the rider sits by their door, the camera is outside (section 16, "Seen from outside"; in a train with an inside V does it from a seat), and their figure isn't drawn. "Stig av" (or walking out) at a platform with ground while the doors are open; at the last such station on the way everybody is put off, in a train with an inside as its doors close (today: southbound in Älmhult, northbound in Diö, from which towns are built, not a list); at the open door of a train that goes on to none the button says "Titta in" and a line why ("Tåget lämnar kommunen", `onward.ts`). The train is the plan everyone has, the take-up too: faster than `FADE_V` (70 m/s), or while the plan has no place for it, the picture fades and nothing is sent until it is back (one jump then). A cancelled call, a plan that ends, or a game puts the rider on the last station's platform with the map's teleport; a jump (map, search) just ends the ride. A reload lands on the platform they last stood at (`savedInstead`).
- **What a rider is to the others**: their real place on the seat, with anim `RIDE_ANIM` (`'train'`, `packages/protocol/src/trains.ts`), and in a train with an inside `aboard` beside it: the train, the car, the place in the car and the seat. The server still goes by the place in the world for everything (speed, jumps, who hears whom); `aboard` only says where to draw them, and which seat is theirs: a seat is one player's, free when they stand up, change train, jump or leave, kept 30 s for a lost connection. Others draw them at that place in the train as it runs on their own screen, within 45 m: whoever is in the same train sees them walk and sit, those on the platform see them through the panes and doors while it stands (a moving train's panes are dark). Who has no such train, or one with fewer cars, doesn't draw them. Nobody bumps into them; townsfolk, animals and the chat leave them alone; the server's cars never stop for them (`Spot.rides`) but see them for which tiles are active; voice goes between riders, and to somebody on foot only while the train stands (`voiceTogether`). The server's games and chat rules are the same for them (`server/tests/ride.test.velt`). No game starts while one rides, and nobody in a game, a lobby too, gets on (the server's rule too).
- **Where a train stands at a platform** (`headAt` in `packages/protocol/src/trainRun.ts`, tested for every kind, both ways): its middle as near the way onto the platform as the platform lets it, at least 12 m from either end (Älmhult: the station house and the footbridge's stairs, `WAY_IN` in `route.ts`; the line's other stations: the middle).
- Each OSM `railway=rail` way is one track. Track numbers come from the way's `name`/`railway:track_ref`, or from the platform `ref` it runs along (Älmhult: east main = 1, west main = 2, loop = 3).
- Rail `y` in `rail.gen.json` is the top of rail. The terrain within ~3 m of a track is graded to rail top − 0.25 m (platform areas too), so anything standing next to the tracks should use `heightAt`.
- **Under a railway bridge** the ground is what passes under it (`underBridges`), in a town's tile (`rail.ts` `grade`) and on the light ground (`lightWork.ts` `graded`) by the same numbers, so `heightAt` on a deck is the ground below; on the deck one stands on its collider. The rails never move for a bridge. After a change there: `build.ts --area Diö`, `pnpm build-lakes` (a river under one has the bridge's `water` as its level), `pnpm build-streets --all`. The decks' look (plain concrete, a railing) is a guess.
- **A train that turns back in Älmhult** is announced as two that know nothing of each other (11902 in at 08:46, 11909 out at 08:58). `turnsBack` (`packages/protocol/src/trainTurn.ts`, pure, tested) says which belong together; they are two plans that follow each other, the same cars on the same spot with their doors open, and three minutes after it came in the set is the train that leaves (`turns` in `TrainCall`, settled by the server as `go` is: `settleTurns`). It doesn't leave before it has come in. The real ones run to Hässleholm without a stop, and leave the kommun, so nobody can ride them.
- **When a train leaves Älmhult** is the server's to say, once: `go` in `TrainCall` (`settleGo` in `packages/protocol/src/trainGo.ts`, pure, tested). It is half a minute past the last time given (as the real ones leave), at least a minute and a half after the arrival, and before the next train on that track; it follows new estimates until 75 s before, and then never changes, whatever is reported, so no train jumps back along the line and every page has it, and its doors, at the same place. Use `leaves(c)` and `runs(c)`, never the departure's times or `canceled` alone, for anything that goes by the drawn train; the boards go by Trafikverket's.
- Trains are not network entities: every client computes positions from the shared timetable plus the server clock (`now` in the `/trains` reply), see `apps/client/src/trains/plan.ts`. Dev: `?train=oresund,1,S,20` adds a test train.
- **A restart of the game server moves no train** (`packages/protocol/src/trainKeep.ts`, tested): just before a deploy stops the server, the Worker's Durable Object asks it for its trains (the `trains` order: the board, their GPS, all that is settled of them, the freight trains) and hands them to the next server before any connection reaches it (`settled`, signed with the join key). Whatever `trains.velt` keeps between its answers belongs in `TrainsKept` too. A page takes no trains away while a server has none to tell of yet (`loading`).
- **A ride ends only when the train does** (`apps/client/src/trains/carryOn.ts`, pure, tested; the ride itself in `riding.test.ts`): a train under way that an answer lacks, or that a new time would have through already, is driven on by its last plan for a minute, for everybody who sees it (`currentPlans`). It is gone at once only when it is cancelled, or is there as another train. The board keeps a late train until 40 minutes after it really came or went, and one nobody has reported until 100 minutes after its time (`announcementQuery`).
- **Freight trains** (`packages/protocol/src/freight.ts`, pure, tested; the Velt server compiles it): the open data has none, so **their times are made up**, and Hjälp (H) and `cars/refs.md` say so. The server settles each 22 minutes before it passes, from the clock and a seed, and only where no real train of its direction is within 13 minutes or so (those that pass without stopping are found on Alvesta's and Hässleholm's boards, in the one request). They are in `freight` of the `/trains` reply, never in `trains`: so no board, announcement or ride knows of them. Keep it that way. When a real train gets in the way after all, the freight train doesn't run, or is gone (`off`) at the next place from where no tile can be seen (`FREIGHT_HIDDEN`; `trains/freight.test.ts` holds those against the tiles: a new tile by the line may break it, then move them). Dev: `?train=coil,-,N,20` (`box`, `timber`).
- **Freight trains to and from Olofström** (`packages/protocol/src/branchFreight.ts`, pure, tested; the Velt server compiles it): some 12 a day, half as many again an hour at night, made up too, behind a diesel (`cars/diesel.ts`: the branch has no wire). They share the main line with the others only between Älmhult and a place 6.9 km north, where they come and go out of sight, so they need room from the real trains on those kilometres alone; the branch is one track. The server settles each 14 minutes before it passes, after the main line's, and they are in `branch` of the `/trains` reply (the client puts them with the others in `timetable.freight`). Their `track` is `BRANCH`: `route.ts` then takes the branch. A real train that is late after all meets one that is already under way: that one runs on. Dev: `?train=coil,branch,S,20`.
- **Until when a train is on the boards** (T, the hall's monitors, the platform sign) is one rule, `due` in `trains/due.ts` (pure, tested): until Trafikverket says it has gone, and 30 s more, not until its time has come: many leave later than the last time given, and stand at the platform. Past its time by 3 min it says "Försenat"; a train nobody tells of again goes after 30 min.
- Live data needs a free Trafikverket API key in `TRAFIKVERKET_API_KEY` or `server/.env` (git-ignored); without it the board says SAMPLE. A server that has just started answers `source: 'loading'` with no trains until Trafikverket has answered it, and the client asks again after 2 s.

## 10. Wildlife (core area `wildlife`)

| What | Where |
|---|---|
| Herds per tile (from its trees, deterministic) and their moves over time | `apps/client/src/wildlife/herds.ts` |
| Drawing, gaits and reactions to the local player, shared by all species | `apps/client/src/wildlife/Animals.tsx` (`animalLayer`) |
| Roe deer: model (body, head, leg; instanced) and species values | `apps/client/src/wildlife/model.ts`, `Deer.tsx` |
| Wild boar: sounders on green areas, model, species values | `apps/client/src/wildlife/boars.ts`, `boarModel.ts`, `Boars.tsx` |
| Rabbits: groups on lawns and gardens, model, species values | `apps/client/src/wildlife/rabbits.ts`, `rabbitModel.ts`, `Rabbits.tsx` |
| Birds: flocks in the tree crowns, flights between trees (pure, tested), model, drawing | `apps/client/src/wildlife/birds.ts`, `birdModel.ts`, `Birds.tsx` |
| The moose park without a fence (tile `+3_+4`, issue #811, `docs/design/moose-park.md`): the glade, its six moose, sign and clearings (pure, tested); what somebody holds out and who comes (pure, tested); the sign and the glade's things, the prompt, the twig | `apps/client/src/wildlife/park.ts`; `tame.ts`; `MoosePark.tsx`, `TameHud.tsx`, `twig.ts` |
| Moose: where they may be, the town cores they keep out of, dawn and dusk (pure, tested); model with the bull's antlers; species values and the grunt | `apps/client/src/wildlife/moose.ts`, `mooseModel.ts`, `Moose.tsx` |

- Like trains, deer are not network entities: every client derives the same herds from `tile.gen.json` and the same positions from the server clock (`serverNow()`), so everyone sees the same deer.
- Forest tiles get one or two herds of 1–4 deer, some town tiles a single deer or a pair in the gardens, and town tiles a deer or two on the streets and squares (always in the 3×3 tiles around the station). A herd only uses spots that see each other with room to spare from walls and shores (4 m, 1.5 m on streets), so it never walks through a house or a lake.
- Wild boar live in sounders of one or two sows, often with 2–5 piglets (smaller and lighter brown). They root around the town's larger lawns, parks and meadows (at least 1500 m²) and under park trees: always in the 3×3 tiles around the station, and in about half of the other tiles.
- Each client lets its own animals react to its own player. Deer look up within 25 m and bound away within 9 m; boar keep rooting until you are close, look up within 9 m and trot a few metres off within 3 m. Then they wander back. Dev: `?deer=calm` turns this off for all animals, so you can walk up and look at them; `?deer=off` leaves out all of them but the birds. Animals are solid near the player (two capsules along the body, sizes in `Deer.tsx` / `Boars.tsx`, see section 13): you bump into them, and balls bounce off them.
- Rabbits live in groups of one to three, often with a few young, on the lawns, parks and gardens: always in the 3×3 tiles around the station, and in more than half of the other tiles. They nibble with the head down, sit up and watch you within 12 m and dash a few metres off within 4 m. Every move is a hop.
- Birds are flocks of jackdaws (5–10, in town) and sparrows (3–6, in town and woods) that sit on top of a tree's crown and, at the end of each move (about 25–100 s), fly together to another of their trees within about 110 m, in a low arc. Walk under a flock's tree (7 m) and it takes off for its next tree at once; it waits there for the next move (local to your client, like an animal's flight).
- Moose are few (a group in about one tile in eleven: a cow with a calf or two, a cow alone, or a lone bull with palmate antlers) in the woods and on the fields round every town, **never in a town's core**: their spots and walks keep 60 m from built land (landuse residential, commercial, retail, industrial), 35 m from any house and 60 m from their tile's edges (so a neighbour's built land is that far too, without reading the neighbour), never come into the 3×3 tiles round a town's middle nor within 1100 m of Älmhult's station or 450 m of a village's centre (`town/region.json`), keep 30 m from primary, secondary and tertiary roads and the railway and never walk over a primary or secondary road or the line (a tertiary road they cross now and then). `moose.test.ts` holds all of it against every tile and its neighbours. They move every period for two and a half hours round sunrise and sunset and one move in five otherwise (`Herd.moves`). They watch you from 40 m, trot off within 14 m and grunt now and then when they notice you (`Species.onAlert`, this client only). A part only some members carry is `Species.headgear` (`Member.male`).
- **Tame animals** (`Herd.tame`): they never run and don't mind one coming close. "Bjud på löv" (X) within 22 m of one: the player holds a twig out (`anim` `give`), the nearest walks up, stops at arm's length and eats for 6 s. On each page the nearest free one comes to whoever is seen holding a twig, so friends see it too; no moose's place is sent. The park is made up (no real one's name), costs no draw call but its sign and glade, and `__elmhood.moose()` (`?probe=1`) tells of it. The map's 🦌 lands by its sign.
- Animals step sideways out of the way of a car coming within 30 m and drift back once it has passed (`keepClear` in `herds.ts`, from the cars' shared places, so every client agrees; section 14).

## 11. Commuters (core area `commuters`)

| What | Where |
|---|---|
| Who travels when, and where each one is at a moment (pure, tested) | `apps/client/src/commuters/schedule.ts` |
| Drawing them as Kuller figures near the player | `apps/client/src/commuters/Commuters.tsx` |
| Their walking routes, per tile (found by path, plain data) | `town/tiles/<id>/commuters.ts` exporting `commuterRoutes(heightAt)` |

- Like trains and deer, commuters are not network entities: every client derives the same people from the shared timetable, the routes and the server clock.
- People get off stopping trains and walk from the platform over the footbridge to the IKEA side, and come back to wait for their train in the afternoon. People who live in town walk from the square. Rush hours (Swedish time, weekdays): 06–09 arriving, 15:30–17 leaving. At weekends there are a fifth as many.
- A route gives `platform` (a stop in `town/rail.gen.json`, or null for town), `wait` (a line on the platform), `pts` (`[x, y, z]` feet positions from the platform to the work end) and `weight`.
- The townsfolk who wander the streets and squares are the Kuller villagers (`core/kuller-bybor`), not this layer.
- Commuters near the player are solid, the size of a player: you bump into them (section 13).
- Dev: `?commuters=7.5` pretends it is always 07:30 on a weekday (`16.25` for the evening). Add `&train=oresund,1,S,10,90` to get a stopping train to watch.

## 12. Voice (core area `voice`)

| What | Where |
|---|---|
| Every tunable number: radii, peer cap, retry, loudness curve, talk key | `apps/client/src/config.ts` (`VOICE`) |
| Which players to call (radius, hysteresis, cap), answering, retry backoff: pure, tested | `apps/client/src/voice/select.ts` |
| Loudness by distance: pure, tested | `apps/client/src/voice/gain.ts` |
| How far away another player is for that: a rider at their place in the train now, not where they last said (tested) | `apps/client/src/voice/apart.ts` |
| Mic: one switch, on or off (off at every page load); opened the first time it is turned on, closed after 30 s off | `apps/client/src/voice/mic.ts` |
| One call (RTCPeerConnection + PositionalAudio), the mesh of calls, signaling routing | `apps/client/src/voice/peer.ts`, `mesh.ts` |
| Listener, per-frame gains, speaking indicators; the chip with the mic switch (U; the mic button on touch) | `apps/client/src/voice/Voice.tsx`, `VoicePanel.tsx` |
| The talk flag: `talk: true` in our state while our mic meter hears us speak; the bubble shows from it or from the heard voice: pure, tested | `apps/client/src/voice/talkFlag.ts`; relayed by `server/src/world.velt` (snapshots) |
| Signaling relay: `signal {to, data}` in, `signal {from, data}` out | `server/src/server.velt`, `World.routeSignal` in `world.velt`; codec in `packages/protocol/src/voice.ts` |
| `GET /api/turn`: the STUN servers and the relay's credentials (tested); asking for them before the first call (tested) | `packages/protocol/src/turn.ts`, run by the Worker and in dev by a Vite middleware (`devTurn`); `apps/client/src/voice/ice.ts` |
| Keeping the AudioContext running (touch gestures, Safari's `interrupted`): tested | `apps/client/src/voice/unlock.ts` |
| On-screen voice report for phones and tablets: `?voice=debug` in any build (calls, ICE path, RTP, Web Audio level, mic, events) | `apps/client/src/voice/VoiceDebug.tsx`, `diag.ts` |
| Two-browser check (headless Chrome, fake mic; `--webkit` makes the listener Playwright's WebKit; `--relay`: only whether sound gets through the TURN relay) | `node tools/scripts/voice-check.ts` with `pnpm run server` and `pnpm dev` running |

- Audio goes peer to peer (WebRTC). The server only relays the connection setup to the one named player, and it stores nothing. It refuses unknown ids, a pair where either blocks the other (section 20, "Mute, block, report"), players outside each other's interest area (unless they are in one group call, section 38), data over 16 KB and more than 50 signals/s per sender.
- A muted or blocked player's voice isn't played (`silencedId`, gain 0 in `Voice.tsx`), nor their speech bubble shown; the mesh never calls whom we block (`mesh.ts`).
- A client calls the nearest 8 players within 60 m and hangs up beyond 80 m. The lower id always makes the offer, so offers never collide. A callee declines (`bye`) when the caller is out of its range or it is full. A call that has not connected within 20 s is hung up. A declined, failed or timed-out call is retried after 3 s, doubling up to 60 s.
- Each voice plays through an HRTF panner hung on the speaker's avatar at head height. The listener is at your own head (not the camera, which is 4.5 m behind you in third person) and faces where the camera looks. The panner only places the sound; loudness comes from `voiceGain`: full within 2 m, −12.6 dB at 15 m, −18 dB at 30 m, silent at 45 m.
- Chrome feeds a remote WebRTC stream to Web Audio only while a media element plays it: each call keeps a muted `<audio>` element.
- The speech bubble over a player shows when you hear their voice, or when their state carries `talk: true` (sent at once when their own level meter begins to hear them, left out otherwise). So it shows even when no audio reaches you: no call yet, a failed network path, audio held back by the browser, or a browser without WebRTC.
- Every remote voice goes through one AudioContext, which browsers start `suspended` until a user gesture. A finger counts only when it lifts (pointerup, touchend, click), not at pointerdown, and iOS also puts the context in `interrupted` (backgrounded page, another app's audio). `unlock.ts` resumes it on every gesture, in the capture phase. A context that isn't running gives no sound (the bubble still shows, from the talk flag).
- **The mic is one switch, on or off** (no push-to-talk): U, or the button on the voice chip ("Mikrofon på" green / "Mikrofon av"); on a touch screen the mic button above Hoppa (green with På, grey with Av); the menu's "Mikrofon" shows the same (`voiceHud.on`). Calls and group calls (section 38) use the same switch. It is off at every page load and isn't remembered.
- The mic is never opened at page load. Turning it on the first time opens it (the browser asks); if that fails the switch goes back off and the chip says why. While it is open, its track stays attached to every call but is enabled only while the switch is on: a disabled track sends silence, so no mic audio leaves, and turning it on again is heard at once (swapping the track in with `replaceTrack` took about a second to be heard). After 30 s off the track is detached and the device closed, so the browser's recording indicator goes off. The ambience ducks and calm mode waits only while your voice is heard (`speaking`), not the whole time the mic is on.
- **The relay (TURN).** A call goes directly between the two when it can; when it can't (ICE finds no path: a NAT that picks a new port per destination, as many mobile carriers and some companies and schools have, or a network that blocks UDP), through Cloudflare's TURN relay. The client asks `GET /api/turn` once, before its first call, and again after 12 h; the Worker makes it credentials for 24 h with the secrets `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` (`bash deploy/cloudflare/set-turn-key.sh`). Only somebody who has joined gets them (where voice is for members, section 20, only an account), at most 20 times a minute per address. Without the secrets, or with Cloudflare's API down, it answers with the STUN servers and such calls fail as before. In dev the Vite middleware answers it, with the relay when the two are in `server/.env`.
- **What the relay costs**: the first 1,000 GB a month are free, then $0.05 per GB. A relayed call is about 50 MB an hour, so the free part is some 20,000 hours of calls a month; most calls need no relay. The dashboard shows the use (Realtime > TURN).
- `?voice=debug` says of each call whether it is `direct` or `VIA RELAY`, and "Kopiera rapport" copies the report. `?voice=relay` shows the same and lets calls go only through the relay: to check that it works, on elmhood.com too.
- Dev builds expose `window.__voice` (calls, HUD state, `setMic`, `toggleMic`, `teleport`) for the check script. Production builds don't.

## 13. Physics (core area `physics`)

| What | Where |
|---|---|
| Design, rules, budget (≤ 2 ms per frame on a mid-range phone) | `docs/design/physics.md` |
| Fixed 60 Hz loop, player motor and body, carriers (trains) | `apps/client/src/physics/` (`loop.ts`, `motor.ts`, `playerBody.ts`, `carriers.ts`) |
| Static colliders per tile (trimeshes): terrain, ground, buildings, barriers, street furniture, rail, tree trunks | `apps/client/src/world/Tile.tsx`, `tileMeshes.ts` |
| Tree trunks: sized from the same placement as the drawing, one trimesh of prisms per tile | `apps/client/src/world/nature/placement.ts`, `apps/client/src/physics/trunks.ts` |
| Loose props (balls, bins, crates, cones), shared between players | `apps/client/src/physics/props/` |
| Picking up, carrying and throwing a ball, cone or crate (R, gamepad X, touch button): rules and hands | `apps/client/src/physics/props/carry.ts`, `hands.ts` |
| Other players, deer, boar and commuters as kinematic capsules; bumping into them (soft push, capped shove) | `apps/client/src/physics/RemoteBodies.tsx`, `MoverBodies.tsx`, `capsules.ts`, `feeds.ts`, `crowd.ts`, `movers.ts` |
| The station tile's real colliders against the player (trees, lamps, signs, benches, bins, racks); `PHYS_BENCH=1` measures the forest tick | `apps/client/src/physics/tileColliders.test.ts` |

- Everything generated collides, every tree included. A hand-detailed building (`building.tsx`) collides as its generated block, not its detailed shape, unless it also exports `collider(gen)` returning a trimesh (`MeshBuilder.trimesh()`): then that replaces the block, which is how a building you can walk into gets its hollow room (section 18). Meshes in a `tile.tsx` don't collide unless the tile adds its own collider.
- **Riding, the land waits** (`apps/client/src/physics/later.ts`, tested): while the local player is in a train or a bus, a tile's and a light cell's colliders, and a tile's loose props, aren't made as the land comes but queued, and made within 150 m of the vehicle once it goes slower than 6 m/s, all of them once off, within 80 m of it at any speed while the camera is outside it (the ride view keeps out of houses by them), a tile's ground first (one a step) before its hand-made content is built on it, and the ground under a point at once wherever somebody is put down (`PlayerBody.place`). A new collider of the land goes through `solidLater.make`; other players, cars, animals and the vehicles keep theirs. `__elmhood.physics()` says how many wait.
- The engine's WebAssembly is a file of its own in a build (`tools/scripts/physicsFile.ts`: the package has it as text inside its script), fetched ahead with the game's scripts while the title screen is up, after them (`apps/client/src/start/`). After an update of `@dimforge/rapier3d-compat` its test says whether the script is still written that way.
- Static things go into the tile's trimeshes, never one collider each: Rapier's step cost grows with the number of colliders (one capsule per tree made a forest tick 30 times dearer).

## 14. Traffic (core area `traffic`)

| What | Where |
|---|---|
| Design: who decides where cars are, behaviour, wire, budget, stages | `docs/design/traffic.md` |
| Lane graph from `town/roads.gen.json`, routes, motion segments, the simulation, the client's segment view: shared by the server and the client, pure, tested | `packages/traffic/src/` (`graph.ts`, `motion.ts`, `sim.ts`, `view.ts`) |
| The `cars` message codec | `packages/protocol/src/cars.ts` |
| Running the simulation, sending cars by interest | `server/src/traffic.velt`, `world.velt` (`trafficTick`), `server.velt`; tests in `server/tests/traffic.test.velt` |
| Segment store, drawing, wheels on the road, kinematic car colliders | `apps/client/src/traffic/` (`store.ts`, `Cars.tsx`, `models.ts`, `ground.ts`, `heights.ts`, `CarColliders.tsx`) |
| Cars' and buses' models and how they are drawn, driving and parked: building them, near and far (`builder.ts`), one material that turns the wheels, sways the body and lights the lamps (`material.ts`), one draw call per model (`fleet.ts`), wheels' turning and steering and the springs (`ride.ts`, pure, tested) | `apps/client/src/vehicles/`; the cars themselves in `traffic/models.ts`, the buses in `buses/models.ts` |
| Two-browser check: both players see the same cars, a car stops for a player in its lane, bytes per second, frame and physics time with and without traffic | `node tools/scripts/traffic-check.ts` with `pnpm run server` and `pnpm dev` running |
| Without a browser: a running server's cars and road graph hash, links included (`--url https://elmhood.com`, a town's with `--area dio`; a guest's join token where accounts are on), and the client's traffic work per frame | `node tools/scripts/traffic-live.ts`, `node tools/scripts/traffic-bench.ts` |
| Hours of the real town's traffic with players standing and walking about; fails when a car stands longer than 180 s or on a closed level crossing | `node tools/scripts/traffic-soak.ts` (`--area liatorp`: a town's); the rules in `packages/traffic/src/gridlock.test.ts` |

- The server simulates the cars and sends each car's motion as a closed-form segment (lane, place, speed, acceleration, target speed at a server time), only when the motion changes. Every client evaluates the segments on the server clock, so everyone sees the same cars. Routes are never sent: both sides pick the next lane with the same integer hash.
- The server and the client compile the same TypeScript. Keep `packages/traffic` deterministic: only + − × ÷ and `sqrt` in anything that decides a position (no `sin`, `atan2`, `hypot`), and integer hashes exact in doubles.
- Cars exist only within 2 tiles of a player and appear out of sight (120 m away, or at a dead end 50 m away). A client gets the cars in its 3×3 tiles.
- Cars stop with their front 2.5 m short of a player in their lane (also where the player will be in 0.5 s; not for someone on the kerb or the pavement), stop at zebra crossings for someone at them, stop for props lying in the road (`Bodies.resting`) and creep on after 3 s, and give way at junctions: roundabout first, then the bigger road, then from the right; a car turning left gives way to oncoming traffic. Someone who stands still for a minute while a car waits for them is waited out: the car creeps past (nudging them) or goes, and the cars after it wait 10 s for them, until they move.
- Älmhult's buses are in the cars' way as a player's car is (`packages/buses/src/road.ts`, `server/src/busroad.velt`; tested in `apps/client/src/buses/road.test.ts` and `server/tests/busroad.test.velt`, which hold the server's buses to the pages'): cars keep behind them and wait at their stops. A bus itself brakes for nothing. To turn it off without a new build, whoever has the wrangler login runs `cd deploy/cloudflare && printf off | pnpm exec wrangler secret put BUSES_IN_TRAFFIC`, and `pnpm exec wrangler secret delete BUSES_IN_TRAFFIC` to have it back; the server restarts at the next call. In dev: `BUSES_IN_TRAFFIC=off` in the environment or `server/.env`.
- Traffic never locks for good (`docs/design/traffic.md`, "Never stuck for good"): only the first car in a queue reserves a junction, a car standing short of a junction doesn't hold it, a car enters only with room past it, and through junctions a few metres apart all at once. A small loop (under 60 m round) takes a car only while room for one more stays on it. Every stopped car names the car it waits for (`Car.by`); the deadlock breaker sends one car of a waiting cycle into its junction after 3 s, and takes one off the road if the cycle still stands after 90 s. A car stuck 90 s farther than 120 m from every player leaves.
- How many cars there are follows the road class (cars per lane-km, `densityOf` in `graph.ts`) and Swedish local time (`clock.ts`: rush hours 07:30 and 16:30 on weekdays, quiet nights, flatter weekends). Cars also come out of and turn in at garages (where a drivable service road joins). Brake lights and indicators come from each car's segment and route (`CarView.signals`), so they show the same everywhere. Server: `--traffic-busy <percent>` holds the traffic at that share of the rush hour for testing.
- On ice and snow cars drive slower (`Traffic.pace`, down to 65 %): by the grip Trafikverket's road weather station 5 km away measures, read every 10 minutes while somebody plays (`server/src/road.velt`, section 24). Without `TRAFIKVERKET_API_KEY` the roads are always dry.
- The server finds the road graph with `--town` (`auto`: `../town` or `./town`; `none`: no cars). The deploy copies `town/roads.gen.json` into the image. The graph's hash goes out in `welcome`; a client whose graph differs shows no cars.
- **The region's towns** (section 44) each have a road graph of their own (`town/areas/<key>/roads.gen.json`) and a simulation of their own on the server (`loadAreaTraffic` in `traffic.velt`); their `cars` messages carry the town's key (`area`; Älmhult's carry none) and `welcome` lists each town's graph hash (`areas`). The client fetches a town's graph only within 2 km of its box and lets it go 2.5 km away (`nearTown` in `apps/client/src/world/stream/towns.ts`, the one rule for every kind of town data; `traffic/areas.ts`): a player in Älmhult never downloads another town's roads. `traffic.view` is the cars of the graph the player is on, and near a link those of the town it leads to too (`traffic/joined.ts`).
- **Cars between the towns** (`packages/traffic/src/links.ts`): a road from one town's graph to the next (today Älmhult–Diö on G 600, Diö–Liatorp on Växjövägen and the small road west of it, Liatorp–Eneryda on the road north out of Liatorp and riksväg 23, Liatorp–Virestad on riksväg 124 and G 657, Häradsbäck–Älmhult on riksväg 120 and the old road by Bråthult north of it (line 130's way), Älmhult–Delary on Hallandsvägen, Delary–Hallaryd on the road south out of Delary, Delary–Göteryd on Hallandsvägen and Nya Älmhultsvägen, which Göteryd's graph holds on out of the kommun, and Älmhult–Pjätteryd on Ljungbyvägen) is in `town/links.gen.json` (`pnpm build-links`, `tools/pipeline/src/build-links.ts`, from the committed graphs, the far blocks' roads and the line; run it after `pnpm build-far-roads` or a graph changes: `tools/pipeline/src/links.test.ts` fails on a stale file). The roads out of the kommun (`OUT`: two in the south from Älmhult, riksväg 120 east from Häradsbäck towards Ryd, Osbyvägen south from Hallaryd) are in it too: they end 600 m past the border, a dead end where cars come and go unseen. A town's own road that runs on out of the kommun (Göteryd's towards Traryd, two of Pjätteryd's, one each from Häradsbäck, Liatorp and Virestad) is cut there too (`pastBorder`). A link's hand-over keeps clear of junctions on it, but not of the graphs' own roads where it starts at their dead ends, so a short link (Delary–Hallaryd 251 m, Delary–Göteryd 310 m) gets one; nor of a bridge the light ground lays on the ground (`b: 'ground'`, far-bridges.ts), which is road like any other. Each graph gets its half, in edges of at most 200 m, ending at a hand-over node (`control: 'link'`) on a straight half way, clear of junctions (a road's end within 15 m of it, so a dual carriageway's other half's too), bridges and the line. Where a graph's end is a dual carriageway (riksväg 23 at Eneryda, riksväg 120 east of Älmhult: `bTwin`), the link meets both carriageways 40 m out, one way to each (`twinEnds` in `tools/pipeline/src/links.ts`), in pieces of at most 200 m where the two are cut far apart; a road that meets the carriageways there by a slip road (the tertiary road into Älmhult there: `bSlip`) is joined to where the link meets them. A road that leaves a link out there and meets it again (the old road by Bråthult): the link names where it leaves (`joins`, a node `<hand-over>:join<n>` on its half), and the road is a link of its own from those nodes; with both on one graph's half it is that graph's own road, no hand-over. Server and client add it where they load the graph (`withLinks`), so both build the same one. Where two graphs both hold the roads between their towns (Diö's and Liatorp's, Älmhult's and Delary's on Hallandsvägen, each cut out round its town with a margin; `SHARED` in `build-links.ts`), each such road gets a hand-over of its own, clear of either graph's junctions, and each graph keeps its town's side: its edges past the hand-over are cut off (`cut` in the file, which `withLinks` leaves out), the one across it ends there. The build fails when a cut leaves part of a graph apart from its town, and `links.test.ts` holds that no stretch of road is in both, no garage is lost and no bay or bus path of the town lies on what its graph lost. Every tick the server steps all graphs, then hands each car that reached a hand-over to the other graph at the same place and speed, with its id (each town's cars have an id range of their own, `idFirst`, so its look stays), and only then sends: one graph's `gone` and the other's new segment at one server time. A car coming to the hand-over sees what is just past it on the other graph (`Traffic.front`: its nearest car, or someone in the road) as the car in front; with no room there, or that graph full, it is gone as at any dead end, never in both or neither. The client fetches `town/links.gen.json` (its own chunk) with Älmhult's graph, and both towns' graphs of a hand-over within 1.5 km of it (`LINK_NEAR`; whichever town the player counts as in), takes a car out of one town's cars when it comes in another's, and draws one gone at a link's end on for up to 1.5 s for the other town's message. On a deck out there a car is on the deck (`heights.ts`, `world/rail/decks.ts`). Tests: `packages/traffic/src/links.test.ts` (the hand-over, waiting, rush hour with a player 5 m past it, `linkSummary` the server compares: `server/tests/links.test.velt`), `apps/client/src/traffic/handover.test.ts`; `node tools/scripts/link-soak.ts --link <a-b>` (the hand-over's name: `dio-liatorp-2` is the second road): an hour at rush hour on one link (and any other between the same two), a player in its lane past the hand-over and one driving it (no car stuck over 180 s, none sent back, the queue at the hand-over); `--towns` counts the cars in each town with a player in it, `--before` the same without the link.
- **No car drives through a house** (`tools/pipeline/src/off-houses.ts`, tested on every tile): where the map's line runs so close to a wall that a car in its lane would touch it, the road graph's line gives way as far as the car needs, or to the middle between two houses, and is back within 12 m. Junctions, bridges, tunnels and the lines measured by hand stay; the few houses still touched are listed in its test.
- How high a car is (`apps/client/src/traffic/heights.ts`, tested on every town's roads): on its road's own heights where it has them (`h`: tunnels, bridges, ramps), else the terrain. Through a junction it goes evenly from the one road's height to the next's (`heightOn`): the terrain there may be metres over a tunnel's road.
- Cars near the player (80 m) are kinematic carriers, like trains: they push you aside if you step in front of one too late to stop. Dev: `?traffic=off` turns the client's traffic off; dev builds expose `window.__traffic` for the check script.

- Cars and buses are instanced: a new part of a vehicle goes into its model (and only its near one if it can't be seen from 40 m), and what differs from one to the next into what `Fleet.push` takes, never a mesh of its own. A bus's passengers and seats are drawn by its panes' shader (`saloon` in `material.ts`), and its doors slide by `Fleet.push`'s `doors`. Wheels turn by the distance driven and steer by the bend; the body dips, leans and bobs on its springs (`ride.ts`), the wheels stay on the road, and the colliders don't move with the body. Seats and the driver are drawn in the windows' shader (`glazed` panes), wipers (`wiper`) swing while it rains or snows, and below 4 °C exhausts smoke (`vehicles/exhaust.ts`, one draw of points).

## 15. Planes (core area `planes`)

| What | Where |
|---|---|
| The `/planes` reply: types shared by the server and the client | `packages/protocol/src/planes.ts` |
| Fetching aircraft from adsb.lol (free, no key) for every player together, only while someone plays; backoff on failures | `server/src/planes.velt`; tests in `server/tests/planes.test.velt` |
| Polling our own server (10 s, only while the page is visible) | `apps/client/src/planes/sky.ts` |
| WGS84 to world, moving a plane on from its last report, size, loudness (pure, tested) | `apps/client/src/planes/geo.ts` |
| Drawing (instanced airliner, contrails high up) and the faint engine rumble | `apps/client/src/planes/Planes.tsx`, `model.ts`, `sound.ts` |

- The browser never calls adsb.lol: the game server asks for everything within 40 NM of the station once per 15 s, and only while a client has asked for `/planes` in the last minute. With nobody playing it makes no requests. Failures double the wait, up to 10 minutes.
- Clients move each plane on from its last report by its ground speed, track and vertical speed (at most a minute), so planes glide smoothly between polls.
- The camera sees 1200 m, so a plane further than 1000 m is drawn on a 1000 m sphere in its true direction, scaled by the same ratio and then made larger on purpose (at least about 3°, larger than life so planes are fun to spot), and drawn after the sky so they fly below the clouds. The ground's curve takes far, low planes below the horizon. Contrails show behind fast planes above 7500 m: short, widening and fading out.
- One rumble for all planes: looped brown noise through a low-pass filter, its level from the loudest plane's slant distance to the player (a faint rumble from cruise height, louder when one is low and close).
- Routes come from adsbdb (free, no key): the server looks each callsign up once and keeps the answer (known or not) for 12 h, at most two new lookups per refresh. Look up at a plane (within about 11° of where you look, and at least 15° above the horizon so it is against the sky, not over roofs and trees) and a tag follows it with the flight number, type, from and to; a route is shown only if the plane is anywhere near the way between the two airports (stale routes say "Rutt okänd").
- Dev builds expose `window.__planes` (the instanced meshes and the camera) for checks.

**The clock and asking the server.** `serverNow()` is `apps/client/src/net/clock.ts`: one shared clock, which keeps running on its last known difference when the server doesn't answer. Anything the client asks for again and again goes through `poll` in `net/poll.ts`, which asks only while the page is visible: never a `setInterval` of your own.

**A new game server HTTP path** (like `/trains` or `/planes`) must be listed in three places, or it works in `pnpm dev` and returns the client's `index.html` on elmhood.com: `GAME_PATHS` in `deploy/cloudflare/src/worker.ts`, `assets.run_worker_first` in `deploy/cloudflare/wrangler.jsonc`, and the proxy in `apps/client/vite.config.ts`. `tools/scripts/gamepaths.test.ts` checks them against the paths `server/src/server.velt` answers, and `pnpm release` checks `/trains`, `/planes` and `/buses` on the live site: with `!!! WARNING` at the end when the trains are the sample or the buses run by the timetable alone (`releaseLive.ts`; the release itself goes on). It also waits (up to 10 minutes: Cloudflare rolls a deploy out to the game server gradually) until the live server accepts the new `PROTOCOL_VERSION`, so a release never ends with new players turned away.

## 16. Buses (core area `buses`)

| What | Where |
|---|---|
| Timetable snapshot: stops, the part of each route inside the town, trips, the days they run | `town/buses.json`, made by `pnpm buses` (`tools/scripts/buses.ts`, pure logic in `busgtfs.ts`) |
| The region's towns' own (Diö, Liatorp, Eneryda, Virestad, Häradsbäck, Delary, Göteryd, Pjätteryd): each its own snapshot, cut to its box; which the client shows, fetched only near the town (pure, tested) | `town/areas/<key>/buses.json`, made by the same `pnpm buses`; `apps/client/src/buses/towns.ts` |
| What a town says of its buses' roads: roads no bus takes, turns none makes, yards paved wider than mapped, stops at a road's mouth | `tools/scripts/bus-towns/<key>.ts` (`TownRoads` in `busroads.ts`) |
| The day's quota of Trafiklab realtime calls, both operators together (pure, tested; the Velt server compiles it); keeping it across a restart or a sleep (pure, tested) | `packages/protocol/src/busQuota.ts`; `busQuotaKeep.ts`, run by the Worker's Durable Object |
| The buses' paths: the feed's shapes laid on the roads (matched, in the lane, bent as a bus turns); pure, tested | `tools/scripts/busroads.ts`; what is asphalt: `asphalt.ts` |
| The terminal's bays and the ways in and out of them | `tools/scripts/bus-terminal.ts` |
| Types for the timetable and for `GET /buses` | `packages/protocol/src/buses.ts`; WGS84 → world without proj4 in `sweref.ts` |
| Live positions and delays, `GET /buses` | `server/src/buses.velt` (GTFS-RT protocol buffers decoded by hand) |
| Where each bus is at a moment, and queueing at the stops; the boards' departures; the nearest place on a bus's way (pure, tested in `apps/client/src/buses/`; `plan.ts`, `waits.ts` and `road.ts` are TypeScript that Velt compiles) | `packages/buses/src/` (`plan.ts`, `boards.ts`, `project.ts`); a timetable made ready for the page, its lines kept: `apps/client/src/buses/ready.ts` |
| Drawing buses, stop name plates, the departure board (key B) | `apps/client/src/buses/` (`Buses.tsx`, `BusStops.tsx`, `BusBoard.tsx`, `models.ts`) |
| The inside of the one or two buses nearest the player: seats, poles, straps, stop buttons, the cab, the card reader, the pram place, the next-stop display, the lights (far buses keep the windows' painted-in saloon; a bus with an inside is pushed `HOLLOW`) | `apps/client/src/buses/interior.ts`; where the seats stand (pure, tested) `seats.ts`; what the display says (pure, tested) `next.ts` |
| Getting on and riding: where a bus is at any moment, for the drawing, its colliders and its riders alike (`frame.ts`); its colliders, the floor a carrier (`bodies.ts`, `BusBodies.tsx`, on `physics/movingBoxes.ts`); the rules: doors, seats, the prompt, putting off, the camera inside (pure, tested) `board.ts`; running them for the player, and others riding drawn in the bus as it is now (`riding.ts`); the prompt (`vehicles/VehiclePrompt.tsx`) | `apps/client/src/buses/` |
| The buses' sounds, all synthesized: outside each near bus's engine through its gears, brakes, air, kneeling, doors, chime and indicator; inside the cab's engine, road and rattles, the stop button's ding, the door beeps and the next stop said by the browser's Swedish voice (`speechSynthesis`); when which (pure, tested) | `apps/client/src/buses/sound.ts`, `soundRules.ts`; run by `ambience/townSounds.ts` |

- Data: Trafiklab's GTFS Regional feed for Länstrafiken Kronoberg (`krono`, CC0). Älmhult has town lines 1–3 and regional lines (31, 123, 130, 148, 149, 157, 562). Run `pnpm buses` after a timetable change (mid-December, mid-August) and commit `town/buses.json`; `--line 562` makes only that line's file (below). It downloads with `TRAFIKLAB_GTFS_KEY` (static key) or, without one, from the Mobility Database mirror. `--zip <file>` uses a zip you already have.
- **The region's towns.** Each town has a timetable of its own from its operator's feed (`OPERATORS` in `buses.ts`): all of them Länstrafiken Kronoberg's (`krono`); another operator's timetable says whose it is (`op`). Each is cut to its box in `town/region.json`, laid on its own roads, the plates on its own tiles' signs; only Älmhult has a terminal. A town leaves out one-off runs (a service on fewer than 5 days: rail replacement buses). In a town a call is aimed at the stop's sign where the feed's rough line passes 8..60 m from it. What the roads don't say is in `tools/scripts/bus-towns/<key>.ts`: roads no bus takes, turns none makes, yards paved wider than OSM maps (Diö station's loop, Liatorp's fire station: `busroads.test.ts` counts no turn share in them), stops at a road's mouth. `pnpm buses` makes all, `--town Diö` some. The client shows one town's buses, the one the player is at (`nearTown`, the one rule for town data); a town's file is fetched only near it, and the town ridden in stays until the ride ends. The station's monitors always show Älmhult's.
- Like trains, buses are not network entities: every client computes positions from the timetable, the live delays and the server clock. A GPS fix on the trip's shape inside the town gives the delay; otherwise the TripUpdates prediction does; otherwise the bus runs on time. A new delay is never jumped to: the server sends each fix with the trip's fix before it, and each prediction with the one before it and when it changed (`mergeVehicles`, `mergeUpdates`), and every page eases from what it showed (a page that has just come: from what the fix or prediction before said) to the new delay at `EASE_RATE` (0.25 s a second: the bus drives up to a quarter faster or slower; `delayAt`), from when every page can have the reply on (`EASE_WAIT`, the pages' 20 s poll, after the server took it in), and until then as the reply before had it; a run that drops out of the feed eases back the same way. The boards show the new delay at once. A trip missing from one reply keeps its prediction while its time is less than 10 minutes gone. Trips match the realtime feed by `trip_id`, or by route and start time when the feed version has changed.
- Live data needs a free Trafiklab "GTFS Regional Realtime" key in `TRAFIKLAB_RT_KEY` or `server/.env`. Without one the board says TIDTABELL. An operator's feed is read only while someone asked for its buses (`/buses?op=skane` from a page showing a timetable of Skånetrafiken's, which no town has now; anything else is Kronoberg's, and never a third feed) in the last 5 minutes and buses are running (every 2 minutes, TripUpdates every second poll). **The quota** (`busQuota.ts`): a Bronze key allows 30 000 calls a month for both, so a Swedish day allows at most 960 calls together, Skånetrafiken's at most 260; Kronoberg's gets the rest (never fewer than 700, all 960 on a day nobody asks for Skånetrafiken's). A failed call counts too. At the cap that operator's buses run on the timetable until Swedish midnight. The day's counts go out with every `/buses` reply (`x-bus-quota`, taken off before the browser), the Durable Object keeps them and hands them to a server that has just started (the signed `quota` order), so neither a deploy nor the container's sleep resets the day. Deploy: `bash deploy/cloudflare/set-trafiklab-key.sh`.
- **Between the towns** (`tools/scripts/busline.ts`, `apps/client/src/buses/line.ts`): a line whose trips call in several towns (today 123, Eneryda–Liatorp–Diö–Älmhult, 157, Liatorp–Diö–Älmhult, and 129, Virestad–Liatorp, whose afternoon trip drives on through Eneryda, 149, Älmhult–Delary–Göteryd and on out of the kommun towards Traryd, 148, Älmhult–Pjätteryd and on out towards Ljungby, and 130, Älmhult–Häradsbäck and on out towards Ryd, which leaves riksväg 120 for the old road by Bråthult, Kåraböke and Möllekulla and back: `LINES`; a trip of its routes that calls in two of its towns at least; between two towns only where it drives on the line's roads, so a trip turning off onto a road no graph holds ends there) is joined by `pnpm buses` into `town/bus-lines/<name>.json`, each trip the whole way. A line that goes on out of the kommun (562, Älmhult–Lönsboda: `out`) is there too: its trips as in Älmhult's timetable, their way cut 590 m past the border, with no stops out there; a rider is put off at its last stop in town, and "Bussen lämnar kommunen" says why. A line is laid in the lane of the towns' graphs joined at their links (town/links.gen.json; a road is taken from the town whose box is nearest, the links' all), bent in pieces cut at each town's area so a town's part is bent as its own, and every stop out there gets its own pole 3.2 m to the right of where its bus stands (no map sign there). The client fetches it after the first picture, only for a town it joins (out there, farther than REACH from every town but inside the box round a line's towns, the buses shown are the nearest of those towns': `BusTowns.outThere`), and lays each trip over the town's cut one of the same id (one plan, one queue at every stop); until it comes, or when it failed (fetched again 30 s later), the town's cut trips run. A rider stays on through the town edges (the plan of the town they got on in is kept while they ride: it has the whole trip), gets on and off at any stop out there, and is put off at the trip's last stop. The line file says which of its stops are out there (`between`): a bus stands `DWELL_OUT` (9 s) at those, `MIN_DWELL` in town, and a hop to or from one is timed at up to 90 km/h with its speeding up and slowing down apart. Only a few stops of a trip are timepoints in the feed (`tp`, kept by `pnpm buses`); the others' times are estimates, so between two timepoints each stop of a line's trip is reached by what its hops take to drive, the time to spare spread over them (`schedOf`), never leaving a timepoint early. The boards show the feed's times. Every other bus keeps its times exactly. Out there a bus is on the deck over the line (`world/rail/decks.ts`), as the cars.
- **Paths.** The feed's shapes are rough (straight cuts, through the terminal, out to a stop's post and back), so `pnpm buses` finds the roads each one follows (one-way streets the right way, no U-turns) and writes a path in their lanes instead, bent so that a 12 m bus can drive it: no turn tighter than 9.5 m where the asphalt leaves room, the wheels off the kerb. A bus is drawn with both axles on its path. `busroads.test.ts` checks the committed `town/buses.json` for that (turns, kerbs, lanes, stops); when a change to the roads breaks it, run `pnpm buses` (a minute or a few) and commit the result.
- **The terminal** has its own one-way drives and bays (B, E, F, G, H) in `bus-terminal.ts`; C and D can't be reached by a bus from the south, so their buses use H. At a stop the front door stops at the sign, the bus along the kerb. It takes bends slowly, stands at least 14 s at a stop, and waits 2.5 min at the first stop of a trip that starts in town. Buses at one stop queue in the order they come, and one that leaves past another pulls out round it (`seenAt`). Hops too short for whole-minute GTFS times are stretched to at most 75 km/h.
- Stops: `pnpm buses` matches each stop to the map's sign (OSM `highway=bus_stop`, tile props) within 25 m, and the client hangs a name plate on it. A stop with no sign on the map gets a pole of its own. One between the towns (`between`) also gets a place to stand: a kerbed strip of asphalt along the road, 1.6..4.1 m from the middle of the bus's way, from behind the rear door to ahead of the pole, ramped at both ends, solid and a floor for whoever gets off (`stopPlace.ts`, pure, tested; `StopPlaces.tsx`). It follows from the pole and the ground, so a new line's stops get theirs; where a side road's mouth is right behind the pole the test fails, and the stop goes in `SHORT`.
- **Riding.** At a bus standing at a stop with its doors open (and a stop in town still ahead), "Stig på" (X, the gamepad's RB, a tap) takes you in by its door; you can also walk in. Inside you walk about (the floor carries you; seats and poles aren't solid), "Sätt dig" / "Res dig" (Z, a tap; walking gets you up too), "Stopp" while it drives (off at the next stop: the display says STANNAR) and "Stig av" while its doors are open. At the last stop in town (a town line's end, or where a regional bus leaves the town) everybody is put off. Not during a game (`busy()`), no flying from inside. The bus is the one everybody sees, so the ride follows its timetable route. Nothing is sent: others see a rider in their snapshots, drawn where they are in the bus as it is now (`alongVehicle` in `vehicles/along.ts`), so they move with it smoothly.
- **Seen from outside** (`apps/client/src/rideview/`: `orbit.ts` the sums, pure, tested; `rideCam.ts` the camera; `state.ts`). From a seat in a bus or a train one looks through one's own eyes (standing in a bus as one had it). Seated, V (the gamepad's Y, the eye beside "Res dig", the menu) puts the camera outside, above and behind it, and back; standing up or getting off ends it. The mouse, a finger anywhere on the screen, A and D turn it all round, the wheel or two fingers zoom; it turns along with the vehicle, round a bus's middle or above one's own seat in a train. In a train without an inside it is the only view. It is never in a house, under the ground or under a deck: what hides the vehicle (the physics' ground and buildings, looked for 0.9 s ahead too; not trunks, lamps and fences, `thinColliders` in `world/ground/groundRay.ts`) makes it rise over the houses, and only where no height helps does it come in. Over a bridge the vehicle runs under it goes on in the open for up to 4 s. Outside a line under the banner says what the displays inside do ("Nästa: …", `NextStop.tsx`; a note of the ride goes before it). There is no cab sound and no muffling (the buses are heard from the camera), but voices are still heard from one's seat. `?probe=1` adds `__elmhood.rideView()`.
- **Sound.** Every bus within 60 m is heard by itself, on the soundscape's bus (section 26: the "Omgivning" volume and the ducking hold, a little quieter at night). Inside the one you ride the town outside is muffled as in a hall, and the voice says "Nästa hållplats: …" a few seconds after each stop (the browser's own voice, at the soundscape's volume; without one the three notes alone). No recordings. `?probe=1` adds `__elmhood.busSound()` (the cab sound, what was played lately).
- Only the one or two buses near the player with an inside are solid (their colliders exist within 40 m). The bus is drawn at the physics' render time, so its inside and whoever rides it agree.
- Dev: `?buses=7.5` pretends it is always 07:30 on the next Tuesday–Thursday; `?buses=off` hides them. The client exposes `window.__buses` and `window.__busViews()` for check scripts; `?probe=1` adds `__elmhood.bus()` (the ride, the prompt, the solid buses).

## 17. Browser check (core area `ci`)

Every pull request's CI plays the game in a real browser before it can be released: the `browser
check` jobs run `pnpm check:browser` (`tools/scripts/browser-check.ts`), and the `ok` check that
`main` requires needs them. They are four side by side, each with a part of the steps (`--part 1`..`4`: `PARTS` in
`tools/scripts/browser-steps.ts`), its own server and browsers: a new step goes in one of them, the shortest, and best on a page that part has open: starting one takes some 20 s. (When every
cabinet is opened the pinball tables are parts 1's and 4's, `MOVED`.) A wait of real time is what a faster runner doesn't shorten: move the
page's clock on instead where it can be (`busSkipTo`), and open a page anew only when the step is about that.

**A pull request runs only the steps its files need.** `RULES` in `tools/scripts/browser-steps.ts` (pure, tested) is
the one table: the first line that knows a path says which steps it needs. `pages` and `load` always run; a cabinet's
own files (`CABINET_FILES`) add `arcade` with that cabinet, what cabinets share adds every cabinet, disc golf, pool and
the court their steps, news `history`, texts and tests nothing. **Everything runs** for a path no line knows: shared code,
`packages/`, `server/`, the build's config, the check itself, a tile, a new feature; so does every push to `main`. The log's
first lines say which steps run and why. A new cabinet gets a line in `CABINET_FILES`, a new game one in `RULES` once
a step plays it, never before. A game's file that others use too goes in `SHARED` (the test names it).

**Only the jobs with something to do start** (`tools/scripts/ci-jobs.ts`, pure, tested; run by the job `plan` in
`ci.yml`): the account runs a limited number of jobs at once, for all pull requests together. So a part of the browser
check none of whose steps are needed has no job, nor have the server's tests when nothing the server is made from has
changed (`NOT_SERVER`). The jobs `plan` and `news` check out without the tiles, the radio's
files and (`plan`) the news' pictures, so what they run may ask git about those files but not read them. `ok` is green only when every job passed, the plan's own too; the server's may be left out only
when the plan says so. A new push cancels the run before it, and so does merging or closing the pull request
(`ci-closed.yml`). On `main` one run goes at a time and finishes, and only the newest merge waits after it: the runs of
the merges between are dropped (`cancelled`, not a fault). So a red `main` points to the merges since the last run that
finished; `pnpm release` takes the newest green one and passes over the dropped.

| What it checks | How |
|---|---|
| pages | the game at `/` (also with `?pos=`), `/om`, `robots.txt`, `sitemap.xml` and the manifest answer with their content types; an address that is nothing answers 404, not the game (section 55) |
| load | a desktop page of the built client (`pnpm build`, served by `vite preview`) joins the Velt server: no uncaught errors, no console errors (except a short allow-list in the script, each with its reason), a WebGL canvas that draws a picture; frame time is printed, not gated (software WebGL). The checks below run in pages with a touch screen (the client's lighter path), one browser per player, without drawing |
| sky | the desktop page on a snowy December evening (`__elmhood.sky`): darker than noon but not black, and a frame costs at most twice noon's plus 100 ms; its pictures are `sky-noon.png` and `sky-night.png`. All other checks run at noon in June, fair weather |
| context | the page loses its WebGL context and gets it back (`WEBGL_lose_context`): it draws the same town again (`context-before.png`, `context-after.png`), the player where they were |
| walk, solid | W walks the player; the player walks straight at a town tree, a street lamp and a building wall in the station tile and must reach each one and stay outside it (`browser-targets.ts` picks them from `tile.gen.json` with a clear, level 3 m run up) |
| players | a second page joins: each sees the other where the other is, and one walking into the other stops at them |
| props | one picks up a ball, cone or crate (R) and throws it (R): the other page sees it carried, then lying where the thrower has it |
| cars | the server runs at full rush hour (`--traffic-busy 100`); both pages show the same cars at the same places at the same server time |
| crossing | at Virdavägen (section 57), with a train that is due or a test train on its way (by a second player beside what the first does alone: in CI in part 4, from its start; in a run of every step last, or sooner when other trains would close it then: `tools/scripts/crossing-moment.ts`): the red light comes on, the barriers are down before the train is there, a player walking at one stops at it; they open again and the player walks over |
| map | the second player jumps far away (beyond the first one's interest area); the first opens the town map (the map button), sees the second on it, taps it in the people list and "Gå till": it must land on the ground 1..8 m from them |
| online | the second player in Diö, then in Liatorp, the first on the square: both pages have the same number online, each finds the other in the map's people list, and "Gå till" lands 1..8 m from them, both ways |
| identity | with a fresh `JOIN_KEY`: each page sees the other's name, public id and figure; a third player joining with the same name is shown as "ann 2"; the second changes clothes in the wardrobe (K) and the first sees them; the second reloads and comes back as the same player in the same clothes |
| hud | no two HUD pieces overlap and none is past the window's edge (`tools/scripts/hud-overlap.ts`): a touch page at 390 × 844 and 844 × 390 |
| desktop | the same on the desktop page at 1280 × 720 and 1024 × 640; in front of the event billboard on Stortorget its button must show inside the window |
| chat | one starts a chat from the prompt, the other joins it from theirs; a line shows in the other's panel and over its writer's head, typing w's doesn't walk, a line behind a closed panel is counted on the button; a line with a listed word (a made-up one) reaches nobody, a blocked player's line doesn't show until they are unblocked (a name, then Blockera); the open panel meets no other HUD piece at 390 × 844 and 844 × 390; jumping away ends it (section 31) |
| events | the touch page walks up to the event billboard on Stortorget: its button shows, the events view opens with the server's sample events (no feed in CI), an event links out (https), holding W doesn't move the player while it is open, and it closes (section 22) |
| bike | one takes a bicycle from a stand near the square ("Cykla"), rides 20 m and back and puts it in the stand ("Ställ cykeln"): the other sees it gone, then ridden, then standing there (section 32) |
| match | both jump to the football pitch by Haganässkolan; the second picks the first one's side in the lobby, and they play a match the server runs on seats 0 and 2; the second reloads mid-match and is back on the same seat while the first plays on and sees it there again; the second leaves and joins it again under way, on the empty side (seat 1); when they leave, a step closes the first one's end screen and the second's goes by itself (section 45) |
| places | the touch page stands in front of Systembolaget: its shop front is drawn, open on a Wednesday at noon, closed at 23 and on Sunday, its tag says until when it is open, and its door opens for the player and stays shut at night; on a street of houses the bins are out on collection day only (section 25) |
| radio | both pages tune in to Möckeln FM: each loads the manifest, fetches and starts the same file that began at the same server time, within 0.3 s of the schedule; then both turn it off. Songs are silent stand-ins of their manifest length (`ELMHOOD_RADIO_STANDIN`, `tools/scripts/silentMp3.ts`): the real ones are in R2, not on the runner (section 23) |
| mic | the touch page has no push-to-talk button and its mic is off; the mic button turns it on (the fake mic opens, the track is live) and off, the menu's switch agrees both times; U does the same (section 12) |
| ambience | the town's sounds play after a key press; the menu's "Omgivning" slider at the bottom silences them, at the top sets the gain to 1 (section 26) |
| bus | the buses' clock put a little before a town bus leaves its first stop (`?buses=H`): the touch page gets on at its front door ("Stig på"), sits down, rides at least 50 m seated in it, sees it from outside (the eye), where a line names the next stop, and comes back, presses stop, is still in the seat all the way there and is put off at the next stop, on the ground beside the bus, having heard the bus leave, the stop button's ding, the voice naming the next stop, and the brakes, air and doors at it (section 16) |
| folk | at a fixed weekday lunch hour: both pages have at least four of the same townsfolk near the square, at the same places at the same server time, and nobody stands inside a building (section 27) |
| history | the touch page stands in front of Historiken's kiosk in kommunhuset: its button shows, the view opens with every piece of news in the build (the history told afterwards too), "buss" narrows it, a bus piece opens whole and "Ta mig dit" closes the view and jumps the player there (section 41) |
| arcade | in Lokstallarna the touch page walks up to a machine of each game (`--cabinets dart,algen`: of those): X opens the real cabinet, it loads and draws, in 3D where it has a 3D view, Space starts it, a held key reaches the game, the picture moves, no errors in the console, Esc closes it (section 42) |
| version | a deploy replaces the files under the touch page (`page.route`: a hand-made building's chunk answered with index.html, `/` with another entry script): the banner "En ny version av spelet finns" shows and meets no other HUD piece at 390 × 844, "Ladda om" brings the player back to the same spot, and with the same entry script (only the network) there is no banner |

- Locally: `pnpm check:browser` (playwright-core's Chromium: `pnpm exec playwright-core install --only-shell chromium` once). It builds first (`--no-build` skips that), uses its own ports (client 6180 + slot, server 9080 + slot, so it never meets your `pnpm dev`), starts a headless browser per player, and takes about 13 minutes with every step (the bus step rides a bus to its next stop, most of the way 8 times as fast), in CI about 5 a job; the check gives up after 20, the job after 25. `--changed origin/main` runs the steps your changes need, `--only load,arcade` those (all: `STEPS` in `browser-steps.ts`), `--headed` shows the browser, `--slow 3` triples every wait on a busy machine.
- **The town map's picture is most of a client build** (some 30 s of 40), so CI's jobs keep it (`tools/scripts/mapCache.ts`, `.github/actions/map-picture`) under a fingerprint of the tiles, the far blocks and the code it is drawn by. Where none is kept yet the check draws it itself, packed quickly (`ELMHOOD_MAP_QUICK`: the same pixels in more bytes). Something new that it reads goes in `mapInputs` there: `mapCache.test.ts` fails until it does. A release draws it anew.
- **The whole town once** (`tools/scripts/browser-round.ts`, by hand: 47 minutes with `--browsers 4` on four cores, an hour in WebKit): `pnpm browser:round` stands at every tile of every town by day and on a snowy evening, goes into every room and begins a game at each board, opens the panels and goes down Paradisfjället, and tells each cause once of all the page complained of (errors, warnings, failed requests), with where. `--tiles +0_+0`, `--town dio`, `--only rooms`, `--webkit` (the nearest to an iPad there is without one). Run it after something that reaches the whole town.
- What both start (the build, the server, the client's preview) is `localTown.ts`, and what may stand in the console `ALLOWED` there.
- CI gets its browser from `tools/scripts/ci-browser.sh`: the cached one is tried first (`browser-starts.ts`), and apt is asked for system libraries only when it doesn't start, for 90 s at most and once more.
- On a failure the job uploads a `browser-check` artifact: each page's canvas as a PNG, each page's console log, and the server's and preview's output (`browser-check-out/` locally).
- A `hud` failure names the two pieces and where they are (`FAIL hud: ann at 390 × 844: … .voice.touch (10,52 351×46) overlaps .map-hint (137,58 71×33) by 71×33 px`). A piece is an outermost absolutely positioned, visible element in `.hud` or `.touch` (`apps/client/src/hud/boxes.ts`); `data-hud-free` keeps one out (a tag that follows something in the world).
- The page hooks it uses are `window.__elmhood`, only with `?probe=1` in the URL (always in `pnpm dev`): `apps/client/src/probe.ts`. They read (player, peers, props, cars, server clock, physics cost, the town map, the ground height), except `go(x, z, yaw)`, which makes the same jump as a `?pos=` link or the address search, so the check moves between its spots without reloading the page, and `draw(on)`, which stops and restarts drawing frames (everything else runs): software WebGL draws the town at about a frame a second, so only the desktop page draws, for its picture. It draws one frame at a time (`glimpse`, `frameCost`, `picture`) and drawing is off between: a page that draws on queues frames, and the next picture waits for them all. Deterministic: fixed spots from `tile.gen.json`, no animals in the way (`?deer=off`; calm ones for the desktop page, which doesn't walk), a returning player (name and figure saved, no saved position), every wait on a condition with a time limit.
- A change that breaks a check fails the job with a line saying what happened (`FAIL solid: the town tree at 72.2, -51.8: walked from 3 m away, closest 0.03 m (must stay in 0.35..1.4) (walked into it)`). If a tile change leaves no clear run at a tree, lamp or wall, `browser-targets.test.ts` (in `pnpm test`) fails first.

## 18. Halls and the idea wall (core area `hall`)

| What | Where |
|---|---|
| A room you can walk into, declared by its tile: floor, notice boards, sliding doors, gaps in generated rails | `town/tiles/<id>/halls.ts` exporting `halls(tile)`; types in `apps/client/src/hall/types.ts` |
| Boards with everyone's sticky notes, sliding glass doors, first-person view inside, aiming at a note | `apps/client/src/hall/Halls.tsx` (pure parts in `geom.ts`, tested; drawing notes in `atlas.ts`) |
| Writing (N, or the button on touch), the card for the note you look at, @name suggestions, the heads-up when someone mentions you | `apps/client/src/hall/HallHud.tsx`, state and polling in `notes.ts` |
| The `/notes` API: limits, cleaning, @mentions, rate limit, moving (PATCH) and take-down by the author only (pure, tested) | `packages/protocol/src/notes.ts` |
| Storing notes: the Worker's Durable Object storage on elmhood.com (outlives deploys and the container's sleep), a git-ignored file in dev | `deploy/cloudflare/src/worker.ts` (`WORKER_PATHS`), `apps/client/vite.config.ts` (`devNotes`) |

- The halls are kommunhuset's lobby by Stortorget, **Idéverkstan**, and the station's waiting hall (both tile `+0_+0`). Idéväggen hangs in Idéverkstan: anyone playing can put up a note, ideas and wishes for the game. (It hung in the waiting hall first, so its board's id is still `vanthallen`.) Notes keep their text through reloads and deploys.
- The other boards there (Planeras, Byggs nu, Nytt) and the town on its table: section 41.
- The waiting hall has three monitors, `screens` of the kinds `trains`, `now` and `buses`: the next trains and buses with their new times, and a map of where they all are. What they say is `apps/client/src/hall/monitors.ts` (pure, tested), drawn by `monitorDraw.ts`. A bus on the map is where it drives in the streets (`seenAt`), a train where its GPS last saw it, carried on by its speed for at most a minute (`near` in the `/trains` reply, within 20 km), or else where its times put it. The map is drawn every other second for somebody within 12 m, the lists when what they say changes. Without live data the monitors say so.
- **Who may write** (`NotesConfig` in `notes.ts`): where there are accounts, somebody with a session, and where accounts can be made only an account (section 20, "Members only"; the page asks a guest to become a member instead, `stopGuest('notes')`). The Worker finds the poster by the session cookie (`findPoster`, `poster.ts`) and hands it to its Durable Object in a header only it sets (`withPoster`; one a page sends is taken away); the dev middleware asks the same way with `JOIN_KEY`. A note is signed with the player's own name, never the one the page sends, the private word list (`NAME_BLOCKLIST`) refuses a note with a listed word, and a banned player puts up none. With accounts off anybody writes, as before. Only the boards in `NOTE_BOARDS` take notes (Idéväggen's `vanthallen`): a new board with notes goes in there. A note is at most 280 characters and 10 lines, a board holds 100 notes, and one player (one address with accounts off) may post once per 10 s and 30 times an hour. Only the browser that put a note up can move it or take it down (a random token kept in localStorage; never sent back to other clients). To clear a vandalised board, delete keys `note:*` in the `GameServer` Durable Object's storage.
- `@name` mentions a player by the name they walk in with (spaces as `_`, case ignored). While writing, `@` suggests the players online and everyone on the board. A player who is mentioned gets a heads-up the next time their client polls (every minute, every 8 s near a hall), with a button that takes them to the hall's door.
- A note aimed at another one goes on the nearest spot beside it, never on top (`spotNear` in `geom.ts`). To move one of your own, look at it and press R (or Flytta on its card), aim, and click or press R again; Esc puts it back. M is the map there as everywhere. While a key is the board's it is nobody else's: `HallHud` hears it first (capture) and stops it, so the hands (R), the search (Enter) and the open panel (Esc) stay as they are (`hallKeys.test.tsx`).
- Clients poll `/notes` only while the page is visible. The Durable Object answers `/notes` itself without waking the game server's container.
- Inside a hall the view goes first-person (the third-person camera would sit outside the walls) and back to what it was on the way out. A player who ends up under a hall's floor (a jump or a reload lands on the ground beneath it) is put outside its door (`doors[0]`, or `out`), or up on its floor when it names neither (`trappedUnder` in `geom.ts`). A jump that aims into a room (`?pos=`, "Ta mig dit") lands on its floor when that is at most 1.2 m above the ground (`floorOver`).
- **A way in from the street with a swinging door** (a pub): build it in the `building.tsx` with `Wall.door(…, { way: true })`, which leaves the opening and lets the client draw the leaf (section 25), leave `doors` empty and give the hall `out`, the spot on the street before it.
- **A cellar with real stairs**: a hall of its own under the other, its `ceilingY` up to the floor above (so the stairs are inside all the way), `cuts` over the stairwell, where the ground is left out (a line and half its width, rounded at both ends; keep it inside the building), and the same `out`. Whoever reloads in either stands on the street outside.
- **What such a room looks like** (`useRoom` in `apps/client/src/hall/room.ts`, called in the `building.tsx`): drawn only where one can look into it: to those inside, and from the street before its front (`out`), within 40 m of its door while its place is open and 7 m when it is shut, so it costs the street nothing otherwise. It is made in steps when somebody first comes that near, in a draw call per kind (what its lamps light, what shines by itself, pictures, a floor of boards: `layBoards`), dark panes in its windows else. Its light is baked (`bakeLamps` in town-kit, with the `lamps` that `PubFurniture` lists), so no light source is added; `bakeOpenAndShut` and `shutGlow` bake it a second time for when its place is shut, with only the lamps marked `stays`. Its pictures are painted on one canvas and hung in one mesh: `paintArt` and `hangPictures` in `hall/pictures.ts`. Whatever another layer puts in such a room asks `roomHides` (`hall/shown.ts`) and isn't drawn or offered while the room isn't, as the pool tables and shuffleboards do; a room with a cellar names both halls in `halls`, the street's first.
- A tile's hall can ask for `gaps` in its generated fences, rails and hedges, so the way to its door is open (`world/nature/gaps.ts`).
- Dev builds expose `window.__halls` (halls, boards, doors, aim, HUD state) for checks.

## 19. Town map (core area `map`)

| What | Where |
|---|---|
| The picture: land use, water, forest, roads, rails, buildings from `town/tiles/*/tile.gen.json` (never map tiles or imagery). An overview (4 m per pixel, about 200 kB) and 500 m chunks at 1 m per pixel, palette PNGs, deterministic, tested | `tools/scripts/mapimage.ts` (`node tools/scripts/mapimage.ts --out <dir>` to look at it) |
| Building and serving it: written into the build under `map/` by `vite build`, served from memory by `pnpm dev` (redrawn after a `*.gen.json` changes). Nothing is committed | `mapImage()` in `apps/client/vite.config.ts` |
| The map screen: M, the map button, gamepad Back; drag, pinch, wheel and +/− to zoom; labels from `town/addresses.gen.json`; players, people list, jumping | `apps/client/src/map/Map.tsx`, `map.css` |
| North-up world ↔ screen, zoom about a point, picking a player (pure, tested) | `apps/client/src/map/view.ts` |
| The region's picture: the far blocks' ground (`town/far/*.bin`, 10 m a pixel) at 50 m a pixel, main roads and the railway widened, about 150 kB; the main line each way from the station for the trains (tested) | `tools/scripts/regionmap.ts` (`renderRegion`, under `map/region/`) |
| The region's own levels (tested): the country as sharp as the towns' maps, 2 m a pixel in 2 km chunks over the whole region but under a town's own map, from the far blocks' land smoothed, the far roads with their widths, the line and the houses (`town/far/h*.json`); and the whole region at 4 m (4 km chunks) and 16 m (16 km chunks), those chunks shrunk as the towns' overviews are, with the towns' overviews pasted in, so land, roads and the line look the same in and out of a town. Made in worker threads | `tools/scripts/countrymap.ts` (`renderCountry`, under `map/region/country/`, `middle/` and `wide/`, listed in the region's manifest) |
| Which picture at which zoom: never more than 1.5 device pixels a picture pixel on a retina screen until the towns' 1 m chunks (region 50 m, wide 16 m, middle 4 m, then the 2 m and 1 m chunks; pure, tested) | `apps/client/src/map/levels.ts` |
| The names between the towns: villages, hamlets, farms and lakes (OSM's place nodes and named water) and the named roads, each from the zoom it shows at, so few show zoomed out; none in a town's box (tested). `pnpm run fetch-region names`, then `pnpm build-far-names` → `town/far/names.json` (committed), in the region's manifest; drawn after the towns' own labels | `tools/pipeline/src/far-names.ts`, `build-far-names.ts`; `apps/client/src/map/farNames.ts` (tested) |
| The map zoomed out: when the region is fetched, which town's own map is drawn, where a jump may go, a town's name under a tap, a train's place on the line (pure, tested) | `apps/client/src/map/region.ts` |
| Älmhults kommun's border: OSM's boundary (admin_level 7) within 12 m, closed rings in whole world metres, deterministic. `inKommun(kommun, x, z)` (`packages/protocol/src/kommun.ts`) says whether a place is inside: go by it wherever the kommun's edge matters | `town/kommun.gen.json`, made by `pnpm build-kommun [--force]` (`tools/pipeline/src/build-kommun.ts`, its pure part `kommun.ts`, tested) |
| The border on the map: a dashed line at every zoom, the land outside a little faded, the kommun's name once along its straightest stretch when zoomed out; the map reaches past the region to all of the kommun (empty land where there is no picture). Only what the screen shows is drawn, under 1 ms a frame (pure parts tested) | `apps/client/src/map/kommun.ts` |
| Where a jump lands (pure, tested): the nearest spot clear of buildings (0.8 m), water, streets (kerb + 0.6 m) and rails (2.5 m), within 60 m; to a player 2.5 m beside them, facing them; any jump into a room, beside a table or a machine rather than on it (`freeNear`, the body's own `clearAt`) | `apps/client/src/map/landing.ts`; the loaded tiles it looks at: `landingTiles.ts`; done in `Player.tsx` when the destination tiles have loaded |
| The marks: every game's place (`games/spots.ts`, from the tiles' boards, courses, arcades and tracks) and the sights (from each town's places by what they are; the stations, the bus terminal, Stortorget and the tower by hand); which are drawn, none over another, names where there is room (pure, tested: a game without a mark fails) | `apps/client/src/map/pois.ts` |
| The roster: `map {open}` from the client, `roster {players, hidden}` to it | `packages/protocol/src/messages.ts`, `server/src/world.velt` (`setMap`, `rosters`), `server.velt`; tests in `server/tests/map.test.velt` |
| How many are online (the corner, the menu): `online {players}`, to everyone when the number changes. It counts everybody connected, in any town, in a kurragömma round too; never count the players near you instead | `onlineTick` in `server/src/world.velt`; tests in `server/tests/map.test.velt` |

- A client only hears players within one tile (section 2, interest). The map needs everyone, so while a client has the map open the server sends it every positioned player (id, name, figure code, x and z rounded to a metre) about once a second (`ROSTER_EVERY`), the first one at the next tick. With no map open it sends nothing. Players near you move on the map with the snapshots, the rest with the roster.
- A jump is the same `teleport` message as the address search and `?pos=` links (`teleport(x, z, yaw, land)` in `state.ts`). The server takes one a second: the map says so instead of sending a second one, and a jump the server refuses as too soon is sent again a second later (`net.ts`). Whatever you carry drops where you were. A jump lands on the ground, also from fly mode.
- **Marks: only where there is something to do, or a way to travel.** Every game's place (the boards, bangolf, the arcades, the lit tracks, the rinks, the skateparks), Vattentornet, the stations, the bus terminal, Stortorget, and a place with a room one can go into (a hall of its tile's `halls.ts` stands in its building: kommunhuset's Idéverkstan and Historiken, Diö ishall; `withRooms` in `map/pois.ts`, from the hall tiles' data, fetched with the town's labels) have a mark at every zoom: a game a rounded square in its colours, a place a round sign. Churches, schools, hotels, the library, sports halls, the clinic, IKEA and the like have none, and no name either, in every town: the search finds them. Far out only the most important (the games, the stations, kommunhuset), none over another, names where there is room. A tap shows its name, what it is and how far, and "Ta mig dit" lands before its door or entrance, facing it (beside a board); the map never opens a lobby or starts a game: one goes in there, as on foot. Shops and offices (those we have made) are names with an open dot, shown only once Affärer is turned on. Spel, Platser and Affärer show and hide each kind (kept while the page lives). The school rinks (section 50) have their marks only while they are ice. A sledding hill (Paradisbacken, section 54: `hillPois`) says Pulka while it has snow, else MTB. A game at a table in a pub (a board with `table`) is one mark at the pub's street door, landing before it: its door goes in `TABLE_DOORS` (`games/spots.ts`; the test checks it against the hall's way out). A new game shows by itself once `games/spots.ts` has it; a place comes by itself once a hall stands in its building (and a new kind of place is a line in `sightOf`). `__elmhood.map().marks` lists those drawn.
- Kurragömma: players in a running round are on nobody else's map, and someone playing gets only themself (`hidden`). The map then shows no other players, says why, and offers no jumps (the server refuses them too).
- **One map of the whole region.** It opens on the player's own town (`nearTown`, `world/stream/towns.ts`); zoomed out past that town's map it is the region's: its picture (fetched only then, once), every town's name as a label (the built ones dark; the others grey, and a tap on one says "inte byggt än"), every player and train at their places. A built town's own map (the same pictures over its box, under `map/areas/<key>/`, labels from its `town/areas/<key>/addresses.gen.json`) is drawn over the region, and fetched, only once zoomed in on it (`TOWN_FROM`): a player in Älmhult who never zooms out fetches nothing more. Moving is the map's one way: a tap in a built town, at any zoom, is a spot with "Hoppa hit" (a tap on its name, which may lie outside its box, a tap on its middle); there is no other. A jump goes only where there is ground, inside a built town's map; a tap between the towns says so and offers none.
- Trains on the map: where they run in a town by the plans (`trains/plan.ts`); between the towns from their GPS or their times (`trainsOnLine`, `hall/monitors.ts`) on the region's line.
- **Only what we have made is on the map** (`isMade` in `map/pois.ts`): a place (a sight's mark, a shop's dot with its name, a landmark's name) shows only when its building has a `building.tsx`, so it comes on the map with that file. Always there: the games, the stations where trains stop, `EXTRA` (Älmhult station, the bus terminal, Stortorget), Vattentornet, the rinks while there is ice, trails, players, trains, streets and the towns' names. The search still finds every address and shop.
- Dot colours are the player's jacket (the figure code). The overview, manifest and labels are fetched quietly 8 s after joining, so the first open draws the town at once on a phone.

## 20. Accounts and who is who (core area `accounts`)

Design and stages: `docs/design/accounts-and-profiles.md`. Built so far: stage 1, signed guest identity, stage 2, profiles and the wardrobe, and signing in (`docs/design/sign-in.md`).

| What | Where |
|---|---|
| Name rules (2–20 characters, Latin letters, digits, `-_'.` and spaces, at most 4 digits), the folded name key, the public reserved list | `packages/protocol/src/names.ts` (tested) |
| Join tokens: sign and check (HMAC-SHA256, 5 minutes), public ids | `packages/protocol/src/jointoken.ts`; the server's check in `server/src/token.velt` (both test one shared token) |
| What every `/api` handler answers with (`jsonReply`), and refuses when our own page didn't send it (`notOurs`; tested) | `packages/protocol/src/api.ts` |
| `POST /api/join`: guest and session cookie on the first visit, a token every (re)connect, renames, CSRF and rate limits | `packages/protocol/src/accounts.ts` (tested), run by the Worker against D1 (`deploy/cloudflare/src/players.ts`) and in dev by a Vite middleware against a file (`apps/client/vite.config.ts`, `devAccounts`) |
| `hello` with a token, one connection per player, names unique online, `Peer` (who an entity is) once per client | `server/src/server.velt` (`whoFrom`), `world.velt` (`join`, `snapshots`); tests in `server/tests/identity.test.velt`, `token.test.velt` |
| The way in: an account goes straight into town (`Gate.tsx`), everybody else meets the title screen | `apps/client/src/title/` |
| A guest whose page started over while they played (a phone out of memory, a reload) goes straight back in within 30 min, unless they left on purpose or it keeps dying right after going in; what the page before knew, for the note on phones (pure rules, tested) | `apps/client/src/net/back.ts`; `apps/client/src/mobile/` |
| The client: token per connect, peers, "Du spelar i ett annat fönster" | `apps/client/src/net/join.ts`, `net.ts`, `App.tsx` |
| The look (Look v1): palettes, hair styles, tops, bottoms, hats, the look code (`k2…`, 12 characters; old `k1…` codes still read), the seeded look of a player who never made a figure | `packages/protocol/src/look.ts` (tested); drawn by `apps/client/src/kuller/figure.ts` |
| The wardrobe (K, and before the first game): every choice from the palettes; closing it saves the look on this device and in the profile | `apps/client/src/kuller/Creator.tsx`; `apps/client/src/net/profile.ts` |
| `PUT /api/profile`: a new look and/or name for the cookie's player, a fresh token back; the `look` message carries that token to the game server | `packages/protocol/src/accounts.ts` (`handleProfile`, tested); `server/src/world.velt` (`setIdentity`), tests in `server/tests/identity.test.velt` |
| Signing in, `/api/account/*`: mailed codes, passkeys, Google, the account's data, signing out, deleting (pure but for its store, tested with a made-up authenticator and Google) | `packages/protocol/src/signin.ts`, `passkeys.ts`, `google.ts`; what the page shares with it: `signinTypes.ts` |
| Its store: D1, tested on SQLite against the memory one; forgetting idle guests, old sessions and year-old reports once a day | `deploy/cloudflare/src/players.ts`, `tools/scripts/players.test.ts` |
| The sign-in form and the account panel (in the menu) | `apps/client/src/account/` |
| The privacy page, `/integritet`; the mail with the code | `packages/protocol/src/privacy.ts`, `codeMail.ts` |
| Sign-in in real browsers, with Chrome's virtual passkeys | `node tools/scripts/account-check.ts` |
| Setup on Cloudflare (D1 in the EU, the `JOIN_KEY` secret), the private name blocklist, signing in, Google | `deploy/cloudflare/set-up-accounts.sh`, `set-name-blocklist.sh`, `set-up-sign-in.sh`, `set-google-key.sh` |
| Mute, block, report: the device's list, the account's merged with it, what the game server is told (pure, tested); who stood near (pure, tested); the store, the buttons, the report form | `apps/client/src/safety/` (`blocklist.ts`, `nearby.ts`, `store.ts`, `PlayerActions.tsx`) |
| Blocks and mutes of accounts: `/api/friends` acts `block`, `unblock`, `mute`, `unmute` (`friends.ts`); D1 `blocks` (`mute` 1: only the voice) | `packages/protocol/src/friends.ts`; `deploy/cloudflare/src/players.ts` (`SCHEMA`), `friends.ts` (`d1FriendStore`) |
| `POST /api/report`, `GET /api/admin/reports` (pure but for its store, tested); D1 `reports` (tested on SQLite) | `packages/protocol/src/report.ts`, `reportTypes.ts`; `deploy/cloudflare/src/players.ts` (`d1ReportStore`), `tools/scripts/players.test.ts` |
| The game server's blocks: per connection, both ways, 30 messages a minute | `server/src/blocks.velt`, `world.velt` (`block`, `routeSignal`, `notice`, `call`); `server/tests/blocks.test.velt` |
| Moderators, admins, bans | section 35 |

- The server takes names only from tokens the Worker signed with `JOIN_KEY`. Without a key it runs in **dev mode**: the name from `hello`, no pid (`pnpm run server`, the Velt tests), and says so at start. Put `JOIN_KEY=<anything>` in `server/.env` to run `pnpm dev` + `pnpm run server` with real tokens: both read it. The browser check always does, with a fresh key.
- On elmhood.com accounts are on only with both the D1 binding `DB` and the `JOIN_KEY` secret; with either missing, `/api/join` answers `{ off: true }`, the container gets no key, and players join as before. A new `JOIN_KEY` restarts the game server (everyone reconnects with a new token).
- A player is a `pid` (`p_` and 10 characters): public, stable for the cookie, what other clients and later blocks refer to. Connection ids (`id`) still change on every connect and stay what voice signaling, bodies and games use.
- A load test's players (`docs/design/load-test.md`) have `test` in their token, `Peer` and roster row: they are nobody to call, chat with or befriend, and `World.count()` (how many are online) leaves them out. A new thing that counts or offers players does the same.
- **Coming back by itself** (`net.ts`, tested with every way of being turned away in `net/reconnect.test.ts`): a second after the connection is lost, and twice as long for each try the server doesn't welcome, 15 s at most. A page older than the server's `PROTOCOL_VERSION` (`error` with code `version`) stops and shows the banner "Spelet har uppdaterats · Ladda om", which can't be closed; the server holds its socket 30 s, for the pages from before that code. One that is newer (a deploy under way) goes on trying.
- A snapshot goes to whoever it says something new, at most 15 times a second (`server/src/snapdue.velt`, tested): at once with news of somebody within 80 m, at every third update when they are farther off, and every two seconds at least. A thing of the client's must never take a snapshot for a clock.
- A page sends its state when the last one no longer says where they are and what they do (`packages/protocol/src/stateSend.ts`, tested; a load test's players by the same rule): off the line its speed gave, turned, another speed, anim, seat or step in a train at once; else five times a second on the move and every two seconds standing still. So whatever the server does with somebody's place between two states goes by `placeNow` (`world.velt`), and the page sends its state first before any message the server takes by where they are (`send` in `net.ts`). Others are drawn by `net/samples.ts` (pure, tested): each state once, at the time the server read it (`Entity.at`), on by its speed until the next.
- The snapshot carries positions only. Who an entity is (`Peer`: pid, name, guest, look) comes in the snapshot's `peers` the first time a client sees it and again after a change; the client keeps them in `peers` (`net.ts`) for the connection. A second connection with the same pid replaces the first, which gets `error` code `replaced` and does not reconnect by itself.
- A name another player online has gets a number ("Anna 2"); an account's name is unique among accounts, and no guest can have it (`accountHasName`; a guest who had it before is asked for another on the next connect). The private list of offensive words is the `NAME_BLOCKLIST` secret, never in the repo.
- **An account never meets the title screen**, unless going straight in came to nothing (a ban, no answer: it says why). `/api/join` ignores a name from an account; it is changed in the account panel (`PUT /api/profile`). A guest's is the one on the title screen's ticket.
- The look is the profile's (D1 `players.look`) and rides in the join token, so the server only relays signed looks. A player's first join after stage 2 stores the figure this device has (localStorage), so nobody's figure changes unasked; a player who never made one keeps the look their name always gave (`lookFromSeed`, same draws as before). When the profile and this device disagree on a connect, the profile's look wins and is saved on this device, unless the wardrobe's last save didn't reach the profile (`elmhood:look-unsaved`): then the device's look is stored (`apps/client/src/net/lookSync.ts`, tested). Stored codes must be exact (`decodeLook(code, true)`); clients drawing a code they don't fully know fall back to the defaults.
- A look change needs a fresh token with this connection's pid (`look {token}`), at most one every 5 s (`LOOK_EVERY`); everyone who sees the player hears the new `Peer`. In dev mode (no key) `look {look}` carries the code itself. A new name in the token renames the player online too (unique as on `hello`).
- D1 keeps `players` (guests idle 90 days are deleted by a daily cron), `sessions` (only the sha256 of the cookie), `credentials` (how accounts sign in) and `flows` (sign-ins under way, a day). The Worker creates the tables on first use (`SCHEMA` in `players.ts`).
- **Signing in** takes no password: a 6-digit code by mail, a passkey, or Google. A guest who signs in for the first time becomes the account (same pid, name and figure); somebody new with no guest in that browser picks a name once the code is right (`/new`) and has an account at once; anyone else becomes the account they have, and the guest they were is deleted. Signing in always makes a new session. Changing the ways in and deleting the account need a sign-in within 15 minutes (`reauth`), and an address or Google has to stay, so a lost passkey never locks anyone out.
- Signing in is off on elmhood.com (no link, no panel) until `set-up-sign-in.sh` has set who is responsible for the data: the privacy page must say so first. **Whatever new thing the game keeps about players goes into `privacy.ts` in the same pull request.**
- In dev (`JOIN_KEY` set) the mailed codes are printed by `pnpm dev` (`[mail]`). Passkeys need the page at `localhost`, not `127.0.0.1`.
- **Mute, block, report** (stage 3 of the design, 7.2): wherever one acts on another player (the friends panel's ⋯, a name in the chat) are "Tysta", "Blockera" / "Sluta blockera" and "Anmäl" (`PlayerActions.tsx`). An account's blocks and mutes are D1's (`blocks`, by public id, at most 500; through `/api/friends`, the friends' blocks of before); a guest's are this device's (`elmhood:chat-hidden`, the chat's hidden players of before, who are blocks now), and only where members-only is off: where it holds a guest gets the account panel (`stopGuest('block' | 'mute' | 'report')`), and may still lift a block it kept. **A mute** is the page's alone: their voice isn't played. **A block** works both ways and the blocked aren't told: after `welcome` and after each change the page says whom it blocks (`block {pids}` / `unblock {pids}`, `BLOCKS_A_MINUTE`), the server keeps it per connection and refuses voice signals, rings and game invites between the two (with the words it uses for nobody there); the blocker's page shows nothing they write (lines, bubbles), plays nothing they say, and draws them as a plain grey figure called "blockerad". **A report** (accounts only, `REPORTS_AN_HOUR` an hour): a reason (Trakasserier, Olämpligt namn, Fusk, Annat), a note cleaned as a chat line and cut at 500, both public ids, the time, and the public ids of those within 50 m in the last 5 minutes (`nearby.ts`, from the players the page draws). Staff read them under "Anmälningar" on the admin page (section 35); the daily cron deletes them after a year. Deleting an account deletes its blocks and mutes at once and takes its public id off the reports it made; reports about it stay a year, its name gone with it.
- **Members only** (the owner's decision, 2026-12-21; `packages/protocol/src/members.ts`): wherever an account can be made, talking (voice), writing in a chat, the arcade's top lists and the wardrobe are for accounts, as friends, groups, calls and the wish board's dots already were. A guest walks, plays, joins a chat to read it and wears the figure the Worker gave it (`guestLook(pid)`, steady; a guest who dressed before keeps that figure). Who decides: the Worker (`membersOn`: accounts on and a way to sign in) refuses the relay, a guest's score and a guest's new look, says `can.members` in `/api/account`, and starts the game server with `MEMBERS_ONLY=1`, whose `routeSignal` and `chat` then refuse a guest (`World.membersOnly`; never without join keys). The page asks `isHeldBack()` and, instead of the thing, opens the account panel headed by what was tried (`stopGuest('voice')`, `askToJoin`, `account/members.ts`), with what an account gives (`PERKS`, `Perks.tsx`, also on the title screen). A guest has "gäst · Bli medlem" under its name in the corner wherever it can sign in. Idéväggen's notes are for members too (section 18). **New guests**: at most 10 a minute and `GUEST_DAY_CAP` (100) a day from one address, counted by its key (`addressKey`: an IPv6 household's /64 is one address; D1 `guest_days`, kept two days); an account is never counted. A banned guest that deletes itself bars its address from new guests while the ban lasts (a week at most). **Flying (F) is for admins** wherever there are accounts (`canFly`, `mayFly()`: the key, the menu's switch and help leave it out for everybody else; anybody flies with accounts off, as in dev without `JOIN_KEY`); the page decides it alone, the server does not check heights. In dev it is on only with `MEMBERS_ONLY=1` in `server/.env` (both `pnpm dev` and `pnpm run server` read it); the browser check plays without it. Tests: `server/tests/members.test.velt`, `scores.test.ts`, `accounts.test.ts`, `signin.test.ts`, `apps/client/src/account/members.test.ts`.

## 21. HUD (core area `hud`)

| What | Where |
|---|---|
| The design: zones, rules, desktop and phone mockups | the "Elmhood HUD redesign" canvas (ask the owner for the link) |
| The layout by zones: A you (top left), B one banner (top centre), C the toolbar (top right), D one open panel (under the toolbar; a bottom sheet for the menu on a phone), E one prompt (bottom centre), F the voice chip (bottom left) | `apps/client/src/App.tsx` (`Hud`), `apps/client/src/hud/hud.css` |
| You, where you are (📍 a game's place, the street and a place by it, the lit track; pure, tested: `hud/where.ts`; a new place shows the corner for 4 s even in calm mode) and the debug readout (F3, `?debug=1`, always in `pnpm dev`; the performance overlay takes its place) | `apps/client/src/hud/Corner.tsx` |
| The performance overlay (Prestanda in the menu, `?perf=1`): fps, hitches and what made them, what is drawn, ms by system, "Kopiera rapport" | `apps/client/src/meter/` (`Meter.tsx`, `meter.ts`; the frames' arithmetic in `frames.ts`, pure, tested); "Mät", what each part of the picture costs on this device (`trial.ts`, `parts.ts`, tested) |
| The toolbar: search, map, menu, and one button for what is here (the chat you are in, else departures at the station, buses at a stop; pure, tested) | `apps/client/src/hud/Dock.tsx`, `context.ts` |
| The one panel slot: trains, buses, games, chat, radio, account, menu, help; opening one closes the other | `apps/client/src/hud/panels.ts` |
| The menu (everything not on screen) and help (H: every key, or what the fingers do) | `apps/client/src/hud/Menu.tsx`, `Help.tsx` |
| Calm mode (the corners fade while you walk; the rule is pure, tested), photo mode (P), the first-visit hints | `apps/client/src/hud/Calm.tsx`, `calm.ts`, `view.ts` |
| Touch: joystick, Hoppa, Spring, the mic (on / off), Hälsa round the bottom right corner; pick up / throw as a prompt | `apps/client/src/touch/TouchControls.tsx`, `touch.css` |
| The overlap check | `apps/client/src/hud/boxes.ts`, `tools/scripts/hud-overlap.ts`, `hud` in `browser-check.ts` (section 17) |

- A key of the game's isn't one typed in a field: ask `gameKey(e)` (`hud/panels.ts`; not a held key either) or `typingIn(target)` (`hud/typing.ts`).
- A feature gets a slot, not a position: a panel opens with `openPanel('<id>')` (add the id to `PanelId`), a toolbar or menu entry goes in `Dock.tsx` / `Menu.tsx`, a banner uses `top: var(--banner-top)`, a prompt `bottom: var(--prompt-bottom)`: its button is `PromptButton` (`hud/PromptButton.tsx`), shown while `promptFree(ctx).free` (`hud/promptFree.ts`: what else has the place; a new prompt that others must give way to goes in there). Never place a HUD piece with its own pixel offset: the `hud` browser check fails when two pieces meet.
- Only search, the map and the menu are always on screen. Everything else is in the menu, and its key works without it (T, B, L, C, K, E, F, V, P, U, H, F3). Labels are Swedish.
- Calm mode is on by default and can be turned off in the menu (`elmhood:calm` in localStorage). It never hides the touch controls, a prompt, a banner or an open panel, nor the voice chip while you talk.
- What a device remembers (a setting, the name, the place) goes through `apps/client/src/storage.ts`, never `localStorage` itself: a browser may refuse it by throwing.

## 22. Event billboard (core area `billboard`)

| What | Where |
|---|---|
| The `/events` reply, the iCalendar (RFC 5545) parser and the "upcoming" rule: shared by the server and the client, pure, tested on a fixture in the town calendar's own format | `packages/protocol/src/events.ts`, `events.test.ts`, `events.fixture.ics` |
| The sample: made-up events at real venues, the same everywhere for the same `now`, four weeks ahead, December's own | `packages/protocol/src/eventSample.ts` |
| Reading Älmhults kommun's calendar page (the list, dates, links, pictures) and robots.txt: shared by the server and the client, pure, tested on the page as it was and the site's robots.txt | `packages/protocol/src/almhult.ts`, `almhult.test.ts`, `almhult.fixture.html`, `almhult.robots.txt` |
| Reading the kommun's page on elmhood.com: the rules below with their I/O passed in, tested; run by the Worker's Durable Object | `packages/protocol/src/eventsFeed.ts`, `eventsFeed.test.ts`; `GameServer.events` and `alarm` in `deploy/cloudflare/src/worker.ts` |
| The game server's `/events` (`pnpm dev`, the tests, and elmhood.com with `EVENTS_ICS_URL`): choosing the source, the same rules, `GET /events` and `GET /events?img=<id>` | `server/src/events.velt`; tests in `server/tests/events.test.velt` (same fixtures) |
| Where the trailer stands (clear of paths, roads, trees, furniture, loose props, the spawn and the browser check's runs: tested), when the button shows | `apps/client/src/events/place.ts`, `place.test.ts` |
| The trailer (LED screen on a scissor lift, equipment trailer, speakers), its collider, the screen's slides | `apps/client/src/events/model.ts`, `Billboard.tsx`, `screen.ts` |
| The prompt and the full-screen view (zone E; Swedish dates and groups are pure, tested) | `apps/client/src/events/EventsView.tsx`, `actions.ts`, `format.ts`, `events.css`; polling in `store.ts` |

- A mobile LED screen trailer stands on Stortorget's paving, west of the oval path (`SPOT` in `place.ts`), its screen facing north-east over the square. The screen cycles the upcoming events every 7 s like a real LED wall: an overview of the next four, then each event (its picture with a small date tile, or a large date tile in its category's colour; title, day and time, place). It is one canvas texture, redrawn only when the slide changes and only within 260 m; unlit, so it shines, with a faint halo.
- Walk up to the screen (within 9 m, in front of it, facing it): "Öppna evenemang" shows at the bottom centre (O, the gamepad's B, or a tap). The view grows out of the screen's rectangle into full screen: filters by today / this week (to Sunday) / later and by category, the events by day, and an event's page with a link to its official page (a new tab). Esc, the close button, O or B close it. The player stands still while it is open.
- **The source.** The town's calendar is Älmhults kommun's (www.almhult.se/upplevgora/evenemang.118.html, run on Cruncho Events; organisers add their own events). It has no list feed, so the server reads that page, as the owner decided (Älmhultsappen, the retail centre's app, has no public API). The server chooses with `--events` (or `EVENTS_SOURCE`): `almhult` (the default), `ics` (`auto` takes it when `EVENTS_ICS_URL` is set), or `sample` (made-up events, marked **Exempel** on the screen and in the view: the tests and the browser check, which run without the network). **Only real events otherwise**, as the owner decided: before the first read the list is empty (`source` `loading`), and when the calendar can't be read (`down`), or our server doesn't answer (`offline` on the client), the screen and the view say "Kalendern går inte att nå just nu" with no events (`statusOf` in `format.ts`).
- **Who reads it on elmhood.com.** The game server's container can't connect to www.almhult.se (its connections time out), the Worker's fetch can. So the Durable Object answers `/events` itself, as it does `/notes`: the board, robots.txt and the pictures are in its storage (a value there holds at most 128 KiB), and its alarm fetches the pictures. With `EVENTS_ICS_URL` set (or `EVENTS_SOURCE=ics`) `/events` goes to the game server instead.
- **Reading almhult.se, politely.** Only what the site's robots.txt allows is fetched: the list page with `?page=4` (its first 60 events, about two weeks, in one request) and the pictures. robots.txt is read again once a day and obeyed (a rule against the list stops the reads). Each event's own page is disallowed (`/*?sv*`), so there are no descriptions: the view links to the event's page ("Läs mer hos Älmhults kommun"). Requests say who they are (`USER_AGENT` in `almhult.ts`: ElmhoodBot with a link to elmhood.com). The list is read at most every 30 min and only while someone asked for `/events` in the last 10 min (nobody playing: no requests); failures wait 30 min, doubling to 4 h. The last good list is kept 6 h, then `down`. A page without the calendar's markup counts as a failure (the site changed: fix `parseList` against a new fixture).
- **Pictures.** After a refresh the server fetches the pictures of listed events it doesn't hold, one every 3 s, at most 24 a refresh, only while someone is looking, and keeps them (120 kB each at most, 8 MB together; in memory in the game server, in storage in the Durable Object) until their event leaves the list. It serves them at `/events?img=<Cruncho id>` (a day's cache) and only then sets the event's `image`. Browsers never ask almhult.se. They are passed on as the site serves them (800 × 500 WebP, about 35 kB): the server has no image decoder to make them smaller; the client scales them.
- With `ics`, the server reads `EVENTS_ICS_URL` (environment or `server/.env`; on Cloudflare a var or secret the Worker passes to the container): an iCalendar feed, https (or a file path for testing), every 20 min while someone asked; failures wait 1 min, doubling to 1 h. Times without a zone are Swedish; repeating events show at their first date; cancelled ones are left out; texts are capped and links must be https. Feeds have no pictures.
- Dev: `?probe=1` adds `__elmhood.events()` (button showing, view open, slides drawn, source, how many). The browser check's `events` step uses it (section 17).

## 23. Radio (core area `radio`)

Design and stages: `docs/design/radio.md`. Content workflow: `town/radio/README.md`.

| What | Where |
|---|---|
| Stations, songs to make in Suno, DJ talk, jingles, beds, ads (parody, promo, real) | `town/radio/` (`stations/<id>/`, `ads/`, `radio.json`) |
| The voice clips, rendered once with ElevenLabs and committed (~1 600 mp3s), with what each was made from | `town/radio/voice/<station>/`, `voice/ads/`, each with an `index.json` |
| What the game plays: every clip with its length, the songs that are made, the ads | `town/radio/manifest.json`, written by `pnpm radio manifest` (never by hand) |
| The content tool: status, clips, say (render), add (a song), report, manifest | `tools/scripts/radio.ts` (`pnpm radio`), pure parts in `radioContent.ts` (tested, also checks the manifest matches the clips) |
| What a DJ says for the time and the weather (pure, tested) | `packages/protocol/src/radioTalk.ts` |
| The schedule: hour blocks, the format clock, song order, ads, reports (pure, tested) | `packages/protocol/src/radio.ts` |
| `GET /weather`: SMHI's forecast, one cache for everyone (pure, tested) | `packages/protocol/src/weather.ts`; answered by the Worker's Durable Object (`WORKER_PATHS`) and a Vite middleware |
| The player, the panel (zone D), the now-playing banner (zone B), Y | `apps/client/src/radio/` (`store.ts`, `player.ts`, `Radio.tsx`, `radio.css`) |
| Serving `/radio/`: copied into the build, served from `town/radio` (songs from `data/radio/songs`) in dev | `radioFiles()` in `apps/client/vite.config.ts` |
| Songs on elmhood.com: the R2 bucket `elmhood-radio` (binding `RADIO`), answered by the Worker at `/radio/songs/*` | `deploy/cloudflare/src/worker.ts` (`SONGS_ROUTE`), made once by `deploy/cloudflare/set-up-radio.sh`, filled by `pnpm radio upload` |

- Like trains, the radio is not a network thing: every client computes what each station plays from the manifest and the server clock (`serverNow()`), so everyone tuned to a station hears the same thing at the same moment. A station's hour depends only on the hour and the manifest.
- **Caching.** Every voice clip is served under its content hash (`/radio/clips/<station>/<key>.<hash>.mp3`, the manifest's `hashes`; `immutable` through the build's `_headers`), songs under their hashed file names, so a release fetches again only what changed; the manifest itself is revalidated every time. The player keeps the clips on air and next (`ahead` in `apps/client/src/radio/cache.ts`, pure, tested) in the browser's Cache Storage (`files.ts`, `elmhood-radio-clips`), at most 400, dropping what the manifest no longer plays, and holds only those few decoded in memory. Songs come from the music player's song cache (section 43, `songCache`) when kept, and the radio asks it for the next song once that starts within 4 minutes (`radioSongs`); else they stream. A song more than 0.25 s off the schedule is nudged back by its speed (±3 %, one speed until it is in step: every change can be heard), and jumps only beyond 1.5 s, to audio that has come. **Songs play on two kept `<audio>` elements** (`deck.ts`), unlocked in the first tap: Safari refuses a new element a few seconds after a tap, so never make one per song. A game with music of its own takes it with `takeMusic()` (`radio/ownMusic.ts`): the radio and the music player wait until it gives it back. The plain `/radio/voice/` names stay in the build for pages still running the one before.
- The radio is off until the player picks a station (Y, or the menu's Radio). Y goes to the next station, then off. The choice and the volume are kept in localStorage (`elmhood:radio`). `?radio=off` hides it.
- A new song: `pnpm radio add <file> --song <id>` (mp3 at the radio's loudness, its length into the song's `.md`), `pnpm radio upload` (to R2: `wrangler login` needed), `pnpm radio manifest`, commit. The audio itself is never committed.
- The DJ's intro and outro for every planned song (status not `idea`) are voiced ahead, from its title and artist, so a made song needs no new clips.
- After changing anything in `town/radio/` that is voiced (a song's title or artist too): `pnpm radio say --station <id>` (needs `ELEVENLABS_API_KEY`; costs characters, asks above 1 500), then `pnpm radio manifest` (it writes each clip's hash: `pnpm test` fails when one is stale), and commit the clips, their `index.json` and the manifest. `pnpm test` fails when the manifest and the clips disagree.
- No holidays or celebrations of any kind (Christmas, New Year, midsummer, …) in songs, talk or ads: the owner's choice.
- Dev: `?probe=1` adds `__elmhood.radio()` and `__elmhood.tune(id)`. The browser check's `radio` step uses them (section 17).

## 24. Sky, light and weather (core area `sky`)

| What | Where |
|---|---|
| `environment`: the hour, date, daylight and weather it is in Älmhult now, for every part of the client (sky, sounds, people, shops) | `apps/client/src/sky/environment.ts`, updated once a frame by `<EnvironmentTick>` (`Environment.tsx`), first in the canvas |
| Where the sun and the moon stand (pure, tested) | `apps/client/src/sky/sun.ts` |
| How hard it rains or snows, how wet, white or icy the ground is, from SMHI's hours and what is measured now (pure, tested) | `apps/client/src/sky/weather.ts` |
| The sky dome (gradient, sun, moon in its phase, stars, clouds): one shader | `apps/client/src/sky/dome.ts` |
| What the light is like for a sun height and a weather: sky colours, sun and moon light, fog, how dark the night is (pure, tested) | `apps/client/src/sky/light.ts` |
| Applying it: the one directional light (sun by day, moon by night), its shadows, the image-based light, fog | `apps/client/src/sky/Sky.tsx` |
| Light for the materials that don't follow the scene's lights (plants, figures, cars) | `apps/client/src/sky/materials.ts` |
| Lit windows, sky reflected in glass: uniforms shared by every building | `buildingUniforms` in `packages/town-kit/src/building-material.ts` |
| Street lamps: their light on everything round them, their glow; platforms' and halls' lights | `apps/client/src/sky/lamps.ts` (pure parts tested), `worldShading.ts` |
| Headlights: lamps, the light on the road, the glare | `apps/client/src/sky/headlights.ts`, used by `traffic/Cars.tsx` and `buses/Buses.tsx` |
| Rain and snow in the air, moved by the graphics card alone | `apps/client/src/sky/Precipitation.tsx` |
| Snow on the ground, roofs and trees, wet ground, puddles: on every lit material | `apps/client/src/sky/worldShading.ts` |
| The season by date (leaves, autumn colours, dull winter grass; pure, tested) | `apps/client/src/sky/season.ts`; drawn by `world/nature/materials.ts` (crowns) and `world/ground/materials.ts` (grass) |
| `GET /weather`: SMHI's forecast, the hours gone, the measured snow depth, what is measured now | `packages/protocol/src/weather.ts` |
| What is measured now at Trafikverket's road weather stations at Brokhult (5 km) and Killeberg: rain and snow, air, sight, the road's grip; how fast cars drive on it (pure, tested; the Velt server compiles it too) | `packages/protocol/src/roadWeather.ts` |
| The rain radar: what falls over the town every five minutes, now and for two hours (pure, tested) | `packages/protocol/src/radar.ts` |

- **One clock, one weather poller.** `environment` is a plain object: read its fields each tick, never write them, never poll `/weather` yourself (`forecast()` has SMHI's rows). Its `now` is the real shared clock; its `hour`, `date` and `weekday` are Swedish.
- Everyone sees the same weather: it comes from the shared forecast and the server clock, and eases from one state to the next over about 20 s. Without a forecast it is a fair day.
- Dev, in any build: `?time=16.5` (or `16:30`; stands still), `?date=2026-06-21`, `?weather=clear|cloudy|rain|snow|winter|frost|fog` (`winter`: a white town under a clear sky; `frost`: white grass and icy streets). `__elmhood.environment()` (`?probe=1`) reads it all.
- The weather here is the hour's, interpolated; what fell in the hours gone is kept by `/weather`'s cache (24 h), so the ground is wet after rain. The snow on the ground starts from the depth SMHI measured that morning at Pjätteryd, then follows the forecast.
- What falls now, the temperature, the fog and the ice (`environment.ice`) are the road weather station's while it measured in the last 20 minutes, and fade to the forecast's by 45 (`withMeasured`). It needs `TRAFIKVERKET_API_KEY` (the trains' key); without it the weather is the forecast's alone.
- When it rains or snows is the radar's (MET Norway's nowcast; `withRadar`): showers start and stop on the minute and the clouds come in during the 20 minutes before. The station adds drizzle the radar misses; whether it is rain or snow comes from the station, the forecast or the temperature. Their terms: requests name us (`RADAR_AGENT`), never come before the reply's `Expires`, and the menu credits them.
- Night is as dark as it can be while you can still find your way. A new material that lights itself (unlit, or with an ambient of its own) must take its light from `sky/materials.ts`, or it glows at night.
- Windows: which ones are lit comes from the building's seed and the hour (`litShare`), the same for everyone. In the shader `fLit` is how lit the room behind the glass is and `uNight` how much it shows.
- The image-based light is baked from the dome only when the sky has changed (about every five minutes), and the shadow map isn't drawn when there are no shadows to see (grey days, dark nights).
- **Lamps are not light sources** (each would cost every pixel of the town). `addLamps(key, list)` / `removeLamps(key)` put them in a 320 m map of light round the player, which every lit surface reads: any number of lamps costs one texture read. To light a place up at night, add a lamp there.
- `worldShading.ts` patches three's shader chunks, so what it does reaches every lit material in the town, whoever made it. It must be imported before any material is compiled (first in `Game.tsx` and `kuller/Preview.ts`, the title screen's figure), and it acts only where there is fog, so not in the wardrobe's preview.
- It also makes three's own light cheaper a pixel without changing the picture (`cheaper`: the shadow map's looks, a matt surface's sky). After an update of three its test says whether the rewritten pieces are still there. A sine costs as much as a texture read: keep them out of what every pixel does.
- **Snow and wet** come from the same patch: a material says in its `color_fragment` how much snow lies on it (`wxSnow`; the streets are ploughed, 0.42) and whether puddles form (`wxPuddle`), or opts out with `defines.NO_WEATHER` (animals, cars). Nothing in a hall gets either (`shelter`). Toon-shaded things (figures, buses) never do.
- **Trees** follow the date: each broad-leaved tree turns and sheds in its own time (by its place), its leaf cards becoming bare twigs; pines and spruces stay green. Crowns sway with the wind. `?date=2026-10-15` for autumn colours.
- Rain and snow are drawn only round the camera, as many drops as it falls hard, none inside a hall.
- No celebrations: only light, weather and season.

## 25. Places and opening hours (core area `places`)

| What | Where |
|---|---|
| The town's shops, cafés, restaurants, library, schools, churches, sports halls and offices: `town/places.gen.json` | `tools/pipeline/src/places.ts` (pure, tested), `build-places.ts`; left-out ones in `places-fixes.ts` |
| Shop fronts: an ÖPPET / STÄNGT plate, and on generated buildings windows, a door and a sign with the name; open ones lit in the dark, closed ones with the blind down | `apps/client/src/places/Shops.tsx`, the pictures in `atlas.ts`, which and how large in `fronts.ts` (pure, tested) |
| Shop doors that swing open for whoever walks up while the shop is open (you, other players, townsfolk): the rules are pure, tested | `apps/client/src/places/doors.ts`, drawn by `DoorSet.ts` |
| Where the hand-made buildings' doors are: at run time (recorded by `Wall.door`), and for `pnpm build-places`, which gives their shops those doors | `packages/town-kit/src/doors.ts`, `tools/pipeline/src/hand-doors.ts` |
| Everyday routine: wheelie bins out by the road the evening before collection, boards outside open cafés and shops, the fish van on Fridays, the library's book return; what is out when (pure, tested) | `apps/client/src/places/Routine.tsx`, `routine.ts` |
| The windows of hand-made shops at night: lit while open, dark when closed (the building material's shader, `fShops`) | `packages/town-kit/src/shop-light.ts` |
| The tag over the place you look at (name, what it is, until when it is open); which one that is in `lookedAt` (`fronts.ts`, pure, tested): none of a place in the house whose room you are in (`inHouse`), none at all while you play at a table (`atTable`, `games/boards.ts`) | `apps/client/src/places/PlaceTag.tsx` |
| Places in the search (by name, and by what they are: "frisör") and on the town map (a green dot: open) | `apps/client/src/search/index.ts`, `map/Map.tsx` |
| Reading opening hours: `townTime(ms)`, `isOpen(place, time)`, `openState`, `hoursText` ("Öppet till 18"), `placeWord` ("Frisör"), usual hours per kind (pure, tested) | `packages/protocol/src/places.ts` |

- **The clock.** Everything goes by `placeTime()` (`apps/client/src/places/store.ts`): the town's hour and weekday (`environment`, section 24), so `?time=20&date=2026-12-12` shows any moment. `?places=off` turns the drawing off. `__elmhood.places()` (`?probe=1`) lists the fronts drawn near the player.
- **Shop fronts** are drawn within 85 m, at most 22, in three draw calls that change only when the shops near you, their open/closed or the light do. On a generated building a shop gets a whole front round its door, as wide as its wall and neighbours leave room for; a hand-made building keeps its own and gets only the plate, hung where a ray finds its wall.
- **Doors.** A door opens when somebody is within 1.9 m of it, and only within 30 m of the player (where the people's feeds, section 13, reach). Nothing is sent: everyone at the door sees the same. **Only doors into a hall** (`way: true`, section 18) open for players at any hour, so nobody is shut out of a game; for the townsfolk they too go by the opening hours. In a hand-made building the shop's door must be a `Wall.door`; after adding or moving one, run `pnpm build-places` (core lane) so the shop, its plate and its customers move there. A place takes the real door nearest its own point; where that would be a side door (a church's sacristy), mark the way in `main: true` (`DoorOptions`): the place in the building takes it however far it is.
- **Routine.** Ordinary weeks only, no celebrations. Every client works it out from the town's date and hour, so all see the same. Which weekday a neighbourhood's bins are collected is made up (a hash of its 500 m square); a house is what town-kit draws as one (`isHouse`, with or without an address); its bins stand where a garden's words say (`plants`), else by the wall nearest the road, clear of drives, paths, doors and garage doors at home and by the road (`binsOf`, worked out in the tile worker); the fish van's Fridays are OSM's. In every town alike: a fish van is a fish seller in no building (`isFishVan`), a book return stands at a library's door (`isLibrary`). Älmhult's market days are in no open data, so there is no market on Stortorget. Try `?time=9&date=2026-06-11&pos=602,-452`.
- The places are OpenStreetMap's (© OpenStreetMap contributors, ODbL). To refresh them: `pnpm run fetch extract --fresh` (section 8), `pnpm run fetch places`, `pnpm build-places`, commit `town/places.gen.json` (a `core/places…` branch may commit it without a pipeline change; a town's `town/areas/<key>/places.gen.json` too, with that town's streets: `pnpm build-places --area <Town>`, then `pnpm build-streets --area <Town>`). It reads the committed tiles and roads, so it never changes a tile.
- One place per line: `id` (OSM), `name`, `kind` (`PlaceKind`), `type` (OSM's word), `x`/`z`, `tile`, `b` (the building it sits in), `door` (a point on that building's wall and the unit normal out of it: stand at `x + 1.2 nx, z + 1.2 nz`), `level`, `address`, `hours` (OSM syntax) and `guessed` (OSM has no hours: the usual ones for its kind).
- A door is where OSM maps an entrance, else the wall nearest the place's point and a street, never a wall against another building; doors close together on one wall are moved apart (3.4 m). To move one, map the entrance in OSM.
- Only ordinary weeks: public holidays in `opening_hours` (`PH`) are ignored, and nothing shows holiday hours.

## 26. Sounds of the town (core area `ambience`)

| What | Where |
|---|---|
| What is around the player (town, homes, trees, woods, the nearest water, tracks, a hall), from the loaded tiles (pure, tested) | `apps/client/src/ambience/sense.ts` |
| The season, sun and weather it listens to (pure, tested) | `air.ts`, from the shared environment (section 24) |
| How loud each layer is there and then, ducking, distance, left and right (pure, tested) | `mix.ts` |
| Which birds sing when, from which tree (pure, tested); what each sings, as notes | `singers.ts`, `songs.ts` |
| Cars, buses, trains, the station's loudspeakers, footsteps, the church clock: what they read and when (the numbers pure, tested) | `townSounds.ts`, `town.ts` |
| What the station announces, and when (pure, tested); the spoken clips and the tool that makes them (`pnpm station`) | `station.ts`; `clips/`; `tools/scripts/station.ts` |
| The sounds themselves: looped layers, one-shots, things that move, all synthesized but the announcements | `engine.ts`; what each is made of: `README.md` |
| Short sounds a game or the player makes, on that bus: `synth` (a `tone` and a `hiss`), `burst` (a breath, a scrape), `whiteNoise`: use them, never a noise buffer of your own (tested) | `synth.ts` |
| The one way out: master gain, the muffling indoors | `bus.ts` (`ambienceBus()`) |
| The setting ("Omgivning" in the menu), `elmhood:ambience` in localStorage | `store.ts` |
| Ten updates a second: look around, set the layers, start the birds | `Ambience.tsx` |

- A new sound of the town connects to `ambienceBus().outdoors` (or `.master` when it is indoors with you), never to the AudioContext's destination: then the menu's volume, the ducking (under a voice you hear, the radio and your own talking) and the muffling in halls all hold for it. Planes and the trains' door signal do so already. The bus is on three's shared AudioContext, the one the voice chat uses, so the autoplay rules are `voice/unlock.ts`'s alone. The radio has its own.
- A layer's nodes exist only while it can be heard. What moves by itself (gusts, lapping water) is slow noise on the audio thread: no per-frame JavaScript.
- Birds are derived from each tile's trees and the server clock, in slots of 4 s: people standing together hear the same bird in the same tree. Species by month (blackbird, chaffinch, warbler from spring, the cuckoo in May, owls in winter nights, a few tits and sparrows all year), most at dawn, few in rain and hard wind. The flocks you see (section 10) chatter, more when they fly.
- The traffic hum follows the cars driving within 260 m; the nearest three, the buses and the trains are heard each by themselves. Within 150 m of a platform the station announces a train 75 s before it comes (where to, track, departure time), a late one (3 min or more) with its new time every 5 min from 5 min before its own, and a cancelled one three times; one at a time, the same for everyone. A destination with no clip is "ett tåg" (`README.md` says how to make one). Älmhults kyrka strikes the hour from 7 to 21, heard up to 950 m away, later the farther you are.
- Other people's footsteps come from the physics feeds (`commuters`, `townsfolk`) and the players' figures.
- Rain patters outside and drums on the roof in a hall, wet streets hiss and splash; snow on the ground makes everything quieter and duller, with creaking steps; the wind drives the gusts and the leaves. All from `environment` (section 24): try `?weather=rain`, `?weather=winter`.
- Everything stays quiet enough for talk: the loudest layer is about −30 dBFS at full volume.
- No celebrations here either: no carols, no festive bells (the owner's choice).
- `?ambience=off` keeps it silent; `?time=`, `?date=` and `?weather=` (section 24) give the sound of any moment (`?time=4.5&date=2026-05-15`: the dawn chorus). `?probe=1` adds `__elmhood.ambience()`.

## 27. Townsfolk (core area `townsfolk`)

Design and stages: `docs/design/townsfolk.md`.

| What | Where |
|---|---|
| The walking network: pavements, footways, corners, crossings, doors, built from `town/` into a lazy chunk (`virtual:walknet`); never committed | `tools/scripts/walknet.ts` (tested; run it to see what it finds), `walkNet()` in `apps/client/vite.config.ts` |
| The network in the client and the route search (pure, tested) | `packages/walk/src/net.ts` |
| Who lives here and which walks they take on a day (pure, tested) | `apps/client/src/townsfolk/plan.ts`, `clock.ts` |
| The cycling network: the middle of streets and cycle paths and how far to the right one keeps (in the same chunk); the way from door to door on a bicycle (pure, tested) | `tools/scripts/ridenet.ts`; `packages/walk/src/ride.ts` |
| What they do and wear in the weather; who stops at the billboard or gathers outside an event (pure, tested); umbrellas | `apps/client/src/townsfolk/mood.ts`, `gather.ts`; `umbrella.ts` |
| What somebody has along: a dog, a pram, a small child, a bicycle | `apps/client/src/townsfolk/company.ts` |
| One walk along its route, waiting for cars (pure, tested) | `packages/walk/src/walk.ts` |
| Who is near the player now; drawing them | `apps/client/src/townsfolk/town.ts`, `Townsfolk.tsx`, `pawns.ts`, `looks.ts` |

- Like the commuters, townsfolk are not network entities: 6 000 residents, their homes, errands and looks come from seeds, and their places from the server clock. Keep it that way: no `Math.random` in anything that decides where somebody is.
- **The region's towns** (section 44) have people of their own: a walking network per town (`virtual:walknet/<key>`, from its own roads, tiles and `town/areas/<key>/places.gen.json`: `readTown(root, key)`, so its people go to its own shops, cafés, schools and sports), with as many people to its homes as Älmhult has to its (`townPopulation`; Diö some 500). OSM maps little built-up land round the towns, so there every plain building drawn as a house (town-kit's `isHouse`, as the gardens) is a home (`anyHouse`); Älmhult keeps its own rule. Only Älmhult's people gather at the calendar's events (`gathersAt`). A town's network is fetched only near it, by the same rule as its cars (`nearTown`, `world/stream/towns.ts`), and the people drawn are that town's (`followPlayer` in `townsfolk/state.ts`): a player in Älmhult never downloads another town's.
- Their hour is the town's (`?time=`, `?date=`: section 24). Under `?time=` they live through the 20 minutes from that hour, over and over. `?townsfolk=off` hides them.
- Homes, work places and benches come from the tiles; shops, cafés, schools and sports grounds from `town/places.gen.json` (section 25), with their doors and opening hours: people go there only while it is open.
- Cars don't see townsfolk: townsfolk wait at the kerb, cyclists brake where they meet a bigger street and keep in for a car from behind (each client by its own cars, which are the same for all) and catch up after. They wait at closed level crossings too (section 57).
- Some of those at home sit a while on a bench near home when nothing falls and it isn't cold, each on a place of its own (`plan.ts` `sit`, `seatBenches`; `mood.ts` `sitsOut`; drawn by `bench.ts`). A player sitting on that place has it: the townsperson stands in front.
- They glance at a player who passes, wave back (G, the emote wheel) when they can see it, and stop on the way to look at the billboard. Waves and glances are each client's own; the stop is part of the shared walk.
- In rain and snow fewer are out (least those going to work, school or out with the dog), they hurry and put umbrellas up; below 5 °C they wear hats, scarves and jackets, above 17 °C t-shirts. All from `environment` and the forecast (section 24).
- People gather outside an event that the town's calendar really lists (`source` `live`), never at a celebration (`FESTIVE` in `gather.ts`).
- The browser check turns them off for every step but `folk`, so nobody walks into a run.
- From November to March a few of them walk as snowmen (section 63).
- No celebrations: ordinary days only.

## 28. Streets (core area `streets`)

| What | Where |
|---|---|
| What is painted on each tile's streets: `town/tiles/<id>/streets.gen.json`, made by `pnpm build-streets` (a few seconds; needs no terrain and touches no `tile.gen.json`) | `tools/pipeline/src/streets.ts` (pure, tested), `build-streets.ts` |
| Who gives way where (OSM's nodes; ways into roundabouts; smaller streets into tertiary and bigger ones), the bays of car parks and strips, cycle lanes, BUSS, where kerbs are lowered | the same |
| Which signs stand where (give way and stop, limits where they change, one way, paths, parking, the town limit) and the street names on corners: `signs` in the same file | `tools/pipeline/src/signs.ts` (pure, tested) |
| Bus shelters, refuge islands, bollards and barriers across paths, bicycle stands (`things` in the same file; drawn with the tile's furniture, with bicycles in the stands) | `tools/pipeline/src/street-things.ts` (pure, tested), `apps/client/src/world/props/streetThings.ts` |
| Manhole covers and drains, from the tile's own roads (nothing in the data) | `apps/client/src/world/ground/iron.ts` (pure part tested) |
| Drawing the signs: one texture for the whole town, merged per tile | `apps/client/src/world/props/signs.ts` |
| Drawing it, in the tile's one markings mesh | `apps/client/src/world/ground/streetPaint.ts`, called from `roads.ts` (which draws the lines and zebras that follow from the roads themselves) |
| How high a street lies where it goes down to a tunnel or up to a bridge (`h` in a tile's roads); the trenches, walls and railings drawn from it | `tools/pipeline/src/grade.ts` (tested); `apps/client/src/world/ground/graded.ts` |
| Small leftovers of ground in a town's middle, and scraps of grass in the midst of one surface anywhere, paved as what lies beside them; those that stay green | `tools/pipeline/src/gaps.ts` (tested), `gap-fixes.ts` |
| Islands of ground the asphalt shuts in on works' and shops' land (row ends in a car park, a roundabout's middle, the strip between a path and the street): grass in a kerb; not between a car park's drives; the paved ones | `islands` in `gaps.ts`, `ISLANDS_PAVED` in `gap-fixes.ts` |
| Where a street crosses the railway on foot: the gates and the cross (Gölshult) | `RAIL_WALKS` in `tools/pipeline/src/street-fixes.ts` |

- **A trench begins outside the street it comes from**: no wall or railing stands in another street's carriageway (`wholeStreets.test.ts`, over every tile), and where the ground is cut away something else lies (`mouths.test.ts`). A tunnel under the railway is measured from the rail: 5.8 m under it for a road (4.7 m free), 3.9 m for a path. What is measured (Hallandsvägen's bridge and its cycle tunnel, Köpmantunneln) goes by its own numbers.
- **Where a paved street and an asphalt lane meet** (`apps/client/src/world/ground/kinds.ts`, tested): the street that goes on through the junction is laid whole and the lane begins at its edge.
- **What the map lacks or has wrong**, as seen (`tools/pipeline/src/area-fixes.ts`, each with where it was seen): ground (`AREA_FIXES`; a yard of gravel is a `bus_station` or `parking` with `surface: 'gravel'`, without a kerb), barriers (`BARRIER_FIXES`, `BARRIERS_LEFT_OUT`), a fence's colour (`BARRIER_COLOURS`), lamps.
- **The ground over a tunnel** is lifted to the street's own line (`tools/pipeline/src/tunnel-cover.ts`, tested on every tile): Lantmäteriet's ground is measured without bridges, so the trench ran on under the street.
- **Where two surfaces meet only one is there** (`apps/client/src/world/ground/layers.ts`, tested on every tile by `everyTile.test.ts`): paving over asphalt over gravel over a track, then the squares' paving and the gardens' paths, and streets and zebras over them all. The lower one is cut away: a small step in height doesn't keep two apart, they flicker.
- **Where roadways of different material meet** (`kinds.ts` there, tested): the street that goes on is whole through the junction and the lane begins at its edge; with none that goes on, what most of them are laid with goes on; a street that changes does it straight across. `pnpm audit:town` counts what is not so (`road-other`, `seam-steps`).
- A hand-made tile gets the pipeline's shelters, stands and barriers like any other, but for those its author places: each has a line in `HAND_PLACED` (`tools/pipeline/src/hand-placed.ts`: tile, kind, where the pipeline puts it, and the file that places what stands there instead). So look at what stands in your tile before you add one of these. To have one left out, write it in your claim: `pnpm claim <id> --note "streets: leave out the rack at 44.9,92.0, my street.ts has hoops there"`; the streets lane adds the line. `pnpm build-streets` stops at a line that matches nothing any more.
- **The committed data is what the pipeline writes now** (`streets-made.test.ts`, a tenth of a second): `town/streets.gen.json`, and a region town's in `town/areas/<key>/`, has a fingerprint of the code, the tiles and the town's files it was made from and of what was written. CI has no raw OSM data to make it again with, so it compares those. When it fails: `pnpm build-streets --all` (or `--area <town>`), look at what changed, and commit everything it wrote, not a part.
- **The pavements** are of asphalt with a stone kerb, on both sides in a built-up area where the map doesn't say otherwise. What has been seen of a street (slabs, one side by the compass, none, no kerb) is a line in `packages/protocol/src/pavementsSeen.ts`; `pavementsOf` (`pavements.ts`, tested) writes it on a tile's roads as it is loaded, so everything that goes by `streetEdges` follows: the drawing, the hedges, the bins, the townsfolk's network, the audit. Where one goes, the paving up to the houses goes too, and a bus stop keeps a place to wait. No tile is built again for it. **A pavement that is only our guess gives way to a house**: where somebody walking in the middle of it would walk into one, that side has none from one junction to the next (`tools/pipeline/src/guessed-pavements.ts`, tested; it writes `noPave` on the street, which `streetEdges` reads). The map's own pavements stand, and what has been seen goes before both.
- **Before a villa lies its garden, not paving** (`villaFronts` in `packages/protocol/src/villaFronts.ts`, tested): the pipeline paves from the pavement up to every building the map doesn't call a house, so where a tile is loaded the strips are cut away before what town-kit's `isVilla` says is a home. The streets laid with slabs, shops, flats, works, garages and hand-made houses keep theirs. A house whose plot has no room for a path gets a plain one from its door (`plan.ts`).
- **The map's hedges, fences and walls** stand off the streets as they are drawn: along one behind its pavement, up to one they end, across a path or a garden's way (`openings` in `gardens/ways.ts`) they have an opening (`barriersOff` in `packages/protocol/src/barriersOff.ts`, tested). The tiles' data has the map's; whoever reads a tile's `barriers` goes by it (the client as a tile loads, the townsfolk's network, `pnpm audit:town`).
- **The map's footpaths** that end on the lawn a few metres before a house, a street or another path are led on to it, unless something is in the way (`pathsOn` in `packages/protocol/src/pathsOn.ts`, tested): as the hedges, where a tile is loaded, before the hedges open for them. One that comes to nothing at all (no house, fence, bench, ground or street by its end) is marked `worn` there and wears out into the grass over its last metres (`ribbon` in `roads.ts`, and the trodden ground painted beside it in `ground.ts`). The road graph has the map's.
- **A house the map has in a street** (its line nearer to the wall than half the street's width) gets a kerb half a metre from its wall, and the street is that much narrower there (`housesIn` in `apps/client/src/world/ground/housesIn.ts`, tested), as the tile is drawn; the line and the road graph stay.
- **Parked cars** (`apps/client/src/parking/`): which bay has a car, and which car, follows from the bay, the date and the hour (`parked.ts`, pure, tested), so everyone sees the same. A bay's `use` (home, shop, work, station, mixed) says how full it is when; `no` lists the bays no car can stand in (the traffic passes, a lamp or tree stands there). Car parks OSM doesn't tag, and strips to keep free: `tools/pipeline/src/parking-fixes.ts`. The place before a garage by itself (`garage:` rows) has a car only on a drive that reaches the street, which the tile worker lays (`world/gardens/garageDrives.ts`). Nobody sees a car come or go: that happens beyond 60 m. `?parked=off` hides them (the browser check does).
- Zebra crossings stand where the tile's `crossing` props put them, because cars stop there (section 14): don't move them.
- Bay positions (`bays`): x, z and the yaw of a car standing in it (its nose along (sin, cos)).
- After a change to roads, buildings, places, the bus timetable or OSM data, run `pnpm build-streets` too.

## 29. Performance (core area `perf`)

| What | Where |
|---|---|
| Measuring: draw calls and triangles by what draws them, CPU per frame by part, memory, stalls when tiles load | `pnpm perf` (`tools/scripts/perf.ts`, reading traces and profiles in `perf-read.ts`), counting in the page with `apps/client/src/perf.ts` |
| Making a tile: ground, gardens' plan, buildings and their collision meshes in a worker (pure), the rest step by step | `apps/client/src/world/tileWork.ts` (`tile.worker.ts`, `tileWorker.ts`), `madeTiles.ts`, `slots.ts` |
| Which of a tree's three models is drawn (in full, coarse, one mesh), by how far the camera is from that tree (pure part tested); a tile that places trees with `buildTrees` gets it too | `sortTrees` and `fitTrees` in `apps/client/src/world/nature/trees.ts` |
| How much of hand-made content is drawn from where the camera is (pure part tested) | `apps/client/src/world/lod.ts`; the order it goes by is made in `packages/town-kit/src/mesh-builder.ts` |

- **What costs**: on phones geometry and memory. On an iPad's larger picture (1.9 M pixels) what each pixel is shaded with comes first: a quarter of the pixels halves the graphics card's time, and the ground, which fills the picture, is the dearest part. Hardly the JavaScript. Before and after a change that adds things to draw: `pnpm perf --page phone --spots square,street` (`--gpu` on a machine with a graphics card, for its time), and put the numbers in the pull request.
- `pnpm perf --gpu` prices the picture's parts on this machine's graphics card: it draws the town many times over with and without each (`apps/client/src/meter/parts.ts`); about ±0.5 ms on a busy machine. `--page tablet` is an iPad on its side, `--gpu-only` skips the rest, `--labels` prices the largest meshes one by one, `--pieces` the largest pieces of hand-made content, `--pairs` only the ways on trial (below), `--overlay` presses the Mät of the overlay and prints its report, `--parts <file>` parts of your own, `--shader weather,cuts` and `--no-antialias` price a piece of the shaders. A new kind of thing gets its group in `GROUPS` there.
- **A shader with `discard` (or `alphaTest`) costs more than its own pixels** on an iPad or a phone: the graphics card can then no longer skip what is hidden behind them. Keep it to the triangles that need it, as the terrain's trenches do (`cutLast` in `world/ground/shape.ts`). To price one shader against another, hand `__elmhood.perf().price([{ name, off }], rounds)` a part that swaps them.
- **While one moves** (`tools/scripts/browser-moves.ts`): `pnpm browser:moves` tells each hold of the main thread over 50 ms by the function that took it, with where it was, and which large pictures went to the graphics card and who painted them. `--only run,bus`, `--minutes 3` (the train to Diö goes every other hour, and the trip waits for it only when it is near), `--times 3` (one pass says little: a hold that comes once is chance), `--json <file>`. The draw calls are skipped; the numbers compare on one machine only.
- On a real phone or computer: the performance overlay (section 21). Its **Mät** does the same there in about a minute, Safari included (stand still): the game as it runs without this and that, then part by part, five rounds of each, with what the middle half of them lies between (a difference of less than that is none); "Kopiera rapport" has it all. "Alla bildpunkter utom en" is what the pixels cost, so what is left is the triangles. **A cheaper way to draw the same, on trial**, is a line in `PAIRS` (`meter/pairs.ts`): Mät prices it against how it is drawn now, beside a control that changes nothing; it is made only then, and is built in, or goes, by what the owner's iPad says. Keep the thing's material: opaque things are drawn in the order of their materials' ids, and another order costs or saves by itself. A new system with work every frame uses `useTimedFrame('<its name>', …)` (`apps/client/src/meter/timing.ts`) instead of `useFrame`, and wraps other heavy work in `timed('<name>', …)`: then the overlay tells its time. Both cost one check while it is off.
- `--off gardens,parked` or `--query lod=off` prices a part by leaving it out; `--hand-made` lists the heaviest hand-made meshes.
- A `MeshBuilder`'s triangles go out wide ones first, so `lod.ts` can leave out what is narrower than a pixel (a sill across the square) by drawing fewer of them; nothing is needed in a tile for it. A hand-made mesh made any other way is drawn whole: use `MeshBuilder`. One of at most 40 triangles (a single sign, a pane) goes altogether when it is lower than 2 pixels (1 without a picture on it), but until then it costs a draw call, which is what a tablet pays for: put a building's signs in one `SignSheet` or `Signs`, its panes in one mesh. `geometry()` empties its builder: call it once, and `trimesh()` before it. In a build in parts, `yield* m.geometryParts()` makes the same in four steps.
- **No long tasks when a tile loads.** What takes more than a few ms goes in `tileWork.ts` (it runs in a worker: numbers in and out, nothing that needs `document`, no materials, imports included) or is a step of its own in `assembleTile` (`tileMeshes.ts`). `inSlots([...])` runs steps over several frames, about a quarter of a frame's time each; while the player has no ground to stand on yet, longer.
- **How long the start took** is a line in the overlay's report ("Kopiera rapport"), step by step from Spela to the ground (`apps/client/src/start/times.ts`: `reached('<step>')`): the way to measure it on a real phone.
- **What one can do without until one stands waits for that** (`apps/client/src/start/standing.ts`): the cars, the buses, the animals, the shop fronts and the sounds are mounted one by one a moment after the player has ground under them (`LATER` in `Game.tsx`), and `whenStanding(fn)` puts a load off till then. A new layer that is big or fetches something goes there, unless the ground needs it.
- **What comes first is weighed** (`tools/scripts/startSize.ts`, tested): the build stops when the files fetched before the title screen, or then before one can stand, have grown by more than a tenth of what `apps/client/start-size.json` says (kB, compressed; 200 kB are a second on slow 4G). Let it come later (`import()`); only what must come first goes into that file, with the reason in the pull request. Tiles and what is asked for as the game runs aren't in it.
- **Big hand-made content is built in parts** (`world/steps.ts`): a hand-made tile or building is mounted in one step of the slots, so one that takes long (a tunnel, boards of painted text, a street of things) stalls that frame; a train coming into town meets a dozen at once. Write its build as a generator that yields between parts: `detail('name', function* (s) { …; yield; … })`, or in a `tile.tsx`/`building.tsx` component `inParts(ctx, root, (function* () { …; yield; … })(), name)`. The first part runs where it is mounted, as before: what others read (colliders, gaps, doors, commuters' routes) goes there, before the first `yield`. The rest runs a part a step in the frames after, and `root` shows when all is done, so nobody sees half of it. One that goes before it is done stops: its generator is finished (`finally` runs) and its `onUnmounted` frees what was made (check for what isn't there yet). A part is about 10 ms on a desktop (40 on a phone): `pnpm perf --profile`, or a ride with the drawing off, tells which are longer.
- **A generated tile stands still** (`world/standStill.ts`): once it is made three.js doesn't work out anew for every picture where its things stand. What is shown of them, how many and from how near may change; nothing in it may move or be added afterwards. What moves goes outside the tile's root.
- **Hand-made content gets its props as they are** (`AsIs` in `world/detail.ts`), not as sigx's proxies, which note every read all the way down: with them a `tile.tsx` that asked its paving about each bush took ten times as long. They never change, so nothing is drawn anew for them.
- The ground's detail textures are made in a worker of their own (`world/ground/pixels.ts`); until they come the ground has an even grey for detail. A texture that takes more than a few ms to make belongs in a worker too, not in the first `onBeforeCompile` that asks for it: there it looks like a slow shader.
- The performance overlay names the hand-made building or tile behind a hitch (`handgjort (+0_-1 tile)`): the third argument of `timed`.
- **Shaders are made beside the game** (`world/shadersAhead.ts`): three.js waits for a shader the first time it draws with it. So a thing whose shader hasn't been used before isn't drawn for a frame or a few, while the browser compiles it; a tile shows when all of its shaders are ready (`shadersFor(root)`: for whatever should show all at once). What stands behind the player asks for its shader too, one at a time, while no ground is on its way, so none is made in the moment one turns round. Our own `ShaderMaterial`s are drawn at once: keep them small. Two materials are taken to share a shader by `shaderOf`; a material with an `onBeforeCompile` of its own needs a `customProgramCacheKey` that says which variant it is, as three.js asks anyway.
- What a script does after an `await` (a chunk that has come, a graph to build) is outside the frame: wrap it in `timed('<system>', …)` too, or the overlay can only say "js utanför ramen".
- **The page doesn't keep a tile's vertices** (a hundred megabytes in town) once the graphics card has them: `world/letGo.ts`, which empties the arrays of the generated ground and buildings, and of hand-made `MeshBuilder` meshes all but the positions. So nothing may read them, or set `needsUpdate` on them, after that. When the page loses the graphics card (a phone short of memory), `world/redraw.ts` has every loaded tile drawn anew; what else is on the card and can't be had from the page (a render target) must be made again on the canvas' `webglcontextrestored`, as `Sky.tsx` does.
- A texture sent in the middle of a picture makes a tablet's graphics card stop and start: the figures' bones are all in one (`kuller/bones.ts`), sent once a picture. Something else with bones shares it (`FigureSkeleton`).
- What repeats (sleepers, animals, people) is instanced, has a coarse version for far off, and throws no shadow there. An instanced mesh that covers the whole town (`frustumCulled = false`) must leave out what the camera doesn't see itself.

## 30. Townsfolk voices (core area `townsfolk-sound`)

Content workflow: `town/folk/README.md`.

| What | Where |
|---|---|
| The voices, every line by category, every sound and its prompt | `town/folk/folk.json` |
| The clips, made once with ElevenLabs (~2 400 lines by 20 voices, ~100 sounds): not in git but in R2; each folder's `index.json` (committed) says what each was made from, its length and whether it is uploaded | `town/folk/voice/<voice>/`, `town/folk/sfx/` |
| What the game plays, with lengths | `town/folk/manifest.json`, written by `pnpm folk manifest` (never by hand) |
| The content tool: status, say (voice lines), sfx (make sounds), upload (to R2), manifest; which voice says which line (pure, tested; also checks the manifest matches the indexes and every clip it plays is in R2) | `tools/scripts/folk.ts` (`pnpm folk`), `folkContent.ts` |
| When people make a sound, and which (pure, tested) | `apps/client/src/folksound/rules.ts` |
| Who is near, written by the townsfolk each frame | `apps/client/src/folksound/near.ts` (`nearPush` in `townsfolk/Townsfolk.tsx`) |
| Clips and loops on the soundscape's bus; a passing car's radio | `apps/client/src/folksound/out.ts`, `carRadio.ts` |
| Ten updates a second: greetings, bumps, chats, dogs, prams, bicycles, doors, cafés, schoolyards, crowds | `apps/client/src/folksound/FolkSounds.tsx`; picking clips: `manifest.ts` |
| Serving `/folk/`: the manifest in the build; the clips from `town/folk` in dev, silent stand-ins in the browser check, and on elmhood.com from the R2 bucket `elmhood-radio` under `folk/` (the Worker's `FOLK_ROUTE`) | `folkFiles()` in `apps/client/vite.config.ts`, `deploy/cloudflare/src/worker.ts` |

- **A new clip** (`town/folk/README.md`): `pnpm folk say` / `pnpm folk sfx` make it in `town/folk/` (git ignores the mp3s), `pnpm folk upload` puts it in R2 (`pnpm exec wrangler login` first), `pnpm folk manifest`, then commit the `index.json` files and the manifest. `pnpm test` fails while a clip the manifest plays isn't uploaded.
- Local to each client, like the emote sounds: nothing goes over the network, and chance decides who says what. Who is near comes from the townsfolk as drawn (section 27), the commuters and animals (physics feeds), the cars (section 14) and the places (section 25).
- People greet you when you come up in front of them (by the hour, or about the weather from `environment`, or a word to you), wave back with a word, say "oj!" or "titta dig för!" when you bump or run into them, chat in pairs when two stand together, say hello passing each other, answer phones, cough, whistle; joggers puff and say hello out of breath.
- Dogs bark at deer, boar and rabbits within 25 m, at each other, now and then at nothing, and their owners hush them. Prams babble (and now and then cry), children giggle, a bicycle rings for a player in its way, shop doors tinkle (`town/places.gen.json`), cafés clatter while open, schoolyards are loud at break on weekdays, a crowd murmurs (the platform, the square, an event the calendar lists), and about one car in five passes with its radio on its station's schedule (section 23).
- Each person keeps one voice (of 20, a little higher or lower each). At most two talk at once; a voice carries 22 m. All of it goes through `ambienceBus()` (section 26): the "Omgivning" volume, the ducking and the muffling in halls hold for it.
- Children are heard through sounds, not voiced lines (the voice service won't design child voices). No holidays or celebrations in any line.
- `?folk=off` silences it (`?ambience=off` does too). `?probe=1` adds `__elmhood.townsound()`.

## 31. Chat (core area `chat`)

| What | Where |
|---|---|
| The numbers (how near, how many, how long a line) and `cleanChat`: shared by the server and the client, pure, tested | `packages/protocol/src/chat.ts` |
| Who is in which chat: start, join, leave, walking away, lines a second (pure, tested) | `server/src/chat.velt`; in the world: `chat` and `chatTick` in `world.velt`; tests in `server/tests/chat.test.velt` |
| What the prompt offers, names in words, wrapping a bubble's text (pure, tested) | `apps/client/src/chat/rules.ts` |
| The word filter (pure, tested): reads the private list, compares folded text | `packages/protocol/src/wordfilter.ts`; the server's list: `blockedWords` in `server/src/token.velt` |
| This client's chats, lines, unread count | `apps/client/src/chat/store.ts` |
| Blocked players, whose lines and bubbles don't show (section 20) | `apps/client/src/safety/` |
| The prompt (zone E), the panel (zone D), C | `apps/client/src/chat/Chat.tsx`, `chat.css` |
| The bubbles over people's heads | `apps/client/src/chat/speech.ts`, shown by `net/RemotePlayers.tsx` |

- Stand within 6 m of somebody and "Chatta med …" shows (C, or a tap): that starts a chat with you in it. Everyone within 8 m of anybody in it is offered to join, at any time; nobody has to let them in. A chat holds 20. Whoever is in a chat that isn't yours has "• • •" over their head.
- You walk on while you chat. Farther than 40 m from everyone else in it (a jump too) you have left it; alone in one, it lasts while any player is within 40 m. The last one out ends it. A reload or a lost connection leaves it.
- **Writing is for members** where accounts can be made (section 20): a guest may join a chat and read it, but the server refuses its `start` and `say`, and the panel offers "Bli medlem för att skriva" instead of the field.
- **Nothing is stored.** The server passes a line on to those in the chat at that moment and keeps none; somebody who joins sees only what is written after. The client keeps its lines until it enters another chat or reloads.
- Lines are one line of at most 200 characters, cleaned by the server (`cleanChat`: no control or zero-width characters, nothing that turns text round), five at once and then 0.7 a second. They are drawn as text, never as HTML.
- **The word filter** is the server's: a line that holds a word of the private list is sent to nobody, and its writer gets "det där går inte att skriva här" (the line still counts against the rate). The list is the names' one, `NAME_BLOCKLIST` (section 20; a word with `=` only as a word of its own, with å, ä and ö as letters of their own so ordinary words pass; any other one anywhere): on elmhood.com the secret, which the Worker passes to the game server's container (a new list restarts it), in dev the environment or `server/.env` on one line with commas. Never write it, or a word of it, in the repo: the tests have made-up words. Without one nothing is filtered, and the server says so when it starts. Lines are compared folded (`WordFilter`): case, accents, look-alike letters (Cyrillic, Greek, 𝓼𝓬𝓻𝓲𝓹𝓽, 1337), letters drawn out, and spaces, dots or emoji between letters. Over a gap a match must be whole words or letters standing alone, so two ordinary words that meet pass.
- **A name in the panel** opens "Tysta", "Blockera" / "Sluta blockera" and "Anmäl" for that player (section 20, "Mute, block, report"; the hiding of before is blocking now, and the players hidden then are blocked). A blocked player's lines and bubbles don't show; their name says "(blockerad)". Those blocked who aren't in the chat are listed under "Blockerade" in the panel, with "Sluta blockera". Without accounts (dev mode) there is no public id: blocked until the connection ends.
- No chat during kurragömma: whoever plays a running round is put out of theirs, and is neither offered nor near to anybody (it would give hiders away).
- Wire: `chat {action: start | join | leave | say, chat?, text?}` to the server; `chats {list}` (the chats with anybody in your interest area, when that changes), `chat {chat, from, text}` and `error` with code `chat` from it. Who somebody is comes from their `Peer`.
- In a chat Enter writes (instead of searching: `/` still does), and Enter on an empty line or Esc goes back to walking. While flying C is still down.
- `?probe=1` adds `__elmhood.chat()` and `__elmhood.said(id)`.

## 32. Bicycles (core area `bikes`)

| What | Where |
|---|---|
| Which bicycles are away from home and who rides them: take, leave, going home (pure, tested) | `server/src/bikes.velt`; messages, ids and the numbers in `packages/protocol/src/bikes.ts` |
| The same on the client: the places in the loaded tiles' stands, what this player does shown at once (pure, tested) | `apps/client/src/bikes/store.ts` |
| How one rides: speed, turning, leaning, hills (pure, tested) | `apps/client/src/bikes/ride.ts` |
| One tick of it with the player's own body: kerbs, walls, stairs (tested in a Rapier world) | `apps/client/src/bikes/cycle.ts`, `headway.ts`; run by `player/Player.tsx` |
| Both wheels on the ground, stands, yards and townsfolk too (tested) | `pose.ts`, `wheelGround.ts`, `stands.ts` (from the tile worker) |
| Drawing: those standing (one mesh per tile, one for those on kickstands); a ridden one with its rider | `Bikes.tsx`; `model.ts` (`RiddenBike`, for you and the others) |
| "Cykla" / "Ställ cykeln" / "Kliv av" (X, the gamepad's RB, a tap; zone E) | `BikePrompt.tsx`, `ui.ts` |

- **A bicycle's id is its home**: the place in a stand where it lives (`bikeId(x, z)`), so nobody keeps a list of them. Its colour follows from the id. The server knows only those away from home; a ridden one is where its rider is, so nothing is sent while somebody rides.
- Rideable: the bicycles in the pipeline's stands (`bicycle_parking`, `rack`) and at the kit's `bikeHoops` (town-kit hands the game the places: `bikePlaces`; a stand may reach over its tile's border). A tile's own bicycles drawn by hand are scenery.
- It stays by whoever takes it: you stay where you are, it comes to you. Get off anywhere and it stands on its kickstand beside you. A loose one nobody has been within 70 m of for 3 minutes goes home, one in another stand's place after 20, when nobody is near its home either. Leaving the game, a jump, flying and kurragömma get you off.
- Riding: forward pedals (8 m/s, 11 with Shift or Spring), back brakes and then pushes it backwards, Space brakes hard. It turns to where you look; A, D and the stick steer. No stairs, no walls, nothing steeper than about 18°.
- Cars, animals and townsfolk see a player. For others your `anim` is `idle` while you ride; they draw the bicycle because the server says you ride it.
- `?probe=1` adds `__elmhood.bikes()`.

## 33. Hallandsvägen's bridge and its ramps (core area `bridge`)

| What | Where |
|---|---|
| The bridge as measured: its middle line, road heights, deck ends, columns, lamps, how it is laid out across; the cycle tunnel by the second roundabout (`UNDERPASS`) | `packages/protocol/src/bridge.ts` (tested) |
| Road heights on it, and the tunnel's floor | `tools/pipeline/src/grade.ts` |
| The ground of its ramps, the streets under it, the hollows down to the tunnel | `tools/pipeline/src/ground-fixes.ts` |
| Carriageways moved apart for the median, the tunnel's ends | `tools/pipeline/src/line-fixes.ts` |
| Medians, pavements, the second roundabout (asphalt, islands, stonecrop), lamps, guard rails | `tools/pipeline/src/hallandsvagen.ts` (an `AREA_FIXES` part) |
| Drawing the deck with its collider; the tunnel and its yellow walls | `apps/client/src/world/ground/deck.ts`, `graded.ts` |

- A place on the bridge is (x on the axis, u metres south of it): `deckPoint`, `onBridge`, `bridgeHeightAt`. Anything a tile hangs on the deck (screens, signs, stairs) takes its place and height from there, not from `heightAt`, which is the ground below.
- A `median` area is a kerbed strip too narrow for the 1 m field: its one side's points, then the other's back again. Its tile is the one its first point lies in, so a long one is cut at the tile edges by hand.

## 34. Photo jobs (core area `photos`)

Street View doesn't show the backs of houses, and some of it is old. So builders photograph the
real thing, and each place they photograph becomes a numbered job.

**"Fix photo job 12"** means:

1. `pnpm photos get 12` (from any checkout; `fix photo job 12, hål 3` is one stop of a round): the photos and `brief.md` in `data/photos/12/`. Read the brief: which building, which tile, what each photo shows, how wide each side really is, what was guessed before.
2. Look at every photo (the Read tool shows them).
3. Claim the brief's tile and build in its lane (sections 2 and 5). `data/photos/` is one checkout's own: run `get` again in the new worktree, or read them where they are.
4. Compare, before and after: with `pnpm dev` and `pnpm run server` running in the tile's worktree, `pnpm photos compare 12` puts each photo beside the game from the same spot, in `data/photos/12/compare/`. Look at every pair. A phone's place and compass are off: when the two don't show the same thing, `--photo <k> --pose x,z,bearing[,up]` stands somewhere else (it prints the pose it used).
5. In `refs.md`: "photo job 12" and its date, what is no longer a guess, what still is.
6. When the pull request is merged: `pnpm photos done 12 --pr <number>`.

**The photos are private and this repository is public.** Never commit one, put one in a pull request or send one anywhere. Write nothing about people, number plates, names on doors or what is seen through windows.

| What | Where |
|---|---|
| The `/api/photos` API: jobs, photos, who gets in, limits (pure, tested); admins as for `/api/admin` (`photoAdmin`) | `packages/protocol/src/photos.ts`, `admin.ts` |
| Which building and which side a photo shows, what a side is called (pure, tested) | `packages/protocol/src/photoview.ts` |
| Storing them: D1 and the private R2 bucket `elmhood-photos` (EU) | `deploy/cloudflare/src/photos.ts`; in dev files (`devPhotos` in `apps/client/vite.config.ts`) |
| The page, elmhood.com/foto/: map, viewfinder, which side each photo shows, sending | `apps/client/foto/index.html`, `apps/client/src/foto/` |
| A round: stops, and what each photo shows (pure, tested) | `apps/client/src/foto/round.ts` |
| Photos kept on the phone until the server has them (tested) | `apps/client/src/foto/outbox.ts` |
| `pnpm photos list`, `get`, `done`, `open`; the brief (pure, tested) | `tools/scripts/photos.ts`, `photosBrief.ts` |
| `pnpm photos compare`: where each photo stands (pure, tested); playing the game there; the camera held still (`__elmhood.look`) | `tools/scripts/photosView.ts`; `photosGame.ts`; `apps/client/src/player/pin.ts` |
| Setting it up; the agents' key | `deploy/cloudflare/set-up-photos.sh` |

- **Admins only.** Nothing under `/api/photos` answers but to an admin, signed in with a passkey within 12 hours (the rule of `/api/admin`, section 35), or to the agents' key. The page asks an admin to sign in with their passkey when it has to; nobody gets a key. Agents' key is `PHOTO_KEY` in `server/.env` (the main checkout's does for every worktree), made by `set-up-photos.sh agent-key`: only for `pnpm photos`, never in a page.
- The page is a second Vite entry, without three.js or any of the game: it must open fast outdoors. Don't import the game's modules into it. The game's menu has "Fotografera här" for an admin, and the admin page links to it (Fotojobb).
- **A round** ("Runda" on the page) is a walk photographed stop by stop as one job, like a disc golf course hole by hole, over as many tiles as it crosses. Each photo has its stop ("Hål 3") and, on a disc golf course, what it shows (Utkast, Fairway, Korg, Skylt). The brief sorts them by stop, with the place each was taken from, and names the tiles; `pnpm photos compare 12 --stop "Hål 3"` compares one stop. Discgolf has two, 9 and 18 holes, each ending at its last. Another kind of round is a line in `ROUNDS` and a button in `Foto.tsx`.
- **A building has four sides**, however many corners: its walls sorted by which way they face. A phone's position is 3..10 m off and its compass 10..20°, so a photo's side is a guess, which a tap corrects.
- Photos are drawn anew as JPEGs (3000 px at most) before they are sent, so nothing the camera wrote in the file goes with them.
- A visit (its photos, note and place) is in the browser's IndexedDB from the first shot; a picture leaves it only when the server has it. Sending goes on by itself when the signal comes back. The page's ids for jobs and photos make a retry harmless.
- `compare` shows the photo's date and hour, kept within daylight (a phone brightens dusk, the game doesn't), under clouds (`--weather`). A picture picked from the phone has no place: it stands straight out from the side it shows.
- Dev: `/foto/` under `pnpm dev` (anybody is an admin there, unless `JOIN_KEY` turns accounts on), `pnpm photos … --dev`. The camera needs https or localhost, so a phone can only try it on elmhood.com.

## 35. Moderators and admins (core area `admin`)

Design: `docs/design/admin.md`. Built so far: step 1, the admin page with players, bans, names, notes and the log.

| What | Where |
|---|---|
| The `/api/admin` API: who may do what (pure but for its store and the town, tested); what the page shares with it | `packages/protocol/src/admin.ts`, `adminTypes.ts` |
| Roles and bans on the player, what a banned player reads, addresses that make no new guests | `packages/protocol/src/accounts.ts` (`Role`, `isBanned`, `bannedText`, `addressKey`) |
| Its store: D1, columns added to tables already there (`ADDED`, `makeSchema`); tested on SQLite | `deploy/cloudflare/src/players.ts`, `tools/scripts/players.test.ts` |
| Orders from the Worker to the game server (who is online, put out, let in), signed with `JOIN_KEY` | `packages/protocol/src/jointoken.ts` (`signOrder`); `server/src/token.velt` (`checkOrder`), `server.velt` (`order`), `world.velt` (`drop`, `free`); `server/tests/orders.test.velt` |
| How the game server is doing (`/api/admin/server`): its minutes and what it can read of its container; a day of them, its starts, letting an empty server sleep; the rule for good or strained (all tested) | `server/src/stats.velt`, `machine.velt`, `wire.velt`, `feeds.velt`; `packages/protocol/src/serverKeep.ts`, `serverStats.ts` |
| Load tests ("Belastningstest", admins only): the test players, their groups and the leader, with all I/O passed in (pure, tested); the Durable Objects they run in on elmhood.com; the page | `packages/load/src/`; `deploy/cloudflare/src/loadTest.ts`; `apps/client/src/admin/Load.tsx` |
| Where a late snapshot lost its time, step by step, and the bottleneck a report names (pure, tested); what the server measures of it, only while test players are in town; a thread's processor time (C's, a native package of our own) | `packages/load/src/steps.ts`, `packages/protocol/src/loadSteps.ts`; `server/src/steps.velt`; `server/clock/` |
| The same against this checkout's server: `JOIN_KEY=dev pnpm run server`, then `JOIN_KEY=dev pnpm load --players 10 --minutes 1 --where torget` | `tools/scripts/load.ts`; the town it walks in: `loadtown.ts` |
| The same against a server in a Linux container with Cloudflare's limits (Docker; `--size lite`, `basic`, or `--cores 0.125 --memory 512`): what the live one carries | `tools/scripts/loadbox.ts` |
| The page, elmhood.com/admin/: its pages, their addresses and who has them (`pages.ts`, pure, tested), the menu (`Menu.tsx`: a side menu, a rail of icons, a phone's drawer), light and dark (`theme.ts`; every colour a variable in `admin.css`), the overview, the player table and panel | `apps/client/admin/index.html`, `apps/client/src/admin/` |
| Its page "Anmälningar": players' reports, the newest first (`GET /api/admin/reports`, section 20) | `Reports.tsx` there; `packages/protocol/src/report.ts` |
| Its pages under "Servern"; one asking for the server for them all (`serverFeed.ts`); a small curve over time with a limit, a readout and gaps, for any page (pure part tested) | `Server.tsx`, `serverText.ts` there; `apps/client/src/chart/` (`Curve.tsx`, `curve.ts`) |
| The first admin, and the owner | `deploy/cloudflare/set-admin.sh <email> [--owner \| --remove]` |
| The page in real browsers | `node tools/scripts/admin-check.ts` |

- A player's `role` is `''`, `moderator` or `admin`. On the page an admin gives and takes both roles. **The owner** (`players.owner`, only by `set-admin.sh --owner`) is an admin nobody acts on. Nobody acts on themselves, and a moderator acts on no staff. Every rule is the server's: the page only hides buttons.
- **Staff show their passkey.** `/api/admin` needs a session opened with one (`sessions.via`), at most 12 hours ago, and banning for good and roles one at most 15 minutes ago. A mailed code or Google lets a moderator into the game, not the page: whoever gets into their mailbox can't ban anyone, nor change how that account signs in.
- Putting someone out is a ban of ten minutes: the game server drops them and the Worker gives no token. Moderators ban for at most 7 days. The reason is shown to the player.
- A new source the server fetches from tells how it went with `feedSaid(name, ok, now)` (never the error's text: it may hold a key). A new number goes last in `rowOf` and `sampleOf`.
- A join token lives 5 minutes, so the game server itself holds a banned pid out for as long. **Never route `/orders` from outside** (`gamepaths.test.ts`).
- **A load test never runs against elmhood.com but from the page** (it costs the server what as many players would), and always stops by itself. Its limits and guesses: `docs/design/load-test.md`.
- Staff never see email addresses or chats. What they do is in `staff_log` for a year.
- The page is a Vite entry of its own, without the game's modules (as `/foto/`).
- Dev: with `JOIN_KEY` set, make an account and a passkey in the game, then set your player's `"role": "admin"` in `apps/client/node_modules/.elmhood-players.json`.

## 36. Games at a board (core area `games`)

Design: `docs/design/games.md`. Built so far: the shared part (boards, lobbies, the map), disc golf (the bag, throwing, the flight, the basket, turns, strokes, the score card; its courses come with their tiles: `games.json` and `discgolf.ts`), bangolf (kind `minigolf`, section 40), the team games on a court, innebandy and fotboll (section 45), and badminton (section 46).

| What | Where |
|---|---|
| A tile's boards: where a game starts (id, kind, name, x, z), plain data | `town/tiles/<id>/games.json` (`{ "boards": [...] }`); types, limits and the check in `packages/protocol/src/games.ts` |
| The server reads every tile's `games.json` at start (from `--town`; the deploy copies them); lobbies at a board: open or join, start, leave, the host's place passing on (tested) | `server/src/boardgames.velt`, `World.game` in `world.velt`; tests in `server/tests/boardgames.test.velt` |
| What a game the server keeps turn by turn is while it is played (disc golf, bangolf, pool, shuffleboard, boule): one `Round`, through which people are seated, held, let go and the game ended; a new one is a class and a line in `start` | `server/src/round.velt` |
| Who sits at such a game (pool, shuffleboard, bowling, boule, basket): the computer's seat and name, a list of seats (`Chair`, which a game's own `Seat` extends), a seat held while its player is away, a player back on a new connection, seats in a save (tested) | `server/src/seats.velt`; tests in `server/tests/seats.test.velt` |
| Such a game's state on the page (its card, what it sends, the note, the server's no): made by `gameStore`, a plain function on `signal` (tested). `@sigx/store` was tried for it and not taken: every read took 2.6 times as long, and a store read outside components (`net.ts`, the frame loop) is another one than the components' unless the app provides it | `apps/client/src/games/gameStore.ts` |
| The client finds the boards by path; the prompt by a board (J), the banner, the countdown, the game's frame | `apps/client/src/games/boards.ts`, `Lekar.tsx` |
| Each game's own lobby: full screen in the game's own art and colours, what you play on, the sessions of that game now (seats, host, hole), a game of your own now, a lobby of your own, quick match, the waiting room with friends to invite; a game declares a `GameLobbyDef` and registers it (pure parts tested) | `apps/client/src/games/GameLobby.tsx`, `lobbyScreen.ts`, `gamelobby.css`; disc golf's in `apps/client/src/discgolf/lobby.tsx`, kurragömma's in `games/hideLobby.tsx` |
| Getting in from a games view: the jump, a moment standing, the message (pure, tested) and carrying it out; the gamepad in a games view | `apps/client/src/games/hub.ts`, `flow.ts`, `pad.ts` |
| Alla spel (L, the menu's Spel, the gamepad's Start): a tile per game that opens its lobby; under "Fler ställen att spela" the places without a lobby (the arcade, the lit track) with "Ta mig dit"; what after a game | `apps/client/src/games/Hub.tsx`, `hub.css` |
| Every game's lobby, kurragömma's too: seats with each player's figure, ready marks, the host's Start, the countdown; what differs per game is a `LobbySpec` (pure, tested); the small figure | `apps/client/src/games/Lobby.tsx`, `lobbyRules.ts`, `figure.tsx` |
| "Bjud in" on a lobby's first free place, for any game: one hook, `inviteFriend.fn(game)`, which the friends lane sets (disabled until then) | `apps/client/src/games/invite.ts` |
| **Topplistor**, a page of Alla spel: every shared top list, this week's and 90 days', me and my friends marked (its rows pure, tested) | `apps/client/src/games/TopLists.tsx`, `topLists.ts` (`LISTS`); the lists themselves `packages/protocol/src/scores.ts` |
| Every place a game is played, in one list: the boards, the bangolf courses' doors, the arcades' doors (`ARCADE_DOORS`, checked against their tiles by `spots.test.ts`) and the lit tracks' starts | `apps/client/src/games/spots.ts` (`GAME_SPOTS`) |
| The entrance at each: a lit pole with the game's sign turned to the camera, a ring on the ground, the game's icon floating high up and seen from 650 m; no colliders | `apps/client/src/games/Entrances.tsx` |
| Boards on the town map: a mark at each, "Ta mig dit" beside it | `apps/client/src/map/pois.ts`, `Map.tsx` |
| Disc golf: the discs, a course's holes (in its board), the messages, the card, the limits (pure, Velt compiles it) | `packages/protocol/src/discgolf.ts` |
| A round on the server: turns, strokes, lies, penalties, what a landing must hold, the winners (tested) | `server/src/discgolf.velt`; tests in `server/tests/discgolf.test.velt` |
| A course in the world: every tee with its sign, every basket, the map board, the lamps and the glow at night, drawn and solid a tile at a time; the trees kept off its fairways (`world/tileIndex.ts`). The holes are its board's (`games.json`); its look is its tile's `discgolf.ts` (pure, tested on the real ground) | `apps/client/src/discgolf/course/` (`courses.ts`, `ground.ts`, `boards.ts`, `night.ts`, `around.ts`, `Courses.tsx`) |
| Painted boards on one canvas and mesh, lit at night or not | `apps/client/src/world/drawnBoards.ts` |
| The flight: lift, drag, turn and fade, hits, branches, skips, rolls, skidding, slopes, water (pure, tested) | `apps/client/src/discgolf/flight.ts` |
| The basket's chains, and a disc among them (pure, tested) | `apps/client/src/discgolf/chains.ts` |
| Drawing the baskets near and far, walking into one; their shapes and the band's print | `apps/client/src/discgolf/Baskets.tsx`, `basketModel.ts` |
| What the flight meets besides the colliders: the trees' crowns and open water, from the loaded tiles (pure parts tested) | `apps/client/src/discgolf/around.ts` |
| Throwing (keys, mouse, gamepad, the disc on the screen), flying it against the world, the discs on the course | `apps/client/src/discgolf/throw.ts`, `DiscGolf.tsx`; the card on the client in `store.ts` |
| The round's HUD: the top row, the players, the wind, the disc you pull, the bag, the cards after a throw and a hole; the score card in the Lekar panel | `apps/client/src/discgolf/GolfHud.tsx`, `discgolf.css` |
| What the HUD says: the pull as power and angle, whose turn, results in words, where a sign stands (pure, tested); the toasts and cards | `apps/client/src/discgolf/rules.ts`; `news.ts` |
| The basket I play at glowing through the trees; the way to the next tee or my disc: a ring, arrows on the grass, a sign | `apps/client/src/discgolf/guide.ts` |
| The sounds of a round, made once with ElevenLabs (`clips/`), on the soundscape's bus | `apps/client/src/discgolf/sounds.ts` |
| A beam of light up from every disc lying on the course, in its player's colour with their name over it; the trail behind a disc in the air | `apps/client/src/discgolf/beams.ts` |

- A board belongs to its tile: adding one never touches a shared list. The server refuses a board whose kind isn't a game at a board (`boardProblem`).
- Within 8 m of a board (`BOARD_NEAR`; the server allows 14 m) its lobby opens in the Lekar panel by itself (and closes when you walk off without joining), with Spela / Gå med (J, or a tap). A full game (4 for disc golf) leaves the next player waiting in a second one. The others say they are ready (`game {action: 'ready'}`, again to take it back; `GameInfo.ready`, kurragömma's too); the first one there (the host) starts it whenever they like, and it counts down 3 s (phase `counting`, `BOARD_COUNT_MS`) before it is played. No jumps from the countdown on. A waiting player who walks 40 m from the board leaves the lobby, and the host's place passes to the next player. An unstarted lobby goes after 10 minutes.
- **Every game has a "Lämna" on screen** while it is played, in words, on desktop and on touch (`pressLeave` in `games/Leave.tsx`, rules in `leaveRules.ts`, tested): alone or against the computer it ends the game at once, with other people in it it asks once ("Lämna partiet?"), in the middle of the screen. A finished frame at a table has "Ny frame" / "Nytt parti" (with whoever began one there meanwhile) and "Lämna". Whoever plays at a table and stays farther than 40 m from it for 30 s (`BOARD_LEAVE`, `BOARD_GONE_MS`) has left it, and the score line says so before.
- Games at a board come with the snapshot's games (`GameInfo` with `kind` and `board`; kurragömma's have `board` ''). Kurragömma's own rules (hidden from the map and the chats, the glow, J to join a glowing host) are only kurragömma's (`isHide`, `playing()` in `games/state.ts`). While any game is played (`busy()`), there is no flying, no jumping and no bicycle; the server refuses jumps too.
- **A disc golf course** is a board with `holes`: for each `n`, `par`, `length` (the sign's metres), `tee`, `basket` and the bends of a dogleg (`via`), all `{x, z}` world metres. The server refuses a course whose holes don't check (`holesProblem`).
- **A new course is two plain files in a tile**: its board with `holes` in `games.json`, and in `town/tiles/<id>/discgolf.ts` `courses` (the board's id, the title, the two lines on the hole signs, where the map board stands and what it shows, notes for the signs) and `lit` (the OSM ways with lamps). Nothing of a course is drawn by a tile, so what is changed in `discgolf/course/` holds for all of them. `courses.test.ts` checks every course: as long as its signs say, no tee or basket on a path, in a house, in water or by a trunk, tees flat enough to stand on.
- **Turns and strokes are the server's** (`GolfRound`): on the tee the order of the last hole's scores (the joining order on hole 1), then whoever lies farthest from the basket. A throw must start within 4 m of the thrower's lie (you walk to your disc: no jumps while you play) and no faster than its disc goes. The thrower's client reports where it came to rest; the server takes it only within 150 m of the throw, and "in the basket" only within 0.5 m of the pole. A disc more than 60 m off the hole's line of play, or given up (no rest in 15 s, no report in 20 s), costs a penalty stroke and is played again from the lie. A hole ends for a player at 8 strokes. The round ends after the last hole, and its winners (lowest total) are celebrated; nothing is saved.
- **The HUD shows one thing at a time** (`golfMode()` in `store.ts`: `aim`, `pull`, `fly`, `walk`; the body gets `dg-round`, `dg-busy` and `dg-<mode>`, and `discgolf.css` hides by them). In a round the town's corner, toolbar and voice chip go and only the menu button stays (with Protokoll, Karta and Lämna rundan first in the menu; the performance overlay has no place then). Top row: the hole (a tap opens the score card), whose turn it is or the way to go. Under it each player's dot and score, the one throwing on yellow, and the wind. **At my lie** the disc lies on the screen with the bag and the hand beside it, and the walking buttons and the joystick are gone (every drag looks around). While a disc of mine flies there is only how far it has come; then a card says where it lies, and one with everyone's result ends the hole (it closes by its button, by itself, or when you walk). A new piece goes into one of those modes, never on top of them.
- **Finding the way** (`guide.ts`): the basket of the hole glows through the trees with a ring round its foot and, while I aim, a sign with the distance (under it on a drive, over it on a putt). When I throw from somewhere else, the tee or my own disc has a ring, arrows run to it over the grass, and its sign stands at the screen's edge with an arrow while it is out of sight.
- A player's colour is their seat's in the round (`colourFor`), the same on every page whatever order the card is in.
- **Sounds** are each client's own, from the events the flight sets on its disc (`Disc.event`): the throw, the disc in the air, a trunk, branches, the ground, water, the chains, the basket; my turn and the end of a hole. Others' throws are heard from where they are.
- Every disc lying on the course has a beam up to the sky in its player's colour with their name (not over yours: it has the sign), drawn over everything, so you see the others'; it fades out near the camera; a disc in the air leaves a soft trail. A lying disc costs three draws. At night (the lamps' night value, `lampMap.w`) every disc glows in its colour like an LED glow disc, with a halo of a steady size on screen, and the trail is wider and added light. While my disc flies, the camera turns to it and eases back after it lands (`discgolf/follow.ts`, called after the player's camera is placed).
- **Without waiting** (the games hub, `docs/design/games.md`): `game {action: 'play', board}` starts a game of your own at once (no lobby, the 3 s countdown, alone if nobody comes), near the board or the first hole's tee. `game {action: 'join', game}` joins a board's game by id: a lobby with a seat near its board, or a disc golf round being played within 40 m (`JOIN_NEAR`) of its board, a tee or one of its players: on the hole if nobody has thrown on it, else from the next (until then the card goes to you without you on it), never once the last hole has begun. Holes before count as `MISSED` (−1, "–" on the card); the winner is the lowest score against par over the holes each one finished (more holes breaks a tie). `GameInfo` says each game's `hole` and `seats`, and `bestGroup` (`packages/protocol/src/hub.ts`, tested) is quick match: the fullest waiting lobby with a seat, else the smallest round that takes one more. Limits: one open, play, create or join that makes or enters a game every 3 s per player (`GAME_ACT_MS`), at most 6 waiting lobbies at a board and 60 games in the town, and a round nobody throws in for 5 minutes ends (`GOLF_IDLE_MS`).
- **A top list only for what the server decides.** Bowling's series (one with a ball bowled with the bumpers up on a list of its own) and basket's Poängjakt: the server runs the roll and the shot, so the score is its own. The class puts it in `made`, `World.hearResults` says whose it is, and it rides with the rounds the Durable Object asks for every 20 s (`results` in `GamesSave`, told for 2 minutes; `takeResults` puts it in the lists the arcade's scores are in, section 42). Disc golf and bangolf have none: there the player's page says where the disc and the ball ended. A new list: an id in `games.ts` (`LIST_…`), its most in `SERVER_LISTS`, a line in `LISTS`; never a score a page sends.
- **Each game has its own lobby** (`games/GameLobby.tsx`): walking up to a game's board shows its prompt (Spela, J, a tap), which opens that game's lobby full screen, in its own art and colours. On one side what you play on (disc golf: the course on a little map, north up, with the wind blowing there now, the course's facts and each hole's length; kurragömma: the rules), on the other the ways in and the sessions of that game going on now: whose it is, the players' figures, where it is ("Hål 4 av 9", "Väntar på spelare"), the seats left and Gå med / Hoppa in. Disc golf: Spela ensam nu (`play`: you jump to the first tee and your round starts), Ny runda (`host`: a lobby of your own at the board), Hoppa in (the best open session there, `bestGroup`, else a round of your own). Kurragömma: Ny lek här (`create` where you stand), Gå med i en lek. Once you are in a lobby of that game, the screen is its waiting room: the seats with ready marks, Start, and "Bjud in vänner", the friends online to invite one tap each (the friends lane sets `inviteFriend.here` and `.send`). The game takes over when it starts. A press that needs you somewhere jumps you there first (the map's jump: one a second, none during a game), the message goes 0.7 s after landing, and a press gives up after 20 s. The player stands still while it is open; Esc, B or ✕ close it, the d-pad and A move and press on a gamepad.
- **A new game's lobby**: a `GameLobbyDef` (`lobbyScreen.ts`: title, tagline, colours, its `Art` and `Info`, the waiting room's `LobbySpec`, the buttons' words) passed to `registerLobby` in a file of its own, imported once by `App.tsx`. The title and tagline lie over the art's top left: the art writes no words across its top, and its figures carry `gl-folk-l` (standing at the left) or `gl-folk-r` (at the right), so the low header of a phone held sideways moves them out from under the title and ✕ (the browser check's `lobby` step looks). The sessions, the ways in, the waiting room, invites, keys and the gamepad come with it.
- **Alla spel** (`games/Hub.tsx`; L, the menu's Spel, the gamepad's Start) lists every game as a tile in its own art with how many play it; a tile opens that game's lobby, from anywhere in town. After a game zone E offers "Till lobbyn" (that game's) or "Stanna här" (kept in `elmhood:after-game`): with the lobby chosen it opens 6 s after a round ends, and after Lämna. Whoever joined a round being played sees "Du är med från nästa hål" until then. The Lekar panel shows the lobby you are in only while its screen is closed.
- **A reload or a lost connection doesn't lose the game** (`SEAT_HOLD_MS` in `games.ts`, `World.leave(id, hold)` in `world.velt`; tests in `server/tests/resume.test.velt`): a player who drops out of any game (a lobby, a round, kurragömma) keeps their seat for 2 minutes, keyed by their pid (by the name in dev mode). Meanwhile a round goes on without them: their turn is skipped (`GolfRound.setAway`), and with only those away left on a hole it waits; coming back never takes the turn from somebody here who is about to throw. A host who is away passes a lobby on to somebody here. In kurragömma the seeker is never held (their round ends at once, the hiders win); a hider who is away can't be found, and after `AWAY_GRACE` (20 s, `hideseek.velt`) no longer keeps the round going. The same player connecting again within the hold gets the seat on the new connection (`rekey`): the same game, hole, strokes and lie; the page jumps them back to their disc (the one jump a round allows: `atLie`) and says "Du är tillbaka i rundan · hål n". The others see "borta" on the bar and the card, and "Kommer tillbaka…" in a lobby (`GameInfo.away`). A seat nobody comes back to is given up (they leave the game as before); a moderator's drop gives it up at once. The browser check's `resume` step reloads a page mid-round, after checking that the round's HUD fits.
- **Nor does a restart of the game server** (a deploy, a new key; `docs/design/games.md`, "Rounds that outlive the server"): the Worker's Durable Object asks the server for its rounds and matches every 20 s while anybody plays and just before a deploy stops it (the `games` order, `World.save`), keeps the last answer, and hands it to the new server before any connection reaches it (`restore`, signed with the join key; `packages/protocol/src/gameSave.ts`, tested). That it is owed this is kept in storage until it is done (`handOver.ts`), so a server slow to start gets it too; `tools/scripts/gameServer.test.ts` runs the Worker's own object for it with a made-up container. Every player's seat is then held as after a reload, so their pages, reconnecting by themselves, are back on the same hole with the same strokes; a disc in the air is thrown again. Bangolf, pool, shuffleboard and boule (section 62) do the same through `Round`'s `save` and each class's `restored`: what rolls or slides is taken back and played again, the clock starts anew, and a state that isn't right costs that one game. On the page `apps/client/src/games/cards.ts` takes the new server's first card whatever its number. Tests in `server/tests/restore.test.velt` and `savegames.test.velt`; the browser check's `restart` step restarts the server mid-round, with somebody at a pool table. Kurragömma and lobbies still end.
- The card (`golf {card}`) goes only to the round's players, when it changes, not with every snapshot. The throw in the air is on it, so the others fly the same disc with the same `flight.ts` from the server time it left the hand.
- **The flight** is the thrower's: `flight.ts` at the physics' 60 Hz, Rapier ray casts against the fixed world (the players' capsules left out: `GROUND_QUERY_GROUPS`), a trunk or a wall knocks it down. Lift, drag, turn and fade come from the disc's flight numbers (speed, glide, turn, fade: `discSpec` in `packages/protocol/src/discgolf.ts`) and its speed through the air, so a headwind turns it more and a tailwind fades it sooner; thrown slower than its own best speed (13 + speed m/s) a disc turns less and fades sooner. A forehand rolls the other way, a putt flies straight. Full power, flat, calm: the putter about 55 m, the midrange 70, the fairway driver 80, the understable driver 100, the overstable one 88 with a hard hook left.
- **The basket** is a DiscGolfPark Pro Target (measured: `BASKET` in `packages/town-kit/src/disc-baskets.ts`), its 28 chains simulated link by link at 8 steps a tick (14 for a fast disc): within 0.5 m of the pole the disc is a stiff plate among chains, pole, band, rim and tray (phase `chains`), and it is in when it lies still in the tray or held by the chains (on top of the band it isn't). No chance and no other state in it, and the chains hang still at every throw, so every client sees the same catch. They are simulated only while they swing, and drawn link by link within 20 m (13 m on touch). A tile puts up its baskets with `discBaskets.add([{x, y, z, yaw}])` (`yaw`: where the band's text faces) and gives them their collider; `Baskets.tsx` draws them.
- **Ground and trees** (`flight.ts`, `around.ts`): a disc that comes down flatter than 15° and faster than 12 m/s skips (a low hop); one banked more than 35° and faster than 5 m/s rolls away on its edge, curling to its low side and leaning over 0.6 rad/s until it falls flat at 80°; otherwise it skids. On a slope it runs on downhill. Each crown (`placeTrees`' trees; a spruce a cone from 1.7 m up, the others an ellipsoid) stops it by a hash of the place, per 0.5 m flown inside: a spruce or a pine 0.35, a broad-leaved tree 0.25 in full leaf down to 0.1 bare by the season on the town's date; a branch keeps 35 % of its speed, turns it up to 40° and it falls. So every client sees the same. Gardens' own trees (`withGardens`) have no crowns here. In the tiles' water it is gone where it went in: `landed {water}` costs a stroke and the next is played from there.
- **The wind** is the hole's, the same for everyone: the town's (`environment.wind`), which the first client reports (`golf {action: 'wind'}`, every 2 s until the card has it, the countdown too); the server varies it a little per hole and multiplies it by the course's shelter (`wind` in its `games.json`, `WIND_SHELTER` 0.6 by default; 0: no wind), or picks a breeze of its own after `WIND_WAIT_MS`. Nobody throws before it is on the card. The HUD shows it, an arrow turned to your view and m/s.
- Throwing: Space or the mouse button holds the meter; it runs to 110 % (85..100 % green; past 100 % the angle and the direction go off by up to 6° and 3°, by the thrower's chance), slower for a putt. Z and X step the release angle 5° (hyzer, anhyzer; at most 45°), A and D while the meter runs; 1–6 pick the disc (picked by distance at each new lie, the angle back to flat), F backhand or forehand; within 12 m of the basket it is a putt (at most 12 m/s). The arm throws at most 24 m/s backhand, 21.6 forehand. Gamepad: the right trigger is the meter, the d-pad steps the angle (left, right) and the disc (up, down), RB backhand / forehand, the left stick angles while the meter runs. On a touch screen pull the disc back and let go, like a slingshot: the length is the power, sideways the angle, and the disc starts the other way from the pull (right: hyzer, curving left); let go near where you took it and nothing is thrown. The mouse can pull it too. The camera's pitch lifts the throw. At your lie Space throws instead of jumping, and you stand still while the meter runs.
- **Before the throw** (`discgolf/preview.ts`, pure parts tested): dots on the course show the first 60 % of the flight for the disc, style, angle and power in hand (the meter's, else 92 %), without the wind or the trees; the bag (on a desktop the corner too) draws the disc's line from above thrown hyzer, flat and anhyzer, with the basket's distance across it, and prints its numbers. One draw call, worked out 10 times a second while it is your throw.
- Dev: a board is only a `games.json` in a tile (never committed from a core branch: the tile lane adds it). `?probe=1` adds `__elmhood.golf()` (the card, the bag, the meter, my disc in the air, the HUD's mode, the way, the card shown).

## 37. Vattentornet: the lift, the parachute and the wings (core area `glide`)

| What | Where |
|---|---|
| The door at the foot, the roof, the cabin and the rack on it, what X offers where (pure, tested; the tower's sizes are tile `+2_-1`'s `landmark.ts`, which the test checks against) | `apps/client/src/glide/site.ts` |
| How a parachute and wings fly (pure, tested) | `apps/client/src/glide/flight.ts` |
| The lift's ride: the doors' fades and the camera up the outside of the shaft (pure, tested) | `apps/client/src/glide/lift.ts` |
| The local player in the lift and in the air: the body against the town's colliders, taking off and landing (tested in a Rapier world with the tower's own collider) | `apps/client/src/glide/pilot.ts`, run by `player/Player.tsx` |
| The canopy, the wings and the pack, on any figure, ours and the others' | `apps/client/src/glide/gear.ts`, used by `net/RemotePlayers.tsx` |
| The cabin, the rack and the windsock on the roof, and what is solid of them | `apps/client/src/glide/Site.tsx` |
| The prompt (zone E), the line under the banner, the lift's dark; the wind in your ears | `apps/client/src/glide/GlideHud.tsx`, `ui.ts`, `sound.ts` |

- At the door of Vattentornet "Ta hissen upp" shows (X, the gamepad's RB, a tap): the doors shut, the lift rides up the outside of the shaft (X skips it) and lets you out on the roof before the rack. There X takes a parachute, then swaps it for the wings, then hangs them back. "Ta hissen ner" at the cabin's door goes down again, the gear left on the roof.
- With gear on, run and jump off the edge: once falling with nothing within 4 m below, the parachute opens after half a second (Space at once) or the wings spread. Parachute: W the front risers (faster, steeper), S the brakes (slow, for landing on a spot). Wings: W dives, S pulls up, too slow and the nose drops. A/D turn while held, the mouse or a drag aims where to turn. Fly mode, a jump to an address and a game (kurragömma, a game at a board) end it.
- Down on the feet (or into a wall), the gear is spent: go up again for more. Nothing is kept on the server: the others see `anim` `chute` or `wings` in the state, and draw the gear from it. Positions aren't saved on the roof or in the air, so a reload starts at the door.
- Both fly far better than the real things would from 50 m (about 9 m forward for every metre down), so they reach the town: tune it in `CHUTE` and `WINGS`.
- `?probe=1` adds `__elmhood.glide()`.

## 38. Friends (core area `friends`)

Design and stages: `docs/design/friends.md`. Built so far: stage 1, friends between accounts, the list with Gå till and Gå med, invitations to a game, blocking; stage 2, group calls; stage 3, groups with their kept chat.

| What | Where |
|---|---|
| The rules: asking, answering, removing, blocking, the limits, the list as its player sees it, the signed pass (pure but for its store, tested) | `packages/protocol/src/friends.ts` |
| Its store: D1 tables of its own, made on first use; the daily cron forgets old requests and the rows of players who are gone (tested on SQLite against the memory store) | `deploy/cloudflare/src/friends.ts`, `tools/scripts/friends-d1.test.ts`; in dev a file (`friendsFile` in `devAccounts`, `apps/client/vite.config.ts`) |
| The pass and the notices on the game server: whom a connection may invite, notices to a player anywhere in town, their rate | `server/src/friends.velt`, `token.velt` (`checkFriendsPass`), `world.velt` (`setFriends`, `notice`), `server.velt`; tests in `server/tests/friends.test.velt` |
| The list: online first, where and what they do, whom to ask (pure, tested) | `apps/client/src/friends/rules.ts` |
| The store on the page, the panel ("Vänner" in the menu), the invitation prompt (zone E) | `apps/client/src/friends/` (`store.ts`, `Friends.tsx`, `friends.css`) |
| "Bo är inne nu" for the friends one has chosen: who has just come, from one roster to the next (pure, tested); when to look, the choice kept on the device, the line (zone B) | `apps/client/src/friends/arrivals.ts`; `watch.ts` (tested), `FriendNotice.tsx` |
| Group calls: the numbers and messages; who is in which call and who is being rung (tested); signaling between members across town | `packages/protocol/src/calls.ts`; `server/src/calls.velt`, `world.velt` (`call`, `callTick`, `routeSignal`); tests in `server/tests/calls.test.velt` |
| The call on the page: our call, the ring; whom the voice mesh talks to in one; the call in the voice chip | `apps/client/src/friends/calls.ts`; `voice/select.ts` (`callPeers`), `mesh.ts`, `Voice.tsx`, `VoicePanel.tsx` |
| Groups and their kept chat: the rules, the limits, `/api/groups` (pure but for its store, tested); D1 tables beside the friends' (tested on SQLite) | `packages/protocol/src/groups.ts`; `deploy/cloudflare/src/friends.ts` (`d1GroupStore`, `forgetGroups`), `tools/scripts/friends-d1.test.ts` |
| A group's new line told to its members online (`notice group`), rings between members | `server/src/friends.velt` (`FriendBook.group`, `reach`), `world.velt` (`groupNotice`); tests in `server/tests/friends.test.velt` |
| Groups on the page: the list and what is unread (kept on the device), making one, a group's chat, Ring gruppen | `apps/client/src/friends/groups.ts`, `Groups.tsx` |

- **Accounts only.** A guest has no lasting identity: the panel offers to make an account. Players are their public ids (`pid`); nobody ever sees another's address or anything private.
- **Asking.** "Bli vänner" on a player in town (the panel lists them nearest first, with a search). The other one sees the request in the panel and as a count on the menu's tile, at once if online (a notice), else the next time they come; "Ja" makes you friends, "Nej" keeps the same request away for a day. Asking someone who asked you is a yes. Either one can remove the other.
- **Limits** (`friends.ts`): 200 friends each, 20 requests sent an hour, 50 waiting at one player, a request forgotten after 30 days.
- **Blocking** ends the friendship and every request both ways; a blocked player can't ask you, invite you or ring you, and you don't hear them (section 20, "Mute, block, report": the game server refuses rings and invites across a block, whatever the pass says). Only you see whom you blocked. Blocked and muted players are listed at the bottom of the panel, and every player's ⋯ has Tysta, Blockera and Anmäl.
- **The pass.** The game server never asks D1. After every change the Worker signs the player's friends (`signFriendsPass`, with `JOIN_KEY` and `friends:` before the body, 10 minutes to hand it over) and the page hands it over (`friends {pass}`); the server keeps it for the connection. An invitation goes only to a friend the pass names. A `notice list` (a request, a yes, a removal) goes to any account and only makes the other page ask the Worker again, so a forged one shows nothing. Notices: 6 at once, then one every 5 s.
- **Gå till** jumps beside a friend (the map's jump), not into a game being played (Gå med instead, when it has room) and not during your own. **Gå med** joins their lobby, or their disc golf round from its next hole, through the games hub (`joinGroup`). The lobby's "+ Bjud in" (`games/invite.ts`) opens the panel to pick friends in town; the friend gets "Ann bjuder in dig till discgolf · Gå med · Nej tack" for a minute.
- **Säg till när hen kommer** (a friend's ⋯, off until chosen; `elmhood:friend-notice:<own pid>`): a line for 9 s when that friend comes into town. No sound, no push, nothing sent, and the friend isn't told. The page looks at the roster only when the server says that how many are online has changed (`online`), until everybody counted is on it (20 s at most); with nobody chosen, never. Who is here already when one comes in, or is back within 5 minutes (a reload, a deploy), isn't told of, nor a muted friend; during a game it waits until after. The choice goes with the friendship.
- Whatever needs the roster asks with `wantRoster('<who>', on)` (`map/store.ts`): the server sends it while anybody on the page does.
- While the panel is open it asks for the roster (as the map and the games hub do): where friends are. A friend in a kurragömma round isn't on it.
- **Group calls.** "Ring" on a friend in town rings them into your call (a new one if you have none; "Lägg till" while you are in one); they get "Ann ringer dig · Svara · Nej tack" (zone E) for 30 s. A call is voice between its members only, wherever they are: the same peer-to-peer mesh as the voice of those standing near (section 12), with the relay when no direct path is found, every member as loud as someone 2 m away (`CALL_GAIN`), from where they stand if near, else just ahead. While you are in one you don't hear those standing near you. It lasts while two are in it; answering another call leaves the one you were in. The call shows in the voice chip (zone F; on a touch screen under the banners) with "Lägg på".
- **At most 6 in a call** (`CALL_MOST`, rings counted): every member sends its voice to every other, so with 6 a phone keeps 5 connections and sends about 160 kbit/s; at 8 older phones crackle. A ring goes only to a friend the pass names, so a blocked player can't call; rings share the notices' rate. The server keeps who is in which call while it lasts, nothing after, and lets the members' signaling through across town (`Calls.together`).
- **Groups.** "Ny grupp" in the panel: a name (the names' rules and private list) and friends to have in it, at most 12 (`GROUP_MOST`); a player is in at most 20. Any member adds their own friends; the one who made it removes members and renames it (★ in the list), anyone leaves, the next one in takes over when its maker leaves, and the last one out ends it. Members needn't be each other's friends.
- **The kept chat.** A group's lines reach its members wherever they are and wait for those away: the last 200 lines (`GROUP_LINES`), none older than 30 days (`GROUP_KEEP_S`, the daily cron). A line is the town chat's (`cleanChat`, 200 characters), the private word list refuses it (the Worker has `NAME_BLOCKLIST` too), and a player writes at most 5 lines in 5 s and 40 a minute (counted in D1). Lines of a player you block are left out of what you get. Nobody else reads them, moderators neither (`docs/design/admin.md`); a ban stops writing as it stops everything. The unread count ("n nya" on the menu's tile) is this device's (`elmhood:group-seen`).
- **Live.** After a line the page sends `notice {kind: 'group', game: <group>}`; the server passes it to the members online that the writer's pass names (the pass carries `groups`), as fast as chat lines, and they ask `/api/groups` for what is new. "Ring gruppen" rings the members in town (up to `CALL_MOST`); the pass lets members ring each other, friends or not.
- **Whatever new thing is kept about players goes into `privacy.ts`**: friends, requests and blocks are there, groups and their kept lines, and that calls keep nothing.

## 39. Lifts (core area `lifts`)

| What | Where |
|---|---|
| What a tile says about a lift: where the car stands, its size, its doorway, its stops (floor height, which side the doors open, a name) | `town/tiles/<id>/lifts.ts` exporting `lifts(tile)`; types in `apps/client/src/lift/types.ts` |
| Where a point is: in the car, in a doorway, in front of a landing door (pure, tested) | `apps/client/src/lift/geom.ts` |
| What the lift does: called, doors, boarding, riding, following another player (pure, tested) | `apps/client/src/lift/machine.ts` |
| Its colliders (`physics/movingBoxes.ts`): the car's floor a carrier, its walls and roof, blockers in the shut doorways, the landings' sills (tested with the real player body in a Rapier world) | `apps/client/src/lift/bodies.ts`, `bodies.test.ts` |
| The car and the doors (steel or glass sides, rubber floor, lit ceiling, handrails, buttons, two-speed centre-opening doors, the landings' frames and sills); running it each tick; the arrival chime | `apps/client/src/lift/model.ts`, `Lifts.tsx`, `chime.ts` |

- **The tile draws the shaft, the layer draws what moves.** A lift's frame: `front` (the way a door with `side: 1` opens), `right` = (front.z, −front.x), from the middle of the car's floor. The car is `width` × `depth` inside, `height` high, with walls 5 cm thick (`WALL`). The landing doors stand in the plane `depth / 2 + SHAFT_GAP` (0.15 m) from the car's middle on each stop's side: that is the shaft wall's inner face. The tile leaves a doorway `doorWidth` × `doorHeight`, centred, in that wall at each stop (in its drawing and its collider), with its landing's floor reaching the plane at the stop's `y`, and draws no car, doors, door frames or sills: the layer draws the doors and their frame from the plane out to +0.1 m, and puts a solid sill under each doorway. Inside the shaft (`width` + 2 × SHAFT_GAP by `depth` + 2 × SHAFT_GAP) the tile puts nothing, from the bottom stop's floor to 0.5 m above the top stop's `y + height`.
- **Behaviour.** The car rests at its last stop with its doors shut (at first the bottom one). Standing in front of a landing door (2.5 m, within 1.2 m of its floor) calls it; it comes at up to 1 m/s and the doors open in 1.5 s. Standing in the car 1.5 s (out of the doorway) shuts them and takes you to the other end (with more stops: the farthest one away from where you got in); staying in, it goes back after 5 s. Open doors shut 4 s after nobody is about, and never on somebody in the doorway: closing doors block only once they are half shut (`PASSABLE`), so stepping into them reaches the doorway and opens them again. In a car the view goes first-person, as in a hall.
- **Nothing is networked.** Each client runs every lift for its own player. A car another player stands in follows their feet (eased), so nobody floats up an empty shaft; when we call it, it comes from wherever it is.
- The car's colliders exist within 60 m of the player. They have no rigid body: they are moved by pose each tick (Rapier's character controller sticks now and then walking over a kinematic body's floor, never over a loose collider's). The floor is a carrier (section 13), so the player rides it.
- The lift's materials opt out of snow and puddles (`NO_WEATHER`); the ceiling light shines day and night.
- Dev: `window.__lifts` in dev builds; `__elmhood.lifts()` (`?probe=1`) gives each lift's id, its car's floor, its phase, how open its doors are, the stop, and whether it is solid.

## 40. Bangolf (core area `minigolf`)

| What | Where |
|---|---|
| A course's place: its room (a basement), the door down, the counter, where each of the 18 holes lies; plain data | `town/tiles/<id>/minigolf.ts` exporting `course(tile)`; types in `apps/client/src/minigolf/course.ts`. The room is also a hall (`halls.ts`, section 18): first-person, no rain |
| A hole made anew (#1163), two files of its own: what it is, plain data (floors at heights, rides, posts, pads, switches, what moves; in its own frame: x right, y ahead, h up, 4.6 × 7.6 m), and its look, fetched when it is played or the hall is walked into. How to make one: `docs/design/minigolf.md`; all the pieces, once each: `example.ts` | `apps/client/src/minigolf/holes/`: `hNN.ts`, `hNN.look.ts`; types in `course.ts` |
| The first course's holes, each until its number is made anew | `apps/client/src/minigolf/holes.ts`, `deco.ts` |
| What a look is made with (`Kit`): models, things posed by the clock, rides drawn from the ball's own way, bulbs, sparks, light, sound, signs, the camera's places | `apps/client/src/minigolf/look.ts`, `fx.ts` |
| A putt played back, slowly through its big moment (pure, tested) | `apps/client/src/minigolf/tempo.ts` |
| What every new hole is held to: both ways play, plain putts don't, seen from the tee, drawn is solid and solid is drawn, its cost | `apps/client/src/minigolf/holes/check.ts`, `holes.test.ts` |
| One hole by itself in `pnpm dev`, `/bangolf.html?hole=3`; its pictures; finding ways to play it | `apps/client/src/minigolf/workbench.ts`; `tools/scripts/minigolf-shots.ts`; `minigolf-try.ts` |
| The ball (pure, deterministic, tested): rolling, slopes, walls, the cup's lip, water, flight and falls between floors, rides, switches, the moving things on the clock | `apps/client/src/minigolf/sim.ts`, `sim.test.ts`, `pieces.test.ts` |
| A perfect player (tests: every hole within par + 1) | `apps/client/src/minigolf/solve.ts` |
| Drawing: lanes and signs, each theme's things, the room and the door, the moving things posed from the clock | `build.ts`, `deco.ts`, `themes.ts`, `room.ts`, `labels.ts` |
| The round on the client: the stairs, the meter, rolling my putt and playing the others' back, the card; the HUD; the sounds | `Minigolf.tsx`, `store.ts`, `MinigolfHud.tsx`, `minigolf.css`, `sound.ts` |
| The round's rules, the card and the messages, shared (pure, Velt compiles it): pars, most strokes, the limits | `packages/protocol/src/minigolf.ts` |
| A round on the server: turns, strokes, lies, water, what a report must hold, the winners (tested) | `server/src/minigolf.velt`; tests in `server/tests/minigolf.test.velt` |
| Its lobby (section 36): the art, the 18 holes | `apps/client/src/minigolf/lobby.tsx` |
| Each course on the town map (a ⛳ mark at its door, "Ta mig dit" lands before it) | `apps/client/src/minigolf/places.ts`, `map/pois.ts` (its board has no mark: the door stands for it) |
| Where each course's holes lie (in the room, apart; the doors) | `apps/client/src/minigolf/course.test.ts` |

- **Bangolfen i Haganäs**: in the cellar of Haganässkolan (tile `+4_+0`). The door is in the west wing's cellar wall, across the setts from the plaza (the rail has a gap for it). X (or a tap) at the door: a fade, and you are at the counter below; "Gå upp" by the stair door goes back out. The room is drawn under the plaza west of the school, clear of the school's own collider.
- **A round is a game at a board** (section 36, kind `minigolf`, up to 4): the course's board stands at its counter (`games.json` in its tile), and "Spela bangolf" there (X), or its tile in Alla spel, opens its lobby: Spela ensam nu, Ny runda, Hoppa in. When the round starts everybody in it is taken down the stairs. **One ball on the lanes at a time**: whoever has the turn plays the whole hole, then the next (hole 1 in joining order, then by the last hole's score). The lazy play view follows the ball. Drag to aim, set strength and press Slå. Arrows and Space or left stick and A do the same. V or Y switches to the survey view. Water costs a stroke and the ball goes back; 7 strokes and it is picked up. After the 18th everybody sees the card and the winners (lowest against par). Full solo rounds can set a device best. A restart of the server doesn't end it (section 36).
- **The server keeps turns and strokes and knows no lanes** (`MiniRound`): the hitter's client rolls the ball with `sim.ts` on the shared clock and sends `minigolf {action: 'hit'}` (where from, aim, speed, the clock), then `rest` (where it stopped, holed, water). The putt is on the card (`shot`), so the others roll the same ball from the same moment. A hit must come from the lie (0.05 m; strokes 0 is the tee, which the client knows), no faster than 6.5 m/s and on the clock within 10 s; a rest must come within 40 s and lie on the lanes' 20 m square. A late joiner plays from the next hole (those before count −1); a player away (a reload, section 36) is skipped; nobody putting for 5 minutes ends it.
- **A lie's state** (`s`, on the hit, the rest and the card): which floor the ball lies on and which switches it has set off that stay set (`stateOf` in `sim.ts`); missing is 0. A ball that lies where a hole made anew has no floor is putted from the tee (`lost`).
- **What moves** runs on the shared clock (`serverNow()`, seconds of the day), and everything the ball sets off follows from the putt alone, so everyone sees the same and the ball meets what is drawn. While a putt is played back the hole goes by the ball's own time (slow in the big moment), then catches up with the clock; a putt is hit by the hole's clock as one sees it. Never chance or a page's own time in anything that decides where the ball goes.
- **The ball is always seen**: a ride has no way to hide it. Less motion asked for: no slow parts, no flight over the hole, no camera moves, and the view from above.
- Hole 3 (Platta paket) is flat-pack boxes in blue and yellow: no shop's name, logo or downloaded models.
- Dev: `window.__minigolf` in dev builds (`mini`, `miniCard`, `quit`, `move`, `hit`, `auto` plays my turn on the hole by the solver). The board's `games.json` is the tile lane's: for a try, put one in `town/tiles/+4_+0/` (never committed from a core branch).

## 41. Wishes and news (core area `wishes`)

What players wish for on Idéväggen (section 18) can be followed until it is in the game: Planeras,
Byggs nu, Nytt. **GitHub is the state and nobody reports anything**: the work itself moves a wish.

| Where the wish is | What makes it so |
|---|---|
| Idéväggen | Somebody puts a note up; within 10 minutes it has an issue (label `anslagstavlan`), whose number is its ticket |
| Planeras | The owner puts the label `planerad` on the issue on GitHub, or any admin with Planera on its card in Dev (`/admin/#dev`). Nobody else does that |
| Byggs nu | You start: `pnpm wt new <lane> --wish 217` writes the number in your claim |
| Byggs nu, "Testas" | Your pull request is open (not a draft) |
| Nytt | `pnpm release` has put it live, with your file in `news/`; it says so on the issue, and closes a planned one with the label `klar` |

**What you do:**

1. From a wish: `pnpm wt new <lane> --agent <you> --wish <issue>`. Not from one, but players will notice it: `--what "Minigolf"`, a few words of Swedish. In a lane you hold already: `pnpm claim <lane> --agent <you> --wish <issue>`. A claim that says neither isn't on the board (tiles being detailed, repairs).
2. Before the pull request: `pnpm news new <slug> --title "Diskgolf på nio hål" --text "Kasta ensam eller i grupp." --wish 217 --at x,z,yaw`. Title at most 48 characters, text at most 200: what one can do now, in plain Swedish. `--at` is where "Ta mig dit" takes the player. Nothing outside Älmhults kommun: neither `at` nor a place named (`beyondProblems` in `tools/scripts/newsFiles.ts`, tested).
3. Its picture, with `pnpm dev` and `pnpm run server` running: `pnpm news picture <slug> --from x,z,bearing[,up[,fov]]` (`--time`, `--date`, `--weather`; `--walk 3` walks in first and looks with the player's eyes). **Look at it.** A JPEG of your own, 1280 × 720, does too: of the game only, never a photo job's.
4. Players won't notice the change? No file, but a line in the pull request's text: `Nyhet: ingen, <why>`. CI's `news` job wants one or the other. It reads the text as it is now: edit it and run the job again.
5. Optional: `--kind game|place|vehicle|sound|voice|life|sky|play` says what it is about, for Historiken's filters.

**Historiken**, in kommunhuset beside Idéverkstan, keeps every piece of news there has been: a timeline
wall of cards (by day while the history spans a month, then by month) and a kiosk to browse it by kind
and words, with "Ta mig dit". What went live before the news check is told afterwards: `pnpm news new
<slug> --history --on <merge day> --kind <kind> --at x,z,yaw` (and a picture). Such a file has
`"history": true`: only Historiken shows it, never Nytt, and `pnpm release` never tells its wish.
Every picture gets a small one beside it (`<slug>.small.jpg`, 320 × 180, made by `pnpm news picture`,
or `pnpm news small` for a JPEG of your own): the wall and the lists show those (else the large one).

| What | Where |
|---|---|
| The state worked out from GitHub's issues, pull requests and claims; reading it in the game (pure, tested) | `packages/protocol/src/wishes.ts` |
| Working it out and putting it on the branch `wishes` (one file, one commit): when a label, a pull request or `main` changes, when somebody claims for a wish, and every 10 minutes | `tools/scripts/wishes.ts` (`--print` shows it), `.github/workflows/wishes.yml` |
| `GET /wishes`: that file, read at most once a minute and only while somebody asks | `WishesFeed`, run by the Worker's Durable Object and in dev by a Vite middleware (`devWishes`; `ELMHOOD_WISHES=<file>` shows one of your own) |
| News files: what they hold, what is wrong with one, whether a pull request has any (pure, tested) | `packages/protocol/src/news.ts`, `tools/scripts/newsFiles.ts` |
| `pnpm news`; the picture | `tools/scripts/news.ts`, `newsPicture.ts` |
| `/news/news.json` and the pictures, in the client's build: news is seen exactly when what it tells of is live | `newsFiles()` in `apps/client/vite.config.ts` |
| What a release tells the issues (pure, tested) | `tools/scripts/wishesDone.ts` |
| What the boards show and where on them; how far a note's wish has come (pure, tested) | `apps/client/src/hall/boards.ts` |
| Historiken: sorting and grouping by day or month, kinds, words, the wall's cards, the kiosk's reach (pure, tested); drawing the wall and the kiosk, made only near the room; the full-screen view | `apps/client/src/hall/history.ts`, `historyDraw.ts`, `History.tsx`, `HistoryView.tsx`, `historyUi.ts`; the room's `history` and `kiosk` screens in its tile's `halls.ts` |
| Drawing them on canvases; the boards in the scene; N and O in front of them; asking for `/wishes`, the dots and the news | `apps/client/src/hall/draw.ts`, `Screens.tsx`, `ScreenHud.tsx`, `wishes.ts` |
| Dots on planned wishes, `/api/dots` (pure but for its store, tested); its D1 table, tested on SQLite | `packages/protocol/src/dots.ts`; `deploy/cloudflare/src/dots.ts`, `tools/scripts/dots.test.ts` |
| The middle of town on a table, 1:500: its ground and houses, made with the town map; drawing it, the flags and the lights | `townModel` in `tools/scripts/mapimage.ts`; `apps/client/src/hall/townModel.ts` |
| Where they hang: `screens` and `model` of a tile's hall | `town/tiles/+0_+0/halls.ts`, types in `apps/client/src/hall/types.ts` |

- A note often holds several wishes. Planning one of them: make an issue of its own with `Önskat i #217` on a line of its text and the label `planerad`; the card shows that note's writer.
- A planned wish stays on Planeras when its note is taken down. Work nobody has pushed to for a day leaves Byggs nu, and the wish goes back up on Planeras; an open pull request keeps it there.
- The repository is public, anybody can write an issue: only labels, claims and merges count, which take write access. The game never asks GitHub's API, and there is no key or webhook.
- **The boards.** Planeras holds 20 cards; looking at one, N (or a tap) puts your dot on it or takes it off: one per account and wish, guests see them only, and only how many there are is ever told. Byggs nu calls two at a time, each ticket to its "lucka"; what comes from no wish says NY. Nytt goes round the six newest pieces, 12 s each, and O takes you there. A note on Idéväggen wears its ticket, and its card says how far its wish has come. The table has a flag where each piece of news is and a blinking light in every tile somebody builds in.
- What is up goes by the shared clock, so all see the same. A board's canvas is drawn only when what it shows changes; the client asks only near a hall that has them, every 30 s.
- `wishes.yml` can write to the repository and runs when a pull request's CI starts (`workflow_run`), always main's own code: never let it check out or run a pull request's.

## 42. Arcade (core area `arcade`)

| What | Where |
|---|---|
| A tile's arcade: its machines (kind, game, place, which way they face, trim colour), the screens on its walls, its door, its crew (the bar, the DJ's place and hours, the floor staff's rounds, where guests sit and stand); plain data | `town/tiles/<id>/arcade.ts` exporting `arcade(tile)`; types in `apps/client/src/arcade/types.ts` |
| The games: a 240 × 320 screen stepped at 60 Hz, a seed, a demo player for the attract loop; no clock, no `Math.random` (pure, tested by playing them) | `apps/client/src/arcade/games/` (one file each; `index.ts` lists them by id) |
| Which machine a player can play from where they stand (pure, tested) | `apps/client/src/arcade/reach.ts` |
| The machines' shapes (upright, four-player, air hockey table, pinball, racing seat, skee-ball lane), their screens and their solid | `apps/client/src/arcade/cabinet.ts` |
| The screens: each game on a canvas of its own at its full 240 × 320 (its attract loop), the wall screens' panels round a game (its name, tag and best score), the top list; the picture tube's look (scanlines and mask up close, the curve, darker corners, a sheen) | `apps/client/src/arcade/screens.ts`, `crt.ts` |
| Who works there and who is out: bartenders round the bar, the floor staff on their rounds, the DJ in the evening, guests on stools, sofas, at tables and machines by the hour and the weekday (pure, tested); drawing them as Kuller figures | `apps/client/src/arcade/crew.ts`; `people.ts` |
| The machines near the player: loading them, running the screens and the people, the prompt | `apps/client/src/arcade/Arcade.tsx`; what it loads: `scene.ts` (cabinets, screens, people, every game, the collider) |
| The full-screen machine (keys, gamepad, touch buttons); the game being played, loaded with the first machine in reach | `ArcadeHud.tsx`, `arcade.css`; `session.ts`; state in `store.ts` |
| The shared top list: `/api/scores`, the ten best of each game, one entry per player, the player's own name (pure but for its store, tested); on the page | `packages/protocol/src/scores.ts`; the Worker (D1 for who, the Durable Object's storage for the lists), `devAccounts` in `apps/client/vite.config.ts`; `apps/client/src/arcade/top.ts` |
| Playing together at one machine: the seats and the relay on the server (tested); the messages and limits; the seats, pads and frames on the page (tested) | `server/src/arcade.velt`, `World.arcade` and `arcadeTick` in `world.velt`, tests in `server/tests/arcade.test.velt`; `packages/protocol/src/arcade.ts`; `apps/client/src/arcade/link.ts` |

- **Lokstallarna** (tile `-1_-2`, building `w50059521`), the old roundhouse west of the tracks: a bar and arcade in its 15 stalls, entered through the three open doors facing the turntable. Retro uprights, Spårväxel (four riders), air hockey, three pinball tables (Ånga!, Möckeln by Night, Platta paket), Rälsrusch racing seats, Rullboll lanes, electronic dartboards, shuffleboard, claw machines, a photo booth, a lounge, a stage with a DJ in the evenings, an old steam engine, and the round bar in the middle stall under the top list, with two bartenders, someone from the staff on the floor and guests at all hours.
- **Dart** (`games/dart.ts`, a `dart` machine on a wall, played from its throwing line 2.4 m out): alone or up to four seated, three darts each in turn. The sight sways like a hand; tap A to throw, or hold A to steady it (the ring round it, where the dart may land, shrinks) and let go; held past 1.2 s the hand shakes. Seat 1 picks the game before it starts: Poängjakt (8 rounds, the one on the top list), Jorden runt (1–20 and the bull; a double moves on two, a triple three) or 301 (down to exactly 0, single out), and whether the machine throws too. Those seated when it starts play; for a player who gets up, or touches nothing for 15 s on their turn, the machine throws.
- Walk up to a machine, face it: "Spela …" (X, the gamepad's RB, a tap). It opens full screen; the player stands still. The arrows or WASD and Space / Enter (A), Z / Shift (B); a gamepad's stick or d-pad, A and X, B walks away; touch buttons on a touch screen. Esc or ✕ walks away.
- **Drawn only where one can look in** (`apps/client/src/arcade/shown.ts`, pure, tested; as a pub's room, section 18): the machines, their screens and the people are drawn and run only for somebody inside, or before its front (beyond the line of its `door`, which faces in) within 60 m of the door and at about its floor's height (3 m below to 8 m above: not from its roof, a tower or the sky). From behind it, beside it or farther off they cost nothing. Nothing of the machines is in the page until the player is within 85 m before its front (or inside): then `scene.ts` is imported (with every game) and the machines built; beyond 150 m from the door they are let go. A table game standing in it is drawn and offered only with it (`tellRoom`, `hall/shown.ts`). The full-screen session comes with the first machine in reach. Lokstallarna's furniture is the tile's (`buildings/w50059521/interior.ts`, within 110 m of the turntable, let go beyond 170 m). A tile's `arcade.ts` is plain data: keep it so.
- **Playing together.** A game with `seats` in its `GameDef` (Luftpuck 2, Spårväxel 4) is a `SeatGame`: whoever opens that machine sits down at it (`arcade {action: 'sit'}`, within 5 m; walking 10 m off, Esc or leaving gets them up). The first seat taken is the host and runs the game for everybody there, the machine playing the empty seats; the others send what they hold (`pad`, 20 a second at most, only when it changes) and draw what the host packs (`frame`, 20 a second, only while somebody else sits there; Spårväxel's tracks as what changed, all of it for a new round or somebody new). Any player's A starts a game. When the host gets up the next one seated runs it, from the title. The server keeps only the seats (`Arcades`), passes pads to the host and frames from it, 40 messages a second per player and 6000 characters each, and runs no game. Without the server, or at a full machine, it is against the machine.
- **Scores.** Every game over keeps this device's best (`elmhood:arcade-best`) and sends the score to the shared top list (`/api/scores`, a score at most every 8 s): a player with a session (a guest too, but where accounts can be made only an account: section 20; each entry says whose it is, `kind`, and there the lists keep the accounts' alone, so a guest's best stays on its device and the game over says how to get on), their own name, never what the page says. One entry per player and game, the ten best, none older than 90 days, and beside it the same for this week (`week`, from Monday 00:00 in Älmhult, `swedishWeek`); all of them are on Topplistor (section 36). A player who is deleted goes off every list at once (`forget`), and their rows are in "Ladda ner mina uppgifter". The machines, the wall screens and the overlay show the list's record (asked for every 30 s inside, 2 minutes near); with accounts off (no `JOIN_KEY`, no D1) they show this device's bests. At a machine for more than one each seat sends its own score. Each score goes with how long its game was played (`ms`; at a machine for more than one, the host's time, in its frames), and the server refuses more than the game could make in that time (`SCORE_PACE`: `first` points at once, `perS` a second, a `cap` where the game ends by itself; `paceLimit`): a pasted 9 999 999 tops nothing, though somebody who fakes the time as well still can. A new game goes into `ARCADE_GAMES` and `SCORE_PACE` in `scores.ts` too (tests check both, and that its demo player and random presses stay under half its pace).
- The screens run only while the machines are drawn (above) and not while a game is open: a game is drawn again 24 times a second where the player stands within 9 m of one of its machines or wall screens, 10 within 22 m, 4 farther inside and twice from outside (half as often on a touch screen), its demo player stepping on by the time between. One texture per game (all its machines show the same picture), mipmapped; the panels are drawn again only when a best score changes, the top list twice a second. The tube's lines and mask fade out where they would be finer than a few pixels, so nothing shimmers far off.
- **The crew** (`crew` in a tile's `arcade.ts`): like the townsfolk, nobody is sent. Who stands where comes from the server clock and the town's hour and weekday (`environment`, section 24), so everyone sees the same bartenders walking round the bar (a visit every 24 s, each in their half), the floor staff going from stop to stop along the hall (50 s each, standing at least 12), the DJ from `from` to `to` o'clock, and guests: each place has its own turns (up to 7 minutes), so they come and go one at a time, about 1 at night, 4 at lunch, 11 in the evening and 16 on a Friday or Saturday evening. Guests wear the townsfolk's looks (coats and scarves off); staff the house's: navy t-shirts at the bar, pink hoodies on the floor, a cap at the decks. What is each client's own: a guest changes only out of the player's sight (or after 90 s), a guest at a machine steps aside for the player who comes to play it, the nearest bartender turns and waves to a player who comes up to the bar. Those standing are solid near the player (`arcade-people` feed, section 13). `?time=21` shows an evening.
- A new game: a file in `games/` with a `GameDef` (Swedish title, blurb and how to play; original, never a copy of an existing game), added to `index.ts`; `games.test.ts` plays it. A machine plays it by its id.
- Dev: `window.__arcade` in dev builds and with `?probe=1` (on the live site no score is kept or sent then) (the state, the arcades built, `atlas()` every screen's picture side by side as a data URL, `people()` how many are drawn, `session` the machine open). The top list in dev needs `JOIN_KEY` (section 20); its file is `apps/client/node_modules/.elmhood-scores.json`.

## 43. Music player (core area `music`)

| What | Where |
|---|---|
| The library: every song in the radio's manifest once, playlists (all, liked, each station's with its `also` songs, moods by tag, artists, albums), search, the drawn covers (pure, tested) | `apps/client/src/music/library.ts` |
| The queue: a list from a song, shuffle (seeded), repeat list or song, "Lägg i kön" and "Spela härnäst", back and next (pure, tested) | `apps/client/src/music/queue.ts` |
| What this device keeps (`elmhood:music`: liked songs, volume, shuffle, repeat, the list and song and how far in), the lyrics | `apps/client/src/music/store.ts` |
| Playing: one `<audio>` streaming `/radio/songs/` or playing a kept copy, the Media Session (lock screen, media keys), never at once with the radio | `apps/client/src/music/player.ts` |
| Songs kept on the device: what to fetch ahead, what to drop (pure, tested); the browser's Cache Storage `elmhood-songs`, its index `elmhood:song-cache` | `apps/client/src/music/cachePlan.ts`; `songCache.ts` |
| The panel (zone D: home, a list, Spelas nu with the words, Kö), the small player at its foot, the new song's banner (zone B), I | `apps/client/src/music/Music.tsx`, `music.css`, `icons.tsx` |
| A link to a song: "Dela låten" on Spelas nu (a phone's or tablet's own share sheet, else the clipboard); `/?song=<id>` opens the game with that song ready in the player, paused, since a browser wants a tap before sound. The id alone is in it, and it leaves the address once read (tested) | `apps/client/src/music/share.ts`, `chooseShared` in `store.ts` |
| A song's cover and album: `cover:` and `album:` in its `.md`; covers are committed in `town/radio/covers/` | `pnpm radio cover <image> --song <id>`, `pnpm radio manifest` |
| A song's words: its `## Lyrics` block without Suno's `[tags]`, made at build time as `/radio/lyrics/<id>-<hash>.txt` (never committed); the hash is the manifest's `words` | `lyricsOf`, `wordsHash` in `tools/scripts/radioContent.ts`, `radioFiles()` in `apps/client/vite.config.ts` |

- The songs are the radio's (section 23): a song added with `pnpm radio add` and in the manifest is in the player at once, on its station's, moods', artist's and album's lists. Nothing is listed by hand.
- Unlike the radio the player is each player's own: you pick the song, it starts from the beginning, nobody else hears it, nothing is sent. Pressing play turns the radio off; tuning in to a station pauses the player. It goes on while the page is hidden. The town's sounds duck under it as under the radio.
- **Every name carries a hash** of what it holds: a song `<id>-<hash>.mp3` (`pnpm radio add`), a cover `<id>-<hash>.jpg`, its words `<id>-<hash>.txt` (the manifest's `words`, which `pnpm test` checks against the `.md`). So each is cached for good (`immutable`, a year): songs by the Worker, which also keeps them in Cloudflare's cache in front of R2 (`song` in `deploy/cloudflare/src/worker.ts`), covers and words by `apps/client/public/_headers`. Something new is a new name; never change a file under its old one.
- **Songs don't lag.** While a song plays (after its first 3 s, it is buffering) the next two are fetched whole, one at a time, into Cache Storage, and held as blob URLs, so "Nästa" and a song's end start the next at once, in a hidden tab too; a song streamed from the network is kept too once it has played 30 s. Only the next one on data saver or 2G. A kept song plays from the device, without the network. The kept songs take a fifth of the browser's quota for the site (60..500 MB); the longest unplayed go first, never the one playing or those coming up, and a file the manifest no longer names is dropped. Without Cache Storage every song is streamed.
- A song without a cover gets one drawn from its id in its station's colour (`coverStyle`), the same everywhere, and the lock screen a canvas of it. A list with four songs with covers shows them as a mosaic.
- **Covers**: any picture ffmpeg reads; `pnpm radio cover` cuts the middle square to a 600 × 600 JPEG named by its hash (cached for a year), writes it into the song's `.md`, and removes the one it replaces. Then `pnpm radio manifest` and commit the cover, the `.md` and the manifest; `pnpm test` fails when the manifest and `town/radio/covers/` disagree. Only pictures you have the rights to (made by you, or with Suno's cover on a paid plan): never a real artist's or label's art.
- `?music=off` hides it (`?radio=off` too). `?probe=1` adds `__elmhood.music()`.

## 44. The region and how it loads (core areas `loading`, `region`)

The world is Älmhults kommun (`town/kommun.gen.json`): Älmhult's tiles, Diö, Liatorp, Eneryda, Virestad, Häradsbäck, Delary, Hallaryd, Göteryd and Pjätteryd, and the country between.
What lies outside its border is scenery ("The border", below).
What is drawn comes in three levels, each streamed by the same plan (`world/stream/plan.ts`: the
cell underfoot first, nearest and in front of the camera next, a cap on how many are held):

| Level | What | Made from | Where |
|---|---|---|---|
| Full tiles (250 m) | everything, colliders, people | `town/tiles/<id>/` | within 300 / 360 / 450 m (phone / iPad / desktop), at most `TILE_CAP` |
| Light ground (250 m) | between the towns: the ground at 5 m (the tiles' step) with its land's colours at 10 m, forest trees, the line's track (ballast, sleepers, rails, masts, wires); solid and walkable (ground, trunks, the track's bed) | the far block it lies in and the line (`town/line.gen.json`), in a worker (`world/light/lightWork.ts`, pure, tested) | where there is no full tile, in the same radius as full tiles |
| Mid blocks (1 km) | ground with its colours, canopy, every building as a box | the tiles, at build time (`tools/scripts/midblocks.ts`); nothing committed | to 700 / 800 / 900 m |
| Far blocks (5 km) | the same, coarser; big buildings only where the town has tiles | OpenStreetMap and Lantmäteriet's ground model (`tools/pipeline/src/build-far.ts`), committed in `town/far/` | to the end of the view, `VIEW` in `config.ts`: 2 / 2.5 / 4 km |

| What | Where |
|---|---|
| The region's bounds and its towns | `town/region.json`, `tools/pipeline/src/region.ts` |
| The border: where the world ends for the player (pure, tested), what is said there | `apps/client/src/world/border.ts`, `world/light/NoGround.tsx` |
| The border: what is kept outside it, how far out (`BEYOND`), cutting roads, houses and the line (pure, tested; the test also holds everything committed to it) | `packages/protocol/src/kommun.ts`, `tools/pipeline/src/border.ts` |
| Cutting the committed files at it, without any raw data (run again it changes nothing) | `pnpm build-border`, then `pnpm build-lakes`, `pnpm build-links` |
| Its raw data: OpenStreetMap out of the extract (section 8) in 5 km pieces; the DEM tiles | `pnpm fetch-region` (`fetch-region.ts`), into `data/raw/region/` (not committed) |
| The region grown: its new blocks only, the others as they are | `region.json`, then `--new` with `pnpm fetch-region osm`, `build-far`, then `build-far --ground all` (a lake that goes on into a new block lies at one level only then), and `build-far-roads`, `build-far-houses` with `--new` (or the blocks by name); `build-lakes`, `build-links` |
| Making the far blocks (deterministic, about 40 s); only their ground, after a new landform (section 54) or with another ground model | `pnpm build-far [--ground all\|<px>_<py> ...]` → `town/far/f<px>_<py>.bin` |
| The blocks' bytes and meshes (pure, tested) | `apps/client/src/world/mid/format.ts`, `mesh.ts` |
| The layers: what hides what, levels, how each is meshed | `apps/client/src/world/mid/MidLayer.tsx`, `BlockLayer.tsx` |
| Which full tiles there are: Älmhult's list in the first download, each town's (`virtual:tiles/<key>`) fetched when one of its tiles is first wanted; until then its tiles wait (`hasTile`: undefined) | `tileLists()` in `apps/client/vite.config.ts`; `apps/client/src/world/tileIndex.ts`, `tileLists.ts` (pure, tested) |
| The light ground: a cell (heights graded to the rail as the pipeline grades its bed, soft land colours, streams, trees), where it goes, drawing and streaming it | `apps/client/src/world/light/` (`lightWork.ts`, `lightPlan.ts`, `LightGround.tsx`) |
| The line rounded at its corners outside the towns, once as it loads: the trains and the drawing go by the same rails | `apps/client/src/trains/roundLine.ts` (tested), `lineGraph.ts` |

- A nearer level is never covered by a farther one: a mid block leaves out the tiles shown in full, a far block every tile a mid block or a full tile draws (a bit per tile in the shader). A farther level only starts a block while nothing nearer is on its way, so the first load is as quick as without them.
- **The search** (`search/index.ts`) finds every built town's addresses, streets and places from anywhere ("Storgatan 1 Liatorp"), those of the town you are in first. Each town's list is a chunk of its own, fetched only when the search is opened, never at the start; each counts as it comes, so typing waits for none, and one that fails is left out and asked for again at the next open.
- A player who stays in Älmhult never downloads the list of another town's tiles. Whatever asks whether a tile is there (the streaming, a jump, a `?pos=` link) asks `hasTile(id)` and waits while it says undefined, never takes that for no tile.
- **The ground's source** is chosen per area (`LM_AREAS` in `tools/pipeline/src/lm.ts`): every area (the far blocks, the light ground, the line, the villages and the towns) is on Lantmäteriet's ground model; only a made hill (a landform: Paradisbacken) keeps the Copernicus ground it was made on, eased into the new over 40 m (`hillShare` in `ease.ts`). `docs/design/lm-ground.md` has the order, the commands and every height written down by hand: **a new one goes into its tables**, and is better taken from `base`, `heightAt` or the rail. Of Lantmäteriet's buildings and laser data only what we make of them goes into the repository (outline, use, height, roof, trees), never a property's name, an owner, their ids or other fields; their files stay in `data/raw`. Whose data it is: `apps/client/src/credits.ts`.
- Far blocks are seen only: no colliders. The towns of the region get full tiles of their own later, through the same pipeline as Älmhult's.
- The haze opens to `VIEW` on a clear day only (`fogReach` in `sky/light.ts`); fog, rain and snow close it as before.
- The light ground is made for everyone alike from the far blocks and the line, and only once the line has loaded (it grades to it). A light cell hides the far block under it, and full tiles and light cells share `TILE_CAP`. The list of far blocks (`far/index.json`, `world/mid/blockIndex.ts`) is asked for until it comes: without it there is no ground, and no track, between the towns. `world/rail/along.test.ts` holds that every tile and cell along the line has its track, no ground over it, and rails as high as the trains run (two towns listed there until they are built anew).
- **The border.** Nobody walks, rides, flies or jumps past it: they stop and read why ("Här slutar Älmhults kommun"), a place saved outside it before starts at the station. No name, town, stop, site or tile lies outside (a tile on the border has its part in it), nor may a new one. The scenery goes on so that the world has no wall there: light ground 500 m out, roads 600 m, houses 300 m, the railway 3 km, the far blocks as far as one sees (4 km); no trail that isn't in the kommun too. Trains and buses drive on out of sight. Whatever writes one of those files goes by `border.ts`.
- **Walking out there.** A light cell is solid (one trimesh each for its ground, its trees' trunks and the track's bed) and gives `heightAt` its ground (`terrain.ts`). Where it meets a full tile it takes the tile's own edge row and eases into its own ground over 20 m (`stitchEdges`), so there is no step: `seams.test.ts` checks every such edge, found from `town/tiles`, the region and the far blocks. A cell waits up to 6 s for the data of a tile beside it, else is made with its own ground and made again (swapped, never a hole) when the tile comes.
- **The edge of the ground there is** (`world/light/edge.ts`): a player on foot or on a bicycle never steps from ground onto none (a cell on its way, the region's end, no far block) nor, on a bicycle or during a game, into water deeper than 0.9 m (`WADE`; on foot one swims there, section 71): they wait at the edge, or go along it when they walk at it at a slant (`slideAlong`). Whoever is in deep water already (a jump, a slope) may walk out or along it, never deeper. A saved place in a lake comes out on its shore.
- Links (`?pos=`) and the map's taps land between the towns on clear ground (`landingOf`: not in a lake, not on the rails); beyond the region a link says "Dit kan man inte gå". Trains are drawn on the light ground too; their plan keeps the towns' fixed rule (`drawnAt`), so it is the same on every client.
- The server has no bounds of its own: out there a player is what they are in town (the speed check, interest by tile; `server/tests/outthere.test.velt`). The speed check is 150 m/s; what a wait of more than 0.1 s left over of it is there for the messages that come within half a second after (a stalled network gives a train rider's all at once; `update` in `world.velt`, `ride.test.velt`). Cars drive out of a town as far as its road graph goes (`town/areas/<town>/roads.gen.json`, Älmhult's `town/roads.gen.json`), on the roads drawn out there; where two towns are linked (`town/links.gen.json`, section 14), the whole way from one to the other.
- **Roads out there** (`world/light/roads.ts`): the roads beyond the towns' tiles, `town/far/r<bx>_<by>.json` per far block, made by `pnpm build-far-roads` (`tools/pipeline/src/build-far-roads.ts`, deterministic; run it after a town's road graph or its tiles change): the towns' road graphs where they leave the tiles (so cars drive on them), and the region's bigger roads everywhere and all its roads near a town (`pnpm run fetch-region roads` fetches only the highways). Cut exactly at the tile edges where they go in. The light worker lays them on the cell's own triangles (never in the ground, never over it), 6 cm up, in the tiles' road material (snow, wet, the lamps), a dashed middle line on a road of two lanes both ways, trees kept off; every cell's roads are one mesh (`roadBatch.ts`, one draw). A road where it meets the line on a bank or in a cutting leaves a gap; a level crossing goes over the bed. The player walks on them with the ground's collider. They load with the far block they lie in, never in Älmhult.
- **Bridges out there** are judged once, by `build-far-roads` (`tools/pipeline/src/far-bridges.ts`, the rules in `bridgeOf` in `world/light/lightWork.ts`), and the verdict is the road's `b` in its file: `ground` (the ground drawn under it is as high as its road: laid like any road), `over` (over the railway: a level deck 6.5 m clear of the rails plus its slab, on piers each side of the tracks and at most 30 m apart, with ramps down at 6 % (7 % where that doesn't land within 200 m) and 8 % on a smaller road joining on a bank, from a level junction: `far-ramps.ts`), `dip` (over a lake or a hollow: a deck from its one end's ground drawn to the other's, `d` in its record, on piers at most 30 m apart, with the same kerb, railing and collider as one over the line), or a gap kept: `ramp`, `long`, or `rail` (a bridge over the line whose ramps don't work out: a junction it can't take, a house or a town tile's edge on a bank, or no landing). An `over` bridge's record holds its deck's height (`y`) and each road down with the bank's top along it (`s`); the cells raise their ground to those banks (`world/light/banks.ts`: the top a shoulder wider than the road, sides 1:2, a smooth foot, none within 3 m of a rail, stone on the front under each deck end), so `heightAt` is the bank, and under the deck the track's ground; the deck and its railings are solid. After a change to those rules, the far blocks, the line or the lakes, run `node src/build-far-roads.ts --bridges` in `tools/pipeline` (about a second; it needs none of the region's raw data) and commit `town/far/r*.json`: `far-bridges.test.ts` fails on a stale verdict.
- **Lakes** (`world/water/`): one level per lake, worked out by `pnpm build-lakes` (`tools/pipeline/src/build-lakes.ts`) from the far blocks' lakes (labelled as the client does, `blockLakes.ts`, joined across blocks): the median of the lake's part 100 m from every shore. A lake whose part spreads over 0.5 m is left out (it stays as it was); so is a town's water area whose ground doesn't lie at its lake's level. `town/lakes.gen.json` holds the levels by far block and, for each town tile, its water areas' levels in their order. Run it after a new far block or tile.
- Under the water the bottom goes down with the distance from the shore (`lake.ts`: 1.5 m at 15 m, 2.5 m from 40 m), and the bank above it is eased down to the water. Between the towns that is the light cell's (`lightWork.ts`); in a town tile `townLakes.ts`, worked out in the light worker as the tile loads (`townWater.ts`, at most 1.5 s, else the tile is made as it is and made again when its lakes come): inside a water polygon the water wins; the bank (1:3, 10..20 m) is held off roads, rails, buildings and hand-made colliders, and a track or a road through the water keeps its embankment. A tile's edge vertices go by the shared lake field, so tiles side by side meet. `townLakes.test.ts` checks the real tiles: no step at their edges, nothing built lowered under its lake's level + 10 cm.
- The water is one material (`water/material.ts`: lit by the scene, small ripples by the wind, none far off), drawn in one mesh per cell or tile; the mid and far blocks' water has its colour (`mid/palette.ts`). The ground's material draws the shore's sand and stones from the waterline to about 0.5 m above it (`SHORE_FRAG`, from a vertex attribute). `waterAt(x, z)` (`light/state.ts`) is the level there; `__elmhood.water(x, z)` with `?probe=1`.
- `?mid=off`, `?far=off`, `?light=off` leave a layer out (with the light ground off there is no ground between the towns); `pnpm perf --off mid,far,light` prices them.
- **Houses out there** (`world/light/houses.ts`, pure; `houseBuild.ts`, `houseBatch.ts`): the region's OSM buildings outside the towns' boxes and tiles within 300 m of a road drawn out there or of the line, `town/far/h<bx>_<by>.json` per far block, made by `pnpm build-far-houses` (`tools/pipeline/src/build-far-houses.ts`, deterministic; after `build-far-roads`; `pnpm run fetch-region buildings` fetches only the buildings); a roof OSM doesn't tag is pitched out there (`countryRoof`: gabled, wings over an L or a T), only a big box (a workshop, a shop, a school, over 1200 m²) flat, and a flat box is clad, never falu red (`country-look.ts`). The light worker stands up the houses whose middle lies in its cell: on the cell's own ground (the floor at the footprint's highest point, the walls down to its lowest), left out on a road, the track's bed, a bridge's bank, in a lake, on a site's pad or on a plot steeper than 4 m, in the countryside's look (town-kit `country-look.ts`: mostly falu red, barns red, garages low; windows in the building material, lit at night). No tree stands on one. Every cell's houses are one mesh (one draw), each cell's solid with it.
- Roads out there that meet end to end are mitred towards each other, and one that is cut at a town's tile runs on over the edge, where the cell cuts it: no notch (`world/light/roadEnds.ts`, pure, tested).
- **Sites between the towns** (`world/light/sites.ts`, pure; `siteData.ts` finds them; `siteBuild.ts`): a building out on the light ground (a church by the road, a farm by the line) is a site, `town/sites/<name>/`, in its own lane `site/<name>` (`pnpm wt new site:<name>`). `site.ts` is plain data: `where` (world x, z: the cell it lies in draws it), `pads` (a ring the ground is levelled to, at its `y` or else the land's mean at the ring's corners, easing back over `ease` m, 6 by default) and `clear` (rings kept free of the cell's trees and of the light ground's houses: a building drawn on the land itself, without a pad, takes the house's place; a pad is clear, 3 m round). `building.ts` exports `build({ site, y, heightAt })` returning `{ object, collider?, dispose }` (MeshBuilder, `trimesh()` for the collider): fetched only when its cell is made, never waited for (the ground comes first), drawn and solid with the cell while it is there. A pad that reaches cells of two far blocks (every 5 km) needs its own `y`. A `landmark.ts` beside them is seen from afar as a tile's is (section 6). The light worker levels the pads in every cell they reach, so a pad across a cell edge meets itself. A pad never touches the track bed, a road, a bank or a lake, and a site stands where no tile is: `sites.test.ts` checks every site against the real cells, and that a cell no site reaches is bit for bit as it was.

## 45. Team games on a court: innebandy, fotboll and ishockey (core areas `innebandy`, `hockey`)

A court is a board whose `games.json` entry has a `court`: its middle (`x`, `z`), its direction (`yaw`, three.js `rotation.y`: court +x is world (cos yaw, −sin yaw)), its length and width in metres (`len` 8–61 along, `wid` 4–30 across, `len ≥ wid`), whether it is `indoor`, its floor's height `y` when it lies on a hall's floor (else just above the highest ground under it) and, in a hall with a roof, where the match camera may stand (`camera: { up, back }`: at most `up` m above the floor, at most `back` m out from the middle across the court; such a court is drawn unlit, like a hall's inside, so the roof's shadow doesn't darken it) and gates in its boards' long sides (`gates: [{ x, w, side }]`, `side` −1 or 1 for the court's −y or +y side: where the players' benches open onto it; drawn open, a match plays as if they were shut; `gates.ts`). The same court serves a hall or an outdoor pitch: indoors the floor is blue, outdoors green, hockey's is ice. The kind picks the game (`sports.ts`): innebandy 3 against 3, fotboll 4 against 4, hockey 4 against 4, each with a computer keeper, five minutes, then sudden death for two, then a draw.

Every outfield player can be a person: up to 6 at innebandy and 8 at fotboll and hockey (`matchSeats` in `packages/protocol/src/games.ts`); the computer plays the rest and the keepers. Each person picks a side in the lobby ("Byt till Röda/Gula", `teamRoom.tsx`, the `side` action; a newcomer gets the side with fewer people) and starts on a player of their own; anyone near the court can join a match under way ("Hoppa in") on a free seat of the side with fewer people. Seat s plays side s % 2. Rings under the people's players: ours white, teammates' green, opponents' blue. **The game server runs the match** on the game engine (`docs/design/game-engine.md`): it steps it at 60 Hz in its own loop (`server/src/matches.velt`, never under the world's lock), sends every page at the match the same frame 30 times a second, and takes each page's pad when it changes. A page draws the others a little behind (35–120 ms, as the jitter asks) and its own player ahead by its pads (`Follower` in `packages/gamekit`). Whoever drops out or reloads is played by the computer and gets the seat back (`SEAT_HOLD_MS`); a hidden tab gets no frames and the computer plays for it; with nobody there the match stands still. A match ends by its rules or after 15 minutes, and outlives a server restart (`GamesSave.matches`). At most `--matches` (2 by default) are played at once: the one more is told "Alla planer är upptagna just nu", and its lobby stays.

| What | Where |
|---|---|
| The court, its limits | `packages/protocol/src/court.ts` |
| The messages (`match`: pad, rest, back; seats, frame, end) | `packages/protocol/src/match.ts` |
| The engine: a game's interface, the table (seats, pads, frames), the follower (pure, tested in Node and Velt) | `packages/gamekit/src/` (`types.ts`, `table.ts`, `follow.ts`) |
| The match: players, ball, boards, keepers, the computer's play (pure, seeded, tested); the engine's side of it | `packages/sports/src/team.ts`, `teamPlay.ts` |
| Running the matches, their loop and sends; the lobby's side (sides, seats, joining under way, cap, save) | `server/src/matches.velt`, `boardgames.velt`; tests in `server/tests/matches.test.velt`, `table.test.velt` |
| Each sport's rules and look | `apps/client/src/court/sports.ts` |
| The picture of a frame | `apps/client/src/court/frame.ts` |
| Keys, pad, touch, hidden tab, the HUD's state | `apps/client/src/court/session.ts` |
| The court drawn, the players in kit, the camera | `apps/client/src/court/build.ts`, `Court.tsx` |
| HUD, end card, lobbies and their sides, sounds | `CourtHud.tsx`, `lobby.tsx`, `hockeyLobby.tsx`, `teamRoom.tsx`, `sides.ts` (pure, tested), `sound.ts` |

- **Ishockey** (`HOCKEY` in `packages/sports/src/team.ts`, markings in `rink.ts`, lobby `hockeyLobby.tsx`): a rink with rounded 7 m corners, boards 1.1 m, the goal line 3.6 m from the end so the play goes on behind the nets, a puck that slides far and comes off the boards lively. Players skate (`glide`): they get up to speed slowly, a person's player glides on when the stick is let go and stops harder against the way it goes; a tackle is a check that sends the puck carrier sliding. A tile's board puts it in a hall, such as Diö ishall (tile `+20_+38`), with the camera under the roof.
- The players are each person's own figure in team kit (red against yellow); the rest of each team and the keepers get looks from a seed.
- Keys: WASD or arrows run, Shift sprints, Space shoots (hold for harder) or, without the ball, switches player; E passes or, without the ball, tackles. A pad and the touch buttons do the same.
- A court is built only within 90 m of the player and let go beyond 140 m (the one being played stays); the town map draws every court's outline under its board's marker.
- A new sport is a `TeamRules` preset and a `Sport` entry; a new court is a tile's `games.json` entry. The computer-against-computer test in `apps/client/src/court/team.test.ts` keeps the goals and the sides balanced: run it after changing the rules.

## 46. Badminton (core area `badminton`)

See `docs/design/badminton.md`. Singles in Klöxhult, first to seven. The board keeps its court. The game runs on the shared match engine at 60 Hz with 30 frames a second. The server owns the score, seats, computer stand-ins, flight and restart state. The browser leads only its own feet.

- `packages/sports/src/badminton.ts` holds the step, seeded computer, pack and flight. The landing ring uses the actual endpoint. Automatic diagonal service and contact, late lift, a clear by default, drop or jump smash by choice.
- `apps/client/src/badminton/` has the follower view in frame.ts, controls in session.ts and the lazy room in Hall.tsx, hall.ts and room.ts. From the side across a wide screen and behind our end on a phone. Reduced motion keeps the camera still.
- Run with arrows, WASD, stick or drag. Space / A / left button for smash, E / X / right button for drop. Aim across at contact. Touch uses the stick and two buttons.

## 47. Trails on the map (core area `trails`)

The kommun's hiking trails and running tracks, on the town map behind its 🥾 button.

| What | Where |
|---|---|
| Fetching them: OpenStreetMap's route relations in Älmhults kommun (out of the extract, section 8) and Naturvårdsverket's trail register (WFS, CC0), one request, into `data/raw/trails/` (not committed) | `pnpm fetch-trails [--force]` (`tools/pipeline/src/fetch-trails.ts`) |
| Reading both, names a person would say, colours from the marking, one trail where both have it, cut at the region's edge (pure, tested) | `tools/pipeline/src/trails.ts` |
| `town/trails.gen.json`: one trail per line (id, name, kind `led` or `spår`, colour, length, source, lines in whole world metres), deterministic | `pnpm build-trails` (`build-trails.ts`) |
| On the map: drawn over the region's picture and the towns' maps, under the labels; a tap on one is the tapped spot (section 19), its card naming the trail with its length (`🥾 Älmetrailen · 2,8 km`), with "Hoppa hit" where there is ground and without where there isn't; picking and the card's words are pure, tested | `apps/client/src/map/trails.ts`; the button and the hooks in `Map.tsx` |

- The file is fetched the first time the map shows the trails (about 32 kB, 12 kB compressed), never before. The trails are cut at the region's edge (`clipTrails`), so the map, which is the region's, shows all of what is kept; a trail wholly outside it is left out. Its length is still the whole trail's.
- A register trail that runs within 30 m of an OpenStreetMap one for 60 % of its points is the same trail and is left out. A name OpenStreetMap has in English is put in Swedish (`tidyOsmName`); the register's generic "Vandringsled (Längd: …)" becomes its reserve and its marking ("Taxås, orange led").
- Many of the kommun's trails (Naturkartan has them all) are in neither source: Östra Möckelnleden, Råshult's paths, Majtorpsrundan, the lit tracks (Haganäs, Liatorp, Häradsbäck; Klöxhultsrundan is routed by section 48) and others. Naturkartan's data has no open licence, so it isn't used: map a missing trail in OpenStreetMap (a `route=hiking` relation, or `route=fitness_trail` for a lit track), then `pnpm fetch-trails --force` and `pnpm build-trails`.
- Refresh a few times a year at most; both servers are public and shared.

## 48. The lit track (core area `elljus`)

Klöxhultsrundan, the 2.4 km lit track from OK Älme's clubhouse: cross-country skiing from November to March (by the calendar, whatever the weather: the owner's choice), jogging the rest of the year.

| What | Where |
|---|---|
| Its line: hand-picked via points, the shortest way between them over OpenStreetMap's paths round the clubhouse (fetched by `pnpm fetch-trails`), pure, tested | `tools/pipeline/src/lit.ts` (`LIT_TRACKS`) |
| `town/elljus.gen.json` (one track per line), and the same track among the trails on the map | `pnpm build-trails` (`build-trails.ts`) |
| Following the track or not, the ski season (`SKI_MONTHS`, November to March), speeds, the glide (pure, tested) | `apps/client/src/elljus/track.ts`; checked five times a second in `state.ts`, used by `player/Player.tsx` |
| The figures' `jog` and `ski` (stride, kick and glide, the poles' push, panting that lasts after) | `apps/client/src/kuller/animate.ts`; the headband, skis and poles `elljus/gear.ts`, hung on by `kuller/avatar.ts` |
| Lamp posts every 40 m with their light (`addLamps`) and a collider, the start sign, in the ski season a groomed strip with two classic tracks; made in 100 m pieces near the player, each once its ground is loaded, drawn merged (two draw calls, one shadow) | `apps/client/src/elljus/Elljus.tsx` |
| The breath and the skis' swish and the poles, on the soundscape's bus | `apps/client/src/elljus/sound.ts` |

- Following the track (within 3.2 m of its line for 1.2 s, moving within about 37° of the way it runs; `follow` in `track.ts`) walking is jogging (3.6 m/s, Shift runs as usual), and in winter it is skiing: W pushes up to 4.6 m/s (7.5 with Shift), let go and the skis glide on. Crossing it changes nothing; farther than 4 m from its line the gear comes off. Not flying, riding, seated or in a game; held still (the map, a lobby, a game's screen) or after a jump the glide stops at once. `anim` is `jog` or `ski`, so others see it without a new message.
- The season goes by the town's date (`environment.date`, so `?date=2027-01-15` shows it), not the temperature or the snow: the groomed white strip is there all of November to March.
- **The ski area** (within `SNOW_AREA`, 300 m, of the track) has snow on the ground in the season whatever the forecast: while the player is there `snowHere.on` (`sky/weather.ts`) makes the weather `wintry` (white ground, snow instead of rain, −1 °C at most), easing in and out like any weather (about 20 s). It holds for everything that player sees, the houses and streets farther off too, not only the ground round the track; players elsewhere in town have the real weather, so two players on either side of the 300 m see different weather.
- Nobody has mapped the track itself in OpenStreetMap, so it is routed over the paths that are there (within 50 m of the real track). Mapping it (`route=fitness_trail`) and taking it from there is better. A part of it west of x −2000 lies outside the built tiles: it is drawn once those tiles are.
- Dev, in any build: `?track=jog` or `?track=ski` holds the season whatever the weather. `?probe=1` adds `__elmhood.elljus()`.

## 49. Pool (core area `pool`)

| What | Where |
|---|---|
| The balls on the table from a shot until they rest: fixed 1/800 s steps, only + − × ÷ and `sqrt`, so the server and every page get the same table bit for bit (pure, tested; `poolCheck.ts` and its fixture are run by both) | `packages/protocol/src/poolSim.ts`, `poolCheck.ts`, `poolCheck.fixture.ts` |
| Eight-ball's rules kept simple, the card, the messages, the limits (pure, tested; Velt compiles it) | `packages/protocol/src/pool.ts` |
| The computer at four strengths (Nybörjare, Lätt, Medel, Svår): a search over pots and safe shots with the same simulation, in pieces of a step budget (pure, tested) | `packages/protocol/src/poolBot.ts` |
| A table on the server: seats, turns, the shot run in pieces, the judging, the shot clock, the computer's seat, leaving, coming back (tested, with ten tables at once) | `server/src/pool.velt`, `PoolRound` in `boardgames.velt`, `poolTick` in `world.velt`; `server/tests/pool.test.velt` |
| The table, its three lamps, the sixteen balls in one mesh, the cue, the aim line | `apps/client/src/pool/model.ts` |
| A table's frame in town, the aim (what the cue ball meets first, the ghost ball), the pull and the spin pad (pure, tested) | `apps/client/src/pool/frame.ts` |
| Drawing the tables near the player, playing each shot out, taking the cue, the cameras | `apps/client/src/pool/Pool.tsx` |
| The score line, the computer's strength, the aim's screen (drag, power bar, spin pad, top view); the lobby; the sounds | `PoolHud.tsx`, `pool.css`, `lobby.tsx`, `sound.ts` |

- **A table is a board** (section 36, kind `pool`) with a `table` in its tile's `games.json`: `{ x, y, z, yaw, length, width, cloth?, hall? }`, its middle, the room's floor under it (not `heightAt`: tables stand in rooms; a table in a hall names it, `hall` the id in the tile's `halls.ts`, and then stands on that hall's floor wherever it is, `y` counting only until the tile is loaded: `hall/tables.ts`), its long axis along (sin yaw, cos yaw) from the head, its outer size and the cloth's colour (green when none). The game draws the table, its lamps and its collider; the room leaves 1.5 m clear round it and a ceiling of at least 2.35 m (every camera stays under 2.25 m and within 1.2 m of the table). Any number of tables, one game at a time at each (`oneAtATime` in `games.ts`): the others wait in its lobby. "Spela" in a lobby (joining and an invitation too) jumps to the table's head on that floor, asked for at the landing and not at the press, which may come before the tile (`tableGoal` in `games/hub.ts`); a jump into a room waits up to 10 s for its house to be solid (`player/landJump.ts`, tested).
- **Only the shot goes over the wire.** `pool {action: 'shot', dx, dy, power, side, spin, cx, cy}` from the one whose turn it is (finite, in range, one message per 400 ms; `cx`, `cy` where the cue ball is put when it is in hand: on the bed, behind the head string on a break, touching no ball). The server runs it in pieces of a budget all tables share (4000 steps a tick, some 1.5 ms; a full break is about 4000), judges it and sends the card: the balls at rest, whose turn, groups, a foul, ball in hand, the shot itself (`from`, the cue, `at`, `steps`). Every page plays the shot from `from` on the shared clock and ends on the card's balls; a page that was asleep jumps to them. Nobody reports where balls stopped.
- **The rules**: the break from behind the head string, the table open after it; the first fair pot gives the groups; a shot must hit your own first (the eight once your group is down; on an open table anything but the eight) and then pot a ball or send one to a cushion; a foul (that, the cue ball in a pocket, the shot clock) gives the other ball in hand anywhere; you go on while you pot your own; the eight last wins, early or with a foul it loses. The eight on the break is spotted again. No called pockets.
- **Alone**: practice (no clock, a cleared table racks again), or against the computer, chosen before the break (`pool {action: 'level', level}`, 1..4). The computer is a seat of its own (`POOL_BOT`, -1) that the server plays: nothing it does counts as anybody's. It thinks at least 1.5 s, in the same budget. A second player may sit down beside one practising: the table is racked for a frame between the two.
- **Time**: 60 s a shot (15 s for a player who is away), then a foul. A player who leaves gives the frame to the other; a seat is held 2 minutes after a reload as in every game at a board (section 36). A table nobody shoots at for 5 minutes ends. Nothing is kept: no top list.
- **Watching**: whoever stands within 12 m of a table (`POOL_WATCH`) gets its card and sees the shots; a table nobody stands by sends nothing. The score line shows only to those in the table's own room (`sameRoom` in `games/sight.ts`): not on the pavement before a pub, nor over its cellar.
- **On the page**: on my turn by the table X (or a tap) takes the cue. From then until the other player's turn the table has the camera and the screen (the town's HUD goes, the keys are the game's, Esc or "Lägg ner kön" puts the cue down and the game goes on, "Lämna" ends it): behind the cue a sideways drag aims (slowly: finely), the power bar pulled down and let go shoots (back to the top, or off it sideways, takes it back), the pad sets side and draw or follow; the top view (V) puts the cue ball when it is in hand (above the finger) and aims where you tap. Desktop: A/D or the arrows aim (Shift finely), Space held runs the meter, W/S spin, Q/E side. The computer's shots are watched from over the head rail.
- **Nobody stands in the way**: another player between a table's camera and its bed isn't drawn on the page of the one who plays, but for their shadow; a name tag over the bed goes too (`games/sight.ts`, pure, tested; `veil.ts`). A table's camera says where it is and what it looks at in `tableSight` each frame (pool and shuffleboard do).
- Dev: a table to try is a `games.json` board in any tile, never committed from a core branch; `?poolroom=1` puts a box room of the rooms' size round every table to try the cameras indoors. `?probe=1` adds `__elmhood.pool()`.

## 50. Ice rinks (core area `skating`)

A school rink (spolad isbana) in a cold winter: whoever steps on the ice gets skates, a helmet and a scarf whose ends flutter behind, and glides. The rest of the year it is an asphalt court inside its boards.

| What | Where |
|---|---|
| A tile's rinks: middle, the way the long side runs (`yaw`, radians from +x towards +z), length, width, corner radius; found by path like `games.json` | `town/tiles/<id>/rinks.json` (keep the wood off it with the tile's `clearings.ts`) |
| Inside or not, the outline with its two gates, the level pad's height, the ice's weather with its hysteresis (ice from −1 °C in December–February, back above +3 °C), stepping on and off, the glide (pure, tested) | `apps/client/src/skating/rink.ts` |
| Whether the rinks are ice and whether the player skates, five times a second | `apps/client/src/skating/state.ts`, used by `player/Player.tsx` |
| The pad, banked down to the ground (twice as wide as it is high), the boards with a gate in the middle of each long side, four lamp posts (`addLamps`), the ice or the court: made near the player once its ground is there; pad, bank and boards are one trimesh collider; the pad is a floor for landing (`addFloor` in `world/terrain.ts`) | `apps/client/src/skating/Rinks.tsx` |
| The figures' `skate` (long gliding strides, each leg pushing out to its side, arms swinging wide) | `apps/client/src/kuller/animate.ts`; the skates, helmet and scarf `skating/gear.ts`, hung on by `kuller/avatar.ts`; colours from the figure's seed |
| The blades' scrape for each push, a long one when stopping hard | `apps/client/src/skating/sound.ts` |

- On the ice (0.3 m inside its edge; off again 0.6 m outside) W pushes up to 5.2 m/s (8.5 with Shift), and let go the skates glide on for seconds. Not flying, riding, seated or in a game; held still or after a jump the glide stops at once. `anim` is `skate`, so others see it without a new message.
- The DEM is rough, so a rink stands on a level pad over the highest ground under it, its bank walkable; set its long side along the slope's contour to keep the bank low.
- Dev, in any build: `?rink=ice` or `?rink=court` holds the season whatever the weather; `?rinks=off` leaves them out (`pnpm perf --off rinks`, spot `rink`). `?probe=1` adds `__elmhood.skating()`.

## 51. Shuffleboard (core area `shuffleboard`)

| What | Where |
|---|---|
| The pucks on the table from a throw until they rest: fixed 1/600 s steps, only + − × ÷ and `sqrt`; the zones (pure, tested; `shuffleCheck.ts` and its fixture are run by the server too) | `packages/protocol/src/shuffleSim.ts`, `shuffleCheck.ts`, `shuffleCheck.fixture.ts` |
| The rules, a round's points, the card, the messages, the computer at four strengths (pure, tested) | `packages/protocol/src/shuffle.ts` |
| A table on the server: sides, turns, rounds, the throw run in pieces of pool's budget, the clock, the computer, leaving, coming back, sitting down from the next round (tested) | `server/src/shuffle.velt`, `ShuffleRound` in `boardgames.velt`, `shuffleTick` in `world.velt`; `server/tests/shuffle.test.velt` |
| The table (cabinet on slanted legs, black gutters, the speckled bed with its lines and numbers), the pucks in one instanced mesh | `apps/client/src/shuffle/model.ts` |
| Drawing the tables near, playing each throw out, taking a puck, the cameras; the HUD, the lobby, the sounds | `apps/client/src/shuffle/` (`Shuffle.tsx`, `ShuffleHud.tsx`, `shuffle.css`, `lobby.tsx`, `sound.ts`, `store.ts`) |

- **A table is a board** (section 36, kind `shuffleboard`) with a `table` as pool's (section 49): its middle, the room's floor, its long axis from the end one throws from, `length` (the bed is 0.3 m shorter: 9 to 22 ft tables), `width`. The game draws the table and its collider; the room leaves 1.4 m at the ends and 0.9 m along the sides. One game at a time at each.
- **Only the throw goes over the wire**: `shuffle {action: 'throw', x, dx, dy, power}` (where across the end it is let go, the direction, forwards and at most some 20° off straight, the power; how far a puck slides grows evenly with it). The server runs it in pool's shared budget, takes off the pucks short of the foul line and sends the card; every page plays the throw from the card's pucks on the shared clock.
- **The rules**: four pucks a side a round, thrown in turn. When all lie still only the side with the farthest puck scores, for each of its pucks beyond the other side's farthest: 1 wholly past the foul line (6 ft from the far end, or half the bed on a short table), 2 past the 2 line (12 in), 3 past the 3 line (6 in), 4 hanging over the end. The side that scored throws first next round. First to 15.
- **Players**: one against one, two against two (a side's players throw every other round), one against the computer (Nybörjare, Lätt, Medel, Svår; its seat is `SHUF_BOT`, nothing it does is anybody's), or one practising (rounds of four, no end). Somebody who comes to a table being played sits down from the next round, on the side with fewer players. 45 s a throw (15 s away), then that puck is lost. A side with nobody left loses; a seat is held 2 minutes after a reload.
- **On the page** the table opens when play begins and stays through both turns. X returns after Esc or "Gå åt sidan". Drag the puck across the end, tap the table or the scoring inset to aim, then pull the bar down and release (back up or sideways cancels). A/D move, Q/E aim (Shift finely), hold Space for power. D-pad, left stick and right trigger on a pad. The lazy room follows the glide towards the lip unless motion is reduced. See `docs/design/shuffle.md`.
- Dev: a table to try is a `games.json` board in any tile, never committed from a core branch. `?probe=1` adds `__elmhood.shuffle()`.

## 52. Sitting down (core area `seats`)

| What | Where |
|---|---|
| A seat: town-kit's `Seat` (`{ x, z, y (the floor under the feet), h (the seat's top above it), yaw (where the sitter faces, like me.yaw), back? }`), named `room/<hall>/<n>` | `packages/town-kit/src/parts/pub-furniture.ts`, `apps/client/src/seats/types.ts` |
| Which seat one can sit on, where one stands up (pure, tested) | `apps/client/src/seats/pick.ts` |
| The seats on offer: a hall's `seats` within 60 m (`HallSeats.tsx`), Lokstallarna's stools and sofas (the arcade's guests' places, `arcade/Arcade.tsx`), the street's benches within 40 m (three places each, `room/bench-<prop id>/<n>`, from the tiles' props: `benches.ts`, pure, tested) | `apps/client/src/seats/state.ts` (`offerSeats`, `withdrawSeats`) |
| Sitting: the press, holding the player on the seat each physics tick, getting up | `apps/client/src/seats/sitting.ts`, run by `player/Player.tsx` |
| The prompt "Sätt dig" / "Res dig" (Z, a tap; zone E), for rooms, buses and trains alike | `apps/client/src/seats/SeatPrompt.tsx`; in a bus or a train it stands in that one's prompt |
| Who else sits on a seat: the others' state names it | `apps/client/src/seats/others.ts` |
| Whose a seat is: the server's seat table, the same as a train's (`seats.ts`); a room seat's name in the state (`seat`, checked by `roomSeat`), one seat a player; tests | `packages/protocol/src/roomSeat.ts`, `server/src/world.velt` (`update`, `snapshots`), `server/tests/roomseats.test.velt` |

- Near a free seat (1.15 m from its front edge, on its floor) "Sätt dig" shows, unless a machine's, a pool table's cue, a shuffleboard's puck, a bus's or a train's door, bangolf's, the tower's or a bicycle's prompt is near: those come first (seated, the seat's prompt steps aside for them too; taking the cue or the puck gets one up). The player sits on it facing its way, the figure in the `sit` pose with its seat on the seat's top (feet `h − 0.42` above the floor, like the arcade's guests), the eyes 0.32 m lower; looking round, chatting, talking and waving go on. Others see the `sit` pose and the seat's name from the snapshots.
- "Res dig" (Z), walking, a jump (which then doesn't jump), a game, flying or a jump to somewhere else gets one up: onto the first clear spot in front of the seat, beside it either way, or behind it, on its floor (`clearAt` in `physics/playerBody.ts`: no wall, furniture or person there, floor under it); with none clear, back where one sat down from.
- A seat with nowhere clear to stand up from (a bench inside something put there by hand) isn't offered.
- Whose a seat is, the server settles, as for a train's: a player's state names the seat they sit on (`seat`: `room/<hall>/<n>`, plain characters, 80 at most); the first one on it has it, and one who says it after is told (`error` code `seat`), gets up with a line under the banner ("Någon annan sitter där") and isn't shown sitting there. Standing up, a jump, a game, leaving or being put out frees it; a lost connection keeps it 30 s. A seat somebody has is not offered, nor one of Lokstallarna's guests' (and no guest comes to a seat a player sits on).
- Who sits down and then reloads or loses the connection comes back as anybody does (a hall puts them before its door); the seat is free again.
- A bus's seats are its own (`buses/riding.ts`, `board.ts`), and so are a train's (`trains/inside/walk.ts`, section 9), but "Sätt dig" / "Res dig" there is the same prompt and key (`seatUi`, `seatPress`). X stays the bus's "Stig på" / "Stopp" / "Stig av".
- `?probe=1` adds `__elmhood.seats()` (what Z offers, the seat we sit on, the nearest, the anim, the seats the others say they sit on, the seats on offer).

## 53. Skateboards, longboards and kick scooters (core area `skateboard`)

| What | Where |
|---|---|
| A tile's skatepark: its slab, quarterpipes, funboxes, kickers, rails and ledges, the rack (`kinds`: what stands in it), the lamps; plain data | `town/tiles/<id>/skate.ts` exporting `park` (a feature's: `apps/client/src/<feature>/skate.ts`); types in `apps/client/src/skateboard/park.ts` |
| The four kinds (with the BMX, section 54) and their numbers (speed, pop, turning, grip, what they grind, their tricks), names for the picker (pure, tested) | `apps/client/src/skateboard/kinds.ts` |
| Rolling: pushing, coasting, hills, drafting behind another rider, what the ground lets through; grinds; tricks, landing and the combo; the quarterpipes (pure, tested) | `ride.ts`, `grind.ts`, `tricks.ts`, `quarter.ts`, `core.test.ts` |
| The rider: on the board, carrying it, the rack, a loose board, five times a second what is underfoot and what can be ground; run by `player/Player.tsx` | `apps/client/src/skateboard/skater.ts` |
| The park drawn and solid (one trimesh), boards within 54 m (one instance batch per visible kind and finish), contact marks and sounds | `Park.tsx`, `contact.ts`, `sound.ts` |
| The boards and the rider's poses, ours and the others' (`RiddenBoard`); a remote rider's board tipped by the ground | `model.ts` loads `rig.ts` on approach, `tip.ts`, used by `net/RemotePlayers.tsx` |
| The rotating rack and its models, one atlas of prints and grip tape | `showroom.ts`, `deck.ts`, `prints.ts`, `bars.ts`. Shared joints in `kuller/limbs.ts`, wheels and pedals in `world/cycle.ts` |
| The prompt (zone E), the picker (panel `board`, zone D), the trick banner | `BoardHud.tsx`, `board.css`, `ui.ts` |

- **A board is a bicycle to the server** (section 32): its id is its place in a rack (`bikeId(x, z)`), taken, left and sent home by `server/src/bikes.velt` with no change there; `isBoardId` tells the two apart. One ride at a time, a bicycle or a board. A loose board nobody has been within 70 m of for 3 minutes goes home to its rack.
- **Others see it from `anim`**: `sb`, `sb-push`, `sb-crouch`, `sb-air`, `sb-flip`, `sb-heel`, `sb-shove`, `sb-grab`, `sb-grind`, `sb-slide`, `sb-power`, `sb-bail`; a rider with a board in the state and any other anim carries it under the arm. Nothing new on the wire.
- At the rack "Välj bräda" (X, a tap) opens the picker: Skateboard (flips, grinds everything), Longboard (fast, carves, slides ledges only, no flips), Sparkcykel (easy, tailwhips). Within 3 m of a place one reaches the whole rack (`RACK_REACH`). "Kliv av" (X, slow) leaves it on the ground or back in its place by the rack; R puts a carried one down.
- **Riding**: W pushes (Shift harder), it turns where you look and with A/D, S brakes. Space held crouches, let go it pops (an ollie); F is a flip (A or D held: heelflip, shove-it), G held a grab. Land straight or bail. Within 0.75 m of a rail, a ledge, a bench's seat or a low wall (at most 0.9 m) while in the air: a grind (50-50 along it, a boardslide across). Grass and gravel slow it gradually. A clean trick or pumping over the coping builds speed. A jump release carries over to landing for the motor’s buffer time.
- **Anywhere in town**: the ground's surface (`surfaceAt`) sets the grip, benches and low walls of the loaded tiles grind, so the whole town is a street spot. Riders close behind another ride faster (drafting).
- The quarterpipes are kinematic (`quarter.ts`): up the curve, air over the coping, turned round at the top, the aim turned with them. Their numbers in a tile's `skate.ts`: foot line `x, z`, `yaw` (the way out of the curve), width, height, radius, deck.
- On a board X near a machine, a game's table or the tower's lift steps off (X again plays); a board carried there is put down first. A board let go anywhere (in the air, on a rail, up a quarterpipe) lies on the first solid surface below (`groundBelow`).
- Every park has a 🛹 mark on the town map at its rack (`parkPois` in `map/pois.ts`). Each finish belongs to a physical board in the rack. Choose with a tap or the arrow keys. Number keys take the selected finish of a kind.
- A park is built within 300 m and let go beyond 400 m. Its slab is a plane fitted to the ground under it: the DEM is rough. `?skate=off` leaves it all out. `?probe=1` adds `__elmhood.skate()`.

## 54. Paradisbacken: sledding, MTB, BMX, the chairlift and Paradisfjället (core areas `landforms`, `sledding`, `mtb`, `paradis`, `fjallet`)

A hill across Norra Ringvägen from Paradisskolan: Paradishöjden made 30 m high (taller than life, as the owner asked), a pulka run in winter, two mountain-bike trails in summer with BMX jumps on the red one, and a chairlift up it all year.

| What | Where |
|---|---|
| Landforms: hills the terrain model doesn't have, a smooth bump round a top (`x`, `z`, `r`, `h`, `sled`); pure, tested | `packages/protocol/src/landforms.ts` (`LANDFORMS`, `lift`) |
| On the terrain: `withLandforms` in the tiles' and the far build; `pnpm apply-landforms` adds a new one to the built tiles, idempotent through the tile head's `landforms` | `tools/pipeline/src/landforms.ts`, `apply-landforms.ts`, `build.ts`, `build-far.ts` |
| The pulka: getting on and off, the slide (gravity down the slope, friction, loose snow past the foot, steering, braking); pure, tested | `apps/client/src/sledding/sled.ts`; the snow, `state.ts`; run by `player/Player.tsx` |
| The figure's `sled` (sitting low, legs out) and the red pulka under it | `apps/client/src/kuller/animate.ts`; `sledding/gear.ts`, hung on by `kuller/avatar.ts` |
| The trails, made from the hill (an even grade, hairpins at the edge of their side; blue 8 %, red 15 %); pure, tested | `apps/client/src/mtb/trails.ts` |
| Their dirt (not in the snow), marker posts in their colour (solid), a sign at each foot; the trees on them cleared where a tile loads | `apps/client/src/mtb/Mtb.tsx`; `world/tileIndex.ts` (`mtbClearings`) |
| The BMX kickers down the red trail, on its straights (`trailJumps`, `JUMPS`); pure, tested. Drawn in dirt and solid with the posts | `apps/client/src/mtb/trails.ts`; `mtb/Mtb.tsx` |
| The chairlift (linbanan): its line up the hill, the towers, the chairs round the loop by the shared clock, boarding at the foot, the ride and getting off at the top; pure, tested | `apps/client/src/paradis/lift.ts`; drawn and solid in `Linbana.tsx`, the prompt and the line while riding `LinbanaHud.tsx`, the state `state.ts`; run by `player/Player.tsx` |
| The places' badges (as kurragömma's): Cyklar & BMX, Pulkor & linbana in the snow, Linbanan without; their place on the map | `apps/client/src/paradis/places.ts`, into `games/spots.ts` (`season`, `note`) |
| The BMX rack: a park of its own, found by path (`src/*/skate.ts`), its rack only BMXes (`Rack.kinds`), on dirt (`surface`) | `apps/client/src/paradis/skate.ts`; the BMX itself a board kind (section 53: `skateboard/kinds.ts`, `model.ts`) |

- **A landform changes the tiles' terrain**, so everything that reads it (the mid and far views, cars, animals, the server) sees the hill. A new one: add it to `LANDFORMS`, run `pnpm apply-landforms` (or `pnpm build-tile` with the raw data) and commit the tiles from the core branch that changed the pipeline. Then its far block, or the hill pops up at 800 m: `pnpm build-far --ground <px>_<py>` reads that block's ground anew from the terrain model alone (`pnpm run fetch dem`; the region's raw data isn't needed) and keeps the rest of it. Keep its foot clear of roads and buildings (`landforms.test.ts` checks every road and house in the tiles it reaches, and that the far block is as high) and its steepest under 18° so bicycles can ride it.
- **Sledding** needs snow on the ground (`environment.snowCover` 0.3, off below 0.2), nothing else. Walk down a sledding hill (`sled: true`) at walking speed, steeper than about 7°, and you sit down on a pulka. It turns to where you look (A, D, the mouse), S brakes, Space gets up, and it gets you up by itself once it stops. Past the hill's foot the snow is loose and stops a run well short of the road. A tree or a wall takes the speed. Not with something in the hands, in a game or held still. On the pulka nothing else is offered or taken (a bicycle, a board, a thing to carry, a seat: `isAfoot` in `player/afoot.ts`), and flying (F) gets you off it. Others see the anim `sled`: nothing new is sent.
- **The MTB trails** start at the top; the blue one ends north-east, the red one south-east by Norra Ringvägen across from Paradisskolan. The five bicycles to ride (section 32) stand in a row of hoops at the lift's foot, on the other side of it from the pulkor (`BIKE_HOOPS` in `paradis/lift.ts`, drawn by `Linbana.tsx`), so one rides from them straight onto the lift. In the snow the dirt is not drawn.
- **The chairlift** runs east of the trails, from the foot by Norra Ringvägen to the top, at 4.2 m/s, a chair every 11 m; nothing is sent, every client puts the chairs where the clock says. At the foot station (on the right of the line, looking up) "Åk linbanan upp" (X, a tap) sits you on the next chair: a bicycle hangs under it with you on it, a board or a BMX is carried, in the snow you sit with a pulka. At the top you are put off beside the station facing down the hill, on the bicycle or the board again. Jumping away, a game or a jump ends the ride; while riding nothing else is offered (no board, bicycle, carrying or flying). Others see the anim `sit`, `sled` or `idle`. The trees under it are cleared (`LIFT_CLEARINGS`).
- **BMX**: a board kind (section 53) that is ridden facing ahead, pedalling, hands on the bars; good on dirt, gravel and grass, slow in deep snow. Six stand in their own rack beyond the hoops at the lift's foot (`BMX_RACK`) ("Välj BMX"; the picker shows only the kinds a rack has). The kickers throw it by the board's own launch off a slope; Space pops a bunny hop, F a tailwhip or barspin, G a no-hander.
- Dev, in any build: `?sled=on` or `?sled=off` holds the snow on the hills whatever the weather. `?probe=1` adds `__elmhood.sled()`. Try `?pos=-1668,-985&weather=winter` and walk east; `?pos=-1538,-981` stands at the chairlift's foot.

### Paradisfjället: snowboard and skis behind the portal

A portal at the top of Paradisbacken, 25 m west of the middle and clear of the trails and the lift, leads to Paradisfjället. This is a big hill with a snowpark, and it is not in the town. It is a full-screen arcade game of its own, in the genre of the big-air snowboard games but entirely original: its own course, rider, look and music, made in code, with no recordings and no pictures. Its look is louder than the town's on purpose, as the owner asked.

| What | Where |
|---|---|
| The portal: where it stands and faces, where it is offered, where one walks through it, where one stands on coming back, the clearing round it (pure, tested) | `apps/client/src/paradis/portal.ts` |
| Drawing it: a stone ring, an icy swirl (one shader), a sign, a lamp at night; the prompt "Gå in i portalen" | `paradis/Portal.tsx`, `PortalHud.tsx` |
| The course, 1.7 km along −z: its sections (Toppen, Störtloppet, Snöparken, Halfpipen, Ravinen, Storhoppen, Doserna, Målrakan), the ground, the kickers, tables, gap, rollers, rails and boxes, the rings (pure, tested) | `apps/client/src/fjallet/course.ts` |
| Riding it: carving, tuck, braking, jumping with a charge, spins, flips, grabs, rails, landing or crashing, the combo, boost, turbo, the time (pure, tested) | `fjallet/ride.ts` |
| The music: a hard breakbeat at 140 BPM in F minor, a distorted reese bass, supersaw stabs, risers and crashes on the phrases, a hook in turbo, closing down in the air (pure, tested) and the synthesizer that plays it, with the sounds of the snow, the edge, the rails and the tricks | `fjallet/score.ts`; `music.ts` |
| The 3D world, on a canvas of its own: a golden-hour sky, violet peaks, glittering groomed snow, pines, neon posts along the run, the park, glowing rings, the arches, the rider, spray, a glowing trail, wind streaks, falling snow, the chasing camera that leans into the turns; bloom on desktop (none on touch) | `fjallet/scene.ts` |
| The game: the menu (snowboard or skis, four colours, this device's records), the countdown, the HUD, pause, the result; keys, gamepad, touch | `fjallet/game.ts`, `fjallet.css` |
| What the town knows of it (open, the prompt, the probe) | `fjallet/state.ts` |

- **Going through.** On foot, press X before the portal or step into its ring. `game.ts` is loaded only then, in its own chunk. While it is open the town's scene isn't drawn (`scene.visible = false` in `Portal.tsx`), the player stands still (`frozen` in `Player.tsx`), and keys go to the game (capture phase, as the arcade's do). On leaving, one stands before the portal again, facing the top (`BACK`, the same jump as a map jump).
- **Nothing is sent.** It is a single-player run. The records (best time and score per gear) and the choice of gear and colour are kept on this device through `storage.ts`.
- **Keys**: A/D steer, and spin in the air; W tucks, and in the air flips forward; S brakes, and in the air flips back; hold Space and let go to jump; Shift or E boosts; J K L I (or 1–4) grab; R restarts; Esc pauses; M mutes. A gamepad and the touch stick and buttons do the same. Tricks fill the boost meter, a full one gives turbo (free boost, double points), and the rings give boost.
- `?probe=1` adds `__elmhood.fjall()`, which gives open, prompt and the run (mode, place, speed, score, draw time, calls and triangles); `__elmhood.fjall('board')` starts a run while it is open. Try `?pos=-1711,-985`.

## 55. The card, the tags and the icons (core area `share`)

| What | Where |
|---|---|
| What a shared link shows (title, text, picture: Open Graph, Twitter), in Swedish | `apps/client/index.html` |
| The picture, 1200 × 630: the title screen's town and figures from the game, held still | `apps/client/src/card/`, the page `/card/` in `pnpm dev` (not in the build) |
| The icon, and all that is made from it | `apps/client/public/favicon.svg`; `favicon.ico`, `apple-touch-icon.png`, `icons/`, `manifest.webmanifest` |
| Drawing the picture and the icons | `pnpm card` (`tools/scripts/card.ts`, `cardFiles.ts`); tested in `card.test.ts` |
| For search engines: `robots.txt`, `sitemap.xml`, JSON-LD (`VideoGame`, `WebSite`) and a `<noscript>` in `index.html` | `apps/client/public/`, `apps/client/index.html` |
| `/om`: what Elmhood is, in Swedish, with pictures from the game; no script | `apps/client/om.html`, `src/om/om.css`, `public/om-bilder/` |
| An address that is nothing: 404 with `404.html`, not the game (`not_found_handling` in `deploy/cloudflare/wrangler.jsonc`; `appType: 'mpa'` in `pnpm dev`) | `apps/client/public/404.html`; `pages` in the browser check |

- After a change to the card, the title screen's `Scene.tsx` or the icon: `pnpm dev` in one terminal, `pnpm card` in another, look at the picture, commit it. Its name is a hash of what it holds, and the script writes it in `index.html`: WhatsApp and Facebook keep a picture for weeks by its address. `pnpm card --look <folder>` only draws the designs (day, evening).
- WhatsApp often shows only the middle square, about 300 pixels wide on a phone: the logo, the line under it and the faces stay within it (x 285 to 915). Under 300 kB, or WhatsApp leaves it out.
- No brands, real people or celebrations in the picture.
- **A new page** (like `/om`): a file the build makes, an entry in `sitemap.xml` if it is worth finding, and nothing else: there is no fallback to the game any more. A new path the Worker answers goes in `run_worker_first` as before (section 15).
- `/om` says only what is true today: when something it names goes, or something big comes, change it there too.

## 56. Pingis (core area `pingis`)

Made so an 8-year-old gets going at once, with room to get good: the racket hits the ball by itself when it comes within reach, one moves the hand across, and how one moves it aims. Three games at one outdoor table: **singel** (one against one), **dubbel** (two against two, hitting in turn) and **rundpingis** (up to six run round the table: hit and run to the other end, miss and lose a life, the last two play a final to 3). Every seat nobody takes is the computer's, which misses now and then, more in a long rally and against hard shots. Seen with one's own eyes: no figure of one's own, only the hand with its racket; in rundpingis the camera runs round the table with one, the head turned to the table, a dashed way on the ground and an arrow ahead.

| What | Where |
|---|---|
| The match: the ball's flight (drag, spin, the bounces, the net), the hand, the computer, serves, points, dubbel's order, rundpingis's queue, lives and final; only + − × ÷ and `sqrt` (pure, tested) | `packages/sports/src/pingis.ts`, `pingis.test.ts` |
| The match on the game engine (section 45, `docs/design/game-engine.md`): `PingisPlay`, the pack, the three `GameDef`s `pingis`, `pingis2`, `rundpingis` | `packages/sports/src/pingisPlay.ts`; the numbers the page and the server must agree on in `testMatch.ts` |
| The board's game: kind `pingis`, which game (`mode`: singel, dubbel, rundpingis), how many seats each has, a bigger one when more come | `packages/protocol/src/games.ts` (`pingisPlaces`, `pingisMatch`, `pingisMode`, `pingisFits`) |
| The lobby on the server: the first who waits picks the game (`game {action: 'mode'}`), the seats when it starts, saving and restoring a running match | `server/src/boardgames.velt`, `world.velt`; `server/tests/pingis.test.velt`, `table.test.velt` |
| The table (a grey-blue top on two concrete feet, white lines, a perforated steel net), the racket | `apps/client/src/pingis/model.ts` |
| Following the match, the hand (mouse, finger, keys, gamepad), the cameras, the figures; the HUD, the lobby, the sounds (synthesized: the racket, the table, the net, the ground) | `apps/client/src/pingis/` (`session.ts`, `frame.ts`, `Pingis.tsx`, `PingisHud.tsx`, `pingis.css`, `lobby.tsx`, `sound.ts`) |

- **A table is a board** (section 36) of kind `pingis` with a `table` as pool's (section 49): its middle, the ground under it, `yaw` its long axis, `length` 2.74 and `width` 1.525. The board's own `x`, `z` is where its sign stands, beside the table and at least 3 m from its middle: an outdoor table is a place of its own on the map, not a pub's door (`outdoorTable` in `games/spots.ts`). Leave about 3.5 m clear round its ends and 2 m along its sides: rundpingis runs there. One game at a time at each.
- **Controls**: the mouse (its movement, so it works with the pointer locked), a finger dragged anywhere on the picture, A and D, or the gamepad's stick move the hand across; where it is when the ball comes and how fast it moves aim the return. W and S (the mouse up and down) play long and short. Held at the hit: Skruv (Space, the left button; harder and faster, a high ball is smashed) or Skär (E, the right button; low and slow). Enter (or the touch button Serva) serves; the serve goes by itself after a moment. Shift (Spring) runs faster round the table. All of these go in the pad (`SKRUV`, `SKAR`, `SERVE`, `SPRINT_B`); the hit itself is the server's.
- **Talking goes on while one plays**: the town's HUD steps aside (`pingis-play` on the body) but the menu and the voice chip stay, and the mic button on a touch screen.
- Dev: a table to try is a `games.json` board in any tile, never committed from a core branch. `__pingis` in dev builds: the match, the hand, the pad.

## 57. Level crossings (core area `crossings`)

Design, and what is known of each crossing: `docs/design/crossings.md`.

| What | Where |
|---|---|
| The crossings, and how far along each way a train runs they lie | `town/crossings.json`: the crossings by hand, its `ways` written by `CROSSINGS=write pnpm --filter client exec vitest run src/trains/crossings.test.ts` |
| When each is closed (light, barriers down, train, barriers up), from the trains: one rule for the server and the client (pure) | `packages/protocol/src/crossings.ts` (`closingsOf`, `closedAt`, `barrierAt`) |
| How a train runs into and out of Älmhult and along the line: the arithmetic the rule and the drawing share | `packages/protocol/src/trainRun.ts`; the drawing: `apps/client/src/trains/line.ts`, `plan.ts` |
| The rule held against the trains as they are drawn | `apps/client/src/trains/crossings.test.ts` |
| Cars at them | `setGates`, `gateAhead` in `packages/traffic/src/sim.ts`; `crossings.test.ts` there |
| Where each post, barrier and frame stands, which lamp is lit and when the bell strikes (pure, tested) | `apps/client/src/crossings/layout.ts` |
| The roads over the line out in the country: finding them, the ground under the road, the slabs between the rails (pure, tested); the cross, the towns' own | `apps/client/src/world/light/crossings.ts`, drawn by `light/roads.ts`; `apps/client/src/crossings/post.ts`; the real ones held by `light/realCrossings.test.ts` |
| Drawing the one you are near, with the rails in its street; its posts and barriers, solid | `Crossings.tsx`, `model.ts`; `CrossingColliders.tsx` |
| The bell | `crossing` in `apps/client/src/ambience/townSounds.ts` |
| Buses at them (pure, tested) | `packages/buses/src/waits.ts`, called from `runsAt` in `plan.ts` |
| People on foot and bicycles at them (pure, tested) | `apps/client/src/townsfolk/tracks.ts`, `Town.wait` in `town.ts` |
| The server: closings once a second, the gates of each town's roads | `closingsNow` in `server/src/trains.velt`, `setCrossings` in `traffic.velt`, `stepTraffic` in `world.velt`; `server/tests/crossings.test.velt` |

- Nothing about a crossing is sent. The server and every client work the closings out from `/trains`, so what moves a train in the game must move it in the rule too: a change to how trains run goes into `trainRun.ts`, and the client's test fails when the two part.
- A way of the branch (`track` `branch`) has the crossings on Älmhult's own tracks in `own`, and those past their end (Fälhult) in `crossings` as any way; its trains run over them all at the branch's speed.
- `ways` follows from the railway's data: write it again after `rail.gen.json` or `line.gen.json` has changed (the test fails when it is over 3 m out).
- A car stops at a closed crossing if it can without braking hard, drives onto an open one only with room past it, and one already on it when the light comes on gets off whatever is in its way (it and those in front creep past people and things, and don't wait at the junction). Where there is no room for a car between a junction and the crossing it waits before the junction. Waiting for a train doesn't count as being stuck (`trainAt`).
- What a crossing has is in its line of `town/crossings.json`: `dir` and `half` (the road's way and half its width), `barriers` (half, full, or none: a light and a bell alone), `area` (the town whose roads it is on; `country`: none's, so no car comes there), `tracks` (the sign for one or several), `path` (one beside the road with barriers of its own), `gantries` (frames over the road). What is known and what is a guess: the design.
- A road on the light ground that meets the line at its height needs no line in the list: it is found, and gets its ramps, slabs and a cross without lights. One with lights goes in the list too, and then its posts come from there. A level crossing on a town's tile must be in the list, or in `RAIL_WALKS` (section 28) when one only walks over it (`realCrossings.test.ts`). Every cross, with lights or without, is `post` in `crossings/post.ts`.
- What a real crossing has (barriers, lights, frames, tracks): ask Trafikverket's open data, `RailCrossing`, before guessing.
- Everything goes by the shared clock, so everyone sees the same barrier move. A barrier that is down is solid, and pushes aside whoever it comes down on; players aren't stopped otherwise.
- A bus is where its timetable has it, so its wait is worked out in the timetable's time: it brakes, stands at the line (behind the buses there before it), sets off and makes up the time. Whether it stops is settled when the light comes on. The buses' boards don't count the wait as a delay. The cars keep clear of a bus (section 14), but not of its place at the line: it stands among those that queue there already.
- Dev: `?crossings=down` holds them all closed (`&buses=7.6`: with buses waiting on Skånevägen), `?crossings=off` leaves them out. `__elmhood.crossings()` (`?probe=1`) lists them, `__elmhood.addTrain('sj,-,N,60')` sends a train through in a minute (as `?train=`).

## 58. Hjältedagen (core area `heroes`)

A day's event, on until 17 December 2026 at 11:00 Swedish time (`HERO_DAY_END` in `heroes/day.ts`), then gone by itself for everyone, by the server clock.

| What | Where |
|---|---|
| When it is on (pure, tested); `?heroes=on` / `?heroes=off` | `apps/client/src/heroes/day.ts` |
| Who walks where and does which trick when (pure, tested: loops 3 m from the buildings) | `apps/client/src/heroes/cast.ts` |
| Drawing them, their tricks (green lightning, flying, a stomp's ring, a shield, a spin) | `heroes/Heroes.tsx`, `heroes/effects.ts` |
| Costumes over a Kuller figure (still one mesh) | `apps/client/src/kuller/costume.ts` (`buildFigure(look, child, costume)`) |
| The player's armour: a "Dräkt" choice in the figure creator while the day lasts, kept on the device, sent as `EntityState.costume`; the server passes on only names it knows | `kuller/Creator.tsx`, `heroes/suit.ts`; `packages/protocol/src/costume.ts` |
| The hero emote "Jag är järnmannen" (in the wheel while the day lasts): palm held out, a spoken line and a short riff of our own, heard by those near | `HERO_EMOTE` in `emotes/state.ts`, `iron` in `kuller/animate.ts`, `heroes/ironSound.ts` (played from `kuller/avatar.ts`) |

- Like the commuters, the cast is not on the network: every client works out the same places and tricks from the server clock.
- The tyrant and the heroes are made for the game, in the Kuller style; they copy no film or comic character.
- The riff in `ironSound.ts` is written for the game (power chords): don't swap in a melody from a real song.
- To take it out after the day: delete `apps/client/src/heroes/`, its line in `Game.tsx`, the costume lines in `Player.tsx`, `net.ts`, `RemotePlayers.tsx` and `Creator.tsx` (the "Dräkt" row, and the costume argument in `Preview.ts`), `HERO_EMOTE` and `iron` (in `emotes/state.ts`, `animate.ts`, `avatar.ts`), and this section. `costume.ts` and `EntityState.costume` can stay for the next event.

## 59. Liatorp Adventures (core area `adventure`)

A friendly adventure inside Liatorp's borders (`town/region.json`): you go up in level by helping people in the village, earn kronor (the player's one purse, `apps/client/src/wallet/`: getting paid, paying, and `cannotBuy`, the check every shop makes; kept as `elmhood:wallet`), and buy or are given armour. No fighting and nothing magical: the quests are chores and errands (cucumbers and tomatoes for ICA, mowing the football pitch, books back to the school, pizzas to front doors, teddies lost by the preschool, feeding the ducks).

| What | Where |
|---|---|
| The border and the offer ("Gå in i Liatorp Adventures?", J), leaving 60 m outside | `apps/client/src/adventure/zone.ts`, `store.ts` (`offerUp`), `AdventureHud.tsx` |
| People, beds, pitch, books, litter, teddies, hydrants, doors, ducks (world coordinates; a test keeps them off buildings, water and props) | `adventure/places.ts`, `places.test.ts` |
| Quests, their goals, rewards and states (pure, tested) | `adventure/quests.ts` |
| Levels and the save (pure, tested): `xpToNext(l) = 100 + 50·(l−1)`, max `ADV_MAX_LEVEL` | `adventure/progress.ts`; `packages/protocol/src/adventure.ts` |
| Armours (by level, or bought at ICA) and the shop (pure, tested) | `adventure/shop.ts`; the looks in `kuller/costume.ts` (`lia-*`) |
| Mowing: the south half of the pitch in about 5 m cells | `adventure/mow.ts` |
| Drawing the people, items, beacons, grass, mower and ducks | `adventure/World.tsx`, `models.ts` |
| Corner chip (level, XP, coins, "Hoppa ur"), tracker, talk prompt, the panel (`'aventyr'`) | `adventure/AdventureHud.tsx`, `adventure.css` |
| Going in and out: a fade, a move to Greta (in) or back to where you went in (out), the adventure's look (`body.adv-world`: warmer colours, soft dark corners) | `adventure/travel.ts`, `adventure.css` |
| Snags: half way through a quest something goes wrong (the plants are dry, the mower runs out of petrol, a gust takes the bag, Sigge the dog runs off) and is put right by fetching, asking someone, a timing game, catching or showing the way (pure, tested) | `adventure/twists.ts`, `twists.test.ts`; drawn by `Snags.tsx` and `snagModels.ts`; the timing game `Timing.tsx` |

- **A world of its own.** Players in the adventure see, bump into, chat with and hear only each other, and those outside only those outside (`sameWorld` in `wear.ts`, used by `RemotePlayers.tsx`, `RemoteBodies.tsx`, `chat/Chat.tsx`, `map/Map.tsx` and `voice/mesh.ts`; calls between friends still go through). The houses are the same.
- **Almost nothing on the network.** The people and the things to pick up are worked out on each client. Only the level (`EntityState.adv`, 1–20, checked by `playerAdv` on the server) and the armour (`EntityState.costume`, a name `playerCostume` knows) are sent. Progress is kept on the device (`elmhood:liatorp`), as `privacy.ts` says.
- **Keep it kind.** No violence, no weapons, no magic or spooky things in a quest, an armour or a line. Armour is for looks.
- A new quest is a new entry in `QUESTS` with its places in `places.ts`, and its snag in `TWISTS`; run `places.test.ts` so nothing stands in a house, a garden or a lake (a runaway's whole ring is checked).
- A snag holds its quest up (nothing of the goal is counted) until each of its steps is done; it comes once per time the quest is taken. A runaway is slower than running and tires, so walking catches it in the end.
- Dev: `?pos=7797,-12583,0` stands you next to Greta, who hands out the first quest. Clear `localStorage['elmhood:liatorp']` to start over.

## 60. Folkets Hus' programme (core area `folkan`)

| What | Where |
|---|---|
| Reading the house's start page (the programme is data in its own script, `vueData_sessions`), robots.txt, the coming week, the cache everybody shares, the posters' pictures (pure, tested on the page as it was) | `packages/protocol/src/folkan.ts`, `folkan.test.ts`, `folkan.fixture.html`, `folkan.robots.txt` |
| `GET /folkan`: the Worker's Durable Object (kept in its storage), a Vite middleware in dev (`devFolkan`; `ELMHOOD_FOLKAN=<file>` reads a saved page) | `deploy/cloudflare/src/worker.ts` (`WORKER_PATHS`), `apps/client/vite.config.ts` |
| Which posters, the board's rows (pure, tested); asking our server; drawing; one canvas and one mesh for a building's posters and board | `apps/client/src/folkan/` (`pick.ts`, `store.ts`, `draw.ts`, `wall.ts`) |
| Where they hang: Folkets Hus' `building.tsx` gives `folkanWall` its panels through `detail`'s `also` | `town/tiles/+1_+2/buildings/w378370238/` |

- **The source** is folketshusalmhult.se, "På duken" (films) and "På scenen" (stage). It has no feed, but its start page carries the whole programme, months ahead, as data. It is read **at most once a week** (`FOLKAN_FRESH`), only after somebody asked, with robots.txt first (a rule against `/` stops it) and `FOLKAN_AGENT` as the User-Agent. Failures wait an hour, doubling to a day. The last good read is shown for three weeks, then nothing. A page without the data counts as a failure: the site changed, fix `parseFolkan` against a new fixture.
- **The pictures** are the ones the site shows for each film and show (the owner's choice: the programme is public), fetched by our server, never by a browser: one a request, at least 2 s apart, only for the shows in the coming two weeks, each once (JPEG, PNG or WebP, at most 2 MB), kept in storage in parts (a stored value holds at most 128 KiB) and dropped when their show leaves the programme, served at `/folkan?img=<id>` (a week's cache). A reply says `more` while some are still to come, and the client asks again in 20 s. A poster shows its picture over a strip with the day and time; until it has come, or without one, our own text template (title, day and time, film or stage, the site's tag). The board lists the week.
- Without a programme (not read yet, the site down, our server not answering) the posters and the board say "Program: folketshusalmhult.se".

## 61. Bowling (core area `bowling`)

| What | Where |
|---|---|
| The ball and the ten pins from a roll until they rest: fixed 1/600 s steps, only + − × ÷ and `sqrt`; the pins' places (`pinX`, `pinY`), the aim line (`bowlPath`), spin, bumpers, the gutters (pure, tested; `bowlingCheck.ts` and its fixture are run by the server too) | `packages/protocol/src/bowlingSim.ts`, `bowlingCheck.ts`, `bowlingCheck.fixture.ts` |
| The rules: ten frames, strikes, spares, the tenth frame's extra balls, the sheet's marks and running totals, splits, the computer at four strengths, the messages (pure, tested) | `packages/protocol/src/bowling.ts` |
| A lane on the server: seats (1–4, teams 2+2), turns, the roll run in pool's budget, the clock, the computer, leaving, coming back (tested) | `server/src/bowling.velt`, `boardgames.velt`, `world.velt`; `server/tests/bowling.test.velt` |
| The lane, pins, balls, the pinsetter's screen with the sheet | `apps/client/src/bowling/model.ts` |
| Drawing the lanes near, playing each roll out, the ball rack and picking a ball, the cameras; the HUD, the lobby, the sounds | `apps/client/src/bowling/` (`Bowling.tsx`, `BowlingHud.tsx`, `bowling.css`, `lobby.tsx`, `sound.ts`, `store.ts`) |

- **A lane is a board** (section 36, kind `bowling`) with a `table` as pool's (section 49): its middle, the floor, `yaw` towards the pins, `length` (foul line to the pin deck's end), `width`, and two more: `hall` (the room it stands in) and `rack` (`{x, z, yaw}`: where the balls are). The board's own `x`/`z` is at the approach (within `BOARD_NEAR` of where one stands to play); the tile draws the hall, the lanes' surroundings and their collider, the game the bed, gutters, pins, ball and screen. A lane's jump ("Ta mig dit", the hub) goes to the rack; its map mark is the hall's door in `TABLE_DOORS`.
- **The way it is played**: a medium ball (or the remembered weight) in hand at the start. A/D move it across, Q/E aim (Shift for fine steps), Z/C spin, B bumpers. Hold and release Space. Drag across the ball or the lane, aim on the numbered rack and pull the bar down on touch. On a pad, left stick aims, right moves, shoulders spin, RT releases, X chooses a ball and Y switches bumpers. "Lägg ner" goes back to town and X at the lane takes the ball again.
- **The lane view** (`docs/design/bowling.md`, `bowling/room.ts`): both players watch from the approach and follow the ball until the pins settle (still with reduced motion). The table loader borrows the town's ball, pins, bumpers and guide for the session. Passers-by see the original lane. The sheet counts only settled balls (`shownRolls`). Closed frames count strikes and spares once per frame, a personal challenge alongside the real score.
- **Only the roll goes over the wire**: `bowling {action: 'throw', x, dx, dy, power, spin, weight, bumpers}` (where across the approach it is let go, the direction, the power, the spin, the ball, the bumpers). The server runs it and sends the card; every page plays it from the card's pins on the shared clock.
- **Players**: alone, against the computer (Nybörjare, Lätt, Medel, Svår; its seat is `BOWL_BOT`; chosen before the first ball), two to four, or two teams of two. 60 s a ball (20 s away from the lane), then it is a miss.
- Dev: a lane to try is a `games.json` board in a tile, never committed from a core branch. `?probe=1` adds `__elmhood.bowling()`.

## 62. Boule (core area `boule`)

| What | Where |
|---|---|
| The balls on the gravel from a throw until they lie still: fixed 1/400 s steps, only + − × ÷ and `sqrt`; flight, a small hop, rolling in gravel, skruv, ball on ball in 3D with masses, the low board edge (pure, tested; `bouleCheck.ts` and its fixture are run by the server too) | `packages/protocol/src/bouleSim.ts`, `bouleCheck.ts`, `bouleCheck.fixture.ts` |
| The rules, who throws next, a round's points, where the jack may lie, the hand's wobble, the card, the messages, the computer at four strengths (pure, tested) | `packages/protocol/src/boule.ts` |
| A court on the server: sides and teams, turns, rounds, the throw run in pool's budget, the clock, the computer, leaving, coming back (tested) | `server/src/boule.velt`, `BouleRound` in `boardgames.velt`, `bouleTick` in `world.velt` (the court picked by `tableFor`, shared with pool and shuffleboard); `server/tests/boule.test.velt` |
| The court (gravel, tarred boards, the throwing ring), the balls with their side's ring, the aim arc, the measuring lines | `apps/client/src/boule/model.ts` |
| Drawing the courts near, playing each throw out with its sounds, the camera, the keys; the HUD, the lobby (modes and teams), what the HUD says (pure, tested) | `apps/client/src/boule/` (`Boule.tsx`, `BouleHud.tsx`, `rules.ts`, `lobby.tsx`, `sound.ts`, `store.ts`, `boule.css`) |

- **A court is a board** (section 36, kind `boule`) with a `table` as pool's (section 49): its middle, the gravel's height, its long axis from the throwing end, `length` and `width` outside the boards (the gravel is 0.12 m shorter and narrower). The game draws the court and the boards' collider, standing outdoors on the ground (`outdoorTable`). One game at a time at each.
- **Only the throw goes over the wire**: `boule {action: 'throw', dx, dy, power, loft, spin}` (the direction, at most some 40° off straight; how far in all, 1.2 m to the far end, evenly; the loft from rolling to a high lob; the skruv). The server wobbles it a little (the hand, from a seed), runs it in pool's shared budget and sends the card with the throw; every page plays it from the card's balls on the shared clock.
- **The rules, simplified for kids**: the jack first, from the ring; one that stops too near, too far or outside is laid in its range (`bouleJackPlace`), with a line saying so. Then the side lying farthest from the jack throws, until it lies best or has no balls left. When all are thrown the side nearest scores one for each of its balls nearer than every other side's best. The jack knocked off the court: the round is played again. The winner throws the jack next. First to 13. Balls: 3 each one against one (and against the computer), 2 each with three or four players and in 2+2; a side of one against a pair throws 4.
- **Players**: 1–4. Alone against the computer (Nybörjare, Lätt, Medel, Svår; `BOULE_BOT`) or practising, one against one, every one for themself (`BOULE_EACH`) or two teams (`BOULE_TEAMS`, the lobby's `mode`; `side` picks the team, as pingis's dubbel; choosing teams splits those waiting by the order they came, 1st and 3rd against 2nd and 4th, and a joiner goes to the smaller team). In a team the jack's thrower and the balls go round its players in turn. Joining only before the first throw (a joiner takes the computer's place). 45 s a throw (15 s away), then that ball is lost.
- **On the page**: while I play the court has the camera (the town's HUD away), as a round of disc golf: behind the ring on my turn, after the ball as it flies and rolls, over the jack when it stops, high behind the ring while others throw. The aim arc shows where the throw lands (a white ring) and rolls to (the side's colour), run on the balls lying there. A tap or drag on the court aims there, as far as there; Rulla / Halvlobb / Lobb, the skruv slider, and the power bar (pull down, let go) or "Kasta". Desktop: A/D aim, W/S power, 1–3 the loft, Q/E skruv (Shift finely), Space held runs the meter, Enter throws, Esc steps aside (X back). "Närmast lillen" and lines on the gravel with the distances show who lies best.
- Dev: a court to try is a `games.json` board in any tile, never committed from a core branch. `?probe=1` adds `__elmhood.boule()`.

## 63. Snowmen (core area `snowmen`)

From November to March a few of the townsfolk walk the town as snowmen and now and then throw a gentle snowball at the player.

| What | Where |
|---|---|
| Who is a snowman (about one resident in 40, never one on a bicycle or with company), the season, whom they may throw at, when, and the ball's arc and touch (pure, tested) | `apps/client/src/snowmen/rules.ts` |
| The snowmen near the player as the townsfolk hand them over, and when one begins a throw | `apps/client/src/snowmen/state.ts`, called from `townsfolk/Townsfolk.tsx` |
| The model: three balls of snow, coal, a carrot, stick arms, a knitted scarf and hat in the resident's colours | `apps/client/src/snowmen/model.ts` |
| Drawing them, the throwing arm, the balls in the air and the puffs; the splat on the screen; the soft sounds | `apps/client/src/snowmen/Snowmen.tsx`, `splat.ts`, `sound.ts` |

- **They are townsfolk** (section 27): the same walks, the same places on every client; only the drawing is a snowman's (none of their voices either). Who is one follows from the resident's number, so everyone sees the same snowmen; a handful are out at a time.
- **The season** is the lit track's ski season (section 48, `skiSeason`: November to March by the town's date, whatever the weather), so it holds also on a green December day; the snow on the ground stays the weather's.
- **Throwing is each client's own**, at its own player, like the animals' reactions (section 10): nothing is sent, nobody else sees the ball. A snowman throws only at somebody on foot (walking, standing, an emote; not skiing, skating, on a pulka, a bicycle, a board, in a bus or a train, seated, flying), outdoors, not in a game, 4..15 m off, no more than 2 m higher or lower, in front of it. It waits a few seconds after the player comes near, then 15..30 s; no snowman throws within 7 s of another's throw, 20 s after a hit. It stops and turns to the player as for a wave (`e.wave` in `Townsfolk.tsx`), winds up and lets go of the ball in a soft arc; half of the throws are meant to miss.
- **A hit does nothing but show**: a puff of snow, a white splat on the screen's side the ball came from that melts in a second and a half, a soft "pof" on the soundscape's bus (section 26). No harm, no push.
- Dev, in any build: `?snowmen=on` or `?snowmen=off` holds the season whatever the date (`?date=2027-01-15` shows it too). `?probe=1` adds `__elmhood.snowmen()`.
- No celebrations: ordinary winter snowmen.

## 64. Mushrooms in the forest (core area `svamp`)

In the forests around town mushrooms grow at random in their season, to be found while walking about (issue #834). There is nothing more to it: no basket, no money, no shop.

| What | Where |
|---|---|
| The kinds, their seasons (by the town's date, whatever the weather), the trees they grow by, the line when one is found (pure, tested) | `apps/client/src/svamp/season.ts` |
| Where the mushrooms stand today, from the tile's forest trees and the date (pure, tested) | `apps/client/src/svamp/patches.ts` |
| The mushrooms found today (`elmhood:svamp`) and the line at the top | `apps/client/src/svamp/store.ts`, `SvampLine.tsx`, `svamp.css` |
| Drawing the mushrooms near the player (one instanced mesh a kind) and finding them | `apps/client/src/svamp/Forest.tsx`, `models.ts`, `sound.ts` |

- **Kinds:** chanterelle (20 June to October; by birch, spruce, pine), yellowfoot (September to December; by spruce), porcini/Karl Johan (August to mid-October; by pine, spruce, birch) and fly agaric (August to mid-November; by birch and spruce). Out of season nothing grows.
- **Finding one:** walk up to it (1.4 m): a line says what it was ("Du hittade en kantarell!") with a soft pop, and it is gone for you for the day. The fly agaric is poisonous and stays: the line says so.
- **Like the deer, the mushrooms are not network entities:** every client places the same ones from `tile.gen.json` and the date (patches by forest trees, a few mushrooms each, clear of trunks, walls and water). A new day, new patches. What one player finds is their own, kept on the device for the day (`privacy.ts` says so): another player still finds the same mushroom.
- Dev: `?date=2026-09-10` shows high season (chanterelles, porcini, fly agaric); `&pos=690,165` puts you in a forest east of town.

## 65. Develop board (core area `develop`)

**Dev** in the admin page's menu (`elmhood.com/admin/#dev`, a card: `#dev/12`; `#epics`, `#pull-requests`) is the project's own simple board, for admins only, in the admin page's menu and design: every GitHub issue as a card with a work type (Epic, Story, Bugg) and a category, in Backlog, Pågår or Klart. Epics stand above the columns, and whole on a page of their own with their checklist and issues (`develop/epics.ts`, pure, tested); a story or bug is tied to one with a line `Del av #n` and carries its name as a label. Admins make new issues of each type from the board. From a card an admin moves it, sets its type or epic, assigns it to another admin, or sends it to Claude, which starts a Claude Code session on it. Design: `docs/design/develop.md`.

| What | Where |
|---|---|
| Sorting issues (type, category, status), the API, assigning, mail, Claude (pure but for what is handed in, tested) | `packages/protocol/src/develop.ts`, `developTypes.ts` (the page's types), `developSample.ts` (dev without a token) |
| Assignments in D1, the daily forgetting | `deploy/cloudflare/src/develop.ts` |
| `/api/develop`, only for admins | `deploy/cloudflare/src/worker.ts` (`developApi`) |
| The board, the epics and the pull requests: three pages of /admin/ (`src/admin/Admin.tsx` mounts them) | `apps/client/src/develop/Develop.tsx`, `develop.css` |
| The banner in the game ("Dags att jobba!"), in the HUD's one banner (`hud/Banner.tsx`, also "En ny version av spelet finns") | `apps/client/src/tasks/TaskNotice.tsx` |
| GitHub's REST API, one way for the board, the notice board's notes and the wishes | `packages/protocol/src/githubRest.ts` |
| Tables made once per Worker isolate (`onceSchema`, also photos) | `deploy/cloudflare/src/schema.ts` |

- **Pull requests find their epic by themselves** (`.github/workflows/pr-epic.yml`, `tools/scripts/pr-epic.ts`, rules in `packages/protocol/src/prEpic.ts`): when CI starts on a pull request without a line `Del av #n`, it gets one: the epic of an issue it names, else the epic most of its files are about (`EPIC_PATHS`; town tiles 12 or more tiles out are Utökning av samhällen). Write `Del av #n` yourself to choose. An epic made on the board (+ Ny epic) names its own folders in the form, kept in the issue as a section `### Mappar` (`pathsOf`), and those count before `EPIC_PATHS`.
- **GitHub is the state.** The labels say the type (`epic`, `story`, `bug`; else it is guessed) and `pågår`; closed issues are Klart. An open pull request that names `#n` (as "Önskan: #n" does) puts its issue in Pågår, and so does the label `claude`. Only the assignments are kept by the game (D1, `privacy.ts` says so).
- **Who gets in:** only admins see it (moderators don't), and every call under `/api/develop` wants an admin signed in with a passkey within 12 hours, as `/api/admin`. `/api/develop/mine` and `/seen` answer an admin about their own assignments and nobody else anything.
- **Without a token** the board reads the public repository (lists kept 5 minutes, the last ones when GitHub says no) and greys out what would write; assigning still works. Open pull requests are shown on their epics by the workflow's rules (`pullCards`), without writing anything.
- **Secrets** (`deploy/cloudflare/set-develop.sh`, from `server/.env`): `DEVELOP_GITHUB_TOKEN` (fine-grained, this repository, Issues read and write, Pull requests read), and for Claude `CLAUDE_ROUTINE_ID` and `CLAUDE_ROUTINE_TOKEN` (a routine with an API trigger). Without the Claude ones the button says Claude isn't connected.
- Dev: without `DEVELOP_GITHUB_TOKEN` the board shows made-up issues; to be an admin, set your player's `"role"` to `"admin"` in `node_modules/.elmhood-players.json` and sign in with a passkey at `localhost`. Mails are printed by the dev server.

## 66. Trampolines (core area `trampolines`)

The trampolines in the gardens can be jumped on: a mat that throws one up by itself, higher with a press just as one lands, and somersaults and spins in the air (issue #797).

| What | Where |
|---|---|
| The bouncing: the mat, the press in time, how high, when there is time for a trick, the hop on and off (pure, tested) | `apps/client/src/trampoline/bounce.ts` |
| The tricks: their `anim`, how long each takes, what the figure turns (pure, tested; `kuller/animate.ts` turns the figure by it, ours and the others') | `apps/client/src/trampoline/tricks.ts` |
| The local player on one: getting on (X, or a jump onto it) and down where they came from, tested in a Rapier world; run by `player/Player.tsx`, whose camera takes the bouncing calmly | `apps/client/src/trampoline/jumper.ts` |
| Which trampolines there are: the loaded gardens' (`gardens.ts`) and the kit's by hand (`trampoline()` in `yard.ts` hands over its mat, as the hoops do their bicycles) | `apps/client/src/trampoline/mats.ts`, `packages/town-kit/src/trampolines.ts` |
| Drawing the mats: all in one draw call, those somebody is on giving under their feet; the others' sounds | `apps/client/src/trampoline/Trampolines.tsx`, `sound.ts` |
| A way to each from the street: the walk through the fewest hedges, which `plan.ts` opens; a trampoline nobody can get to is left out (tested on every tile) | `apps/client/src/world/gardens/wayIn.ts` |

- **Controls:** Hoppa (Space, the gamepad's A) as one lands; W / S or the stick up and down a somersault, A / D or the stick sideways a spin, held for one after another; X (RB, a tap) down. It never ends badly: a trick begins only when there is time for it before the mat.
- **Nothing new is sent**, and nothing is kept: the others see the place and the `anim` (`tramp`, `tramp-front`, `-back`, `-left`, `-right`). A trick is told a little short of its end, and the figure finishes the turn it is in, so a late message never starts another. Not in a game.
- **A trampoline drawn any other way is scenery.** A tile's own (`-1_+0`, `+1_+1`) becomes one to jump on by using the kit's.
- `?probe=1` adds `__elmhood.tramp()`. Try `?pos=109,23.4,3.14&date=2026-06-10` and press X (the kit's are out April to October, the gardens' all year).

## 67. The flashlight (core area `flashlight`)

A light in the hand for dark evenings: Q, the gamepad's d-pad up, the button with the lamp on a touch screen, "Ficklampa" in the menu.

| What | Where |
|---|---|
| On or off (kept on this device, `elmhood:flashlight`), when it is of use, where it is held (tested) | `apps/client/src/flashlight/state.ts`, run by `player/Player.tsx` |
| Its light: one cone in the light every lit surface already takes from the lamps, no light source and no shadows | `torch`, `torchWay` in `apps/client/src/sky/worldShading.ts` |
| The lamp in the figure's hand, ours and the others' | `flashlight/gear.ts`, through `Avatar.torch` |
| The others' light: a patch on the ground and a glare, the cars' own (`Beams`, `Glare`, `pointsAt` in `sky/headlights.ts`) | `flashlight/others.ts`, used by `net/RemotePlayers.tsx` |

- It exists only in the dark (`light.night` over `DARK`): by day there is no button, the key does nothing and nothing is worked out. Left on, it goes out at dawn and is lit again in the evening. Off, it costs one comparison a pixel at night, inside what the lamps do.
- The others see it from `torch: true` in the player's state, sent only while it shines. It says nothing but that.
- Not in a train or a bus, nor behind a game's own picture (`frozen`), where Q is the game's. It shines through walls: there are no shadows of it.
- Look at it: `?time=23`.

## 68. Animals that follow (core area `pets`)

A dog, a cat or a moose calf that follows a player (issue #830), chosen in the wardrobe (K) and kept with the look, so for members where the wardrobe is (section 20).

| What | Where |
|---|---|
| Which one: `pet` in the look, the last digit of a `k3…` look code (without an animal the code is `k2…` as before; tested) | `packages/protocol/src/look.ts` (`PETS`) |
| How it follows: in the owner's own footsteps, 1.3 m behind and half a metre to the left, up to a bicycle's speed; waiting, sitting, turning up, being glad (pure, tested) | `apps/client/src/pets/follow.ts` |
| Who has one, and what makes it wait (pure, tested) | `apps/client/src/pets/owners.ts` |
| The models' parts and their poses, in town and in the wardrobe's picture (tested) | `apps/client/src/pets/models.ts`; the dog's shapes `wildlife/dogModel.ts` (the townsfolk's too), the cat's `catModel.ts`, the moose's `mooseModel.ts` |
| Drawing them: a draw call for each part of each kind there is | `apps/client/src/pets/Pets.tsx`, with `wildlife/pool.ts` and `gait.ts`, which the herds use too |

- **The server knows only which animal**, and only as a digit of the look code it passes on. Where the animal is each page works out from how it draws the owner, so two pages may differ by a step; never send its place.
- It needs no way of its own: it goes where the owner went, so through doors, up stairs and over bridges. Its height is the owner's there, with the terrain's difference for the half metre to the side. It isn't solid.
- **It waits where it is** while its owner plays a game (at a board or a table), is in a bus or a train, on the chairlift, a board, a pulka or a trampoline, or in the air. Then it runs after them the way they went; when that is more than 40 m, or the owner jumped or took a lift, it turns up beside them. It runs along with a bicycle, skis and skates. In kurragömma it isn't there, as it would give its owner away; nor are a blocked player's, or those of another world (Liatorp Adventures).
- An emote makes it glad (a dog goes round); at a fart it shakes its head.
- A dog and a cat have their owner's hair colour. A new kind: a value last in `PETS`, its model in `MAKE`.
- **At most 12 are drawn (8 on a touch screen)**, the nearest within 45 m; nothing is made or drawn while nobody near has one.
- Dev, in any build: `?pets=off` leaves them out, `?pets=25` adds 25 that go round on the station square (`pnpm perf --spots square --query pets=25`). `?probe=1` adds `__elmhood.pets()`.

## 69. Selfies (core area `selfie`)

A selfie with one's friends (issue #826): the emote wheel's last one (E, the Hälsa button on a touch screen), "Selfie med kompisarna" in the menu, the gamepad's d-pad down.

| What | Where |
|---|---|
| Where the phone is held, what of the screen is the picture (4:3, upright on an upright screen), the words and the file's name (pure, tested) | `apps/client/src/selfie/frame.ts` |
| Open or not, the countdown, the picture, saving it; who is a friend | `apps/client/src/selfie/state.ts` |
| Taking the picture out of a frame, the card round it with the place's name (the corner's, `hud/where.ts`) and the day, the screen | `apps/client/src/selfie/Selfie.tsx` |
| The phone others see in one's hand (anim `selfie`) | `apps/client/src/selfie/gear.ts`, hung on by `kuller/avatar.ts` |

- It is photo mode (`view.photo`) with the camera pinned (`player/pin.ts`) in the outstretched hand. A, D, the mouse, a finger or the stick turn one round, and so choose what is behind; looking up or down moves the phone. Space (the gamepad's A) counts down from three.
- **Friends** who stand still within 9 m turn to the phone, and two in three wave at the countdown: on the taker's screen alone, nothing is sent and they aren't moved. The others only see that somebody holds a phone out.
- **Nothing is kept or sent by us.** The picture is the page's until it is saved on the device or thrown away; there is no upload and no sharing: keep it that way. No name is on it: name tags and speech bubbles are off while one aims. Whom one blocks isn't drawn.
- Only on one's own two feet and not in a game.
- `jpegOf` (`apps/client/src/canvas.ts`) makes the file, for the photo page too.

## 70. Rare cars (core area `special-cars`)

One driving car in forty-five is a rare one (issue #676): Ärtan (a little round one with a suitcase on its roof), Blixten (low, electric, a wing), Mullret (stripes, a scoop, a big engine) and Drömåket (a long cruiser with fins). Shapes and names are the game's own: no real make, name or badge, here or in a new one.

| What | Where |
|---|---|
| Which car is rare, the four (their numbers for `carBody`, what is added to them, their sound), making and drawing them | `apps/client/src/traffic/rare.ts` (tested) |
| Which of them this player has seen (`elmhood:rare-cars`, on the device) and the line the first time, for the rare townsfolk too | `apps/client/src/sightings.ts` (tested) |
| Their engines, heard out to 110 m | `rareSound` in `ambience/town.ts`, `v8`, `whine` and `putter` in `engine.ts` |

- **The simulation knows nothing of it**: which car is rare follows from its number, as its paint does, so everybody sees the same one and nothing is sent. There is one for each of the simulation's four lengths, and it is just as long. Whatever draws, bumps into or hears a driving car asks `rareOf` or `drivenModel`, never `modelOf` alone. Parked cars are never rare.
- A model is made when the first of its kind comes in sight, in a fleet of its own: nothing before that.
- Dev, in any build: `?rare=all` makes every driving car one.
- A short line at the top for a moment, for anything that has one to say: `say(text)` (`hud/say.ts`).

## 71. Swimming (core area `swim`)

One rule at every water with a level (`waterAt`, section 44), so no tile says anything of it. Design: `docs/design/swim.md`.

| What | Where |
|---|---|
| When one swims, how fast, how warm the lakes are by the date, how far out one may be, the others' `anim` (pure, tested) | `apps/client/src/swim/rules.ts` |
| The local player in the water: floating, diving, jumping in, climbing up on a jetty, swimming ashore from the cold; tested in a Rapier world; run by `player/Player.tsx` | `apps/client/src/swim/swimmer.ts`; what it asks of the world and the line on the screen: `state.ts`, `SwimHud.tsx` |
| The bathing places with their jetties: plain data, with a mark each on the map (`bathPois`); a jetty's own frame (pure, tested) | `apps/client/src/swim/places.ts`; `jetty.ts` |
| Rings and drops round every swimmer near, the sounds, the jetties drawn and solid | `apps/client/src/swim/Swim.tsx`, `sound.ts` |
| The figure's strokes, floating, diving and the cannonball | `apps/client/src/kuller/animate.ts` |

- **Controls:** walk out and one swims by oneself; W or the stick, Shift or Spring faster, Hoppa dives (under for 1.5 s). Off a jetty running is a header, walking a cannonball. Swim against a jetty and one climbs up.
- **Safe for children:** nobody drowns or is hurt, not farther than 70 m from where one can stand, and in cold water (under 12 °C: mid-October to early May, by the date) one swims ashore by oneself after 12 s.
- **Nothing new is sent**, and nothing is kept: `swim`, `swim-float`, `swim-under`, `swim-dive`, `swim-bomb` in `anim`. The place in the water isn't saved.
- During a game the deep water is closed as before; bicycles, boards and pulkas never go in.
- A new bathing place is a line in `places.ts`; `places.test.ts` holds that its jetty begins on land and ends over water deep enough to jump into.
- `?probe=1` adds `__elmhood.swim()`. Try `?date=2026-07-10` and the map's 🏊, `?date=2027-01-15` for the cold.

## 72. Rare townsfolk (core area `rare-people`)

One grown resident in a hundred and twenty is somebody out of the ordinary (issue #676): Kråkan (a black bird who flaps), Sportisen (always jogging, with a headband), Glittret (in gold, dances) and Rymdis (in a space suit). Names and looks are the game's own: no film, comic or real person, here or in a new one.

- Who is, what they wear, how they go and what they do: `apps/client/src/townsfolk/rare.ts` (tested); drawn by `Townsfolk.tsx` as any figure, in a costume of `kuller/costume.ts`.
- **They are townsfolk** (section 27): the same walks at the same places on every page, from the resident's number, as the snowmen are. Never a child, nor anybody on a bicycle or with company. Nothing is sent.
- When the player comes within 7 m they stop, turn and do their thing for a few seconds, at most every 40 s: each page's own, like a wave. The first time each is seen a line says so (`elmhood:rare-folk`, on the device).
- Dev, in any build: `?rare=all` makes every grown one on foot rare, and every car.

## 73. The boat over Möckeln (core area `boat`)

A small passenger boat, made up, between Bökhult, Möckelns badplats and Diö (issue #794), from the jetties of section 71. Design: `docs/design/boat.md`.

| What | Where |
|---|---|
| Its way, its speed and its timetable: where each boat is at a moment (pure, tested on the real lake: deep water under the whole hull, clear of the shores, the jetties and each other) | `apps/client/src/boat/route.ts` |
| What it is like inside: deck, gate, benches, where one gets on and off (pure) | `apps/client/src/boat/plan.ts` |
| Riding it: aboard, a bench, off, the line about the next jetty and the next boat; what is solid of it (tested in a Rapier world) | `apps/client/src/boat/riding.ts`, on `vehicles/deck.ts`; run by `player/Player.tsx` |
| Drawing it, its wake, and the sign with the next departures at each jetty | `apps/client/src/boat/model.ts`, `Boat.tsx`, on `world/timeSign.ts` |

- **By the shared clock**, like the trains: a round takes 40 minutes, two boats half a round apart, so one leaves Bökhult and Diö at :00, :20 and :40, day and night. Nothing is sent and nobody steers it.
- It goes 18 m/s over the lake and 3.5 within 60 m of a jetty, always with its port side, where the gate is, to the jetty.
- **The gate is open only near a jetty** (`GATE_NEAR`), where whoever jumps in can swim ashore. Elsewhere it is shut, and nobody gets over the rail: what is solid of it is higher than what is drawn.
- **Who is aboard** says so in their state as in a train (`aboard`, `packages/protocol/src/aboard.ts`: the boat's name for the train's, one car), and the others draw them at that place in the boat as it is on their page (`vehicles/along.ts`); at 18 m/s their place in the world would be metres late. So the server's seat table gives a bench place to one player.
- A swimmer beside it climbs up on it as on a jetty (`decksAfloat`). A place on the boat isn't saved: a reload lands where one last stood on land.
- After a change to the way: `route.test.ts` says where it is too near a shore, a jetty or the other boat, and whether it still keeps the timetable.
- Dev, in any build: `?boat=600` has the boats 600 s further on in their round. `?probe=1` adds `__elmhood.boat()`.

## 74. The taxis (core area `taxi`)

Three taxis stand in a rank by the station, and whoever gets into one drives it (issue #796). Driving, they get calls: somebody wants to go from one place to another, and pays (#827). Design, with what was measured: `docs/design/taxi.md`.

| What | Where |
|---|---|
| The rank: where, which way, how many. Plain data, a guess of the place; moving it is `RANK` alone | `apps/client/src/taxi/rank.ts` |
| What the taxi stops for: people and animals on its way or stepping into it, a zebra with somebody at it, a closed level crossing (pure) | `apps/client/src/taxi/ahead.ts` |
| Driving it: the bicycle's going (`bikes/ride.ts`) with a car's numbers, a box cast ahead against what is solid, a ray under each axle, pulling out of the rank; tested in a Rapier world, and along the streets of the middle of town | `apps/client/src/taxi/car.ts`, `car.test.ts`, `streets.test.ts` |
| What is round it in the loaded town: who is near, the zebras, the street's limit | `apps/client/src/taxi/around.ts`, `lanes.ts` |
| Every taxi and where it is now, for the drawing (`traffic/Cars.tsx`, in the cars' own fleet), the bodies (`TaxiBodies.tsx`, `traffic/carBodies.ts`), the sounds and the townsfolk at the kerb | `apps/client/src/taxi/taxis.ts` |
| Trips: the stops (open places with a door by a street), who is fetched where, the pay; the quickest way along the lanes, found a piece at a time (pure, tested in the real town) | `apps/client/src/taxi/trips.ts`, `route.ts`, `trips.test.ts` |
| A trip as it goes: the call, the line on the street and the ring where one stops, whoever is driven, their words, the pay (loaded when somebody first drives) | `apps/client/src/taxi/TripRun.ts` (tested), `Trips.tsx`; the HUD `TaxiHud.tsx` |
| The town's cars stop a car's length short of a driver, and don't take one for somebody at a zebra | `drives` in `packages/traffic/src/people.ts`, from the anim `drive`, or `taxi` with somebody in the back (`atWheel` in `packages/protocol/src/drive.ts`) |

- **Nobody is hit.** The car brakes by itself, whatever the driver does, for everybody `ahead.ts` is given. **Whatever new moves about in the town and can be met in a street goes into the physics' feeds** (section 13): that is where the taxi has them from. Who jumps out too near is pushed aside as by any car: no harm, no sound of a crash, no points. Never a reason to drive at anybody, and no player rides with another.
- **To the server a taxi is a bicycle** (section 32), as a board is: its id is its bay. New is only that a ridden thing may be sent home from anywhere (`leaveAt` with its own id): a taxi left in a street drives back to the rank; left beside one it stands there until nobody has been near for 3 minutes. Nothing is kept.
- **Driving:** W and S gas, brake and back, A and D (or where one looks) steer, Hoppa brakes, X gets out, V looks out of it, R "Till vägen" when it is stuck or the wrong way round. The street's own limit, never over 50; 30 through a junction, 15 in a yard, 7 on grass. It comes down in speed by itself when it is turned hard. Not in a game; the border and deep water stop it.
- **A trip is the driver's own**: the others see a head in the back seat and the sign on the roof go out, nothing more. No clock, no failing, no money lost; the kronor go into the one purse (`wallet/`), 10 and 1.10 per 100 m, 5 more when the driver hasn't braked hard. Getting out, or driving out of Älmhult's streets, ends it unpaid. **Nobody is fetched or left at a school or a preschool**, and never a player.
- A lane too near something for a car is in `TIGHT` in `streets.test.ts`: the list only gets shorter.
- `traffic-soak.ts --drivers 3` has such drivers among the town's cars; one in eight of a load test's players drives while there is a taxi left.
- `?probe=1` adds `__elmhood.taxi()`. Try `?pos=58.4,-29.6,0.2` and press X.

## 75. Water skiing at Bökhult (core area `waterski`)

From the jetty in Bökhult, behind a motorboat the game drives (issue #793). Design: `docs/design/waterski.md`.

| What | Where |
|---|---|
| The way: a lead out from the jetty, then a loop; where the boat of a skier is, from the skier alone; whether the passenger boat is in the way (pure, tested on the real lake) | `apps/client/src/waterski/track.ts`, on `vehicles/loop.ts` |
| The skiing: up out of the water, the swing on the rope, the wake, a hop, a trick, a fall, keeping clear of those ahead (pure, tested) | `apps/client/src/waterski/ski.ts` |
| The local player on it, and what is said; run by `player/Player.tsx` | `apps/client/src/waterski/skier.ts`, `state.ts`, `WaterskiHud.tsx` |
| The motorboats, ropes and wakes drawn | `apps/client/src/waterski/Waterski.tsx`, with `vehicles/hull.ts` |
| The figure's pose; the skis | `kuller/animate.ts`; `elljus/gear.ts` (without the poles) |

- **Controls:** A, D or the stick swing one out; Shift or Spring a faster boat; Hoppa, best over the wake; in the air W, S a somersault and A, D a spin; X back to the jetty. What was held to steer over the wake starts no trick: let go first.
- **A boat for each skier, and nobody sends it.** Others hear only the `anim` (`wski`, `wski-front` and the like, `wski-wait` in the water): the rope is always tight and 12 m long, so the boat is that far ahead of the skier on the way. Whatever moves the skier must keep that (`Ski.place`). At most four boats are drawn, the nearest; of the others only the skier.
- **Safe for children:** a trick begun too late is a splash, and the boat comes back by itself. A boat slows and stops for swimmers and other skiers ahead of it. Who does nothing for 75 s is put on the jetty. Nobody starts while the passenger boat crosses the lead (`leadFree`).
- All year: in a wetsuit while the lake is cold (`wear.ts`). A place out there isn't saved.
- `?probe=1` adds `__elmhood.waterski()`.

## 76. The hot-air balloon (core area `balloon`)

A balloon over the middle of town, the first Saturday of every month, a flight every half hour from 10 to 20 (issue #682). Design, with what was measured: `docs/design/balloon.md`.

| What | Where |
|---|---|
| Which days it flies, when each flight goes, its three ways and where it is at a moment, the burner, and what weather it stays down in (pure, tested on the town's own houses and trees) | `apps/client/src/balloon/flight.ts` |
| The basket: what is solid of it, its gate, how many it has room for (pure) | `apps/client/src/balloon/plan.ts` |
| Riding it, and what is said on its field; tested in a Rapier world | `apps/client/src/balloon/riding.ts`, on `vehicles/deck.ts` |
| Drawing it: the envelope lit from inside, the basket, packed on other days; its sign | `apps/client/src/balloon/model.ts`, `Balloon.tsx` |
| Its burner, and the town fainter the higher one is; its mark on the map, with when it flies | `ambience/town.ts` (`burnerSound`, `aloft`); `balloonPoi` in `map/pois.ts` |

- **By the shared clock**, as the boat: everybody sees it in the same place, and nothing about it is sent. A rider says `aboard`, so the others draw them where they stand in it.
- **Whoever is in it stays in it** until it is down: the gate is shut, the edge is solid far over what is drawn, and a page that stood still finds them where they stood. A place in it isn't saved: a reload wakes on the field.
- It has room for eight, but only the gate says so: with nobody on the server counting, a ninth may slip in, and is never put out.
- Called off for wind, thunder, fog, heavy rain or snow in the forecast's hours (`badWeather`), before it goes and never in the air. The sign says why.
- After a change to a way or a new tall thing in town: `flight.test.ts` says what it comes too near.
- Dev, in any build: `?balloon=<min>` makes every day a flying day, the timetable so many minutes on. `?probe=1` adds `__elmhood.balloon()`. Try `?balloon=0&pos=-336,-412,-1.57`.

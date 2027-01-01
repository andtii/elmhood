# AGENTS.md: rules for agents working on Elmhood

Elmhood is a multiplayer 3D model of Älmhult. Many agents work on it at once. These rules
keep their work from colliding: **each agent owns some folders and writes only inside them.**
The rules of each part of the game are in files of their own, in the table at the end: read yours before you start.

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
   `git grep -n` in `packages/` and `apps/client/src/`, the tables in this file and in `docs/agents/`, and the closest thing that already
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
| Lifting a card and putting it down, with mouse, pen or finger (the Dev board) | `apps/client/src/cardDrag.ts` |
| Whether a point is in a ring (a footprint, an area) | `packages/protocol/src/ring.ts` (`inRing(ring, x, z)`) |
| A match over the network: seats, dropping out, joining under way, smooth movement | `packages/gamekit/` (`docs/design/game-engine.md`): a new game fills in its rules, nothing else |
| The rules of the games played on it | `packages/sports/` |
| The ground's height between the samples of a grid, as its mesh is drawn | `packages/protocol/src/gridHeight.ts` |
| Something dug out of a tile's ground (a drive down to a cellar): the hole's height, which `sampleGrid` and `heightAt` go by; the ground's own triangles cut along it, with no shader that leaves pixels out | `packages/protocol/src/sunk.ts`; `digOut` in `apps/client/src/world/ground/cellarDrive.ts` |
| Something flat laid on the ground (a path, a road out in the country): cut at the ground's own triangles, so the grass never comes up through it; a flat piece cut along a line; a path laid by hand in a `tile.tsx` (`gravelPath`, `layOn`); a line as a strip, mitred at its bends (`strip`) | `apps/client/src/world/ground/cut.ts`, `laidPath.ts`, `strip.ts` |
| A tile as the game has it: its data with what was seen of its houses, streets and paths; the same read from `town/` by a script | `apps/client/src/world/asLoaded.ts`; `tools/scripts/loadedTiles.ts` |
| Building parts, yards, roofs, materials for anything in the town | `packages/town-kit/` (section 5) |
| A small model of three.js' shapes, each part in one colour: `painted`, `joined`, `rod` (a figure's gear, a bicycle, an animal) | `apps/client/src/world/painted.ts` |
| Cars' lanes and motion | `packages/traffic/` |
| Where each bus is at a moment, its waits at level crossings, the next departures | `packages/buses/` (section 16) |
| sin, cos, atan, acos, exp for code the server compiles too (Velt has none); a game's step has quicker ones in `packages/gamekit/src/num.ts` | `packages/protocol/src/trig.ts` |
| Boards, lobbies and invitations for games; the row for the computer's strength (`Levels.tsx`) | `apps/client/src/games/` (section 36) |
| Panels, menu, prompts, banners | `apps/client/src/hud/` (section 21) |
| A vehicle people ride standing, walking about and sitting (the buses, the boat, the balloon): its frame and what is inside, the seat near, the camera kept in it (pure); its rider, and which one the player rides now (`ridden`, `seated`: ask these, not one kind's); the others drawn at their place in it (`ridesAlong`); X's prompt and the line (`vehicleUi`, `sayRide`); boxes that move as one with a floor that carries (the buses, the boat, the lifts); an open deck with a gate, getting on, off and staying aboard (the boat, the balloon) | `apps/client/src/vehicles/cabin.ts`, `rider.ts`, `along.ts`, `ui.ts`, `VehiclePrompt.tsx`; `physics/movingBoxes.ts`; `vehicles/deck.ts` |
| A closed way something drives round (the boat over Möckeln, the water skiers' boats): its corners rounded, even samples, its speed in the bends and at its calls, where it is after so many seconds; a boat's hull and its wake | `apps/client/src/vehicles/loop.ts`; `vehicles/hull.ts`, `vehicles/wake.ts`, `world/water/wash.ts` |
| The dark patch where something that moves meets the ground (cars, buses, people, animals), all in one draw call: `standsAt`, `underCar`, pushed every frame; `?contact=off` leaves them out; under what stands still (benches, posts, bicycles): `stillPatches.put`, once | `apps/client/src/world/contact.ts`, `stillPatches.ts` |
| A search for a way: the heap it takes the nearest from, ties the same everywhere (the townsfolk's walks, the taxi's streets) | `packages/walk/src/heap.ts` |
| A full-screen game of its own behind a portal in the town (`berget/`, `flyg/`, `bmx/`): where the portal is offered and walked into (`place.ts`), when it is drawn and the town at rest behind the game (`portal.ts`), keys, gamepad and touch stick (`controls.ts`), what bleeds of the light (`post.ts`), how large the picture is drawn (`pace.ts`), its models packed and read (`models.sh`, `pack.ts`, `models.ts`), the skeleton of whoever rides (`body.ts`) | `apps/client/src/portalgame/` |
| The view held first-person where the camera behind has no room, and what the player had given back after (`OwnEyes`: halls, lifts, tunnels); whether one is in a tunnel: any the map has, with its roof overhead (`InTunnel`, `byTunnel`) | `apps/client/src/player/ownEyes.ts`, `inTunnel.ts`, `TunnelEyes.tsx` |
| A flame (a burner's, a wood fire's) and its light on what stands round it | `apps/client/src/world/flame.ts` |
| Points along a track or trail; a painted sign on two posts, one with the next departures on it, and one that points the way; taking a collider away by its handle | `apps/client/src/world/alongLine.ts`, `world/postSign.ts`, `world/timeSign.ts`, `world/arrowSign.ts`; `physics/dropCollider.ts` |
| How often one address (or player) may send something: so many an hour, a minute, a gap between two; in memory only | `packages/protocol/src/addressLimiter.ts` (`AddressLimiter`) |
| One of the Worker's APIs in `pnpm dev`: a `handle*(req, …)` as a Vite plugin (`devApi`, `asRequest`); what it keeps, in a git-ignored JSON file (`devFile`, `devList`) | `apps/client/vite.config.ts`; `tools/scripts/devFile.ts` |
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
| `pnpm wt done` | The worktrees whose pull request is merged, with their size and the command to remove each, or what to look at first (local commits, unsaved files, a running program, raw data). Only a list; `pnpm release` shows it before its verdict |
| `pnpm wt remove <lane>` | Remove the worktree; release the claim once the branch is merged (`--release` to release anyway). It stops, and says which, at files not committed and at commits that aren't in the merged pull request; `--force` drops them |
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
| `pnpm run fetch lm-laser`, `pnpm build-lm-roofs [--apply] [--theirs] [--rest]` | Älmhult's walls and roofs as Lantmäteriet's laser measured them, into `town/roofs.gen.json` and on the tiles (`heightSource` `laser`); `--apply` only puts them on, without the raw data, `--theirs` measures only those `build-lm-houses` has just added, `--rest` only those without a roof. `docs/design/lm-houses.md` |
| `node src/build-house-offsets.ts <id>...` in `tools/pipeline` | How far the houses of these tiles lie from where the laser saw their roofs, into `town/house-offsets.gen.json`; every build of the pipeline then has them moved. Then `build-tile` and `build-streets`. `docs/design/lm-houses.md` |
| `pnpm build-places` | Regenerate `town/places.gen.json` (section 25) |
| `pnpm build-streets` | Regenerate `town/tiles/*/streets.gen.json` (section 28) |
| `pnpm refuse [--town dio] [--why]` | The refuse truck's ways, `town/refuse/*.json` (section 80); some ten minutes for Älmhult |
| `pnpm build-tile <id>` | Regenerate `town/tiles/<id>/*.gen.json` (deterministic) |
| `pnpm apply-landforms [<id>...]` | Put new landforms (section 54) on the tiles already built, without the raw data |
| `pnpm test` | All tests: the client's (`pnpm test:client`), then the other packages' and `tools/scripts/*.test.ts` (`pnpm test:rest`). CI runs them side by side, the client's in three shares dealt by how long they take (`--shard 1/3`, `apps/client/testShares.ts`; the last one after the other tests, in their job), the server's in one (`tools/scripts/server-tests.ts`: many files in one program, so a test may not count on being the first; one about what the whole program keeps goes in `ALONE`). A test that needs the ground of every tile as it is drawn goes in `world/ground/everyTile.test.ts`, which makes it once for all of them (it takes a quarter of a minute); in a loop over the town count the faults and call `expect` once, not once an item. |
| `pnpm wt new\|list\|done\|remove\|release\|ports` | Worktrees per lane (section 2) |
| `pnpm claim <id\|core:<area>> --agent <name> [--release] [--note "…"]`, `pnpm claim --list` | Claims on the `claims` branch |
| `pnpm typecheck` | TypeScript check of the client and the town; then of `tools/` (the pipeline too), where so far only names and imports that aren't there fail and the rest is counted (`node tools/scripts/typecheck-tools.ts --all` lists it) |
| `pnpm check:browser` | Build the client and server and play the build in headless Chromium (section 17) |
| `pnpm browser:round` | Every tile, room and game's board of all towns in a browser, day and night, for errors in the console (section 17); by hand, never in CI |
| `pnpm browser:moves` | A page that runs, cycles, drives a taxi, runs into a village, rides a bus and a train, jumps between the towns and plays a match, and every time it is held up over 50 ms: how long, where and by which function (section 29); by hand, never in CI |
| `pnpm photos list\|get\|compare\|done` | Photo jobs: photos of the real town to build from (section 34) |
| `pnpm perf` | What a frame draws and costs, at fixed spots (section 29) |
| `pnpm news new\|picture\|check\|list` | What players hear of your change (section 41) |
| `pnpm card` | The picture shared links show, and the icons (section 55) |
| `pnpm audit:town [<id>...]` | What looks wrong in Älmhult and the region's towns (some 3 minutes; `--town diö`, `--town almhult`: one of them), found by itself, the most seen first, each with a `?pos=` link: grass in a roadway, a hedge on a pavement, a door in the air, a path that ends in nothing (`--kind <kind>`, `--top <n>`, `--json <file>`). It makes the tiles as the client does (`tools/scripts/town-audit.ts`, its rules in `townRules.ts`, pure, tested). `--alike` says how alike neighbours are, seen and made up (`alike.ts`). `--streets` lists instead, street by street, how many homes nobody has looked at in life yet, and of how many the openings and the garden are seen (`streetsLeft.ts`). `--gardens` lists instead what in the gardens can't be so: a fence through a house, a thing in a drive or on a pavement, a door no path leads to (`gardenRules.ts`); "(seen)": as a line in `looks.ts` lays it out. What is made by hand (`building.tsx`, `tile.tsx`) it builds as the client does and goes by its triangles on the drawn ground (`madeRules.ts`): air under a wall, a door in the air or the ground or with something before it, a thing that hangs, stands in a roadway or goes through a house. What somebody has looked at and is right as it is goes in `auditRight.ts` with why, and is found no more. A list to work from, not a gate |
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

## The rest, a file each: read yours before you start

What every lane needs is in this file. What only one part of the game needs is a section in a file of its own in `docs/agents/`:
**before you change something, read the section it is in**, and before you make something new, search them all for it
(`git grep -n "<word>" docs/agents`). They aren't loaded by themselves. "Section 44", here and in the code, is the number in this table.

- What you learn or add about a part goes in its file, **not here**: every agent carries this file in every request it makes, so it
  stays under the size `tools/scripts/agents.test.ts` allows. Say what the next agent has to know, not how it came about.
- A new part gets the next free number: a file, and a line in this table (the same test sees that both are there).

| Section | What (core area) | File |
|---|---|---|
| 5 | Detailing a building | `docs/agents/05-building.md` |
| 6 | Hand-placed props: tile.tsx | `docs/agents/06-tile-props.md` |
| 9 | Railway and trains (`rail`) | `docs/agents/09-rail.md` |
| 10 | Wildlife (`wildlife`) | `docs/agents/10-wildlife.md` |
| 11 | Commuters (`commuters`) | `docs/agents/11-commuters.md` |
| 12 | Voice (`voice`) | `docs/agents/12-voice.md` |
| 13 | Physics (`physics`) | `docs/agents/13-physics.md` |
| 14 | Traffic (`traffic`) | `docs/agents/14-traffic.md` |
| 15 | Planes (`planes`) | `docs/agents/15-planes.md` |
| 16 | Buses (`buses`) | `docs/agents/16-buses.md` |
| 17 | Browser check (`ci`) | `docs/agents/17-ci.md` |
| 18 | Halls and the idea wall (`hall`) | `docs/agents/18-hall.md` |
| 19 | Town map (`map`) | `docs/agents/19-map.md` |
| 20 | Accounts and who is who (`accounts`) | `docs/agents/20-accounts.md` |
| 21 | HUD (`hud`) | `docs/agents/21-hud.md` |
| 22 | Event billboard (`billboard`) | `docs/agents/22-billboard.md` |
| 23 | Radio (`radio`) | `docs/agents/23-radio.md` |
| 24 | Sky, light and weather (`sky`) | `docs/agents/24-sky.md` |
| 25 | Places and opening hours (`places`) | `docs/agents/25-places.md` |
| 26 | Sounds of the town (`ambience`) | `docs/agents/26-ambience.md` |
| 27 | Townsfolk (`townsfolk`) | `docs/agents/27-townsfolk.md` |
| 28 | Streets (`streets`) | `docs/agents/28-streets.md` |
| 29 | Performance (`perf`) | `docs/agents/29-perf.md` |
| 30 | Townsfolk voices (`townsfolk-sound`) | `docs/agents/30-townsfolk-sound.md` |
| 31 | Chat (`chat`) | `docs/agents/31-chat.md` |
| 32 | Bicycles (`bikes`) | `docs/agents/32-bikes.md` |
| 33 | Hallandsvägen's bridge and its ramps (`bridge`) | `docs/agents/33-bridge.md` |
| 34 | Photo jobs (`photos`) | `docs/agents/34-photos.md` |
| 35 | Moderators and admins (`admin`) | `docs/agents/35-admin.md` |
| 36 | Games at a board (`games`) | `docs/agents/36-games.md` |
| 37 | Vattentornet: the lift, the parachute and the wings (`glide`) | `docs/agents/37-glide.md` |
| 38 | Friends (`friends`) | `docs/agents/38-friends.md` |
| 39 | Lifts (`lifts`) | `docs/agents/39-lifts.md` |
| 40 | Bangolf (`minigolf`) | `docs/agents/40-minigolf.md` |
| 41 | Wishes and news (`wishes`) | `docs/agents/41-wishes.md` |
| 42 | Arcade (`arcade`) | `docs/agents/42-arcade.md` |
| 43 | Music player (`music`) | `docs/agents/43-music.md` |
| 44 | The region and how it loads (`loading`, `region`) | `docs/agents/44-loading.md` |
| 45 | Team games on a court: innebandy, fotboll and ishockey (`innebandy`, `hockey`) | `docs/agents/45-innebandy.md` |
| 46 | Badminton (`badminton`) | `docs/agents/46-badminton.md` |
| 47 | Trails on the map (`trails`) | `docs/agents/47-trails.md` |
| 48 | The lit track (`elljus`) | `docs/agents/48-elljus.md` |
| 49 | Pool (`pool`) | `docs/agents/49-pool.md` |
| 50 | Ice rinks (`skating`) | `docs/agents/50-skating.md` |
| 51 | Shuffleboard (`shuffleboard`) | `docs/agents/51-shuffleboard.md` |
| 52 | Sitting down (`seats`) | `docs/agents/52-seats.md` |
| 53 | Skateboards, longboards and kick scooters (`skateboard`) | `docs/agents/53-skateboard.md` |
| 54 | Paradisbacken: sledding, MTB, BMX, the chairlift and Paradisfjället (`landforms`, `sledding`, `mtb`, `paradis`, `fjallet`) | `docs/agents/54-landforms.md` |
| 55 | The card, the tags and the icons (`share`) | `docs/agents/55-share.md` |
| 56 | Pingis (`pingis`) | `docs/agents/56-pingis.md` |
| 57 | Level crossings (`crossings`) | `docs/agents/57-crossings.md` |
| 58 | Hjältedagen (`heroes`) | `docs/agents/58-heroes.md` |
| 59 | Liatorp Adventures (`adventure`) | `docs/agents/59-adventure.md` |
| 60 | Folkets Hus' programme (`folkan`) | `docs/agents/60-folkan.md` |
| 61 | Bowling (`bowling`) | `docs/agents/61-bowling.md` |
| 62 | Boule (`boule`) | `docs/agents/62-boule.md` |
| 63 | Snowmen (`snowmen`) | `docs/agents/63-snowmen.md` |
| 64 | Mushrooms in the forest (`svamp`) | `docs/agents/64-svamp.md` |
| 65 | Develop board (`develop`) | `docs/agents/65-develop.md` |
| 66 | Trampolines (`trampolines`) | `docs/agents/66-trampolines.md` |
| 67 | The flashlight (`flashlight`) | `docs/agents/67-flashlight.md` |
| 68 | Animals that follow (`pets`) | `docs/agents/68-pets.md` |
| 69 | Selfies (`selfie`) | `docs/agents/69-selfie.md` |
| 70 | Rare cars (`special-cars`) | `docs/agents/70-special-cars.md` |
| 71 | Swimming (`swim`) | `docs/agents/71-swim.md` |
| 72 | Rare townsfolk (`rare-people`) | `docs/agents/72-rare-people.md` |
| 73 | The boat over Möckeln (`boat`) | `docs/agents/73-boat.md` |
| 74 | The taxis (`taxi`) | `docs/agents/74-taxi.md` |
| 75 | Water skiing at Bökhult (`waterski`) | `docs/agents/75-waterski.md` |
| 76 | The hot-air balloon (`balloon`) | `docs/agents/76-balloon.md` |
| 77 | The graffiti wall (`graffiti`) | `docs/agents/77-graffiti.md` |
| 78 | The concert in the park (`konsert`) | `docs/agents/78-konsert.md` |
| 79 | Hälsningstavlan (`halsning`) | `docs/agents/79-halsning.md` |
| 80 | The refuse truck (`refuse-truck`) | `docs/agents/80-refuse-truck.md` |
| 81 | The jump plane at Älmhults flygfält (`airplane`) | `docs/agents/81-airplane.md` |
| 82 | Following a friend (`follow`) | `docs/agents/82-follow.md` |
| 83 | Fishing off a jetty (`fiske`) | `docs/agents/83-fiske.md` |
| 84 | The monster truck track (`monstertruck`) | `docs/agents/84-monstertruck.md` |
| 85 | Basket 3 mot 3 (`basketmatch`) | `docs/agents/85-basketmatch.md` |
| 86 | The outdoor gym (`utegym`) | `docs/agents/86-utegym.md` |
| 87 | The beach on Menorca (`menorca`) | `docs/agents/87-strand.md` |
| 88 | The fireplaces one can light (`grill`) | `docs/agents/88-grill.md` |
| 89 | BMX in the old factory in Diö (`bmx`) | `docs/agents/89-bmx.md` |

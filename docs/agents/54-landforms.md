# 54. Paradisbacken: sledding, MTB, BMX, the chairlift and Paradisfjället (core areas `landforms`, `sledding`, `mtb`, `paradis`, `fjallet`)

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
- **Keys**: A/D steer, and spin in the air; W tucks, and in the air flips forward; S brakes, and in the air flips back; hold Space and let go to jump; Shift or E boosts; J K L I (or 1–4) grab; R restarts; Esc pauses; sound and the way out are the bar's (section 36). A gamepad and the touch stick and buttons do the same. Tricks fill the boost meter, a full one gives turbo (free boost, double points), and the rings give boost.
- `?probe=1` adds `__elmhood.fjall()`, which gives open, prompt and the run (mode, place, speed, score, draw time, calls and triangles); `__elmhood.fjall('board')` starts a run while it is open. Try `?pos=-1711,-985`.

### The new Paradisfjället: an open mountain, what the portal leads to (the one above: `?fjallet=gammal`)

The same portal, another game: one large mountain, 790 m of it, ridden freely from the top on skis or a snowboard, down through the piste, the forest, the ravine or the avalanche's slope to OakValley Ski resort. Everything is in `apps/client/src/berget/`; `/fjallet.html` opens it alone in dev, and `?matt` shows what a picture costs.

| What | Where |
|---|---|
| The mountain's shape and runs; what stands on it, the jumps, the solid things; the rails (pure, tested) | `terrain.ts`, `noise.ts`; `features.ts`; `rails.ts` |
| Riding: edges, soft and hard snow, jumping, tricks, rails, falls, at 120 steps a second (pure, tested). How it feels is approved by its owner: a change there is ridden first. Who is caught against a rock or a trunk for 2 s and isn't braking starts again from a standstill up their own track, the third time in a row beside what holds them (`back`; `stuck.test.ts`): a new solid needs nothing for it | `sim.ts` |
| Reindeer and bears; the races; the park contest, the longest jump, the points from the top, the places to set off from; the avalanche; riding against one's own best ("Skuggning") (all pure, tested) | `beasts.ts`; `race.ts`; `tricks.ts`; `slide.ts`; `skuggning.ts` |
| When there are fireworks (tested): at a race's finish, when the park's contest ends, at the arch when one escapes the avalanche. **Never after an ordinary ride**, the village's arch too (the owner's rule) | `cheer.ts` |
| The mountain worked out as the client is built, packed, and unpacked in a worker (tested) | `bake.ts`, `mountain.ts`, `terrain.worker.ts`; `tools/scripts/mountainFile.ts` |
| The models: our own, made in Sculta from `models/src/`, packed by `portalgame/models.sh`; at most 1.5 MB a file and 4 MB together, no decoder of their own (tested) | `models/`, `models.ts` |
| The drawing: ground, forest, village, sky, shadows, snow in the air, the camera; fewer points by itself on a slow machine (`portalgame/pace.ts`) | `view/`, put together in `view/scene.ts` |
| Its songs, the radio station Sport's, each player's in an order of chance (`startMusic('paradisfjallet')`, section 23); its own sounds, made in code. Both go out through `ambienceBus().direct`, so the bar's sound button (`games/GameBar.tsx`) holds for them; the pause has how loud each is | `portalgame/music.ts`; `sound.ts` |
| The menus, the words on the screen, the map; keys, gamepad, touch (on `portalgame/controls.ts`) | `game.ts`, `berget.css`; `mapscreen.ts`; `input.ts` |

- **Nothing of it is fetched before one goes in** but the few lines that start the music, which plays from the very press on the portal while the rest loads.
- **Touch screens get a lighter picture** (`GRADES` in `view/scene.ts`), a phone lighter still (`PHONE_SET`). Look at the calls, triangles and frame rate with `?matt` after a change to the drawing, with the avalanche going.
- **The avalanche is only in `pnpm dev` for now** (`AVALANCHE` in `tricks.ts`; the idea is being worked on): a build has no start on Lavinsidan, no arches, contest or avalanche there, and the map leaves the run out. The slope itself stays, as untouched snow.
- **Nothing is sent**: one player, and the records and best rides stay on this device. A rider is a few numbers moved by a pure `step`, so more players can come later through `packages/gamekit`.
- **Keys**: A/D steer, and spin in the air; W and S speed and brake, and flip; hold Space and let go to jump; J K L I grab; R gets up, T to the top, G skis or board, F the map, Q looks back, N the next song, Esc pauses.

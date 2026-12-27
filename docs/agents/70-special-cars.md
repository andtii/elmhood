# 70. Rare cars (core area `special-cars`)

One driving car in forty-five is a rare one (issue #676): Ärtan (a little round one with a suitcase on its roof), Blixten (low, electric, a wing), Mullret (stripes, a scoop, a big engine) and Drömåket (a long cruiser with fins). Shapes and names are the game's own: no real make, name or badge, here or in a new one.

Beside them the town has three cars of its own, **one of each for everybody**, that drive in the middle of Älmhult and nowhere else: Hajen (a round-backed electric car), Andtii (a coupé without a rear window) and Bob (a long, square estate), with those words on their plates and the title screen's town painted on them. They were asked for after three real cars: only the outline is like, there is no make, badge or real name in the game or the code.

| What | Where |
|---|---|
| Which car is rare, the four (their numbers for `carBody`, what is added to them, their sound), making and drawing them | `apps/client/src/traffic/rare.ts` (tested) |
| The town's own three: their ids, where they drive (the boundary, in metres), the paths in it | `packages/traffic/src/townCars.ts` (tested; Velt compiles it) |
| What they look like; the picture on them and their plates, one canvas of 1024 × 512 (half on a touch screen) painted when the first of them comes | `apps/client/src/traffic/townCars.ts`, `livery.ts` |
| Which of them this player has seen (`elmhood:rare-cars`, on the device) and the line the first time, for the rare townsfolk too | `apps/client/src/sightings.ts` (tested) |
| Their engines, heard out to 110 m | `rareSound` in `ambience/town.ts`, `v8`, `whine` and `putter` in `engine.ts` |

- **The simulation knows nothing of it**: which car is rare follows from its number, as its paint does, so everybody sees the same one and nothing is sent. There is one for each of the simulation's four lengths, and it is just as long. Whatever draws, bumps into or hears a driving car asks `rareOf` or `drivenModel`, never `modelOf` alone. Parked cars are never rare.
- **The town's own three the simulation does know**: they have ids of their own, the last of Älmhult's range, which no other car gets. `Traffic.townCars` (on for Älmhult's graph) puts each one that is missing back, out of sight, while somebody is near the middle of town; they aren't counted among the cars a street should have, and aren't thinned out. `pick` (`motion.ts`) sends them only on to paths of `townPaths` (`townCars.ts`), where every path leads on to every other, so server and clients know their way from the id as for any car and none leaves or ends its trip. For the rest they are cars like the others. Move the boundary and the test tells which streets it became. `rareOf` gives them the numbers after the four.
- **A car with a picture on it**: `livery` (`RareCar`, `VehicleBuilder`) says where in the picture a point of its paint is, `plate` in `CarSpec` which stretch of it is its number plate; the fleet is drawn with `pictured(picture)` (`vehicles/material.ts`), a shader more that is made only when such a car comes. Other cars' shader is as it was.
- **Their faces are their own**: a car with `face` in its numbers (`CarSpec`, `vehicles/carBody.ts`) gets none of the usual lamps and grille near by; it hangs its own with `band` (a bumper, a lip or a line of light that follows the nose or the tail round the corners) and `roundLamps` in `vehicles/trim.ts`. Never a straight box across an end: it sticks out at the corners (tested).
- A model is made when the first of its kind comes in sight, in a fleet of its own: nothing before that.
- Dev, in any build: `?rare=all` makes every driving car one.
- A short line at the top for a moment, for anything that has one to say: `say(text)` (`hud/say.ts`).

# 70. Rare cars (core area `special-cars`)

One driving car in forty-five is a rare one (issue #676): Ärtan (a little round one with a suitcase on its roof), Blixten (low, electric, a wing), Mullret (stripes, a scoop, a big engine) and Drömåket (a long cruiser with fins). Shapes and names are the game's own: no real make, name or badge, here or in a new one.

| What | Where |
|---|---|
| Which car is rare, the four (their numbers for `carBody`, what is added to them, their sound), making and drawing them | `apps/client/src/traffic/rare.ts` (tested) |
| Which of them this player has seen (`elmhood:rare-cars`, on the device) and the line the first time, for the rare townsfolk too | `apps/client/src/sightings.ts` (tested) |
| Their engines, heard out to 110 m | `rareSound` in `ambience/town.ts`, `v8`, `whine` and `putter` in `engine.ts` |

- **The simulation knows nothing of it**: which car is rare follows from its number, as its paint does, so everybody sees the same one and nothing is sent. There is one for each of the simulation's four lengths, and it is just as long. Whatever draws, bumps into or hears a driving car asks `rareOf` or `drivenModel`, never `modelOf` alone. Parked cars are never rare.
- **Their faces are their own**: a car with `face` in its numbers (`CarSpec`, `vehicles/carBody.ts`) gets none of the usual lamps and grille near by; it hangs its own with `band` (a bumper, a lip or a line of light that follows the nose or the tail round the corners) and `roundLamps` in `vehicles/trim.ts`. Never a straight box across an end: it sticks out at the corners (tested).
- A model is made when the first of its kind comes in sight, in a fleet of its own: nothing before that.
- Dev, in any build: `?rare=all` makes every driving car one.
- A short line at the top for a moment, for anything that has one to say: `say(text)` (`hud/say.ts`).

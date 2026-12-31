# 32. Bicycles (core area `bikes`)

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
- **No bicycle stands in a wall** (`aside.ts`, tested on every tile): a stand whose bicycles would reach into a wall, a fence, a hedge or a house is moved aside, no more than it takes (`movedAside`, in `standsOf`). One that is left stands where both its wheels are clear (`leftAt` in `headway.ts`).
- It stays by whoever takes it: you stay where you are, it comes to you. Get off anywhere and it stands on its kickstand beside you. A loose one nobody has been within 70 m of for 3 minutes goes home, one in another stand's place after 20, when nobody is near its home either. Leaving the game, a jump, flying and kurragömma get you off.
- Riding: forward pedals (9.5 m/s, 13.5 with Shift or Spring); down a hill it rolls by itself and goes faster (`down`, `roll`), on a trail or in a banked bend it holds a tighter turn (`holdAt` in `mtb/trails.ts`), and a kicker's lip throws it up, back brakes and then pushes it backwards, Space brakes hard. It turns to where you look; A, D and the stick steer. Uphill it keeps a fair pace (`hill`: some 7 m/s where Paradisbacken is steepest): the open ground is no step and no wall to `headway.ts`, and the way that goes into climbing is no crash (`headwayOf`). No stairs, no walls, nothing steeper than 24° (`BIKE_SLOPE`). The picture widens and leans with the speed, the tyres throw up what they roll on, the wind is heard (`bikes/feel.ts`, by the board's `Contact` and `boardSound`); reduced motion keeps the picture still. The paint has the cars' coat (`bikes/paint.ts`).
- Cars, animals and townsfolk see a player. For others your `anim` is `idle` while you ride; they draw the bicycle because the server says you ride it.
- `?probe=1` adds `__elmhood.bikes()`.
- A bicycle in the list may say who rides along on it (`along`, `leaving`, `shut`): only the taxis do (section 74).

# 68. Animals that follow (core area `pets`)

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
- **One that only one player has** (`GIVEN_PETS` in `look.ts`: the giant squirrel, twice the size of those in the trees). Whose it is stands in D1 (`players.own_pet`), never in the repo; `deploy/cloudflare/set-pet.sh "<name in the game>" squirrel` gives it to an account (its email address does too), and takes it from whoever had it. The wardrobe shows it to them alone (`pet` in `/api/account`), and the Worker takes it out of anybody else's look before it is stored or signed (`wornLook`; a profile without a look gets the plain figure signed, as the game server takes the page's word for an empty one; tested). Without accounts (dev without a key) everybody can choose it.
- **At most 12 are drawn (8 on a touch screen)**, the nearest within 45 m; nothing is made or drawn while nobody near has one.
- Dev, in any build: `?pets=off` leaves them out, `?pets=25` adds 25 that go round on the station square (`pnpm perf --spots square --query pets=25`). `?probe=1` adds `__elmhood.pets()`.

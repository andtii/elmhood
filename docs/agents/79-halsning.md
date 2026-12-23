# 79. Hälsningstavlan (core area `halsning`)

| What | Where |
|---|---|
| The API: today's greeting and photo for everybody, writing and deleting for admins, cleaning up the day after (pure, tested) | `packages/protocol/src/greeting.ts` |
| Where it is kept: D1 (`greetings`) and the photo jobs' private bucket (`greetings/<day>.jpg`) | `deploy/cloudflare/src/greeting.ts`; dev: `devGreeting` in `apps/client/vite.config.ts` (files in `node_modules/.elmhood-greetings/`) |
| The billboard, the rockets and the planes: where and when (pure, tested), the drawing, asking for today's greeting | `apps/client/src/halsning/plan.ts`, `Halsning.tsx`, `store.ts` |
| The admin page (#halsning, admins only) | `apps/client/src/halsning/HalsningAdmin.tsx` |

- An admin writes a greeting for a day (a title, a big line, names, a banner, fireworks or not) with a photo if they like. On that day (Swedish time) every player sees it on a 46 × 23 m billboard in the east end of Stortorget, with fireworks round it if chosen and three planes circling the square towing the banner if it has one. Like trains, nothing is sent while playing: every client asks for today's greeting every five minutes and works out the planes and rockets from the shared clock.
- **The photo is never in git.** The page makes it smaller (1600 px on its long side) and sends it to the API; it is kept in the private bucket, answered to everybody only on its day, and deleted with its greeting by the first request the day after, or at once with "Ta bort fotot" or "Radera".
- Only an admin, signed in with a passkey, writes, and only for today or a later day (at most 400 days ahead).
- **The one exception to "no celebrations"** (the owner's choice, 2026-12-23): a greeting an admin puts up here for one day, fireworks and planes included. Nothing else in town celebrates anything.
- Everybody gets a greeting without who wrote it or when (`shown`); the game reads only `greetingTypes.ts`, and the billboard is made only while there is a greeting and the player is near (it is in `LATER` in `Game.tsx`).

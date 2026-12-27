# 26. Sounds of the town (core area `ambience`)

| What | Where |
|---|---|
| What is around the player (town, homes, trees, woods, the nearest water, tracks, a hall), from the loaded tiles (pure, tested) | `apps/client/src/ambience/sense.ts` |
| The season, sun and weather it listens to (pure, tested) | `air.ts`, from the shared environment (section 24) |
| How loud each layer is there and then, ducking, distance, left and right (pure, tested) | `mix.ts` |
| Which birds sing when, from which tree (pure, tested); what each sings, as notes | `singers.ts`, `songs.ts`; played by `playSong.ts` |
| Cars, buses, trains, the station's loudspeakers, footsteps, the church clock: what they read and when (the numbers pure, tested) | `townSounds.ts`, `town.ts` |
| What the station announces, and when (pure, tested); the spoken clips and the tool that makes them (`pnpm station`) | `station.ts`; `clips/`; `tools/scripts/station.ts` |
| The sounds themselves: looped layers, one-shots, things that move, all synthesized but the announcements | `engine.ts`; what each is made of: `README.md` |
| A crowd at a match: its murmur, a cheer, an "ooh", clapping, also in time (football; for any sport) | `crowd.ts` |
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

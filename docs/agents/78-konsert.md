# 78. The concert in the park (core area `konsert`)

Every Friday at 19:00 a made-up band plays some twenty minutes of the radio's own songs on a trailer stage in the park by Södra Parkgatan (issue #836). Design: `docs/design/konsert.md`.

| What | Where |
|---|---|
| When, which songs, what happens on stage at a moment; where the stage, the dance floor and the crowd are (pure, tested) | `apps/client/src/konsert/program.ts`, `place.ts` |
| How it is now, the sign's and the map's words, called off or not, dancing along (tested) | `state.ts`, `KonsertHud.tsx` |
| Drawing it, the band, the sound (each loaded when it is wanted) | `Konsert.tsx`, `model.ts`, `band.ts`, `sound.ts` |
| Called off for the weather, settled once: the balloon's too (tested) | `apps/client/src/world/badWeather.ts`, `calledOff.ts` |
| A song on a kept `<audio>`, in step with the clock: the radio's too | `apps/client/src/radio/inStep.ts` |

- **By the shared clock**: nothing is sent or kept. The stage stands on the lawn from Friday noon to Saturday 8:00, and only then.
- **An ordinary concert**: nothing for a season or a feast. Its band has no names, and an artist whose made-up name could be a real person's doesn't play (`NAMES`): look at a new song's artist.
- One sound at a time: `takeMusic()` while one is near, so the radio and the music player wait.
- What people gather at off the paths gives `spots` to `Town.gather`: each guest walks out to theirs and back.
- Dev, in any build: `?konsert=<min>` has a concert every hour, every day, so many minutes on; `?konsert=off` none. `?probe=1` adds `__elmhood.konsert()`. Try `?konsert=5&pos=276,11,1.5`.

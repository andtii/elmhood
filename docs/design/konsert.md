# The concert in the park

A child wished for a concert every week (#836). Every Friday at 19:00 a band plays some twenty minutes on a trailer stage in the park by Södra Parkgatan in Älmhult. Everybody hears the same song at the same moment.

## What one meets

- **The stage** is a trailer. It stands on the lawn from Friday at noon until Saturday at 8, with its lamps, a dance floor of boards and a sign saying when it begins. The rest of the week the lawn is as in life. It opens to the east, along the lawn and away from the houses. The place is a guess: there is no stage there in life.
- **The band** is four made-up figures, new ones every week, without names.
- **The songs** are the radio's own (section 23), five or so, others than the week before. Skogsradion's quiet ones are left out, and so are four artists whose made-up names could be a real person's (`NAMES` in `program.ts`).
- **To do**: "Dansa med" (X, the gamepad's RB, a tap) on the dance floor. One dances until one walks off or the song is over. The lamps keep the beat while a player dances, on every page.
- **The townsfolk**: ten or so come from home, stand on the lawn, dance or listen, wave when a song is over, and go home.
- **The map** has a 🎸 on the day, until it is over.

An ordinary concert, the same every week: nothing for a season or a feast, and nothing about it changes for one.

## When it isn't on

In wind from 9 m/s, thunder, or rain or snow from 1.5 mm an hour in the forecast round seven o'clock it is called off. That is settled an hour before and never changed after, so it never stops under way. The sign and a line say why.

## The sound

It goes out on the soundscape's bus: "Omgivning" in the menu sets how loud it is or turns it off, it ducks under voices, and it is muffled in a room. It is full near the stage and gone at 80 m. **One sound at a time**: within 52 m the radio and the music player wait, and go on when one has walked 60 m off. Between there and 80 m the stage is quiet for whoever has the radio on.

## How it is made

Nothing is sent and nothing is kept: every page reckons all of it from the shared clock, the forecast and the radio's list of songs, as with the balloon. No new message, no server code.

| What | Where (`apps/client/src/konsert/`) |
|---|---|
| When, which songs, what happens on stage at a moment (pure, tested) | `program.ts` |
| Where the stage, the floor and the crowd are (pure, tested on the park's trees, paths and houses) | `place.ts` |
| How it is now, what is said, dancing along | `state.ts` |
| Drawing it; the shapes; the band; the sound | `Konsert.tsx`; `model.ts`; `band.ts`; `sound.ts` |

Broken out for it: the weather that calls something off (`world/badWeather.ts`, `calledOff.ts`, the balloon's too), a song kept in step with the clock (`radio/inStep.ts`, the radio's too), and a walk's way out to a place off the paths (`detour` in `packages/walk`).

**What it costs.** Without the stage: a look at the clock twice a second. With it: its shapes (3 kB) are fetched within 260 m; the band, its sound and the songs from half a minute before it begins, within 120 m.

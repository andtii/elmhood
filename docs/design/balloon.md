# The hot-air balloon (lane core/balloon; wish #682)

**Plan: nothing is built yet.** "Visst datum varje månad luftballongsfärder?"

## When

- **The first Saturday of every month** (next: 2 January 2027), a flight every half hour from 10:00 to 20:00, Swedish time. It stands five minutes with its gate open, then flies some 18 minutes. In winter the last ones go in the dark, with the burner lighting the balloon from inside.
- **On other days** it is there but packed: the basket and the rolled-up envelope on the field, and a sign, "Nästa flygdag: lördag 2 januari, kl. 10–20". The map has its mark all month, with the date. Whoever comes on the wrong day knows when to come back.
- Not on the event billboard on Stortorget: that shows only the town's real events.

## The flight

- By the shared clock, like the boat: every page works out the same balloon in the same place, and nothing about it is sent.
- **It drifts, and comes back to its field.** Low down the wind goes one way and higher up another, which is how real balloonists return to where they took off. So the way is a loop, some 4 to 5 m/s, slowly turning. A few different loops take turns, so not every flight is the same. Each goes over the middle of town.
- Slow up (1.5 m/s), some 130 m over the ground at the most, and a soft landing (under 0.5 m/s the last metres).
- **Clear of** the water tower, the masts, the trees and the houses: at least 40 m to the side or 30 m over, held by a test on the town's own data. The planes are far over it. The tower's lift, the parachute and the wings are kept clear of by the tower's own margin.
- **Weather.** No flight when the forecast has a gale, thunder, heavy rain or fog for that half hour: the sign says "Inställd: för blåsigt". It is settled at the gate's opening and never in the air: whoever has taken off lands as planned. Two pages with forecasts of different age could disagree about a flight; then a rider whom the server tells of settles it: somebody aboard means it flies.

The real wind only sways it a little: a route by the real wind would end in another village and be another one for every page.

## Aboard

- "Stig på" at the gate (X, RB, a tap), or walk in. One stands and walks a few steps in the basket, looks over the edge, waves and talks. V looks at the balloon from outside.
- **Room for eight.** With eight aboard the gate says "Fullt, nästa går 14:30".
- **Nobody can fall out:** the edge is drawn at the chest and solid far higher, and the gate is shut from take-off to landing. No flying, bicycles or parachute from it.
- Leaving the game in the air, a reload or a lost connection: one wakes up on the field, where one last stood on the ground.
- After landing the gate opens. Who stays goes along again.
- The burner: a flame, a glow in the envelope and a roar for a few seconds at a time while it climbs, seldom while it drifts. Quiet between: one hears the town below, fainter the higher one is.

## What is used again

`physics/movingBoxes.ts`, `vehicles/` (`cabin`, `rider`, `along` with one's place aboard as in the boat, `ui`, `loop`), `rideview/`, `world/postSign.ts`, `sky/environment.ts` and its forecast. **To break out of `boat/`:** the sign with departures and the line for whoever waits, and the speeding up and slowing down between stops, if they fit without "if it is the balloon".

Nothing new on the server.

## The view from above is the cost

At 130 m one sees over the roofs that hide most of the town at street level. I will measure frame time, draw calls and triangles at the highest point against the water tower's top, on the same machine, before the pull request is ready. If it is over the tower's by more than a tenth, in this order:

1. draw full tiles within a shorter radius the higher one is (small things are under a pixel from there), with the mid blocks from there on;
2. leave out gardens, parked cars and street things below when high up;
3. fly lower.

Nothing is worked out for anybody farther than a kilometre or two from it, but for its date.

## Questions

1. The first Saturday of the month, every half hour from 10 to 20 (recommended)? Or a shorter day?
2. Back to the same field (recommended), or landing in another place with a walk or a bus home?
3. Room for eight?

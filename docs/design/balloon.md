# The hot-air balloon (lane core/balloon; wish #682)

**Built.** "Visst datum varje månad luftballongsfärder?"

## When

- **The first Saturday of every month** (next: 2 January 2027), a flight every half hour from 10:00 to 20:00, Swedish time. It flies some 18 minutes, and stands with its gate open until the next. In winter the last ones go in the dark, with the burner lighting the balloon from inside.
- **On other days** it is there but packed: the basket and the rolled-up envelope on the field, and a sign, "Nästa flygdag: lördag 2 januari, kl. 10–20". The map has its mark all month, with the date. Whoever comes on the wrong day knows when to come back.
- Not on the event billboard on Stortorget: that shows only the town's real events.

## The flight

- By the shared clock, like the boat: every page works out the same balloon in the same place, and nothing about it is sent.
- **It drifts, and comes back to its field** (the grass pitch west of the railway). Low down the wind goes one way and higher up another, which is how real balloonists return to where they took off. So the way is a loop, some 3 m/s, turning once round on the way. Three loops take turns, so not every flight is the same. Each goes over the middle of town.
- Slow up, straight up first, 115 to 130 m over the field at the most, and a soft landing, straight down.
- **Clear of** the water tower, the masts, the trees and the houses: 12 m to the side of the envelope, or 12 m under the basket, held by a test on the town's own data. The planes are far over it. The tower's lift, the parachute and the wings are kept clear of by the tower's own margin.
- **Weather.** No flight when the forecast has a gale, thunder, heavy rain or fog for that half hour: the sign says "Inställd: för blåsigt". It is settled as the flight's half hour begins and never in the air: whoever has taken off lands as planned. Two pages with forecasts of different age could disagree about a flight; then somebody aboard settles it: it flies.

The real wind only sways it a little: a route by the real wind would end in another village and be another one for every page.

## Aboard

- "Stig på" at the gate (X, RB, a tap), or walk in. One stands and walks a few steps in the basket, looks over the edge, waves and talks. V looks at the balloon from outside.
- **Room for eight.** With eight aboard the gate says "Fullt! Nästa lyfter 14:30". Nothing on the server counts them, so two can take the last place at once: then nine ride along, and nobody is ever put out.
- **Nobody can fall out:** the edge is drawn at the chest and solid far higher, and the gate is shut from take-off to landing. No flying, bicycles or parachute from it.
- Leaving the game in the air, a reload or a lost connection: one wakes up on the field, where one last stood on the ground.
- A page that stood still, or a device so slow that the physics' clock jumps, finds its rider where they stood in the basket: its floor takes them along, however far it went.
- After landing the gate opens. Who stays goes along again.
- The burner: a flame, a glow in the envelope and a roar for a few seconds at a time while it climbs, seldom while it drifts. Quiet between: one hears the town below, fainter the higher one is, a soft wind, the basket creaking, and the burners of the balloons near by.

## The company

On a flying day 24 others go with it (`company.ts`): one rides among them. On other days there are none.

- **By the shared clock** as the one people ride: everybody sees the same ones, and nothing is sent. They are only to be seen: not solid, and nobody rides in them but the two drawn in each.
- **Each has its place** beside the ridden one, 46 to 200 m off, some lower and some higher, and keeps it all the way but for a few metres' straying: so no two ever meet. While it stands on its field they wait over it, 42 m lower than up there.
- **None turns up or goes near by.** In the ten minutes before the first flight they drift in from 2 km south-west, and from 20:20 they drift away north-east, drawn smaller from 1.2 km on. The same when the weather calls a flight off, and when the flying begins again.
- **Clear of** the houses and trees by 10 m under the basket wherever they are, the water tower to the tip of its rod too: tested on the town's own data, as the ridden one's ways are.
- Nine patterns in twelve sets of colours, all made up: no company's, no known figure's. No two are alike.
- Each burns for some seconds now and then, two or three at once: its cloth lights up, most to be seen in the dark, and the nearest are heard, softer than one's own.
- **What they cost**: three draw calls at most (near by, farther off, the flames), only those in view, and no shadows.

## The cloth, the flame, the basket

- **The cloth** (`cloth.ts`): the sun shines through it, each gore bulges between its tapes with creases at the seams, and the burner lights it from inside, most near the mouth. The pattern is worked out in the shader, so it is sharp near by and soft far off. One material for the ridden one and for its company.
- **The flame** (`flame.ts`) is looked through step by step in a cylinder round it, so it is right from the side and from straight under it: 20 steps, 12 on touch screens; in its company 12 and 7. Its light falls on the wicker, the frame and, near the ground, the grass.
- **The heat** makes the cloth swim where one sees it through the air over the flame. What lies behind the balloon doesn't: that would take a copy of the picture, which is dear on an iPad.

## What is used again

`physics/movingBoxes.ts`, `vehicles/` (`cabin`, `rider`, `along` with one's place aboard as in the boat, `ui`, `loop`), `rideview/`, `world/postSign.ts`, `sky/environment.ts` and its forecast. **Broken out of `boat/`:** the deck one walks about on with its gate, getting on, off and staying aboard (`vehicles/deck.ts`), and the sign with departures (`world/timeSign.ts`). The speeding up and slowing down along a way was `vehicles/loop.ts` already.

Nothing new on the server.

## The view from above is the cost

It was feared, and isn't: what is loaded goes by the distance along the ground, so nothing more is drawn from up there, and small things are left out by how far the camera is, as from the tower. Measured with `__elmhood.perf()` on the same machine, clear June day at 14, four directions each, looking a little down, over the middle of town (the shadows' drawing counted):

| | iPad's size: draw calls, triangles | desktop: draw calls, triangles |
|---|---|---|
| the street below | 311, 792 k | 415, 1085 k |
| 30 m up | 353, 843 k | 450, 1158 k |
| 60 m up | 336, 801 k | 440, 1143 k |
| 100 m up | 315, 734 k | 423, 1066 k |
| the highest, 132 m | 288, 709 k | 393, 1039 k |
| the water tower's roof | 254, 736 k (most in one direction 456, 1091 k) | 356, 1088 k (570, 1241 k) |

Time for a picture without a graphics card (iPad's size): 0.76 and 0.82 s at the highest, 1.18 s at the tower's roof. On a real iPad it hasn't been measured.

So nothing is left out higher up, and nothing can pop in or out because one climbs or comes down. The dearest place of a flight is some 30 m up, 6 to 8 % over the street.

The balloon itself is a handful of draw calls (some two thousand triangles) and is made when somebody first comes within 2.6 km of its field. Farther off it is one comparison a picture.

## Trying it

`?balloon=<min>` makes every day a flying day, all day and night, with the timetable so many minutes on; `__elmhood.balloon()` with `?probe=1` tells of it.

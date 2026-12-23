# The jump plane at Älmhults flygfält (lane core/airplane; wish #723)

**Built**, but for flying it oneself (last below). "Ta sig till Möcklanda. Få åka med flygplan och sen hoppa fallskärm. Eller flyga omkring."

## What is there

OpenStreetMap has the airfield, and it is inside the kommun: **Älmhults flygfält** (also Möckelns flygfält), 3.1 km north-east of the station.

- A grass runway, 604 × 30 m, from (1871, -2117) to (2135, -2661), a taxiway and an apron, two hangars and two sheds round (1965, -2460), and a road in from the west.
- The hangars, the road and the runway's south half are in the full tiles `+7_+8` to `+7_+10`. North of x = 2000 it is light ground. No one holds those tiles, and nothing in them is made by hand.
- The ground carries a plane as it is: along the runway it goes from 144.8 to 147.4 m and back to 145.3, no step where tile and light ground meet, at most 0.3 m from the middle to an edge.
- Today it is only a field with tall grass and lupins. The map doesn't show it.

## How high: 600 m

Looked at from over the field, a clear June day, at 300, 600, 1000 and 1500 m (`VIEW` is 4 km on a desktop, 2 km on a phone, and the haze closes it):

| | desktop | phone |
|---|---|---|
| 600 m | town, Möckeln, forest and sky, all clear | the field, Bökhult and the lake's shore clear, the town in haze |
| 1000 m | clear below, no horizon | pale straight down, nothing ahead |
| 1500 m | pale | nothing but haze |

Everybody must be in the same plane, so the phone decides: **600 m over the field**. Longer sight on a phone would cost it memory, which it hasn't got. An iPad (2.5 km) lies between and isn't measured.

## A flight

- **Every quarter of an hour from 9 to 20, every day.** 8 min 40 s: out along the runway, a climb in a wide bend over the forest, Möckeln, Bökhult and the north of town, then the jump run over the field, and round and down for those who stay. It stands with its door open the other 6.
- By the shared clock, as the balloon: a loop with a height along it (`vehicles/loop.ts`), its speed 35 to 40 m/s. The server's speed check is 150.
- It keeps north-east of the town, so it never comes near the balloon (at most 132 m up, over the middle).
- Kept down by wind, thunder, fog, heavy rain and snow (`badWeather`, `CallOffs`), settled before it goes and never in the air. After dark it flies too, with small glowing lamps along the strip (a glow only, no light sources).
- The way there: a ✈️ mark on the map with the next flight, "Ta mig dit" to the plane's door. Also on foot, by bicycle or by taxi as far as the road goes.

## Aboard, and out

- "Stig på" (X, RB, a tap), a bench along each side, eight places, walk about, V to look from outside. Whoever sits says so in `aboard`, as in the boat and the balloon.
- At 600 m the door slides up: "Dörren är öppen! Hoppa ut, eller följ med ner" for the 36 s of the jump run. X, or walking out, jumps. **Nobody is ever put out**: who stays lands with it.
- **Free fall** of some 11 s: belly down, arms out, W faster, S slower, A and D turn. Hoppa opens the parachute; at 200 m over the ground it opens by itself, always. Nobody can fall without one.
- **Then it is the tower's parachute**, the same code, steered as now. From 200 m its 1.1 m/s would take 3 minutes, so it sinks faster the higher it is and is the tower's own from 70 m down: a minute and a half or so. At the tower nothing changes.
- Down: on one's feet anywhere, on a roof too. **In the lake** it is a splash, then one swims (section 71). The tower's code takes the lake's bottom for ground today; that is put right. Swimming ashore from the middle of Möckeln would take many minutes, so the parachute is blown towards the last land it was over when it is low over deep water, and one always comes down within 70 m of where one can stand.
- The kommun's border and a game end it as they do now. A reload wakes one at the field.

## The plane

High wing, one propeller, fixed wheels, a sliding door on the left, benches: a small jump plane, made up. White and yellow, no registration, no name. Two draw calls near (body, propeller), one far off. Its engine from `ambience/synth.ts`, faint from the ground, and wind at the open door.

## Used again, broken out

| Used as it is | Changed or broken out |
|---|---|
| `vehicles/deck.ts` (getting on, seats, staying aboard), `rider`, `along`, `ui`, `loop`, `rideview/`; `CallOffs`, `badWeather`; `timeSign`; `physics/movingBoxes.ts`; `GearRig` | `deck.ts`: a door that opens in the air, and `jump` beside `off` |
| the swimmer | `glide/pilot.ts` and `flight.ts`: a start in free fall, sinking by height, water. The tower uses the same |
| | the balloon's slots (first, last, every, before, called off) out of `balloon/flight.ts`, for both |
| | `meadowMask`: a mown strip, for tiles and light ground alike |

`apps/client/src/flyg/`, the flying game behind the portal at (1921, -3396), stays what it is: a game of its own that doesn't draw the town.

**Nothing new is sent and the server isn't changed**: `aboard`, `sit`, `chute` and a new `anim` for the free fall, which the server passes on as it is.

## What it costs

- Far from it (over 3 km): one comparison a tick, as the balloon. The model is made when somebody first comes near.
- In the air one crosses a tile every 6 s. Colliders wait, as in a train, and are made under a parachute as it comes down. Measured with an iPad's profile, the drawing off, two minutes each: standing still 9 % of a core is busy, at 38 m/s 13 to 14 %, and 10 % with no full tiles or light ground made; no long task in any of them. So nothing is left out up there. What sending it all to the graphics card costs is not in that.

## The parts, a pull request each

1. **The parachute from higher up** (built): free fall, opening by itself, sinking by height, water, blown to land. Tested against the real colliders in the middle of town, and out over Möckeln: everyone ends on the ground, a roof or swimming within 70 m of the shore, none in a house or under the ground. Nothing players see yet.
2. **The field** (built): mown runway with its markers, a windsock.
3. **The plane flies** (built): timetable, way, model, sound, riding along and landing with it, the sign with the next flights, the mark on the map. Tested: it touches nothing (houses, trees, ground, the balloon) on any flight, and lands where it stood. Streaming measured. News.
4. **The jump** (built): the door, the prompt, out and down; how others see it. News, "Önskat i #723".

## Flying it oneself, later

Not in this. It would take a flight model with a stall and a landing a child manages, a plane for each player (so a state the others can draw, as the taxi's `drive`), walls at the border, houses and trees to fly round, and the streaming above at any height. The portal's `flyg/flight.ts` may be a start. Some four pull requests more, the first of them the model alone.

## Settled

600 m rather than the 1,000 to 1,500 asked for, for the phones' sake; and it flies after dark too, 9 to 20.

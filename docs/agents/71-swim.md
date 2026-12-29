# 71. Swimming (core area `swim`)

One rule at every water with a level (`waterAt`, section 44), so no tile says anything of it. Design: `docs/design/swim.md`.

| What | Where |
|---|---|
| When one swims, how fast, how warm the lakes are by the date, how far out one may be, the others' `anim` (pure, tested) | `apps/client/src/swim/rules.ts` |
| A dive and 28 s of air, shared controls for Dyk and Upp, light shafts below, the skiing wetsuit on loan from a bathing place | `apps/client/src/swim/dive.ts`, `shafts.ts`, `SwimHud.tsx`, `waterski/wear.ts` |
| The local player in the water: floating, diving, jumping in, climbing up on a jetty, swimming ashore from the cold; tested in a Rapier world; run by `player/Player.tsx` | `apps/client/src/swim/swimmer.ts`; what it asks of the world and the line on the screen: `state.ts`, `SwimHud.tsx` |
| The nearby lake bed and plants, shy perch and pike, and the three things to spot beyond each jetty | `apps/client/src/swim/bed.ts`, `lakeModels.ts`, `fish.ts`, `shoal.ts`, `finds.ts` |
| The bathing places with their jetties: plain data, with a mark each on the map (`bathPois`); a jetty's own frame (pure, tested) | `apps/client/src/swim/places.ts`; `jetty.ts` |
| A swimming pool in a hall: its data and sums (level, bottom, rim, springboards; pure, tested in a Rapier world), and how it is drawn and solid, fetched when somebody comes within 60 m | `apps/client/src/swim/pool.ts`; `poolModel.ts` |
| Rings and drops round every swimmer near, the sounds, the jetties drawn and solid, the pools made and let go | `apps/client/src/swim/Swim.tsx`, `sound.ts` |
| The figure's strokes, floating, diving and the cannonball | `apps/client/src/kuller/animate.ts` |

- **Controls:** walk out and one swims by oneself; W or the stick, Shift or Spring faster, Dyk (Space or A) dives, holding goes deeper, Upp surfaces. After 28 seconds the swimmer floats up. Off a jetty running is a header, walking a cannonball. Swim against a jetty and one climbs up.
- **Safe for children:** nobody drowns or is hurt, not farther than 70 m from where one can stand, and in cold water (under 12 °C: mid-October to early May, by the date) one swims ashore by oneself after 12 s unless wearing the wetsuit borrowed at a bathing place.
- **Nothing new is sent**, and nothing is kept: `swim`, `swim-float`, `swim-under`, `swim-dive`, `swim-bomb` in `anim`. The place in the water isn't saved.
- During a game the deep water is closed as before; bicycles, boards and pulkas never go in.
- **A pool** is a hall's `pool` (`hall/types.ts`): where it is, how large, how deep at either end, its lanes and springboards. The swimmer asks `lake` (`state.ts`) for water as anywhere, and gets the pool's where there is one: warm all year, no shore needed, and up on the rim after a push of 0.7 s, so one can turn at the end of a lane. From a springboard's tip one is thrown higher. In it one is in the hall, seen from behind. The hall's building leaves a hole for it in its floor and its hall one in the ground (`cuts`, to the middle of the outer walls); everything of the pool itself is the client's. It is drawn while its room is (`roomShown`), and has its own mark on the map at the hall's `out` (`poolPois`).
- A new bathing place is a line in `places.ts`; `places.test.ts` holds that its jetty begins on land and ends over water deep enough to jump into.
- A big stone out in the water, where people bathe without a jetty, is a line in `STONES` (`places.ts`), drawn and solid as `stone.ts` (pure, tested) makes it: two lower blocks on its landward side to hop up by.
- The dogs' bathing place (`dogBath.ts` its data, `DogBath.tsx`): a trodden path, a bin and the blue signs that point the way (`world/arrowSign.ts`), with a mark on the map.
- `?probe=1` adds `__elmhood.swim()`. Try `?date=2026-07-10` and the map's 🏊, `?date=2027-01-15` for the cold.

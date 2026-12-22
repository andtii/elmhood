# Swimming in the lakes (lane core/swim; wishes #790, #792, #715)

One rule at every water that has a level (`waterAt`): Möckeln, Bökhult, Diö, every lake in the kommun. No tile says anything about it.

## What happens

- **Wade.** Walking out it gets slower with the depth, down to half the pace.
- **Swim.** Where the water reaches the chest (1.15 m) the feet leave the bottom by themselves. W or the stick swims where one looks, Shift or Spring faster, let go and one floats, the head over the water. Nothing to press, nothing to learn.
- **Dive.** Hoppa (Space, A) ducks under for a second and a half and comes up again by itself.
- **Jump in.** From a jetty: running it is a header, else a cannonball. A splash, and up again.
- **Get up.** Swim in until one can stand, or against a jetty: one climbs up on it.

Others see all of it from the player's place and `anim` (`swim`, `swim-float`, `swim-under`, `swim-dive`, `swim-bomb`). Nothing new is sent, nothing is kept.

## Safe

- Nobody drowns, sinks or gets hurt: one floats by doing nothing, under water one comes up by oneself.
- Not farther than 70 m from where one can stand: there one stops, and a line says to turn towards land.
- **Cold water** (under 12 °C by the date, mid-October to early May): "Brr!", a cold face, and after 12 seconds the figure swims ashore by itself, the shortest way.
- What is in the hands is let go. No bicycle, board or pulka goes in; those stop at the edge as before.
- While a game is played (kurragömma, disc golf) the deep water is closed as before: the games' rules don't know of it.

## What it costs

Nothing while nobody swims: the player asks for the water's level where they stand, as it already did for the edge. The rings and drops are two draw calls, there only while somebody near is in the water.

## Bathing places

`apps/client/src/swim/places.ts`: where there is a jetty to jump from, with a mark on the map.

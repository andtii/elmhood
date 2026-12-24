# Swimming in the lakes (lane core/swim; wishes #790, #792, #715)

One rule at every water that has a level (`waterAt`): Möckeln, Bökhult, Diö, every lake in the kommun. No tile says anything about it.

## What happens

- **Wade.** Walking out it gets slower with the depth, down to half the pace.
- **Swim.** Where the water reaches the chest (1.15 m) the feet leave the bottom by themselves. W or the stick swims where one looks, Shift or Spring faster, let go and one floats, the head over the water. Nothing to press, nothing to learn.
- **Dive.** Dyk (Space, A) goes under. Hold to go deeper, steer by looking, stop to hover. Upp (the same button) comes back up.
- **Jump in.** From a jetty: running it is a header, else a cannonball. A splash, and up again.
- **Get up.** Swim in until one can stand, or against a jetty: one climbs up on it.

Others see all of it from the player's place and `anim` (`swim`, `swim-float`, `swim-under`, `swim-dive`, `swim-bomb`). Nothing new is sent, nothing is kept.

## Safe

- Nobody drowns, sinks or gets hurt: one floats by doing nothing, under water one comes up by oneself.
- Not farther than 70 m from where one can stand: there one stops, and a line says to turn towards land.
- **Cold water** (under 12 °C by the date, mid-October to early May): "Brr!", a cold face, and after 12 seconds the figure swims ashore by itself, the shortest way. Borrow the water skiing wetsuit at a bathing place first to stay in longer.
- What is in the hands is let go. No bicycle, board or pulka goes in; those stop at the edge as before.
- While a game is played (kurragömma, disc golf) the deep water is closed as before: the games' rules don't know of it.

## What it costs

Nothing while nobody swims: the player asks for the water's level where they stand, as it already did for the edge. Rings, drops and bubbles each take one draw call when visible. Light shafts take one more only below water, using the existing lights and scene fog. Only a lake dive creates the local patch. Stones and plants use a 12 m radius, resampled after moving about two metres. Fish move within 12 m of the diver. Each kind shares one instanced mesh, with the tails moving in its vertex shader. Surfacing releases the patch.

## Pools

A hall can have a pool (`pool` in `hall/types.ts`, plain data). To the swimmer it is water like a lake's: `lake` in `state.ts` answers with the pool's level and bottom for whoever is in its hall, and with the lakes' for everybody else. What differs:

- It is warm all year, and nobody is told to turn back: the rim is never far.
- One gets out anywhere along the rim, by pushing at it for 0.7 s. A shorter push is a turn at the end of a lane.
- It is deep enough to swim in all over (more than 1.15 m), so nobody stands on the bottom against a wall too high to step up on.
- A jump from the tip of a springboard goes 1.4 times as fast upwards.
- During a game it isn't closed, as the lakes are: it is some metres across, and nobody can hide far out.

The pool's own model is fetched when somebody comes within 60 m, and let go at 90. It is two draw calls and some 1,600 triangles, drawn only while its room is.

## Bathing places

`apps/client/src/swim/places.ts`: where there is a jetty to jump from, with a mark on the map.

## A swim out from Bökhult (#871)

### 1 · Push, glide and breathe

```
  jetty       header             pull   breathe     glide
  ======  ↘  o–––       ∴        \o/      o_        ––o––
  ~~~~~~~~~~~~\~~~~~∴~~~~~~~∿~~~~~∿~~~~~∿~~~~~∿~~~~~~∿~~~~
                ↘____↗      speed    /\___/\___/\___
```

Carry the speed off the boards into the lake. Weight pulls down, displacement pushes up and drag grows with the square of speed. A fast entry pushes deeper and throws more drops. The same wave that lifts the boat lifts the swimmer, including wash when the boat passes. Test for standing by the mean level so a passing crest cannot switch modes. The shallows slow the last steps most. Climbing out, drops fall from the figure.

A stick starts a pull immediately. Letting go leaves a short glide and turning bends the path. At a gentle pace the hands sweep out together and the legs draw up and push. At speed the hands alternate, the feet flutter and the face rolls clear for air. Each page sees speed from movement and times the pulls by the shared clock. No extra messages.

### 2 · One button, one breath

```
       Hoppa / Space / A                     air  ▰▰▰▰▱
  ~~~~~↓~~~~~~~~~~~~~~~~~~~~~~~~~~~~↑~~~~~~~~~~~~~~~~~~~~~
       ↘ hold to sink               ↑ second tap or empty
         → release to level off →  ↗
           look and swim up or down
```

Tap to dive beneath the surface. Keep holding to go deeper. After release, steer with the stick and look up or down to climb or descend. Stop to hover. Tap again for the surface. A 28 second breath gives plenty of time, then the swimmer rises gently, even with the button held. Air returns at the surface. A jump with no dive input always comes back up. Cold still brings you home after 12 seconds. Press Ta på våtdräkt before entering to borrow the existing skiing wetsuit. Leave the bathing place on land to return it. The suit is local. The server only passes on armour costumes.

### 3 · Follow the light back

```
  shore     reeds    lily pads       boat
    \        |||      (___)       ___/___/
  ~~~\~~~~~~~|||~~~~~~~~|~~~~~~~∿~~~~∿~~~~~~∿~~~~~~~~~~~
      \____  |||        |   o    /  /   /  /   perch
   1.5 m   \___________/    °   /  /  ><›  ><›
   2.5 m at 40 m       \_____     /   o
    6 m at 65 m              \_____====___oo___sand____
```

Leave the existing shelf and 40 m profile alone. Extend the bed smoothly out to 6 m, still within reach of land. This is invented bathymetry. Keep wave shelter capped separately. Both light ground and town meshes use lakeDepth. Check the boat route, piles, ice and nearest standing point against the new bed. Narrow waters keep their shallows.

Once below, use scene fog and light, a handful of shafts, rising bubbles, muffled sound and the underside of the shared surface. Short olive visibility in the lake and clear blue in the hall. Only build a small patch near a diver. Draw sand, stones, drowned branches, reeds, stems and shy perch and pike there. No fish in the pool. Release the patch on surfacing. Swim a little beyond the last stretch of each bathing jetty. Look for a stone with a white streak, a lost paddle and a sunken toy boat. They stay there for the next diver. There is no prize or time pressure.

The separate wave limit is agreed with the water session. The boat follows its sampled route at lake level. Ice safety and the 70 m limit look for shallow ground (WADE = 0.9 m), so changing only water already 2.5 m deep should leave both intact. Jetties measure posts down to the actual ground. Haganäs uses its own modelled pool bottom and keeps the same hall contract.

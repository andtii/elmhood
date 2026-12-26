# Basket 3 mot 3

A live match in Haganäs sporthall: three a side on the whole court, two hoops, three minutes. Up to six
people; the computer plays every free place. The shooting game (`docs/design/basket.md`: Poängjakt and
HÄST at the same hall's table) is a game of its own and stays as it is.

**The feel is hockey's, the game is not.** Like the ice hockey it runs on the match engine (60 steps and
30 frames a second, one's own player ahead, the others between two frames), so it answers at once and
moves smoothly. Everything one sees, hears and does is basketball's own.

## Rules (`packages/sports/src/basketball.ts`)

- Run, sprint, pass, shoot; without the ball jump (a block, a rebound) or reach for it. The second button
  takes the player nearest the ball when there is nothing to reach for.
- **The shot is a meter.** Hold, let go in the green. Farther out and with somebody close the green is
  smaller, so a pass to a free player pays. Two points, three from outside the arc.
- **Running at the hoop with the shot near it is a dunk**, which somebody who jumps in the way can stop.
- The ball really flies and hits rim and board (`bkIron`, the shooting game's own steel), so a miss is a
  rebound to fight for.
- **Play doesn't stop.** After a basket, a ball out or a shot too late, the other side alone may take the
  ball, and does so at once. 18 seconds to shoot.
- A draw goes on for a minute at most: the next basket wins.

## Drawn (`apps/client/src/basketmatch/`)

- `arena.ts` the hall from the side: the shooting game's court whole, a stand that rises for a basket, a
  light ribbon. `room.ts` the figures, hands on the ball, the meter, the
  camera. `sound.ts` soles, hands, whistle and horn; ball, steel and net are `basket/sound.ts`.
- `frame.ts` the follower's view: the ball goes ahead with our player while it is ours or on its way from
  us, or one's own shot would lag. The dribble is mixed along its bounce.
- `session.ts` the match we play; keys, mouse, hand controller and touch are `court/input.ts`, shared
  with innebandy, fotboll and hockey.
- Reduced motion: no lead or push in the camera, no trail, no waves, the stand sits still.

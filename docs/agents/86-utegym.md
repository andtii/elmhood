# 86. The outdoor gym (core area `utegym`)

"Utegymmet": a pass of four stations, two minutes in all, on the turf before Friskis&Svettis (tile `+4_-1`), in `apps/client/src/gym/`.
It is a game of the town's own: never write it as if the club were behind it. Nothing in it is about weight, body or looks.

- **The rules** are pure and tested in `game.ts`: Räcket (press as the ring closes), Hänga kvar (press the side whose hand slips),
  Plankan (hold the balance with the sides), Burpees (hold, let go in the green). Fixed steps of `STEP`, a seed for what is random,
  a `Pad` of three: left, right, act. A station gives a perfect player about 250, and its `stars` are out of that. `game.test.ts`
  plays it with bots (perfect, late, idle, mashing): change a number and it says if doing nothing or hammering pays.
- **On this page only**, as fishing is (section 83): the score goes to the shared top list (`TOWN_GAMES` and `SCORE_PACE` in
  `packages/protocol/src/scores.ts`), and the others see the figure train by its anim, `gym-…` (`anims.ts`). No messages of its own.
- **Where** (`place.ts`): the tile draws the turf and the frame; the same numbers are written here, and `place.test.ts` fails if the
  tile moves them. Four lanes; a new one takes a free lane, and of two who began at once the one last in town moves (`makeRoom`).
- **The figure** (`pose.ts`) is laid over its own motion after the animator, with the arms and thighs of `kuller/limbs.ts`. It faces
  the camera, so its right hand is the left one on the screen: rules, anims and buttons all say left and right as on the screen.
- **The pass waits for the HUD** (`now.hud`): `GymHud.tsx` comes after the first download, and nobody should miss the first words.
- **From Alla spel**: the row's `start` (`games/places.ts`) leaves a wish (`wish.ts`), and the pass begins by itself on arrival.
- In the browser: `?pos=1258.5,126.5,-0.19`, and `__elmhood.gym()` (`probe.ts`) has the pass as its rules have it.

Shared with fishing: `games/pageScore.ts` (a page's own game: this device's best, the shared list, one's place on it) and
`games/seeded.ts` (random numbers from a seed). Use them for the next game that runs on one page.

# 66. Trampolines (core area `trampolines`)

The trampolines in the gardens can be jumped on: a mat that throws one up by itself, higher with a press just as one lands, and somersaults and spins in the air (issue #797).

| What | Where |
|---|---|
| Where on the mat one bounces, beside whoever is on it already (pure, tested); who that is, from their states | `apps/client/src/trampoline/room.ts`; `others.ts`, on `player/beside.ts` and `net/others.ts` (section 16, "Two at one door") |
| The bouncing: the mat, the press in time, how high, when there is time for a trick, the hop on and off (pure, tested) | `apps/client/src/trampoline/bounce.ts` |
| The tricks: their `anim`, how long each takes, what the figure turns (pure, tested; `kuller/animate.ts` turns the figure by it, ours and the others') | `apps/client/src/trampoline/tricks.ts` |
| The local player on one: getting on (X, or a jump onto it) and down where they came from, tested in a Rapier world; run by `player/Player.tsx`, whose camera takes the bouncing calmly | `apps/client/src/trampoline/jumper.ts` |
| Which trampolines there are: the loaded gardens' (`gardens.ts`) and the kit's by hand (`trampoline()` in `yard.ts` hands over its mat, as the hoops do their bicycles) | `apps/client/src/trampoline/mats.ts`, `packages/town-kit/src/trampolines.ts` |
| Drawing the mats: all in one draw call, those somebody is on giving under their feet; the others' sounds | `apps/client/src/trampoline/Trampolines.tsx`, `sound.ts` |
| A way to each from the street: the walk through the fewest hedges, which `plan.ts` opens; a trampoline nobody can get to is left out (tested on every tile) | `apps/client/src/world/gardens/wayIn.ts` |

- **Controls:** Hoppa (Space, the gamepad's A) as one lands; W / S or the stick up and down a somersault, A / D or the stick sideways a spin, held for one after another; X (RB, a tap) down. It never ends badly: a trick begins only when there is time for it before the mat.
- **Nothing new is sent**, and nothing is kept: the others see the place and the `anim` (`tramp`, `tramp-front`, `-back`, `-left`, `-right`). A trick is told a little short of its end, and the figure finishes the turn it is in, so a late message never starts another. Not in a game.
- **A trampoline drawn any other way is scenery.** A tile's own (`-1_+0`, `+1_+1`) becomes one to jump on by using the kit's.
- `?probe=1` adds `__elmhood.tramp()`. Try `?pos=109,23.4,3.14&date=2026-06-10` and press X (the kit's are out April to October, the gardens' all year).

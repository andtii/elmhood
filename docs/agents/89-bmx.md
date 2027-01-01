# 89. BMX in the old factory (core area `bmx`)

"Fabriken": a full-screen game behind the main door of the old furniture factory in Diö (tile `+20_+39`, building `w368690226`), in
`apps/client/src/bmx/`. Four floors about twice life size and a wing with big jumps, joined by ramps and holes; the goods lift goes
up again. It is a made-up place inside a real house: no company's name, mark or products in it, and nothing said about its owners.

- **Shared with the other portal games** (`portalgame/`): the way in, controls, music, glow, pace, models, and the skeleton that
  the skier and the rider both move by (`body.ts`).
- **The level** (`level.ts`, pure) is a list of sloping blocks, holes, rails and things, in metres, y 0 on plan 1. The rules, the
  picture and the shadows all read it: move a ramp there and it moves everywhere. The yellow arrows (`view/art.ts`) show the way down.
- **The rules** (`sim.ts`, pure): fixed steps of `DT`, its events tell the sound, camera and points. `sim.test.ts` rides the whole way down (`LINE`)
  with an autopilot and throws random input at it: run it after any change to the level or a number.
- **Points** (`tricks.ts`, `run.ts`, pure): a combo is counted in `LINK` seconds after the last landing, a fall takes it. Kept on this device (`elmhood:bmx`).
- **The picture** (`view/`): one material for all (`glsl.ts`), the house built from the level (`house.ts`), the sun's shadow drawn
  once, the rider's every frame. `GRADES` in `scene.ts` is the tablet's and the computer's picture. Posters and murals are painted in code (`art.ts`).
- **The music** is Sport 101,5 by the place `bmx` in its `station.json`; the game's own sounds are made in code (`sound.ts`).
- **The door** (`portal.ts`) is written by hand from the tile's building: move the door there and move it here.
- To try it: `/bmx.html` in dev (`?grad=low` the tablet's picture; `__bmx.begin('free')`, `__bmx.put({ x, y, z, yaw })`), in town
  `?pos=5167,-9897.2,1.37`, and `__elmhood.bmx(true)` goes in.

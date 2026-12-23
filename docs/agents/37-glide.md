# 37. Vattentornet: the lift, the parachute and the wings (core area `glide`)

| What | Where |
|---|---|
| The door at the foot, the roof, the cabin and the rack on it, what X offers where (pure, tested; the tower's sizes are tile `+2_-1`'s `landmark.ts`, which the test checks against) | `apps/client/src/glide/site.ts` |
| How a parachute and wings fly (pure, tested) | `apps/client/src/glide/flight.ts` |
| The lift's ride: the doors' fades and the camera up the outside of the shaft (pure, tested) | `apps/client/src/glide/lift.ts` |
| The local player in the lift and in the air: the body against the town's colliders, taking off and landing (tested in a Rapier world with the tower's own collider) | `apps/client/src/glide/pilot.ts`, run by `player/Player.tsx` |
| The canopy, the wings and the pack, on any figure, ours and the others' | `apps/client/src/glide/gear.ts`, used by `net/RemotePlayers.tsx` |
| The cabin, the rack and the windsock on the roof, and what is solid of them | `apps/client/src/glide/Site.tsx` |
| The prompt (zone E), the line under the banner, the lift's dark; the wind in your ears | `apps/client/src/glide/GlideHud.tsx`, `ui.ts`, `sound.ts` |

- At the door of Vattentornet "Ta hissen upp" shows (X, the gamepad's RB, a tap): the doors shut, the lift rides up the outside of the shaft (X skips it) and lets you out on the roof before the rack. There X takes a parachute, then swaps it for the wings, then hangs them back. "Ta hissen ner" at the cabin's door goes down again, the gear left on the roof.
- With gear on, run and jump off the edge: once falling with nothing within 4 m below, the parachute opens after half a second (Space at once) or the wings spread. Parachute: W the front risers (faster, steeper), S the brakes (slow, for landing on a spot). Wings: W dives, S pulls up, too slow and the nose drops. A/D turn while held, the mouse or a drag aims where to turn. Fly mode, a jump to an address and a game (kurragömma, a game at a board) end it.
- Down on the feet (or into a wall), the gear is spent: go up again for more. Nothing is kept on the server: the others see `anim` `chute` or `wings` in the state, and draw the gear from it. Positions aren't saved on the roof or in the air, so a reload starts at the door.
- **From higher up** (the jump plane, `docs/design/airplane.md`; `skyJump` in `ui.ts`, `Pilot.jump`): the same parachute after a free fall (anim `fall`, belly down, `FALL`). Hoppa opens it, and 200 m over the ground or the water it opens by itself, always. Over 70 m up it sinks faster, so it doesn't hang for minutes; from the tower nothing is different.
- **Over a lake** it ends in the water, and one swims (section 71). Low over deep water it is blown towards the last land it was over (`toLand`), so one always comes down within reach of the shore. `jump.test.ts` holds that for Möckeln, and that nobody ends in a house or under the ground in the middle of town.
- Both fly far better than the real things would from 50 m (about 9 m forward for every metre down), so they reach the town: tune it in `CHUTE` and `WINGS`.
- `?probe=1` adds `__elmhood.glide()`; `__elmhood.glide(yaw, 600)` throws one out 600 m up.

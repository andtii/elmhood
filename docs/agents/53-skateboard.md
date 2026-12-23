# 53. Skateboards, longboards and kick scooters (core area `skateboard`)

| What | Where |
|---|---|
| A tile's skatepark: its slab, quarterpipes, funboxes, kickers, rails and ledges, the rack (`kinds`: what stands in it), the lamps; plain data | `town/tiles/<id>/skate.ts` exporting `park` (a feature's: `apps/client/src/<feature>/skate.ts`); types in `apps/client/src/skateboard/park.ts` |
| The four kinds (with the BMX, section 54) and their numbers (speed, pop, turning, grip, what they grind, their tricks), names for the picker (pure, tested) | `apps/client/src/skateboard/kinds.ts` |
| Rolling: pushing, coasting, hills, drafting behind another rider, what the ground lets through; grinds; tricks, landing and the combo; the quarterpipes (pure, tested) | `ride.ts`, `grind.ts`, `tricks.ts`, `quarter.ts`, `core.test.ts` |
| The rider: on the board, carrying it, the rack, a loose board, five times a second what is underfoot and what can be ground; run by `player/Player.tsx` | `apps/client/src/skateboard/skater.ts` |
| The park drawn and solid (one trimesh), boards within 54 m (one instance batch per visible kind and finish), contact marks and sounds | `Park.tsx`, `contact.ts`, `sound.ts` |
| The boards and the rider's poses, ours and the others' (`RiddenBoard`); a remote rider's board tipped by the ground | `model.ts` loads `rig.ts` on approach, `tip.ts`, used by `net/RemotePlayers.tsx` |
| The rotating rack and its models, one atlas of prints and grip tape | `showroom.ts`, `deck.ts`, `prints.ts`, `bars.ts`. Shared joints in `kuller/limbs.ts`, wheels and pedals in `world/cycle.ts` |
| The prompt (zone E), the picker (panel `board`, zone D), the trick banner | `BoardHud.tsx`, `board.css`, `ui.ts` |

- **A board is a bicycle to the server** (section 32): its id is its place in a rack (`bikeId(x, z)`), taken, left and sent home by `server/src/bikes.velt` with no change there; `isBoardId` tells the two apart. One ride at a time, a bicycle or a board. A loose board nobody has been within 70 m of for 3 minutes goes home to its rack.
- **Others see it from `anim`**: `sb`, `sb-push`, `sb-crouch`, `sb-air`, `sb-flip`, `sb-heel`, `sb-shove`, `sb-grab`, `sb-grind`, `sb-slide`, `sb-power`, `sb-bail`; a rider with a board in the state and any other anim carries it under the arm. Nothing new on the wire.
- At the rack "Välj bräda" (X, a tap) opens the picker: Skateboard (flips, grinds everything), Longboard (fast, carves, slides ledges only, no flips), Sparkcykel (easy, tailwhips). Within 3 m of a place one reaches the whole rack (`RACK_REACH`). "Kliv av" (X, slow) leaves it on the ground or back in its place by the rack; R puts a carried one down.
- **Riding**: W pushes (Shift harder), it turns where you look and with A/D, S brakes. Space held crouches, let go it pops (an ollie); F is a flip (A or D held: heelflip, shove-it), G held a grab. Land straight or bail. Within 0.75 m of a rail, a ledge, a bench's seat or a low wall (at most 0.9 m) while in the air: a grind (50-50 along it, a boardslide across). Grass and gravel slow it gradually. A clean trick or pumping over the coping builds speed. A jump release carries over to landing for the motor’s buffer time.
- **Anywhere in town**: the ground's surface (`surfaceAt`) sets the grip, benches and low walls of the loaded tiles grind, so the whole town is a street spot. Riders close behind another ride faster (drafting).
- The quarterpipes are kinematic (`quarter.ts`): up the curve, air over the coping, turned round at the top, the aim turned with them. Their numbers in a tile's `skate.ts`: foot line `x, z`, `yaw` (the way out of the curve), width, height, radius, deck.
- On a board X near a machine, a game's table or the tower's lift steps off (X again plays); a board carried there is put down first. A board let go anywhere (in the air, on a rail, up a quarterpipe) lies on the first solid surface below (`groundBelow`).
- Every park has a 🛹 mark on the town map at its rack (`parkPois` in `map/pois.ts`). Each finish belongs to a physical board in the rack. Choose with a tap or the arrow keys. Number keys take the selected finish of a kind.
- A park is built within 300 m and let go beyond 400 m. Its slab is a plane fitted to the ground under it: the DEM is rough. `?skate=off` leaves it all out. `?probe=1` adds `__elmhood.skate()`.

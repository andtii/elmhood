# 84. The monster truck track (core area `monstertruck`)

| What | Where |
|---|---|
| Where the track is (the sand area east of town by road 23), its own frame, the two trucks' bays | `apps/client/src/monster/depot.ts` |
| What stands on it: the jumps, the crushed cars (a row side by side, across the way), the tyres round its edge (plain data, tested) | `apps/client/src/monster/track.ts` |
| The track in the world, and what of it is solid; what it is built of (earth, logs, tyres, gantry, masts, crushed cars) as geometry | `apps/client/src/monster/Track.tsx`, `props.ts` |
| The earth's shader (the wheels' marks, relief, snow), and the pictures it reads (stones, damp, old ruts); the marks (`ruts`: a small picture of the track the wheels press in; tested) | `apps/client/src/monster/ground.ts`, `soil.ts`, `ruts.ts` |
| The one material of the trucks and what stands on the track: each vertex says how rough, metal, muddy, whether it is a lamp, and how far it follows the body on its springs | `apps/client/src/monster/finish.ts` |
| What is painted on the trucks' sides and tops (canvas, no files) | `apps/client/src/monster/livery.ts` |
| Clods and dust from the wheels (tested sums, two draws) | `apps/client/src/monster/spray.ts` |
| A truck's sizes and how it drives (`TRUCK`, a `CarSpec`), driving it in a Rapier world (tested) | `apps/client/src/monster/truck.ts`, `truck.test.ts` |
| The two trucks (Älgen, Möckelmonstret): the model and drawing them, the springs and lean of one's own | `apps/client/src/monster/model.ts`, `Trucks.tsx`, `feel.ts` |
| Driving: the taxi's car, with a spec and jumps | `apps/client/src/taxi/car.ts` (section on the taxi) |

- Walk up to a truck on the track: "Kör monstertruck" (X). It drives as the taxi does (W, S, A, D, Space brakes, X out when it stands), on the streets to Diö and into Älmhult, and off them over grass and fields too (at most `ROUGH`, 40 km/h, there; the street's own limit on a street). It stops for people as the taxi does.
- A truck is a taxi of another kind to the fleet (`taxi/taxis.ts`, `CarKind`): the same seats on the server (bicycles with ids from their bays), the same prompt and HUD. Nothing new on the server. Wherever an id must not be taken for a bicycle (drawn as one, ridden as one, offered to get on), ask `isCarId` (`taxi/carIds.ts`: a taxi or a truck), not `isTaxiId`. Getting out away from the track, it drives back to its bay by itself.
- `CarSpec` (`taxi/car.ts`) holds what differs: sizes, how high a step its wheels climb (0.8 m: a crushed car), what it feels ahead with (from 1.6 m up, so the jumps and wrecks are under it), and `air`: over a crest going up fast enough it flies on as it was going and lands (`car.landed` says how hard; `feel.ts` puts it in the springs). Over a higher edge it falls. A taxi (`TAXI`) is as before.
- The jumps are wedges no higher than `JUMP_TOP` (1.5 m), the wrecks lower than its step; `track.test.ts` holds that, and that everything is on the track and clear of the bays, with a way in at both ends.
- The track is made when one comes within 320 m of it, and let go beyond 420 m. A draw each for the earth, what stands on it, the tyres and the banner.
- On the map: "Monstertruckbanan" (🛻), "Ta mig dit" lands by the trucks.
- The crushed cars are the traffic's car shapes (`traffic/models.ts`), run over (`crushed` in `props.ts`: a geometry of its own each, at most 0.62 m high, dents and rust), in a fleet of their own (`vehicles/fleet.ts`) with the traffic's material: windows, wheels, and snow on them in winter as on a parked car. Their colliders are boxes of each shape's size.
- Somebody else's truck is drawn on the ground under its wheels when their pose is near it, where the pose says when it is well above, and blended between (`drawnY` in `taxi/taxis.ts`), so it leaves the ground and lands without a jerk. In the air it keeps the tilt it had.
- The floor's corners lie over the highest ground in the four squares round each (`floorAt`), so the terrain's 5 m folds never show through it; `track.test.ts` holds that on folded ground.
- A truck is two draws (the body with its chassis, and the four wheels). The springs and dampers stretch in the vertex shader (`follow` in `finish.ts`, `live.body`): a new part between the axles and the body takes `sprung` in `model.ts`. Its sizes on the ground are `WHEEL` and `truck.ts`: the drawing goes by them, not the other way.
- The jumps' sides slope off and are solid as they are drawn (`moundCorners`, `moundHeight` in `track.ts`): a truck comes up them. The wall of logs is only drawn. The marks and the dust are made on the track alone, for every truck within 130 m, by each client for itself; they go to the graphics card at most ten times a second and fill in again within a minute.
- The earth fills a phone's picture, so its pattern is painted **once** by the graphics card into two pictures (`soil.ts`: the whole track, and a grain that repeats every 4 m) and only read after that; worked out anew for every pixel it doubled a phone's frame. Something new in the pattern goes there, not in `ground.ts`. Only the squares along the edge are see-through (`earth`'s second group): what is see-through has the grass under it drawn too. They are painted again when the ground's own textures have come and when the graphics card has lost them.
- The noise, stones and relief in the earth are shared with the trails (`world/ground/earth.ts`).

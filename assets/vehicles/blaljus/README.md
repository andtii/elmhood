# Blåljus: fire engines and a police car

The emergency vehicles of Blåljushuset (Bäckgatan 13-17, tile `-3_-5`). They are built with the
game's own vehicle builder (`apps/client/src/vehicles/`), so they are drawn, lit and sway like the
cars and buses. They also turn their wheels and work the lamps the same way: one `Fleet`, one draw
call per model, a near and a far model each.

| Model | What | Size |
|---|---|---|
| `FIRE_ENGINE` | Släckbil (water tender): a lorry with a flat-fronted crew cab for six, lockers with aluminium roller shutters, a ladder and a hose reel on the roof, a ladder up the back | 8.6 × 2.55 × 3.9 m |
| `TURNTABLE_LADDER` | Höjdfordon: a day cab, low lockers, a turntable at the back, a three-section ladder bedded forward over the cab with the rescue cage at its tip | 10.2 × 2.55 × 3.3 m |
| `POLICE_CAR` | A large estate (5 doors, roof rails, tall tail lamps) on the cars' own `carBody`, white, with the blue-and-yellow check along the sides, POLIS on the rear doors and the tailgate, a blue light bar and blue flashers in the grille | 4.94 × 1.88 m |

## Use

```ts
import { emergencyFleet, emergencyModels, FIRE_ENGINE } from '../../assets/vehicles/blaljus/index.ts';

const fleet = emergencyFleet();               // add fleet.root to the scene once
const m = emergencyModels()[FIRE_ENGINE];     // len, width, height, axles, wheelR, headlamp, paint
fleet.park(() => fleet.push(FIRE_ENGINE, near, matrix, m.paint, spin, steer, lamps, snow, up, pitch, roll, seed));
fleet.flush();
```

- The vehicle frame is the cars' and buses': -z forward, x to the right, y up from the road.
- A parked vehicle is pushed once in `park`. A driven one is pushed every frame after the parked ones, as the traffic does (`traffic/Cars.tsx`). `spin` turns the wheels, `steer` steers the front ones, and `lamps` lights the headlamps, brake lights and indicators (`NIGHT`, `BRAKING`, … in `vehicles/material.ts`).
- The blue lights are blue lenses, not lamps. The shared vehicle material has no flashing light, so they stay off for now. Making them flash belongs in `vehicles/material.ts` (core lane).
- Words on the vehicles (POLIS, RÄDDNINGSTJÄNST, 112) are geometry from `letters.ts`, because the shared material has no texture of words.

## Sources

The typical look of Swedish emergency vehicles. The fire engines follow the style of the Scania trucks Swedish rescue services drive: red, a yellow-and-red check along the sides, and red-and-yellow chevrons at the back. The police car follows the Volvo V90 estates the Swedish police drive: white, with a blue-and-yellow check and POLIS. Neither is any make's real shape, and neither carries a badge or emblem. No pictures were downloaded, traced or committed. This follows the owner's decision of 2026-12-12: typical design now, refined later from the owner's own photos.

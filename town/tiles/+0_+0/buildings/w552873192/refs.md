# Norra Esplanaden 3–5 (w552873192)

OSM draws one footprint on the west side of Norra Esplanaden. On the street it is three houses,
and behind them, towards Coop's car park, there are more.
The generated block stays as the collider.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Norra Esplanaden 3–4, looking west, and zoomed in towards the south-west and north-west.** Shows:
  - the red brick block, with "synsam" in orange-red letters over a dark canopy;
  - white-framed window bands, small balconies and the set-back penthouse;
  - the gateway to the yard;
  - Elgiganten under three blue awnings, with its name and green brand squares, and the door with
    a ramp and railing.
- **Norra Esplanaden 6, looking west and south-west.** Shows the cream house's red tile roof with
  gabled dormers and chimneys, the flower shop under black awnings, and the flat-roofed cream
  block at the north end with big shop windows and wide upper windows.
- **The yard side, from Hantverksgatan and Coop's car park, looking north-east to south-east.** Shows:
  - beside Coop a low house of red brick under a deep, almost black fascia and a dark tile roof;
  - the cream house's wing, nearly blank, with a picture board, Coop's sign "P Parkering 1 timma för
    Coop kunder" and a roof terrace with a black railing;
  - the cream house's yard front: windows, a glazed balcony door, dormers, awnings;
  - the hairdresser's low green wooden house, with its shop gable at Hantverksgatan;
  - a low off-white annex with three dark windows and a cooler;
  - the brick block's back: window bands, a dark mansard, a bright blue balcony.

## Modelled

- **The walls:** follow the footprint (`ringWalls`), split by house.
- **Roofs:** each house's own roof comes from the new `clipU`.
- **S, the brick block:**
  - Synsam's shopfront, canopy, letters, steps and recessed entrance;
  - the window bands and balconies;
  - the penthouse, with its windows, railing and overhanging roof.
- **M, the cream house:**
  - the gateway;
  - Elgiganten's awnings and sign, the door, ramp and railing;
  - the flower shop's awnings and windows;
  - the upper windows;
  - the tile roof, with three gabled dormers and chimneys.
- **N, the flat-roofed block:** the shopfront, the wide upper windows and the flat roof.
- **The yard side** (`yard.ts`): the houses listed above, each with its own walls, height and roof.

## Known gaps / guesses

- The flower shop's and the north block's shop names were not legible, so they are left off.
- The yard side was seen from the west only, over parked cars. Where one house ends and the next begins
  is read from the footprint's corners; heights and the places of windows are by eye.
- The picture on the wing's board is not copied: it is a plain teal field with a few shapes.
- The third dormer was seen in part. The ground floor under the awnings was mostly in shade.
- Not seen, so guesses: the hairdresser's south side and east end, the annexes south of it, how deep
  the low brick house is, the brick block's south side.
- The brick block's top storey looks like a mansard from the yard and like a set-back penthouse from
  the street. It is built as the penthouse, dark towards the yard.
- An owner's photo from inside the yard, between the cream house and the hairdresser's, would settle these.

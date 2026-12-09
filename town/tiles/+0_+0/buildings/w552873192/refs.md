# Norra Esplanaden 3–5 (w552873192)

OSM draws one footprint on the west side of Norra Esplanaden. On the street it is three houses.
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

## Known gaps / guesses

- The flower shop's and the north block's shop names were not legible, so they are left off.
- The yard sides were not seen. Their windows are guesses.
- The penthouse's depth and the back of the brick block are guesses.

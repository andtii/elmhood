# The yard building behind Hantverksgatan 1 (w378370294)

A low block in the yard behind Hantverksgatan 1 (Café Kagan). It is seen across the private car
park on Hantverksgatan.

## References

- **Google Street View, Hantverksgatan 4, looking west-south-west, wide and zoomed (May 2026).**
  Looked at only, through the browser. Nothing was downloaded, traced or committed (AGENTS.md §5).
  It shows:
  - the yellow rendered block, its upper storey set back behind sloping grey standing-seam metal;
  - the bike shelter with a pitched grey metal roof, against Hantverksgatan 1;
  - beyond it, a separate lower garage with a brown door.

## Modelled

- **The walls:** follow the footprint (`ringWalls`). Render and plinth.
- **The upper storey:** sloping metal faces (`mansardFace` with seams) and a flat roof (`flatRoof`).
- **The bike shelter:** posts and a pitched roof.
- **The yard side:** a back door and a downpipe.

## Known gaps / guesses

- The OSM footprints of this block and Hantverksgatan 1 overlap by a few metres. The bike shelter
  is therefore partly inside Hantverksgatan 1's model. That is a pipeline/OSM issue.
- The garage beyond it is not in this footprint and is not modelled here.
- Only the yard side and the top were seen.

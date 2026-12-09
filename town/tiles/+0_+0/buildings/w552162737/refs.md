# Coop, Norra Esplanaden 7 (w552162737)

A one-storey supermarket block between Norra Esplanaden and Hantverksgatan. It has three shops:
Coop, Formhult and the Longview restaurant.

## References

These were looked at in Google Street View (May 2026 imagery) through the browser, and only looked at.
Nothing was downloaded, traced or committed (AGENTS.md §5).

- **Norra Esplanaden at No. 7, looking west.** Shows the front:
  - white render, a white fascia band, and a tall ribbed white metal parapet with a green stripe at
    its foot;
  - Coop's dark poster windows ("Här finns nygräddat bröd varje dag", "Öppet 7–22");
  - Formhult's glazing, with its black square "form hult" sign.
- **Norra Esplanaden at No. 9, looking south-west.** Shows the north end: the Longview restaurant
  with "restaurant · bar · take away" on the band, a black-fenced terrace with parasols, and the
  green "coop" letters on the parapet.
- **Norra Esplanaden at No. 6, looking north.** Shows the south end, with the Coop entrance and
  letters.
- **Hantverksgatan 6, looking north-west.** Shows the west side: a white wall with poster frames
  and the letters near its south corner.

## Modelled

- **Walls:** follow the footprint (`ringWalls`, after `footprintUV` merges collinear corners).
- **Parapet:** ribbed, built with `mansardFace`, with the green stripe at its foot.
- **Roof:** flat, inside the parapet, with roof units.
- **Shopfronts** (`shopfront`): the posters, the signs, the "coop" letters, and Longview's terrace
  fence and parasols.
- **The south side:** a goods door and a side door.

## Known gaps / guesses

- The posters are plain colour fields, not the real photographs.
- The south side and the roof were not seen closely, so they are guesses.
- The terrace fence is a plain black panel. The real one has vertical boards.

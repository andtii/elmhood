# Tile +2_-3: by the football pitch off Radhusvägen

Hand-placed things in `tile.tsx` (geometry in `park.ts`, board faces in `boards.ts`).

## Sources

- **OSM**, read 2026-12-09:
  - `w802866050`, the football pitch (`leisure=pitch`, `sport=soccer`);
  - `w802866051`, the fire pit (`leisure=firepit`), mapped as a small area south of the pitch;
  - `w1558506102`, Hundleksparken (`leisure=dog_park`, `barrier=fence`).
- **The first tee of Älmhult Discgolfpark.**
  - Position: the owner's own pin (56.544995, 14.145970), in the wood about 5 m east of the north–south path. Moved there on 2026-12-09; the first pin (56.545511, 14.145919, at the pitch's north-west corner) was wrong.
  - Look: a photo the owner shared in chat of the board at the tee. It was looked at only, not committed. It shows a person in front and text added on top; neither is modelled.

## Modelled

- **Discgolf board** at the first tee, facing the path to the west:
  - two dark timber posts under a small dark plank roof;
  - a sage-green course board:
    - "Älmhult Discgolfpark" top left, the club badge faint top right;
    - six panels of welcome and rules text in Swedish and English, drawn as headings and lines of small print;
    - a "Sponsorer" column of plates on the right;
  - the white "discsport – The Discgolfers Supplier" banner below it, on two stakes;
  - a black bin to the left.
- **Fire pit**, on the mapped outline: a gravel pad, a ring of stones with ash in the middle, a steel grill grate on legs over half of it, and three split-log benches round it.
- **Hundleksparken.** The fence comes from the pipeline. This tile adds a green name board outside the middle of the west side, and a bench and a dog-waste bin inside.
- Posts, board, bin, stones, benches and the bench and bin in the dog park are solid (one trimesh).

## Guessed

- **Discgolf board:** the size (about 3.2 m wide, roof top 2.8 m), the exact facing and the panel layout are from the photo's look. The panel text is not legible in the photo, so the panels are headings plus lines; the sponsor plates are plain coloured bars, not real logos.
- **Fire pit:** the layout, the grate and the benches are a typical Swedish grillplats, not from a photo.
- **Hundleksparken:** the name board's position and the bench and bin inside are guessed. There is no photo.

## Known gaps

- The rest of the disc golf course (tee pads, baskets, hole signs) is not modelled. OSM has none of it here.
- The pipeline's fence round Hundleksparken has no gate (OSM maps none), so you can't walk in. Its style is the generic fence, not a mesh dog-park fence. Both are noted on the claim for the pipeline.

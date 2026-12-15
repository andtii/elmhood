# Virestads kyrka (OSM w376894943)

## References

- OpenStreetMap: the church's ring (w376894943, `building=church`, `amenity=place_of_worship`): the nave
  (37.4 × 19.1 m), the tower at its west end (6.9 × 8.85 m) and the sacristy at its east end (6.7 × 8.85 m).
  Nothing about heights.
- Swedish Wikipedia, https://sv.wikipedia.org/wiki/Virestads_kyrka (the text only): a stone church built
  1799-1800 in the neoclassical style, with parts of the medieval church in it; a nave ending in a straight
  chancel wall with the sacristy behind it in the east; the tower in the west, with a cap (tornhuv) with a
  balustrade and a small lantern, and the tower clock of 1810 in the cap; the main door through the tower's
  ground floor; the sacristy's own door on the south; the roof of copper sheet.
- White render: the owner's word.
- Not yet looked at in Street View or any photo.

## Modelled

- **Walls:** white render on a grey stone plinth, the building's generated base; the plinth goes down to the
  ground, which falls about 2 m to the north and west.
- **Nave:** five tall round-arched windows with small panes on each long side; a round window high up in the
  chancel wall, over the sacristy's roof; a copper gable roof.
- **Sacristy:** a door in the middle of its south wall, two stone steps up from the ground in front of it, a
  round-arched window to the east, a hipped copper roof.
- **Tower:** the main door (two leaves under a half-round fanlight) in the west face, one stone step over the
  ground in front of it (the ground there is some 2.5 m below the base, so the door does not stand on the
  plinth); a round-arched window over it and on the north and south faces; a louvred round-arched opening near
  the top on each face; a cornice.
- **Tower top:** a balustrade round the edge; inside it a drum with the clock on each face; a copper hood bending
  in to a small white lantern with an opening on each face; its copper roof, a gilded ball and a cross.
- **Collider:** the nave and the sacristy to half their roofs, the tower to the top of its hood.

## Guessed

- **Every height** (above the base): nave wall 8 m, roof rise 6 m; sacristy wall 4.4 m, roof rise 2.6 m;
  tower body 18 m, the drum 2.4 m over it, the hood 3.6 m, the lantern 2.2 m, the cross to about 31 m.
- **Colours:** the copper's green patina, the plinth's grey, the doors' brown, the gilding.
- **Openings:** how many windows, their size and shape, the doors' size, where the louvres and clocks are.
- The cap's shape (a four-sided hood bending in, in steps), and that the clock is on the drum.
- To be corrected from Street View or photos.

## Not in the data

- The church's door in `town/areas/virestad/places.gen.json` was on the sacristy's east wall (the wall nearest a
  street): neither drawn door stood within a step of the ground, so `pnpm build-places` (core) passed them by.
  Both do now; rebuilding Virestad's places takes the church's door from here.

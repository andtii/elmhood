# Osby kyrka (OSM w289041416)

## References

- Wikimedia Commons, "Osby kyrka ext.jpg", by Chrumps, 13 August 2015, CC BY-SA 4.0 (a Valued image):
  https://commons.wikimedia.org/wiki/File:Osby_kyrka_ext.jpg
  The west tower and the nave's south side with the south transept's gable, from the south-west.
  Looked at, not downloaded into the repository, traced or copied.
- Swedish Wikipedia, "Osby kyrka": built of stone; choir and apse of the late 1100s or early 1200s,
  a north transept of 1701 and a south one of 1769-70; the nave pulled down in 1834 and built anew,
  much larger, with a square west tower; consecrated 1840; restored 1934-35 (Eiler Græbe). "Kyrkan
  har tegeltak, förutom tornet och absiden som har kopparplåt."
  https://sv.wikipedia.org/wiki/Osby_kyrka
- OpenStreetMap: the outline (nave, tower, transepts, choir in one ring), nothing on heights,
  roof or material.

## Modelled

- The tower is the tile's landmark (`../../landmark.ts`): it is drawn near and far alike, seen over
  the roofs from where its tile isn't loaded (Ebbarpsvägen, 680 m off), and this building.tsx draws
  the rest of the church. Its collider stays here.

- Walls rendered white on a grey plinth; red tile roofs, the nave's ridge highest, the transepts'
  and the choir's lower (heights by eye from the photo: nave eaves 8 m, about 35°).
- Nave: three tall round-arched windows a side, a smaller arched one and a round one by the tower.
- Transepts: a white gable to the south (as in the photo: a round-arched door, an arched window, a
  round window in the gable) and the same to the north.
- Tower: 22 m of white render to a cornice, a round-arched door in a light ochre surround in its
  west face, round windows, tall arched windows high up; above it a flared copper roof, a dark green
  copper belfry with a clock on each face, a low copper cap, a gilded ball and cross.

## Guessed

- The north side (not in the photo): the south side's windows mirrored, the north transept like
  the south one.
- The choir: OSM draws it square, so it has a gable and red tiles, though Wikipedia says its apse is
  roofed in copper; no apse is drawn.
- The heights of everything (from one photo by eye), the clocks' size, the number of windows on the
  transepts' east and west faces.

## Gaps

- No churchyard: walls, gravestones and the trees round it are not drawn (the photo shows a large
  churchyard south of the church).

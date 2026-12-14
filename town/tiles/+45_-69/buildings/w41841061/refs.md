# Örkeneds kyrka (OSM w41841061), Lönsboda

## References

All by Ulkl, 23 July 2009, public domain, on Wikimedia Commons. Looked at, not downloaded into
the repository, traced or copied.

- "Örkeneds kyrka ext1.jpg": the south side from the south-east, the tower behind, the sacristy
  right. https://commons.wikimedia.org/wiki/File:%C3%96rkeneds_kyrka_ext1.jpg
- "Örkeneds kyrka ext2.jpg": the sacristy and the nave's north side from the north-east.
  https://commons.wikimedia.org/wiki/File:%C3%96rkeneds_kyrka_ext2.jpg
- "Örkeneds kyrka ext3.jpg": the sacristy's east door and the south side from the east.
  https://commons.wikimedia.org/wiki/File:%C3%96rkeneds_kyrka_ext3.jpg
- "Örkeneds kyrka ext4.jpg": the south side from the road, behind the churchyard wall.
  https://commons.wikimedia.org/wiki/File:%C3%96rkeneds_kyrka_ext4.jpg
- "Örkeneds kyrka ext5.jpg": the tower from the south-west.
  https://commons.wikimedia.org/wiki/File:%C3%96rkeneds_kyrka_ext5.jpg
- "Örkeneds kyrka ext6.jpg": the tower's west face and door, straight on.
  https://commons.wikimedia.org/wiki/File:%C3%96rkeneds_kyrka_ext6.jpg
- Swedish Wikipedia, "Örkeneds kyrka": built 1786-90, whitewashed rough-cast grey stone, a sacristy
  to the east and the tower with the main door to the west, copper on the nave since 1936, the
  tower's "svängd huv" with small temple gables at its sides.
  https://sv.wikipedia.org/wiki/%C3%96rkeneds_kyrka
- OpenStreetMap: the outline (tower, nave, sacristy in one ring), nothing on heights or roof.

## Modelled

- The tower is the tile's landmark (`../../landmark.ts`): drawn near and far alike, seen over the
  trees from Stortorget (540 m) and Tranebodavägen (880 m), where its tile isn't loaded yet, and
  this building.tsx draws the rest of the church; its collider still holds the tower. Its heights
  are the ones below: estimates read off the photos ext5 and ext6, scaled by the tower's west door
  (taken as 2.5 m high), not measured.

- Nave: white render, five tall round-arched windows a side with brown frames, a plain door on the
  south side between the third and the fourth window; green copper roof hipped at the east end, its
  west gable showing beside the tower.
- Sacristy: lower, hipped on three sides in green copper, a double door in its east end under a
  stone plaque, a small window on the north and south sides.
- Tower: white render to a dark timber cornice; the round-headed double door in the west face under
  a plaque, small slits, a blue clock face on the west, south and north faces, a louvred
  round-headed sound opening on each face; a dark flared copper skirt, a dark timber lantern with
  three openings, a small pediment and corner urns on each face, a dark copper dome with standing
  seams, ball and cross.

## Guessed

- Heights by eye from the photos, scaled by the tower's door: nave eaves 7 m, ridge 13 m, sacristy
  eaves 3.6 m, tower body 17.5 m, cross at about 29 m.
- The tower's width: OSM's ring makes it 10.2 m across (north-south), the photo of the west face
  shows it about 8 m (as wide as it is deep), so it is drawn 8.2 m wide in the middle of OSM's
  (a pipeline note for the footprint).
- Which faces have clocks besides the west and south ones (the north one is a guess), the lantern's
  openings, the window glazing bars.

## Gaps

- The churchyard (wall of field stone, gravestones, trees) is not drawn.

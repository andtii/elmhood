# Älmhults station (OSM way 50062075)

Hand-detailed pilot. Footprint, base height and collider come from the generated data;
everything visual is in `building.tsx`. The footbridge and stair are in `../../tile.tsx`.

## References
- **Primary, current look:** Google Street View from S:a Torggatan, May 2026 (viewed only, not
  stored or traced). Shows the red render with cream trim/quoins, two town-side cross gables,
  dormer row on the south wing, terrace with steps and black railings, café canopy, signs
  "Jacobs", "Jacobs Krog", "SYDRESOR", footbridge with stair and lift towers at the south end.
- Older (cream paint, before repainting), CC BY-SA 4.0, Wikimedia Commons: used for proportions only
  - https://commons.wikimedia.org/wiki/File:Almhult_railroad_station.JPG (2007)
  - https://commons.wikimedia.org/wiki/File:Station_i_%C3%84lmhult.jpg (2017)
  - https://commons.wikimedia.org/wiki/File:%C3%84lmhult_station,_20220507.jpg (platform side, 2022)
- OSM: steps w1446699181 / w1446699184 (terrace steps -> door positions), footbridge w437879988.

## Known gaps / next steps
- Track-side facade is a guess (only the north cross gable is mirrored); check Street View from the platform.
- Window counts/positions per bay are approximate; verify bay by bay against Street View.
- The south wing next to the footbridge has a separate lower roof section in reality.
- Lamp posts, benches, bike racks, and the café furniture on the terrace are not modelled.
- Street View has no panorama on the platform side (checked Dec 2026: requests there snap to
  Stortorget on the town side). Use Commons photos (2022 platform-side link above) or own photos.

# Blåljushuset, Bäckgatan 13-17 (OSM w1408926450)

Älmhult's fire and police station under one roof ("blåljushuset"): Räddningstjänsten and Polisen.

## Sources

- **OSM** through the pipeline's `tile.gen.json`: the footprint (25 corners, about 6 240 m²), `building=fire_station`, `building:levels=2`, the address Bäckgatan 17-13. OSM has no height: the pipeline's 7 m is its default.
- **OSM nodes** in the same tile: `amenity=fire_station` (n4311367190, in the north block) and `amenity=police` (n4311299491, in the south-west wing). They say which part is whose.
- **The usual look of a modern Swedish räddningsstation** (the owner's decision, 2026-12-12: build from the map data and typical design now, refine from the owner's own photos later). No Street View or other pictures were used for this version; nothing was downloaded, traced or committed.
- The first simple model (#267) was made from a look at Street View; this one replaces it and keeps none of its guesses.

## Modelled

- **The vehicle hall** (the north block): five tall red sectional doors (4.6 × 4.8 m, a row of windows, white frames, numbered 1-5) facing Bäckgatan over a concrete apron with yellow keep-clear stripes and yellow bollards by each frame; a flood light over every door. Red-brown brick to 5.5 m, a graphite sheet-metal band above with RÄDDNINGSTJÄNSTEN in white letters. Two drive-through doors at the back (north) with their own apron, the workshop and wash bay behind a band of high windows, a sectional door to the yard. Skylights on the roof.
- **The fire side's offices and changing rooms** (the block south of the hall and the east wing): brick ground floor, red standing-seam metal upper floor, two rows of windows, the glazed front door under a canopy facing Bäckgatan with "Räddningstjänsten Älmhult", three flag poles (the Swedish flag and two pennants), staff parking. A workshop door at the east wing's south end.
- **The police** (the south-west wing): light grey panels on a dark brick plinth, a graphite stair bay with the entrance under a canopy and a blue POLISEN board, a blue lamp by the door, POLISEN high on the front, graphite pilasters, smaller ground-floor windows, a garage with two doors at the south end, a radio mast on the roof, visitors' bays and a fenced car yard with a sliding gate.
- **The yard** between the wings: concrete, fenced across its open south side with a sliding gate; the **training and hose-drying tower** (18.5 m: brick with training windows on every floor, a balcony, the red metal drying loft with louvres and a hoist beam, a caged ladder, a radio mast with a red light), yard lights, hose racks.
- Lights at night: the door floods, the entrances, the yard lights (lamps in the light map), and the lit windows of the building material.
- **The vehicles standing at it** (`parked.ts`, from `assets/vehicles/blaljus`): the fire engine in the yard, nose to the gate; the turntable ladder on the north apron; police cars in their yard and in a visitors' bay by their door. Parked, lamps off, the same for everyone; solid as boxes.
- What is solid: the footprint as one block, the tower, the fences and gates (shut), the flag poles.

## Guessed

Everything about the look: materials and colours, which walls have doors and how many, window counts, the tower and its place, the yards' fences, parking, flags. The wall height (7.4 m, two storeys; OSM gives none). The hall facing Bäckgatan is a guess from the paved strip between the hall and the street in the map.

## Known gaps

- The inside of the hall isn't modelled: the doors are shut.
- To check against the owner's photos: the doors' number and side, the colours, the tower (if there is one, and where), the police entrance.

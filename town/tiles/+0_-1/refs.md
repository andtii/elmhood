# Tile +0_-1: bus terminal and Hallandsvägen over Knutsgatan

## References
- Street View (viewing only, nothing traced or downloaded): 3 and 5 Knutsgatan (May 2026), looking
  west over the terminal; 8 Knutsgatan (May 2026) under the bridge; the station forecourt (June 2011).
- OpenStreetMap: bus platforms E/C, F/D, B (way lines), stop positions A–H, the shelter roof
  w554354771, the kiosk w1420315255, service lanes, Hallandsvägen bridge decks.
- Trafiklab GTFS (town/buses.json) for the departure display.

## Modelled (tile.tsx, terminal.ts)
- Tall slim dark lamp posts on the islands, the shelter island and the east strip.
- A bench and a bin on each island (OSM bench=yes, bin=yes), glass shelter with a curved roof at bay B.
- White bay lines along the island kerbs and bay B.
- A departure display at the north end of the shelter island: the next six buses from Älmhult
  station, live delays when the server has a Trafiklab key, otherwise the timetable.
- Blue/yellow warning stripes on the bridge deck edges over Knutsgatan.

## Pipeline (core lane, PR #118)
- Ground level with platform 1 (no step), the terminal apron and islands, the bridge clearance
  over Knutsgatan and the round column piers come from the pipeline/client, not this tile.

## Guessed / gaps
- Lamp spacing and exact bench positions are estimates from the photos.
- "BUSS" lettering in the bays and the height-limit sign are not modelled yet.

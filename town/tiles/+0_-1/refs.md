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
- The bridge (hallandsbron.ts): the blue and yellow guard over Knutsgatan, the fenced store by the
  abutment, concrete blocks, the railings on up the ramp, speed signs, and the first of the screens over
  the railway (../-1_-1/screens.ts).

## Pipeline (core lane, PR #118)
- Ground level with platform 1 (no step), the terminal apron and islands, the bridge clearance
  over Knutsgatan and the round column piers come from the pipeline/client, not this tile.

## Guessed / gaps
- Lamp spacing and exact bench positions are estimates from the photos.
- "BUSS" lettering in the bays and the height-limit sign are not modelled yet.

# The streets and the yards (street.ts, yards.ts)

## References
- Mapillary by alexander2010, 2023 (CC BY-SA 4.0), looked at only: Norra Esplanaden
  [by the turret house](https://www.mapillary.com/app/?pKey=702747911662940) and
  [along no. 1](https://www.mapillary.com/app/?pKey=620710630175123), Hallandsvägen
  [by the church](https://www.mapillary.com/app/?pKey=1336582803657251) and
  [the roundabout](https://www.mapillary.com/app/?pKey=1852841088451183),
  [its road sign](https://www.mapillary.com/app/?pKey=2072866996382877).

## Modelled
- Norra Esplanaden: the trees in their pits, black bowls of flowers, armchairs and benches, bins,
  bike hoops, beds and bollards at the crossing, the brown fence along no. 1's garden. The pieces
  are town-kit's (yard.ts), the same as in tile +1_+0 farther north.
- The blue signs to Tingsryd and to Traryd, the sign gantry over Hallandsvägen's lanes to the roundabout.
- Yards: sandboxes, swings, washing lines, carpet racks, picnic tables; café and garden furniture
  is out from May to September.

## Guessed / gaps
- Where exactly each bench, bowl and tree stands; every yard.
- The lamp posts' banners are left out.

# The roundabout (roundabout.ts, flags.ts)

## References
- Google Street View (May and June 2026), looked at only from all four streets: nothing traced,
  downloaded or kept. Google Maps names the place "Världens hem – flaggor".
- Älmhults kommun on [the art in the roundabout](https://www.almhult.se/kommunpolitik/saharstyrsalmhultskommun/forslagochsynpunkter/forslagfranmedborgare/forslagfranmedborgare/artproject.1866.html).
- OpenStreetMap: the lanes, the crossings, where the traffic gives way.

## Modelled
- Nine white poles, 10 m with a gilt ball, in a ring 5.45 m from the middle, and their nine flags:
  taller than wide, none a country's, each put together from several. They are drawn by eye in
  flags.ts, hang and fly with the town's wind, and stay up all year.
- Four black stands with a white arrow on blue, one before each way in.
- Give-way and roundabout signs on both sides of each way in, keep-right signs on the islands, and
  crossing signs, all on posts with blue and white bands; black bollards at the crossings.
- The paint: zebra crossings, the lines round the islands, the broken line along the ring.
- The asphalt, the cobbled islands and the lamps are the pipeline's (`roundabout()` in area-fixes.ts).

## Guessed / gaps
- Sizes and places are judged from the pictures: the poles to about a decimetre, the signs and
  bollards to a metre. The flags' designs are simplified.
- The white sign to the centre is left out, and the town's lamps keep their usual arm (there it is a T).

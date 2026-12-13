// Places OSM has that the game leaves out, by OSM id, with the reason.
export const PLACE_SKIP: Record<string, string> = {
  'n6237155425': "Hiro's Sushi: catering only, not open to the public (its opening_hours says so)",
  'n7941314713': 'a shop=yes far out in the woods, not a real shop',
};

/** Places in no building, though one stands by: id -> why. */
export const OUTDOORS: Record<string, string> = {
  n13287136071: 'Fiskbilen, a fish van that stands in the car park on Fridays',
};

/** What a place's own site says where OSM has nothing (opening hours) or the building's number (address), by OSM id,
 *  with where it says so. Opening hours in OSM's words win once somebody has put them there. */
export const PLACE_SAYS: Record<string, { hours?: string; address?: string }> = {
  // https://www.twoguys.club/about, read 2026-12-13: "Tuesday to Thursday, 16:00PM - 23:00PM, Friday and Saturday, 16:00PM - 01:00AM"
  n13141363447: { hours: 'Tu-Th 16:00-23:00; Fr-Sa 16:00-01:00', address: 'Norra Esplanaden 16A' },   // Two Guys gastro pub
};

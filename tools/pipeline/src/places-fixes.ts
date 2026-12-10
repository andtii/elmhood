// Places OSM has that the game leaves out, by OSM id, with the reason.
export const PLACE_SKIP: Record<string, string> = {
  'n6237155425': "Hiro's Sushi: catering only, not open to the public (its opening_hours says so)",
  'n7941314713': 'a shop=yes far out in the woods, not a real shop',
};

/** Places in no building, though one stands by: id -> why. */
export const OUTDOORS: Record<string, string> = {
  n13287136071: 'Fiskbilen, a fish van that stands in the car park on Fridays',
};

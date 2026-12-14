// Car parks OSM does not tag as one, and where no bay may be though there is room.
import type { XZ } from './osm.ts';
import type { Use } from './streets.ts';

/** Areas (OSM id) that are car parks: what their cars are there for, and how it is known. */
export const LOT_FIXES: Record<string, { use: Use; seen: string }> = {
  w343319388: { use: 'station', seen: 'IKEA: mapped as landuse=construction with parking aisles; the car park west of the museum' },
  w1424673758: { use: 'station', seen: 'IKEA: mapped as landuse=construction; the car park north of the museum' },
  // the region's towns (the aerial picture looked at, nothing measured off it)
  w289076462: { use: 'shop', seen: 'Osby, Såggatan: mapped as landuse=commercial; Göinge Bil\'s paved car park with painted bays south of its building' },
  w405010764: { use: 'shop', seen: 'Liatorp, the fuel station and the pizzeria: mapped as landuse=commercial; a paved yard east of the pizzeria with cars along its wall (looked at by eye, bays placed by eye, nothing measured)' },
};

/** What the cars of a mapped car park are there for, where the buildings round it don't tell. */
export const LOT_USE: Record<string, Use> = {
  w1409336374: 'station', // the station's west car park: commuters and IKEA
  w343321679: 'work',  // IKEA's offices, Hallandsvägen
};

/** Strips kept free of bays: half-width r along pts (what stands there, and who put it there). */
export const KEEP_FREE: { pts: XZ[]; r: number; why: string }[] = [
  { pts: [[-183, -140], [-178, -172]], r: 2, why: 'birches in IKEA\'s car park (tile -1_+0)' },
  { pts: [[-202.2, -136.4], [-209.6, -105.4], [-208.3, -108.1], [-218.7, -96.1]], r: 2, why: 'birches in IKEA\'s car park (tile -1_+0)' },
  { pts: [[-168, -220], [-168, -60]], r: 10, why: 'the forecourt of IKEA Museum (tile -1_+0)' },
  // Liatorp's fuel station yard (w405010764): only the row along the pizzeria's wall and the one across its drive
  { pts: [[7670, -12533], [7700, -12533]], r: 3.5, why: 'Liatorp: the north of the fuel station\'s yard, where lorries stand' },
  { pts: [[7684, -12544], [7700, -12544]], r: 3, why: 'Liatorp: the north of the fuel station\'s yard, where lorries stand' },
  { pts: [[7655, -12601], [7672, -12586]], r: 6, why: 'Liatorp: the south of the fuel station\'s yard, by its way in' },
];
/** Buildings (OSM id) whose surroundings no bay may touch: metres round the footprint, and why. */
export const KEEP_FREE_AROUND: Record<string, { r: number; why: string }> = {
  w289055671: { r: 9, why: 'Osby, Såggatan: the fuel station\'s canopy and forecourt, in the car park of w289076462' },
  w192324259: { r: 6, why: 'Liatorp: the fuel station\'s canopy and its pumps, in the car park of w405010764' },
};
/** Footways (OSM id) with planting beside them, or that a car park's bays must stay clear of: metres to each side kept free. */
export const KEEP_FREE_WAYS: Record<string, number> = {
  w1491071442: 3,
  w1263169838: 2, // Liatorp: the path round the fuel station's yard (w405010764), its 0.75 m half-width and 1 m to spare
};
/** Nothing of a fixed car park is paved east of here: the museum's forecourt. */
export const PAVED_WEST_OF = -178;

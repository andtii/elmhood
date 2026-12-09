// Ground surfaces OSM does not map as areas. Älmhult's bus terminal (south of the station) is in OSM
// as its service lanes, bus platforms and shelter only, so the ground between them came out as lawn;
// Street View and the aerial view show one asphalt apron with kerbed islands. The rings below are
// built from those OSM features (bus platforms E/C and F/D are the long edges of their islands, B the
// kerb of the strip along the east lanes, the shelter island the OSM roof footprint; the apron runs
// from the car park by platform 1 to the east island and from the entry lane down to the mapped
// grass), not traced from imagery. Each entry says where it was seen.
import type { XZ } from './osm.ts';

export type AreaFix = {
  id: string;
  /** bus_station / parking: asphalt, kerbed; paved: a raised island at pavement height */
  kind: 'bus_station' | 'parking' | 'paved';
  ring: XZ[];
  holes?: XZ[][];
  seen: string;
};

const SEEN = 'Street View, Älmhult bus terminal (June 2011), and the aerial view: one asphalt apron, kerbed islands';
const ISLAND_EC: XZ[] = [[48.5, 11.8], [53, 12.1], [49.1, 24.2], [45.1, 23.4]];
const ISLAND_FD: XZ[] = [[43.7, 31.8], [48.6, 31.3], [45.1, 41.9], [40, 43.3]];
const SHELTER: XZ[] = [[24.8, 20.2], [17.2, 65.7], [23.9, 66.8], [29.5, 33.8], [31.6, 21.3]];

export const AREA_FIXES: AreaFix[] = [
  {
    // the car park along platform 1 runs right up to the hedge on the platform's edge: OSM maps
    // only the row of bays (w343272159), which left a strip of lawn between it and the platform
    id: 'fix:p1-car-park', kind: 'parking',
    seen: 'Street View, Älmhult station (June 2011, from the bus terminal): asphalt, cars nose-in to a hedge, the platform behind it',
    ring: [[9.53, 8], [17.0, 9.3], [5.0, 80.6], [-3.3, 80.1]],
  },
  {
    id: 'fix:bus-terminal', kind: 'bus_station', seen: SEEN,
    ring: [[21.8, 7.6], [23.5, 5], [28, 2], [38, 0.5], [46, 1], [62, 3], [71, 2], [71.5, 5], [64, 13.3], [58.9, 30.7],
      [54.7, 44.5], [48.4, 51.8], [41.7, 56.5], [41, 61.3], [44, 65], [41, 67.5], [36, 64], [30, 68], [11.7, 70]],
    holes: [ISLAND_EC, ISLAND_FD, SHELTER],
  },
  { id: 'fix:bus-island-ec', kind: 'paved', ring: ISLAND_EC, seen: SEEN },
  { id: 'fix:bus-island-fd', kind: 'paved', ring: ISLAND_FD, seen: SEEN },
  { id: 'fix:bus-shelter-island', kind: 'paved', ring: SHELTER, seen: SEEN },
  { id: 'fix:bus-island-b', kind: 'paved', ring: [[64, 13.3], [58.9, 30.7], [54.7, 44.5], [57.6, 45.3], [61.8, 31.5], [66.9, 14.1]], seen: SEEN },
];

/** Hedges, fences and walls OSM does not map. */
export type BarrierFix = { id: string; kind: 'hedge' | 'fence' | 'wall'; h: number; pts: XZ[]; seen: string };
export const BARRIER_FIXES: BarrierFix[] = [
  {
    // Röde Stugan's front garden on Knutsgatan: bushes either side of the path to the door
    id: 'fix:rode-stugan-bushes-n', kind: 'hedge', h: 1.4,
    seen: 'Street View, 9 Knutsgatan (May 2026): tall bushes along the pavement, a path to the door between them',
    pts: [[49.3, 77.4], [47.5, 87.1]],
  },
  {
    id: 'fix:rode-stugan-bushes-s', kind: 'hedge', h: 1.4,
    seen: 'Street View, 9 Knutsgatan (May 2026): tall bushes along the pavement, a path to the door between them',
    pts: [[47.1, 89.5], [45.3, 99.2]],
  },
  {
    // along platform 1's town-side edge, 2.2 m out, between the car park and the platform; open at
    // the station end and at the footway at the south end
    id: 'fix:p1-hedge', kind: 'hedge', h: 1.3,
    seen: 'Street View, Älmhult station (June 2011): a continuous low hedge between the car park and platform 1',
    pts: [[11.3, 12.4], [-0.1, 76.4]],
  },
];

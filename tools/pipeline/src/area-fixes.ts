// Ground surfaces OSM does not map as areas. Älmhult's bus terminal (south of the station) is in OSM
// as its service lanes, bus platforms and shelter only, so the ground between them came out as lawn;
// Street View and the aerial view show one asphalt apron with kerbed islands. The rings below are
// built from those OSM features (bus platforms E/C and F/D are the long edges of their islands, B the
// kerb of the strip along the east lanes, the shelter island the OSM roof footprint; the apron runs
// from the car park by platform 1 to the east island and from the entry lane down to the mapped
// grass), not traced from imagery. Each entry says where it was seen.
import type { XZ } from './osm.ts';
import { r2 } from '../../../packages/protocol/src/num.ts';
import { HALLANDSVAGEN, HALLANDSVAGEN_LAMPS, HALLANDSVAGEN_RAILS } from './hallandsvagen.ts';

export type AreaFix = {
  id: string;
  /** bus_station / parking: a yard, kerbed; paved: a raised island at pavement height;
   *  verge: grass, where the map has the yard of a works or a shop */
  kind: 'bus_station' | 'parking' | 'paved' | 'verge';
  ring: XZ[];
  holes?: XZ[][];
  /** paved: cobbled, asphalt, reddish slabs or a carpet of stonecrop, not grey slabs; bus_station, parking: gravel, not asphalt */
  surface?: 'sett' | 'asphalt' | 'red' | 'sedum' | 'gravel';
  /** paved: a traffic island, cut out of the asphalt of the roads round it; or the cobbled ring round a
   *  roundabout's island (ring and hole, corner for corner), a little above the asphalt; or a kerbed
   *  strip too narrow to cut out, on the asphalt (its one side's points, then the other's back again) */
  level?: 'island' | 'apron' | 'median';
  /** the asphalt just ends in the grass, and no loose things stand on it: a turning circle, no car park */
  kerb?: false;
  seen: string;
};

const SEEN = 'Street View, Älmhult bus terminal (June 2011), and the aerial view: one asphalt apron, kerbed islands';
const ISLAND_EC: XZ[] = [[48.5, 11.8], [53, 12.1], [49.1, 24.2], [45.1, 23.4]];
const ISLAND_FD: XZ[] = [[43.7, 31.8], [48.6, 31.3], [45.1, 41.9], [40, 43.3]];
// its east side is the kerb of bays G and H (OSM's bus platforms w1428080599 and w1428080598)
const SHELTER: XZ[] = [[24.8, 20.2], [17.2, 65.7], [23.9, 66.8], [27.8, 54.5], [30.9, 38.1], [32.1, 28.5], [36.4, 12.6], [33.4, 12.2], [30.6, 20.8]];

/** A round piece of asphalt. */
const circle = (x: number, z: number, r: number, n = 24): XZ[] => Array.from({ length: n }, (_, i): XZ => [r2(x + r * Math.cos((2 * Math.PI * i) / n)), r2(z + r * Math.sin((2 * Math.PI * i) / n))]);

/** An oval piece of asphalt: half its length along `a` (radians from +x towards +z), half its width. */
const oval = (x: number, z: number, long: number, wide: number, a: number, n = 24): XZ[] => circle(0, 0, 1, n).map(([u, v]): XZ => [r2(x + u * long * Math.cos(a) - v * wide * Math.sin(a)), r2(z + u * long * Math.sin(a) + v * wide * Math.cos(a))]);

/** Streets that end in a turning circle, where OSM's line just stops. */
const ENDS = 'without a kerb, a path going on from it (where its middle is, is a guess)';
const TURNING = `asphalt some 18 to 20 m across at its south end, ${ENDS}`;
export const TURNING_CIRCLES: AreaFix[] = [
  { id: 'fix:hokstigen-turning', kind: 'parking', kerb: false, ring: circle(-1549.5, 1221, 9.5), seen: `Street View, Hökstigen (June 2011): ${TURNING}` },
  { id: 'fix:ugglestigen-turning', kind: 'parking', kerb: false, ring: circle(-1443.5, 1238.5, 9.5), seen: `Street View, Ugglestigen (June 2011): ${TURNING}` },
  { id: 'fix:rodhakestigen-turning-n', kind: 'parking', kerb: false, ring: circle(-1557.5, 1325.5, 8.5), seen: `Street View, Rödhakestigen (May 2026): asphalt some 18 m across before the two northernmost houses of the east side, ${ENDS}` },
  { id: 'fix:rodhakestigen-turning-s', kind: 'parking', kerb: false, ring: circle(-1585.5, 1480, 9), seen: `Street View, Rödhakestigen (May 2026): much the same at its south end, ${ENDS}` },
  { id: 'fix:blamesstigen-turning-n', kind: 'parking', kerb: false, ring: circle(-1691, 1345, 9), seen: `Street View, Blåmesstigen (May 2026): a rounded bulb of asphalt some 20 m across at its north end, ${ENDS}` },
  { id: 'fix:blamesstigen-turning-s', kind: 'parking', kerb: false, ring: circle(-1709.2, 1479, 9), seen: `Street View, Blåmesstigen (May 2026): the same at its south end, less even in shape, ${ENDS}` },
  { id: 'fix:falkstigen-turning', kind: 'parking', kerb: false, ring: circle(-1659, 1228, 8.5), seen: `Street View, Falkstigen (May 2026): a round of asphalt at its south end, ${ENDS} (its size is a guess: what the houses round it leave)` },
  { id: 'fix:torvstrovagen-turning', kind: 'parking', kerb: false, ring: oval(1244.3, 532.8, 13.5, 9, 1.226), seen: 'Street View, Torvströvägen (May 2026): a lopsided drop of light asphalt some 18 m wide and 27 m long at its south end, 3 to 4 m east of the street\'s line, no kerb' },
  { id: 'fix:vintervagen-turning', kind: 'parking', kerb: false, ring: oval(681.3, -1577, 9.7, 8.5, 0), seen: 'Street View, Vintervägen (May 2026): an uneven widening some 20 x 17 m at its west end, without a raised kerb; its middle some metres east of where it was judged, or it would lie in the garage straight ahead (w1157905950)' },
];

export const AREA_FIXES: AreaFix[] = [
  {
    // the car park along platform 1 runs right up to the hedge on the platform's edge: OSM maps
    // only the row of bays (w343272159), which left a strip of lawn between it and the platform
    id: 'fix:p1-car-park', kind: 'parking',
    seen: 'Street View, Älmhult station (June 2011, from the bus terminal): asphalt, cars nose-in to a hedge, the platform behind it',
    ring: [[9.53, 8], [17.0, 9.3], [5.0, 80.6], [-3.3, 80.1]],
  },
  {
    // Coop's car park runs up to the shop's front and the house on its other side: OSM's outline
    // (w552162738) stops at the bays, which left lawn between the cars and the entrance
    id: 'fix:coop-car-park', kind: 'parking',
    seen: 'Street View, Hantverksgatan (May 2026): grey asphalt from the street to the shop\'s lean-to and entrance, no lawn',
    ring: [[176.5, -166], [180, -165.8], [188, -168.3], [188.93, -164.08], [201.11, -168.27], [196.07, -140.63], [193.13, -123.63],
      [169.6, -128.05], [176.83, -160.54]],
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
  ...TURNING_CIRCLES,
  ...roundabout(),
  ...HALLANDSVAGEN,
  ...ikeagatan(),
  {
    // the forecourt of the shop on Södra Esplanaden (w1192364636), from its front to the pavement
    id: 'fix:sodra-esplanaden-forecourt', kind: 'bus_station', seen: 'Street View, Södra Esplanaden (looked at in December 2026): open asphalt, no grass',
    ring: [[42.4, 687.4], [58, 690.3], [57.8, 692.2], [53.9, 709.3], [51.2, 720.5], [36.3, 719.3]],
  },
  ...yards(),
  {
    // the lawns round IKEA's small roundabout, out to the drives, the car parks and the mown grass the map has: what is
    // asphalt lies over them. Not south-east of it, where they build
    id: 'fix:ikea-roundabout-lawns', kind: 'verge', seen: 'Street View, the roundabout and the flags (May 2026): mown grass from half a metre outside the asphalt, no kerb',
    ring: [[1341.5, 176], [1355.3, 175], [1364, 172.6], [1371.3, 168.5], [1375.6, 168], [1381.2, 175], [1392.4, 176], [1400, 171.5], [1404, 164], [1407, 149.5],
      [1412, 149], [1430, 150.6], [1438, 154], [1441, 162], [1439.4, 184], [1438.4, 198.4], [1426.6, 203], [1420.3, 212], [1413, 224], [1408, 230],
      [1383.5, 217], [1360, 239], [1347, 244], [1342.7, 235.1], [1338, 230], [1341, 216.5], [1347, 211], [1349.3, 197.6], [1347.5, 192.7], [1339, 190]],
  },
  {
    // between Torngatan and the drive beside it OSM has only some of the bays
    id: 'fix:torngatan-bays', kind: 'bus_station', seen: 'Street View, Torngatan (May 2026): asphalt with bays up to the drive, a strip of rough grass 1.5 to 2 m wide by the street',
    ring: [[909.3, -372.7], [915.3, -372.7], [920.5, -398.7], [932.5, -459.2], [935.5, -472.6], [938.2, -489.4], [942, -511.2], [945.5, -534],
      [938.7, -534], [931.2, -490.2], [926.4, -461.4]],
  },
  { id: 'fix:bus-island-b', kind: 'paved', ring: [[64, 13.3], [58.9, 30.7], [54.7, 44.5], [57.6, 45.3], [61.8, 31.5], [66.9, 14.1]], seen: SEEN },
];

/** The yards of the flats and garages along Södra Esplanaden and Björnstigen, which OSM has only the drives to. */
function yards(): AreaFix[] {
  const yard = (id: string, seen: string, ring: XZ[], surface?: 'gravel'): AreaFix => ({ id: `fix:yard-${id}`, kind: 'bus_station', ...(surface ? { surface } : {}), ring, seen: `Street View, ${seen}` });
  return [
    yard('carports', 'Södra Esplanaden (May 2026): asphalt some 10 m from the carports to a low rail, then grass', [[57.7, 495.8], [67.4, 497.4], [61.7, 531.7], [51.9, 530.4]]),
    yard('gardesgatan', 'Gärdesgatan (May 2026): asphalt from three garage doors in the gable to the street', [[135.2, 720.8], [147.4, 723.4], [151.4, 731.3], [150.2, 736.9], [132.5, 733.1]]),
    yard('tallgatan', 'Tallgatan: dark gravel from the wall to the pavement, where cars park', [[93, 641.2], [94.1, 635.9], [125.1, 642], [124, 648]], 'gravel'),
    yard('esplanaden', 'Södra Esplanaden: asphalt from the garage doors to the pavement, bays on north of them', [[86.9, 677.7], [84.8, 687.5], [71, 684.5], [67.8, 683.8], [69, 675.6], [72, 676.2], [73.2, 666], [80.5, 667], [79.6, 676.1]]),
    yard('bjornstigen', 'Björnstigen (June 2011): pale gravel from the gable to the street', [[16.8, 617.4], [14.4, 629], [6.6, 627.4], [9.4, 615.8]], 'gravel'),
    yard('garages', 'Södra Esplanaden (May 2026): asphalt from four garage doors to the street', [[46.2, 623.2], [43.8, 635.4], [59.6, 638], [65, 637.6], [65.5, 625.6], [60.4, 624.2], [48.6, 621.4]]),
    yard('between', 'Södra Esplanaden (May 2026): asphalt some 10 m wide between the houses, from the pavement to behind them', [[79, 559.6], [106, 560.4], [105.6, 568.8], [92.4, 568.6], [78.4, 568], [78.5, 566.4], [75, 566.3], [75.3, 560.6], [79, 560.8]]),
  ];
}

/** IKEAgatan on both sides of Hallandsvägen's bridge: the paving before the offices, the yard along the bridge, and the asphalt
 *  before the hall north of it, whose beds are the tile's. The offices' and the hall's walls are OSM's. */
function ikeagatan(): AreaFix[] {
  const seen = 'Street View, IKEAgatan (May 2026), and the satellite view';
  return [
    { id: 'fix:ikeagatan-slabs', kind: 'paved', level: 'island', surface: 'red', seen,
      ring: [[-223, 70], [-229.9, 105], [-234.3, 124], [-243.5, 157.5], [-252.7, 157.2], [-250.7, 148.5], [-249.5, 148.8], [-248, 142.4], [-249.2, 142.1],
        [-244.2, 121.2], [-243.2, 121.4], [-241.9, 115.9], [-243.1, 115.6], [-241.4, 108.5], [-233.1, 70]] },
    { id: 'fix:ikeagatan-yard', kind: 'bus_station', seen,
      ring: [[-215.6, 66.5], [-213.8, 60.4], [-185, 75.4], [-163.8, 80.5], [-163.8, 81.8], [-176.4, 79.3], [-177.4, 84], [-213.1, 77.2]] },
    { id: 'fix:ikeagatan-forecourt', kind: 'bus_station', seen,
      ring: [[-198.4, 2], [-195, 7], [-195.8, 9.2], [-183.3, 11.3], [-184.8, 19.7], [-171.5, 22], [-171.2, 26], [-175, 46], [-207.6, 35.4], [-205.6, 24.2]] },
  ];
}

/** The roundabout where Hallandsvägen, Haganäsleden and the Esplanaden streets meet. OSM has the line
 *  its cars drive and the lanes in and out, so it was a thin ring of road in a lawn. Street View (May
 *  and June 2026): a ring of asphalt 8 m wide (the inner 2 m a cobbled apron)
 *  round a cobbled island; a kerbed, cobbled island between the way in and the way out of each street,
 *  cut through at road level by the crossing; and from Hallandsvägen a second way in, right of the one
 *  OSM has. Everything is laid out from OSM's own lines: the island of a street fills what its lanes
 *  leave, the asphalt is bands along them. */
function roundabout(): AreaFix[] {
  const seen = 'Street View, the roundabout on Hallandsvägen from all four streets, May and June 2026';
  const C: XZ = [181.05, 143.4];
  const arc = (r: number, from = 0, to = 360, step = 7.5): XZ[] => Array.from({ length: Math.round((to - from) / step) + (to - from < 360 ? 1 : 0) }, (_, i) => {
    const a = ((from + i * step) * Math.PI) / 180;   // from east towards south
    return [C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r];
  });
  /** A band along a line, so far out to the left of the way it runs and so far to the right. */
  const band = (pts: XZ[], left: number, right = left): XZ[] => {
    const side = (s: number) => pts.map(([x, z], i): XZ => {
      const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(bx - ax, bz - az);
      return [x - ((bz - az) / L) * s, z + ((bx - ax) / L) * s];
    });
    return [...side(right), ...side(-left).reverse()];
  };
  /** A lane in or out, kerb to kerb. */
  const lane = (pts: XZ[]) => band(pts, 1.7, 1.85);
  /** The rounded corner between two lanes: a curve from a to b, bent towards c, and the asphalt behind it. */
  const corner = (a: XZ, c: XZ, b: XZ, inside: XZ): XZ[] => [...Array.from({ length: 11 }, (_, i): XZ => {
    const t = i / 10, u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  }), inside];
  const asphalt = (id: string, ring: XZ[], holes?: XZ[][]): AreaFix => ({ id: `fix:roundabout-${id}`, kind: 'bus_station', ring: ring.map(cm), ...(holes ? { holes: holes.map((h) => h.map(cm)) } : {}), seen });
  const island = (id: string, ring: XZ[]): AreaFix => ({ id: `fix:roundabout-island-${id}`, kind: 'paved', level: 'island', surface: 'sett', ring: ring.map(cm), seen });
  const cm = ([x, z]: XZ): XZ => [Math.round(x * 100) / 100, Math.round(z * 100) / 100];
  return [
    asphalt('ring', arc(18.2), [arc(10)]),
    // the lanes in and out, as the cars drive them
    asphalt('e-in', lane([[226, 147.25], [220, 147.2], [214, 146.03], [207.58, 143.64], [200.48, 140.48], [195.08, 137.78]])),
    asphalt('e-out', lane([[194.4, 150.5], [207.43, 150.65], [216, 149.15], [220, 149.6], [226, 149.9]])),
    asphalt('n-in', lane([[183.5, 109.05], [180.99, 116.7], [178.85, 122.85], [176.25, 129.08]])),
    asphalt('n-out', lane([[192.73, 133.81], [190.38, 118.29], [190, 112.55], [189.6, 103.4]])),
    asphalt('s-in', lane([[176.42, 183.88], [180.12, 173.74], [184.22, 166.76], [189.02, 156.25]])),
    asphalt('s-out', lane([[169.58, 153.32], [168.79, 161.64], [170.12, 172.76], [171.2, 185.1]])),
    asphalt('w-in', band([[146.19, 137.34], [155.75, 140.12], [159.25, 141.77], [165.94, 144.67]], 3.35)),
    asphalt('w-out', band([[173.77, 130.15], [156.62, 130.12], [146.7, 129.82]], 3.35)),
    asphalt('w-in-right', band([[126, 134.2], [134, 136.6], [143, 141], [149, 145.1], [154.4, 148.5], [161, 152], [168, 156]], 1.8, 2.2)),
    asphalt('corner-ne', corner([205.7, 140.8], [195.8, 136.6], [192.4, 119.8], [192.5, 137])),
    asphalt('corner-nw', corner([177.3, 121.6], [174.2, 126.9], [162, 126.9], [178, 132])),
    asphalt('corner-sw', corner([157.6, 152.8], [165.6, 156.2], [166.8, 163.5], [172, 152])),
    asphalt('corner-se', corner([185.8, 167.9], [191.5, 154.2], [206, 152.5], [189, 153.5])),
    // where people cross, through the islands at the level of the road
    asphalt('e-cross', band([[207.43, 150.65], [207.58, 143.64]], 1.5)),
    asphalt('n-cross', band([[180.99, 116.7], [190.38, 118.29]], 1.5)),
    asphalt('s-cross', band([[170.12, 172.76], [180.12, 173.74]], 1.5)),
    asphalt('w-cross', band([[156.62, 130.12], [156.79, 132.07], [155.75, 140.12], [154.2, 148.3]], 1.5)),
    island('middle', arc(10)),
    { id: 'fix:roundabout-apron', kind: 'paved', level: 'apron', surface: 'sett', ring: arc(11.9).map(cm), holes: [arc(10).map(cm)], seen },
    // Each street's island: between the lane in and the lane out (1.75 m from their middles), from the
    // ring (18.2 m out) to the crossing, and from the crossing on to where the lanes meet
    island('e', [[199.2, 141.9], [206, 144.85], [206, 148.9], [198.45, 148.8], [199.05, 146.2], [199.25, 143.6]]),
    island('e2', [[209, 146.1], [213.2, 147.5], [213.2, 148], [209, 148.6]]),
    island('n', [[182.25, 118.45], [188.8, 119.55], [190, 127.4], [188.2, 126.65], [185, 125.65], [182, 125.2], [179.75, 125.25], [180.5, 123.45]]),
    island('n2', [[183.2, 115.65], [188.4, 116.45], [188.25, 112.6], [187.95, 103.5], [187.1, 103.5]]),
    island('s', [[170.85, 158.4], [170.53, 161.7], [171.7, 171.4], [179.15, 172.1], [182.65, 166], [184.84, 161.2], [182, 161.58], [178, 161.35], [174.5, 160.4]]),
    island('s2', [[172.05, 174.45], [177.9, 175.05], [174.85, 183.1], [173.9, 187], [173, 187]]),
    island('w', [[158.2, 133.5], [165.8, 133.5], [164.3, 136.2], [163.35, 139.8], [160.6, 138.65], [157.75, 137.3]]),
    island('w2', [[155.1, 133.5], [154.85, 136.25], [147.5, 134.1], [147.5, 133.4]]),
    island('w-right', [[156.45, 144.2], [163.3, 147.25], [164, 149.6], [164.9, 152.1], [156.2, 147.4]]),
    // the cobbled corner by the petrol station
    { ...island('corner-ne', [...arc(17, -44, -15, 3), ...arc(20.8, -44, -15, 3).reverse()]), level: undefined },
  ];
}

/** Lamps: what the pipeline puts along the streets (build.ts streetLamps) by its id, where it would stand in
 *  a road OSM does not have; and the ones seen that it does not put. */
const ROUNDABOUT_LAMPS = 'Street View, the roundabout on Hallandsvägen, May 2026: one tall lamp on the island of each street, none on the ring';
const IN_THE_TUNNEL = 'Street View, Köpmantunneln, May 2026: the railings run along the street and its walls, none over the tracks';
const AT_THE_STATION = 'the owner, who knows the place (issue #841): no such rails across the walk, the grass and round the bench before the station house';
/** Barriers of OSM's that aren't there. */
export const BARRIERS_LEFT_OUT: Record<string, string> = {
  w1425786587: IN_THE_TUNNEL, w1425786589: IN_THE_TUNNEL,
  w1446699174: AT_THE_STATION, w1446699175: AT_THE_STATION, w1446699176: AT_THE_STATION, w1446699180: AT_THE_STATION,
};
const RED_FENCE = 'Street View, Hantverksgatan (May 2026): dark red wooden fences round the car park across from Coop';
/** The colour of a fence, where it has been seen (a fence without one gets one of three by its id). */
export const BARRIER_COLOURS: Record<string, { colour: string; seen: string }> = Object.fromEntries(
  ['w1421700844', 'w1421700846', 'w1421700847'].map((id) => [id, { colour: '#7a2a22', seen: RED_FENCE }]));
const FJALLGATAN_LAMPS = 'Street View, Fjällgatan (May 2026): all on the south side, some 25-35 m apart, and one with two arms on the island at its west end';
const FJALLGATAN_NORTH = 'Street View, Fjällgatan\'s short branch north and the yard east of it (May 2026): one in the picket fence and one in the hedge along the branch\'s east side, and one with two arms on each of the two islands (which way those arms point is a guess)';
const LJUNGVAGEN_LAMPS = 'Street View, Ljungvägen (May 2026): one on the island of each turning place, the east one with two arms, and one on the grass between the three streets';
export const LAMPS_LEFT_OUT: Record<string, string> = {
  // (where it was seen by which house each stands: fix:lamp-fjallgatan-1 .. 8)
  ...Object.fromEntries(['2-1', '3-0', '4-0', '4-1', '4-2', '5-0', '6-0', '6-1', '7-0', '7-1'].map((n) => [`lamp-w70376147:${n}`, FJALLGATAN_LAMPS])), 'lamp-w70376397:0-0': FJALLGATAN_LAMPS, 'lamp-w394649820:0-0': FJALLGATAN_NORTH, 'lamp-w394649820:1-0': FJALLGATAN_NORTH,
  ...Object.fromEntries(['318:1-0', '318:2-0', '287:0-0', '277:2-0'].map((n) => [`lamp-w70376${n}`, LJUNGVAGEN_LAMPS])),
  'lamp-w388796662:1-0': ROUNDABOUT_LAMPS, 'lamp-w388796663:0-0': ROUNDABOUT_LAMPS, 'lamp-w70376118:0-0': 'it would stand in the turning circle: fix:lamp-rodhakestigen-n is there instead', 'lamp-w70376117:0-0': 'it would stand in the turning circle: fix:lamp-blamesstigen-n is there instead',
};
/** The side of its street the lamps stand on, by OSM way, where it was seen: a street without a line gets one by its id. */
export const LAMP_SIDES: Record<string, { side: 'north' | 'east' | 'south' | 'west'; seen: string }> = {
  w70376127: { side: 'east', seen: 'Street View, Hökstigen (June 2011): five lamps, all on the east side' },
  w70376128: { side: 'east', seen: 'Street View, Falkstigen (May 2026)' },
  w70376126: { side: 'east', seen: 'Street View, Ugglestigen (June 2011): all that could be seen are on the east side' },
  w70376118: { side: 'east', seen: 'Street View, Rödhakestigen (May 2026): all that could be seen are on the east side' },
  w70376117: { side: 'east', seen: 'Street View, Blåmesstigen (May 2026): all that could be seen are on the east side' },
  w70376147: { side: 'south', seen: FJALLGATAN_LAMPS },
  w70376277: { side: 'east', seen: 'Street View, Ljungvägen (May 2026): the two that could be seen are on the east side' },
  w70376383: { side: 'south', seen: 'Street View, Ljungvägen (May 2026): the two that could be seen are on the south side' },
};
export type LampFix = { id: string; p: XZ; a: number; h: number; seen: string };
export const LAMP_FIXES: LampFix[] = [
  { id: 'fix:lamp-roundabout-e', p: [202.6, 146.4], a: -1.571, h: 9, seen: ROUNDABOUT_LAMPS },
  { id: 'fix:lamp-roundabout-n', p: [184.6, 121.6], a: 0, h: 9, seen: ROUNDABOUT_LAMPS },
  { id: 'fix:lamp-roundabout-s', p: [175.6, 166], a: 3.142, h: 9, seen: ROUNDABOUT_LAMPS },
  { id: 'fix:lamp-roundabout-w', p: [160.4, 136.2], a: 1.571, h: 9, seen: ROUNDABOUT_LAMPS },
  { id: 'fix:lamp-hokstigen-turning', p: [-1544.3, 1230], a: -2.61, h: 6, seen: LAMP_SIDES.w70376127!.seen },
  { id: 'fix:lamp-ugglestigen-turning', p: [-1436.2, 1245.8], a: -2.36, h: 6, seen: LAMP_SIDES.w70376126!.seen },
  { id: 'fix:lamp-rodhakestigen-n', p: [-1548.2, 1324], a: -1.41, h: 6, seen: 'Street View, Rödhakestigen (May 2026): at the northern turning circle, between its two houses' },
  { id: 'fix:lamp-rodhakestigen-s', p: [-1575.8, 1482], a: -1.77, h: 6, seen: 'Street View, Rödhakestigen (May 2026): where the hedge ends at the southern turning circle' },
  { id: 'fix:lamp-blamesstigen-n', p: [-1683.5, 1335.2], a: -1.3, h: 6, seen: 'Street View, Blåmesstigen (May 2026): on the east edge of the northern turning circle, between two drives' },
  { id: 'fix:lamp-blamesstigen-s', p: [-1699.7, 1481.5], a: -1.83, h: 6, seen: 'Street View, Blåmesstigen (May 2026): on the east edge of the southern turning circle' },
  ...([[-1258.64, 841.31, -3.04], [-1285.17, 846.68, -2.92], [-1312.21, 853.69, -2.87], [-1345.89, 860.24, -2.98], [-1378.17, 864.99, 3.06], [-1414.82, 862.12, 3.07], [-1436.99, 858.88, 2.99], [-1457.26, 855.8, 2.99]] as const).map(([x, z, a], i): LampFix => ({ id: `fix:lamp-fjallgatan-${i + 1}`, p: [x, z], a, h: 6, seen: FJALLGATAN_LAMPS })),
  { id: 'fix:lamp-fjallgatan-branch-n', p: [-1387.7, 824.4], a: -1.72, h: 6, seen: FJALLGATAN_NORTH },
  { id: 'fix:lamp-fjallgatan-branch-s', p: [-1391.3, 850.6], a: -1.72, h: 6, seen: FJALLGATAN_NORTH },
  // two arms: two lamps back to back on one spot
  ...([['branch', -1395.5, 806, 1.57], ['yard', -1311.8, 841.2, 0.24]] as const).flatMap(([n, x, z, a]) => [a, a - Math.PI].map((b, i): LampFix => ({ id: `fix:lamp-fjallgatan-${n}-island-${i + 1}`, p: [x, z], a: Math.round(b * 100) / 100, h: 6, seen: FJALLGATAN_NORTH }))),
  ...([['fjallgatan', -1482.3, 833.9, FJALLGATAN_LAMPS], ['ljungvagen-e', -1297.5, 955.5, LJUNGVAGEN_LAMPS]] as const).flatMap(([n, x, z, seen]) => [1.57, -1.57].map((a, i): LampFix => ({ id: `fix:lamp-${n}-island-${i + 1}`, p: [x, z], a, h: 6, seen }))),
  { id: 'fix:lamp-ljungvagen-w-island', p: [-1466.3, 974.5], a: 1.57, h: 6, seen: LJUNGVAGEN_LAMPS },
  { id: 'fix:lamp-ljungvagen-grass', p: [-1384, 1007.5], a: 0, h: 6, seen: LJUNGVAGEN_LAMPS },
  ...HALLANDSVAGEN_LAMPS,
];

/** Hedges, fences and walls OSM does not map. */
export type BarrierFix = { id: string; kind: 'hedge' | 'fence' | 'wall' | 'guard_rail'; h: number; pts: XZ[]; colour?: string; seen: string };
const COOP_FENCE = 'Street View, Hantverksgatan (May 2026): low red wooden fences on both sides of the way into Coop\'s car park (how long they are is a guess)';
export const BARRIER_FIXES: BarrierFix[] = [
  { id: 'fix:coop-fence-n', kind: 'fence', h: 0.9, colour: '#7a2a22', seen: COOP_FENCE, pts: [[176.6, -159.5], [175.6, -154.6]] },
  { id: 'fix:coop-fence-s', kind: 'fence', h: 0.9, colour: '#7a2a22', seen: COOP_FENCE, pts: [[173.4, -147], [172, -140.2]] },
  ...HALLANDSVAGEN_RAILS,
  {
    id: 'fix:carports-rail', kind: 'fence', h: 0.5, colour: '#8d8476',
    seen: 'Street View, Södra Esplanaden (May 2026): a low timber rail at the noses of the cars before the carports',
    pts: [[67.8, 497.8], [62.8, 527.5]],
  },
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

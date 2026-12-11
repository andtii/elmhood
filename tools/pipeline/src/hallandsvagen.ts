// Hallandsvägen west of the first roundabout, as it is seen: the kerbed strip between the carriageways
// and the pavements on its bridge's two ramps, and the second roundabout, where Bäckgatan crosses it
// ("Världens hem", the island with road signs from all over the world). Laid out from OSM's lines (the
// islands fill what the lanes leave) with the kerbs where they are judged to be by eye; not traced.
import { HALLANDSBRON as B, deckPoint } from '@elmhood/protocol';
import type { XZ } from './osm.ts';
import type { AreaFix, BarrierFix, LampFix } from './area-fixes.ts';

const cm = ([x, z]: XZ): XZ => [Math.round(x * 100) / 100, Math.round(z * 100) / 100];
/** Points on a circle, from `from` to `to` degrees (0 east, 90 south). All the way round: no point twice. */
const arc = (c: XZ, r: number, from = 0, to = 360, step = 7.5): XZ[] => {
  const n = Math.round((to - from) / step);
  return Array.from({ length: n + (to - from < 360 ? 1 : 0) }, (_, i): XZ => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
  });
};

/** A strip along the bridge's axis: from x to x on it, from u to u across it (south positive). */
const strip = (x0: number, x1: number, u0: number, u1: number): XZ[] => {
  const n = Math.max(1, Math.ceil(Math.abs(x1 - x0) / 8)), xs = Array.from({ length: n + 1 }, (_, k) => x0 + ((x1 - x0) * k) / n);
  return [...xs.map((x) => deckPoint(B, x, u0)), ...xs.reverse().map((x) => deckPoint(B, x, u1))];
};

const RAMPS = 'Street View, Hallandsvägen either side of its bridge, June 2026: a kerbed metre of asphalt between the carriageways, '
  + 'asphalt pavements along both kerbs';
const ROUND = 'Street View, the roundabout on Hallandsvägen and Bäckgatan from all four ways in, May and June 2026, and the aerial view';

/** Under the ends of the deck, so no seam shows. */
const E = B.east - 1, W = B.west + 1;
const M = B.across.median;

/** The middle of the second roundabout, and its kerbs' radii: the island's, the outer one's. */
export const ROUND_C: XZ = [-379, -16.2];
export const ROUND_R = 14.3;
const OUT = 23.4;

const area = (id: string, kind: AreaFix['kind'], seen: string, ring: XZ[], more: Partial<AreaFix> = {}): AreaFix => ({ id: `fix:hallandsvagen-${id}`, kind, ...more, ring: ring.map(cm), seen });
const asphalt = (id: string, ring: XZ[]) => area(id, 'bus_station', ROUND, ring);
const island = (id: string, seen: string, ring: XZ[]) => area(id, 'paved', seen, ring, { level: 'island', surface: 'asphalt' });

/** A kerbed strip too narrow to be an island: from side to side, pair by pair along it. */
const median = (id: string, seen: string, pairs: [XZ, XZ][]) => area(id, 'paved', seen, [...pairs.map((p) => p[0]), ...pairs.map((p) => p[1]).reverse()], { level: 'median', surface: 'asphalt' });
/** ... along the bridge's axis */
const along = (x0: number, x1: number): [XZ, XZ][] => {
  const n = Math.ceil(Math.abs(x1 - x0) / 2.5);
  return Array.from({ length: n + 1 }, (_, k) => { const x = x0 + ((x1 - x0) * k) / n; return [deckPoint(B, x, -M), deckPoint(B, x, M)]; });
};

export const HALLANDSVAGEN: AreaFix[] = [
  // ---- the ramps: green banks, asphalt from lane to lane, the strip in the middle, the pavements
  area('bank-ne', 'verge', RAMPS, strip(62, 140, -17, -10)),
  area('bank-se', 'verge', RAMPS, strip(62, 117, 9.4, 16.5)),
  area('bank-nw', 'verge', RAMPS, strip(-223, -300, -20, -9)),
  area('bank-sw', 'verge', RAMPS, strip(-223, -310, 9, 16)),
  area('under-median-e', 'bus_station', RAMPS, strip(148, E, -2.5, 2.5)),
  area('under-median-w', 'bus_station', RAMPS, strip(W, -345, -2.5, 2.5)),
  // one for each tile it runs through
  median('median-e', RAMPS, along(148, E)),
  median('median-w1', RAMPS, along(W, -250.5)),
  median('median-w2', RAMPS, along(-250.5, -337.5)),
  median('median-w3', RAMPS, [...along(-337.5, -338.5), [[-340.6, -1.9], [-340.4, -0.4]], [[-343, -2.7], [-343, -0.7]], [[-346, -3.97], [-346, -0.96]]]),
  area('walk-ne', 'paved', RAMPS, strip(140, E, B.across.northWalk, -6.4), { surface: 'asphalt' }),
  area('walk-se', 'paved', RAMPS, strip(127, E, 6.2, B.across.southWalk), { surface: 'asphalt' }),
  area('walk-nw', 'paved', RAMPS, strip(W, -272, B.across.northWalk, -6.4), { surface: 'asphalt' }),
  area('walk-sw', 'paved', RAMPS, strip(W, -302, 6.4, B.across.southWalk), { surface: 'asphalt' }),

  // ---- the second roundabout: its asphalt
  { ...asphalt('ring', arc(ROUND_C, OUT)), holes: [arc(ROUND_C, 10).map(cm)] },
  // from Hallandsvägen's north kerb round the ring into Bäckgatan north
  asphalt('ne', [[-304, 4.6], [-312, 0.8], [-324, -4.3], [-334.4, -8.6], [-340.4, -11], [-348, -15.2], [-352.8, -20], [-356.2, -24.8], [-358.8, -29.2], [-360.6, -33.4],
    [-361.7, -36.8], [-362.7, -43.2], [-364.5, -50], [-365.4, -56], [-365.5, -63], [-365.4, -70], [-364.8, -77.8], [-363.8, -83.8], [-367, -84.4], [-368.4, -78], [-371, -63], [-373, -50], [-374, -25], [-362, -2], [-345, 2], [-330, 5], [-304, 12]]),
  // from Bäckgatan north into Hallandsvägen west
  asphalt('nw', [[-367, -84.4], [-370.2, -85], [-371.4, -79], [-372.8, -72], [-374, -66.8], [-374.8, -60.8], [-376, -56], [-377.6, -52.8], [-380, -48.8], [-381.6, -46.2], [-384.4, -43], [-387.6, -40.7],
    [-392.2, -39.1], [-399, -38.6], [-411, -39.2], [-425.8, -41.3], [-440, -44.8], [-456, -49], [-467.1, -53], [-476.8, -56.8], [-478, -53.8], [-466, -48.5], [-440, -36], [-421, -28], [-404, -20], [-384, -20], [-368, -38]]),
  // from Hallandsvägen west into Bäckgatan south
  asphalt('sw', [[-478, -53.8], [-479.2, -50.8], [-469.5, -47], [-456, -42.4], [-440, -33.6], [-429, -28], [-419, -25], [-411, -22.1], [-407, -19.6], [-404.2, -16.2], [-402.2, -12], [-400.7, -7.4], [-399.6, -1.8], [-398.6, 7.2],
    [-398.3, 19.2], [-398.9, 27], [-400.2, 38], [-391, 38], [-390, 6], [-390, -4], [-396, -16], [-400, -26], [-421, -34], [-440, -41], [-466, -50]]),
  // from Bäckgatan south, and its lane for those who turn right, into Hallandsvägen east
  asphalt('se', [[-398.8, 45.5], [-391.2, 47.8], [-388.9, 45.4], [-387.6, 40.6], [-386.8, 34.4], [-384.9, 28.4], [-380.4, 20.1], [-374, 14], [-366.4, 10.8], [-356, 9.4], [-346, 9.8], [-338, 10.9], [-328.4, 13.2],
    [-314.8, 16.4], [-303, 20], [-303, 14], [-328, 5], [-340, -1], [-362, -4], [-375, 2], [-390, 4], [-395, 30]]),

  // ---- its islands, kerbed asphalt: what the lanes in and out leave
  island('e', ROUND, [...arc(ROUND_C, OUT, 15, 40, 5), [-354, -1.4], [-345, -0.9], [-345, -3.5], [-350.8, -6.2], [-354.4, -8.6]]),
  island('n', ROUND, [...arc(ROUND_C, 23.9, -84.5, -62, 5), [-368.5, -43.2], [-370, -50.4], [-373.2, -50.4], [-374.7, -44.8]]),
  median('n-tip', ROUND, [[[-373.4, -49.6], [-369.8, -49.6]], [[-372.6, -53], [-370.5, -53]], [[-371.9, -56], [-371, -56]], [[-371.5, -57], [-371.2, -57]]]),
  island('w', ROUND, [...arc(ROUND_C, 22.9, 193, 219, 5), [-403, -30.6], [-413.4, -31.9], [-421, -33.5], [-427.8, -35.1], [-427.8, -33.1], [-421, -30.4], [-411, -26.4], [-404.6, -23.8]]),
  median('w-tip', ROUND, [[[-426.8, -34.9], [-426.8, -32.7]], [[-431, -36.2], [-431, -34.7]], [[-436, -38], [-436, -37]], [[-441, -40.2], [-441, -39.4]], [[-445, -42], [-445, -41.5]]]),
  island('s', ROUND, [...arc(ROUND_C, 23.8, 104, 127.5, 5), [-393, 7.2], [-392.9, 20.6], [-390.3, 20.6], [-388.8, 16.8], [-386.3, 10.2]]),
  median('s-tip', ROUND, [[[-392.9, 19.6], [-389.9, 19.6]], [[-392.9, 23], [-391.2, 23]], [[-392.8, 26], [-392.2, 26]], [[-392.8, 27], [-392.5, 27]]]),
  // between the way in from Bäckgatan south and its lane to the right
  island('s-right', ROUND, [[-386.1, 20.6], [-385.4, 16.8], [-382.6, 12], [-378.8, 8], [-375.4, 6], [-374.6, 8], [-377.2, 9.6], [-380.8, 13.2], [-384.6, 18.8]]),
  median('s-right-tip', ROUND, [[[-376.6, 6.7], [-375.4, 8.5]], [[-374, 5.5], [-373.2, 7.2]], [[-370, 5.1], [-369.6, 6.1]], [[-366.5, 5], [-366.4, 5.5]]]),
  // the round one: a carpet of stonecrop
  area('middle', 'paved', `${ROUND}: a low, red and green carpet of stonecrop (sedum)`, arc(ROUND_C, ROUND_R, 0, 360, 5), { level: 'island', surface: 'sedum' }),
];

/** Tall lamps by the second roundabout; the pipeline's own along these streets stand in its asphalt. */
const LAMPS = `${ROUND}: one lamp by each corner and along the ways in`;
export const HALLANDSVAGEN_LAMPS: LampFix[] = ([
  [-369.7, 13.9, -2.6], [-335.6, 14.6, 2.79], [-308, 21.4, 2.79], [-288, 8.4, -0.36], [-361, -46.4, -1.4], [-421.2, -23, 2.75], [-403.4, -40.4, 0.1], [-400.8, 12, 1.57],
] as const).map(([x, z, a], i) => ({ id: `fix:lamp-hallandsvagen-${i}`, p: [x, z], a, h: 9, seen: LAMPS }));

/** Steel guard rails where the ground falls away from the road. */
export const HALLANDSVAGEN_RAILS: BarrierFix[] = [
  { id: 'fix:hallandsvagen-rail-n', kind: 'guard_rail', h: 0.75, seen: 'Street View, Hallandsvägen by the cycle tunnel, June 2026: a guard rail along the north kerb',
    pts: [[-357, -25.2], [-353.4, -20.4], [-348.5, -15.8], [-340.7, -11.6], [-334.6, -9.2], [-324.2, -5.2], [-310, 0.2], [-296, 5.4]] },
  { id: 'fix:hallandsvagen-rail-s', kind: 'guard_rail', h: 0.75, seen: 'Street View, Hallandsvägen by the cycle tunnel, June 2026: a guard rail along the south kerb',
    pts: [[-379, 19.4], [-373.6, 14.8], [-366.2, 11.5], [-356, 10.1], [-346, 10.5], [-338, 11.6], [-328.6, 13.9]] },
  { id: 'fix:hallandsvagen-rail-w', kind: 'guard_rail', h: 0.75, seen: 'Street View, Hallandsvägen west of the roundabout, June 2026: a guard rail by the car park',
    pts: [[-440, -31.5], [-429, -26.8], [-419, -24.2], [-411, -21.3]] },
];

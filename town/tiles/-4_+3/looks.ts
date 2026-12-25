// Rådjursvägen as seen in Street View (June 2011 along the street; May 2026 from Norregårdsgatan, for the
// houses at its east end). refs.md says what was seen and what is guessed. Walls' heights, roofs and
// ridges are the laser's, except where a line says otherwise.
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#efeeea', SLATE = '#45484b';
/** The street's houses are all of a kind: low, of standing panels, white trim, a low roof of dark tiles. */
const LOW = { type: 'low', walls: 'wood', boards: 'standing', trim: WHITE, roof: SLATE, windows: 'plain', dormers: 0, bay: false } as const satisfies Partial<TileLook>;
/** Their outbuildings: the house's panels, a white door. */
const SHED = { plain: true, walls: 'wood', boards: 'standing', trim: WHITE, roof: SLATE } as const satisfies Partial<TileLook>;
/** Which way the houses on the street's south-west side look (towards it). */
const NE = 61;

export const looks: HouseLooks = {
  // the east end, seen from Norregårdsgatan in 2026: white, a glazed railing round the terrace
  w1149756619: { ...LOW, wall: WHITE },
  // blue, a white garage door at its left end
  w1149756620: { ...LOW, wall: '#4f6e94', garage: WHITE },
  // light grey, its garage at the left end under a lower roof; the laser didn't measure it, and the
  // map's hipped roof is a gabled one, as low as its neighbours'
  w1149756621: { ...LOW, wall: '#cfd2d0', garage: WHITE, roofShape: 'gabled', roofHeight: 1.6 },
  // its shed, of the house's dark panels
  w1149756622: { ...SHED, wall: '#45443f' },
  // dark grey-brown panels, a white garage door in the gable to the street
  w1149756623: { ...LOW, wall: '#45443f', garage: WHITE },
  // white, an open deck with a dark railing before it, a wall of boulders to the street
  w1149756624: { ...LOW, wall: WHITE, porch: 'veranda' },
  // blue-grey, a white garage door in the gable to the street
  w1149756625: { ...LOW, wall: '#7f96ad', garage: WHITE },
  // Falu red, a white door; a white picket fence to the street with a path of slabs through it
  w1149756629: {
    ...LOW, wall: '#8e2f25', door: WHITE, front: NE,
    garden: { street: [{ fence: 0.9, colour: WHITE, m: 8 }, { path: 'slabs', m: 1.3, gate: { h: 0.9, colour: WHITE } }, { fence: 0.9, colour: WHITE, m: 8 }] },
  },
  // grey-green, a white door, a chimney; a hedge to the street and the drive at its right
  w1149756630: {
    ...LOW, wall: '#5b6a5f', roof: '#4a3b33', door: WHITE, chimneys: 1, front: NE,
    garden: { street: [{ hedge: 1.3, m: 14 }, { drive: 'asphalt', m: 4 }] },
  },
  // very light grey, the garage at its right end
  w1149756631: { ...LOW, wall: '#dcdedc', garage: WHITE },
  // white, a white garage door in the gable to the street
  w1149756632: { ...LOW, wall: WHITE, garage: WHITE },
  // white under a red tiled roof (seen far off)
  w1149756633: { ...LOW, wall: WHITE, roof: '#8f4532' },
  // white, and its white garage
  w1149756636: { ...SHED, wall: WHITE },
  w1149756637: { ...LOW, wall: WHITE },
  // dark blue, a white garage door; its carport (w1149756639) at the right end
  w1149756638: { ...LOW, wall: '#2e4a72', garage: WHITE },
  w1149756639: { ...SHED, wall: '#2e4a72', plain: 'carport' },
  // white, gables to the street, and its white garage
  w1149756640: { ...SHED, wall: WHITE },
  w1149756641: { ...LOW, wall: WHITE },
  // black panels under a dark roof (2026)
  w1425233282: { ...LOW, wall: '#2a2b2b', trim: '#2a2b2b' },
};

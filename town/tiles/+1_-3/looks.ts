// How the houses on Radhusvägen look, as seen in Street View (refs.md says when, what is seen and what is guessed).
// Walls' heights, roofs' pitches and ridges are the laser's where it could measure; the terraces are given theirs. A
// garden's stretches run from the left as seen from the street; their lengths are by eye.
import type { HomeLook, HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#efeeea', BLACK = '#23282a', STONE = '#7b766c';
/** The villas look west to the street, the terraces east. */
const WEST = 283, EAST = 103;
/** One storey under a low roof, the long side to the street; nothing it doesn't say. */
const VILLA = { type: 'low', walls: 'brick', trim: WHITE, windows: 'plain', front: WEST, dormers: 0, bay: false, chimneys: 1, gable: false, garage: false, porch: 'steps', plinth: 0.3 } as const satisfies Partial<TileLook>;

/** A terrace: brick, red tiles, one ridge from end to end. */
const ROW = { ...VILLA, front: EAST, plinth: 0.15, wall: '#b06a48', roof: '#a8483a', roofShape: 'gabled', eaves: 2.6, roofHeight: 2.4 } as const satisfies Partial<TileLook>;
/** A home's front: a window, the door, two windows; its carport stands before the right end. `k`: how much wider than the
 *  others it is; `from`: how far into the piece the map's outline is cut in it begins. */
const front = (colour: string, { k = 1, from = 0, awning, ...more }: Partial<HomeLook> & { k?: number; from?: number; awning?: string } = {}): HomeLook => ({
  ...more, openings: { front: [{ at: from + 1.8 * k, w: 1.4, h: 1.2, y: 0.95, awning }, { at: from + 4.2 * k, w: 0.95, h: 2.1, kind: 'door', colour, main: true }, { at: from + 6 * k, w: 1.1, h: 1.1, y: 1.05, awning }, { at: from + 8 * k, w: 1.1, h: 1.1, y: 1.05, awning }] },
});

/** A roof on posts, open to the street. */
const CARPORT = { plain: 'carport', walls: 'wood', roof: '#3a3b3d' } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  // the east side from the north
  w1409230980: { ...VILLA, wall: '#9c4a35', gable: '#2a3b47', roof: '#35383b',
    openings: { front: [{ at: 1.8, w: 2.8, h: 1.4, y: 1.2, panes: 4 }, { at: 6.6, w: 0.95, h: 2.1, kind: 'door', colour: '#3a2a22', main: true }, { at: 9.9, w: 4, h: 1.2, y: 1.4, panes: 4 }] },
    garden: { street: [{ wall: 1, colour: '#a39a78', behind: 1.4, m: 11 }, { drive: 'asphalt', m: 3.5 }, { wall: 0.8, colour: '#a39a78', m: 6 }], plants: [[0, 2, 'bush', 2.5], [4, 3.5, 'bush', 2.8], [15, 0, 'fruit', 4], [19, -4, 'leafy', 6]] } },
  w1409230981: { ...VILLA, wall: '#d9d6c8', roof: '#2f2f30', porch: 'hung', plinth: 1.5,
    openings: { front: [{ at: 1.9, w: 2.4, h: 2, y: -0.6, kind: 'garage', colour: '#e8e8e4' }, { at: 4.4, w: 0.95, h: 1.9, y: -0.4, kind: 'door', colour: '#7a5030' }, { at: 2, w: 1.3, h: 1.2, y: 2.4, awning: '#9a4a3c' }, { at: 4.6, w: 1, h: 1.2, y: 2.4, awning: '#9a4a3c' }, { at: 6.6, w: 0.9, h: 1.2, y: 2.4, awning: '#9a4a3c' }, { at: 8.5, w: 1, h: 2.1, kind: 'door', colour: '#9a6334', main: true }, { at: 11.3, w: 3, h: 1.4, y: 2.2, panes: 3 }],
      left: [{ at: -2, w: 0.9, h: 1.1, y: 2.4 }] },
    garden: { street: [{ wall: 0.7, colour: '#8b8377', behind: 1, m: 2 }, { drive: 'asphalt', m: 4 }, { wall: 0.7, colour: '#8b8377', m: 2 }, { path: 'slabs', m: 1.6 }, { wall: 0.7, colour: '#8b8377', behind: 1, m: 7 }], plants: [[11.5, 6, 'bush', 2.8], [-2, 1, 'leafy', 5.5]] } },
  w1409339887: { ...VILLA, wall: '#a9502f', roof: '#34373c', plinth: 1.2,
    openings: { front: [{ at: 2.2, w: 3, h: 2, y: -0.7, kind: 'gate', colour: '#3f2d22' }, { at: 3.2, w: 1.2, h: 1.1, y: 2.1 }, { at: 5.4, w: 0.9, h: 2.1, kind: 'door', colour: '#7a4a2a', panes: 3, main: true }, { at: 7.8, w: 0.6, h: 0.6, y: 2.4 }, { at: 11.2, w: 3.5, h: 1.2, y: 1.9, panes: 4 }] },
    garden: { street: [{ drive: 'gravel', m: 3, deep: 5 }, { drive: 'asphalt', m: 4 }, { wall: 0.9, colour: STONE, m: 16 }], plants: [[3, 6, 'bush', 2.8], [7.8, 1.5, 'bush', 1.8], [17, 8, 'leafy', 11]] } },
  w1409339849: { ...VILLA, wall: '#ebe9e2', trim: '#7d3530', roof: '#a34a3c', plinth: 0.15,
    openings: { front: [{ at: 2.6, w: 4.4, h: 2.2, kind: 'garage', colour: '#22221f' }, { at: 7.5, w: 1.2, h: 1.3, y: 1, awning: '#a8433c' }, { at: 10.5, w: 1.2, h: 1.3, y: 1, awning: '#a8433c' }, { at: 14.6, w: 3.6, h: 1.1, y: 1.1, panes: 3, awning: '#a8433c' }],
      left: [{ at: -7, w: 0.95, h: 2.1, kind: 'door', colour: '#7d3530', main: true }] },
    garden: { street: [{ stones: 0.3, m: 3 }, { drive: 'asphalt', m: 3.5 }, { wall: 0.75, colour: '#8a8578', m: 14 }], right: { fence: 1.1, colour: '#8a8578', rails: true }, plants: [[-3, 6, 'leafy', 2.5]] } },
  w1409339853: { ...VILLA, wall: '#a4512f', trim: '#2e3033', roof: '#383b3f', plinth: 0.7, porch: 'hung',
    openings: { front: [{ at: 1.9, w: 1, h: 1.3, y: 1.6 }, { at: 4.7, w: 0.75, h: 0.75, y: 2.2 }, { at: 7.3, w: 0.95, h: 2.1, kind: 'door', colour: '#3a3e42', main: true }, { at: 11, w: 3.6, h: 1.7, y: 1.2, panes: 5 }],
      right: [{ at: 6.8, w: 1, h: 1.2, y: 1.7 }] },
    garden: { street: [{ drive: 'asphalt', m: 3.5 }, { wall: 0.7, colour: '#756c62', m: 2 }, { path: 'slabs', m: 1.6 }, { wall: 0.7, colour: '#756c62', m: 11 }], plants: [[-3, 4.5, 'leafy', 3.5], [15.5, 6, 'bush', 2.5]] } },
  w1409339854: { ...VILLA, wall: '#a5553a', trim: '#e9e6da', roof: '#45464a', plinth: 0.7,
    openings: { front2: [{ at: 1.9, w: 1.4, h: 1.3, y: 1.6, panes: 2 }, { at: 4.8, w: 1.4, h: 1.3, y: 1.6, panes: 2 }], front: [{ at: 1.1, w: 0.9, h: 2, kind: 'door', colour: '#4a1f1b', main: true }, { at: 3.6, w: 1.5, h: 1.2, y: 1.5, panes: 2 }] },
    garden: { street: [{ drive: 'asphalt', m: 3.5 }, { wall: 0.7, colour: '#55524a', m: 7 }, { path: 'slabs', m: 1.1 }, { wall: 0.7, colour: '#55524a', m: 6 }], right: { hedge: 1.3 }, plants: [[-4, 5, 'bush', 2.2], [-2.5, 6, 'bush', 2.2]] } },
  w1409339888: { ...VILLA, wall: '#9a4a33', trim: '#54382c', roof: '#3a3b3e', plinth: 0.2,
    openings: { front: [{ at: 4, w: 1.4, h: 1.25, y: 1 }, { at: 9.1, w: 0.95, h: 2.1, kind: 'door', colour: '#54342a', main: true }, { at: 13, w: 3.3, h: 1.45, y: 0.95, panes: 4 }] },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { wall: 0.75, colour: '#77706a', m: 18 }], plants: [[4, 6, 'leafy', 13], [2, 6, 'pine', 4], [9, 7.5, 'pine', 3], [16.5, 0, 'thuja', 3.5]] } },
  w1409339890: { ...VILLA, wall: '#b4512f', roof: '#2e2c2e', plinth: 0.65,
    openings: { front: [{ at: 2.4, w: 2.9, h: 1.9, y: -0.7, kind: 'gate', colour: '#22221f' }, { at: 1.9, w: 1.35, h: 1.2, y: 1.6 }, { at: 4.4, w: 0.7, h: 0.6, y: 2.2 }, { at: 6.1, w: 0.7, h: 0.6, y: 2.2 }, { at: 7.9, w: 1.1, h: 2.1, kind: 'door', colour: '#85888d', main: true }, { at: 10.8, w: 2.5, h: 1.6, y: 1.2, panes: 2 }],
      right: [{ at: -2.5, w: 0.9, h: 1.4, y: 1.1 }] },
    garden: { street: [{ drive: 'asphalt', m: 5 }, { wall: 0.85, colour: '#85837c', m: 17 }], walk: 'gravel', plants: [[5, 1.5, 'bush', 2], [10, 6, 'bush', 1.7], [5, 6.5, 'bush', 1.2], [12, 6.5, 'bush', 1.2], [-6, 2, 'leafy', 5]] } },
  w1409339889: { ...VILLA, wall: '#e9e8e3', roof: '#8f9396', plinth: 0.7, windows: 'cross', chimneys: 0,
    openings: { front: [{ at: 1.9, w: 1.4, h: 1.25, y: 1.55 }, { at: 4.4, w: 1.4, h: 1.25, y: 1.55 }], front2: [{ at: 1.4, w: 0.95, h: 2.1, y: 0.7, kind: 'door', colour: '#e9e8e3' }, { at: 4.8, w: 1.3, h: 1.25, y: 1.5 }], left: [{ at: -1.6, w: 0.95, h: 2.1, kind: 'door', colour: '#e9e8e3', main: true }] },
    garden: { street: [{ drive: 'gravel', m: 4 }, { fence: 1.1, colour: '#8b857b', m: 2 }, { wall: 0.8, colour: '#9a8b78', behind: 2.6, m: 14 }], left: { hedge: 2 } } },
  // the terraces on the west side, each home from the south; the last of the northern row is its garages and the wing at the end
  w1409241338: { ...ROW, homes: 5, roofWindows: 1, each: [
    { ...front('#7a4526', { k: 1.2 }), garden: { street: [{ wall: 0.5, colour: '#8b8377', m: 9 }, { path: 'slabs', m: 1.5 }, { wall: 0.5, colour: '#8b8377', m: 5 }, { drive: 'asphalt', m: 3 }, { open: true, m: 0.6 }], plants: [[-2, 4.5, 'fruit', 3.5], [1.5, 5, 'fruit', 3]] } },
    { ...front('#e6e0cf', { from: 4.1 }), garden: { street: [{ hedge: 1.2, m: 9 }, { drive: 'blocks', m: 4 }, { open: true, m: 0.6 }], plants: [[2, 3.5, 'bush', 2.4]] } },
    { ...front('#5e2c1e'), garden: { street: [{ fence: 0.8, colour: '#7d7468', m: 3.8 }, { path: 'slabs', m: 1.9 }, { fence: 0.8, colour: '#7d7468', m: 4.3 }, { drive: 'asphalt', m: 3 }, { open: true, m: 0.6 }] } },
    { ...front('#eeeae0'), garden: { street: [{ open: true, m: 4 }, { path: 'gravel', m: 1.5 }, { fence: 1, rails: true, colour: '#6e6f6e', m: 5 }, { drive: 'blocks', m: 4 }, { open: true, m: 0.6 }] } },
    { ...front('#a5622d', { awning: '#c9b8a0' }), garden: { street: [{ fence: 0.9, colour: BLACK, m: 2.5 }, { path: 'slabs', m: 1.5 }, { fence: 0.9, colour: BLACK, m: 6 }, { drive: 'asphalt', m: 5 }, { open: true, m: 0.6 }] } },
  ] },
  w1409242437: { ...ROW, homes: 6, each: [
    { ...front('#6b5a4a'), garden: { street: [{ fence: 0.5, colour: WHITE, behind: 1.5, m: 7 }, { drive: 'asphalt', m: 3 }, { open: true, m: 0.6 }] } },
    { ...front('#46545a', { trim: '#46545a' }), garden: { street: [{ wall: 0.7, colour: '#77767a', m: 5.5 }, { path: 'blocks', m: 2 }, { wall: 0.7, colour: '#77767a', m: 2.5 }, { drive: 'blocks', m: 3.5 }, { open: true, m: 0.6 }] } },
    { ...front('#b9b3a6'), garden: { street: [{ hedge: 1.5, m: 4 }, { path: 'slabs', m: 1.5 }, { hedge: 1.5, m: 4.5 }, { drive: 'asphalt', m: 3 }, { open: true, m: 0.6 }] } },
    { ...front('#2c3f94'), garden: { street: [{ fence: 1.3, colour: '#8f3b37', m: 5 }, { open: true, m: 2 }, { fence: 1.3, colour: '#8f3b37', m: 1.5 }, { drive: 'blocks', m: 4 }, { open: true, m: 0.6 }] } },
    { wall: '#ecece8', trim: '#4a4d50',
      openings: { front: [{ at: 1.6, w: 1.4, h: 1.2, y: 0.95 }, { at: 4.2, w: 0.95, h: 2.1, kind: 'door', colour: BLACK, main: true }, { at: 5.8, w: 0.5, h: 0.5, y: 1.6 }, { at: 8, w: 1.1, h: 1.1, y: 1.05 }, { at: 10.8, w: 2.4, h: 2.1, y: 0.15, kind: 'hatch', colour: '#8f908c' }] },
      garden: { street: [{ hedge: 1.2, m: 3.5 }, { path: 'slabs', m: 2 }, { hedge: 1.2, m: 7 }] } },
    { wall: '#8f908c', walls: 'wood', boards: 'lying',
      openings: { front: [{ at: 0.9, w: 0.95, h: 2.1, kind: 'door', colour: '#2f4450', main: true }], front2: [{ at: 1.9, w: 2.4, h: 2.1, kind: 'garage', colour: '#a3a6aa' }, { at: 4.6, w: 2.4, h: 2.1, kind: 'garage', colour: '#a3a6aa' }] },
      garden: { street: [{ drive: 'asphalt', m: 5.5 }, { hedge: 1, m: 5 }, { open: true, m: 2 }], plants: [[14, 5, 'fruit', 3.8]] } },
  ] },
  // the terraces' carports, from the south (the first two of the southern row stand in tile +1_-4)
  w1409241341: { ...CARPORT, wall: '#e8e8e4', trim: '#e8e8e4' },
  w1409241342: { ...CARPORT, wall: '#2b2b2a', trim: '#2b2b2a' },
  w1409241343: { ...CARPORT, wall: '#e8e8e4', trim: '#e8e8e4' },
  w1409242436: { ...CARPORT, wall: '#e8e8e4', trim: '#e8e8e4' },
  w1409242435: { ...CARPORT, wall: '#52636b', trim: '#52636b', roof: '#8a3f3a' },
  w1409242434: { ...CARPORT, wall: '#e8e8e4', trim: '#e8e8e4' },
  w1409242433: { ...CARPORT, wall: '#8a3a35', trim: '#8a3a35' },
};

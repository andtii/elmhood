// How the houses on Dalgatan and Radhusvägen look, as seen in Street View (refs.md says when, what is seen and what is guessed).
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

// Dalgatan: rooms in the roof over a cellar. The west side stands with its gables to the street, the way in at the side; the
// east side mostly with the long side to it.
/** Which way they look, and how the ridge lies along the street. */
const D_EAST = 102, D_WEST = 282, ALONG = 12, O_EAST = 103;
const HOUSE = { type: 'attic', trim: WHITE, windows: 'plain', dormers: 0, bay: false, chimneys: 1, gable: false, garage: false, porch: 'steps', roofShape: 'gabled' } as const satisfies Partial<TileLook>;
const BOARDED = { ...HOUSE, walls: 'wood', boards: 'standing' } as const satisfies Partial<TileLook>;
/** A garage at the end of a drive: its door looks to the street. */
const garage = (at: number, w: number, colour: string, kind: 'garage' | 'gate' = 'gate') => ({ openings: { front: [{ at, w, h: 2, kind, colour }] } }) as const;
const SHED = { plain: true, walls: 'wood', boards: 'standing', trim: WHITE } as const satisfies Partial<TileLook>;

/** A roof on posts, open to the street. */
const CARPORT = { plain: 'carport', walls: 'wood', roof: '#3a3b3d' } as const satisfies Partial<TileLook>;
/** The terraces': before the right end of each home, its long wall of boards to the neighbour. */
const BOARD_WALL = { ...CARPORT, front: EAST, carportWalls: ['right'] } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  // Dalgatan, the west side from the north
  w1409184794: { ...BOARDED, wall: '#8f2f28', roof: '#45453f', front: D_EAST, porch: 'hung', plinth: 0.85, eaves: 4, roofHeight: 4.25, dormerAt: [{ side: 'right', at: 5.5, w: 2.8, kind: 'shed' }],
    openings: {
      front: [{ at: 5, w: 1.7, h: 1.7, y: 1.9, panes: 2 }, { at: 3.6, w: 1.7, h: 1.7, y: 5, panes: 2 }, { at: 2.6, w: 0.65, h: 0.5, y: 0.25 }, { at: 5, w: 1.1, h: 0.5, y: 0.25 }],
      left: [{ at: 2.2, w: 1.6, h: 1.5, y: 1.9, panes: 2 }, { at: 6, w: 0.8, h: 0.9, y: 2.3 }, { at: 8, w: 1.1, h: 2.1, y: 0.9, kind: 'door', colour: '#23302a', main: true }, { at: 9.8, w: 0.8, h: 1.2, y: 2 }],
      right: [{ at: 2.8, w: 0.95, h: 1.3, y: 1.9 }, { at: 7.6, w: 1.5, h: 1.4, y: 1.9, panes: 2 }],
    },
    garden: { street: [{ fence: 0.9, colour: '#9a3b32', iron: true, m: 6.1 }, { path: 'gravel', m: 1.3, gate: { h: 0.9, colour: '#9a3b32', iron: true } }, { fence: 0.9, colour: '#9a3b32', iron: true, m: 9.6 }, { drive: 'slabs', m: 5 }, { open: true, m: 3.5 }], left: { fence: 0.7, colour: '#8b8d8a' }, plants: [[-7.4, 3, 'fruit', 3.7], [-9, -3, 'fruit', 5]] } },
  w1409187422: { ...SHED, wall: '#8f2f28', roof: '#3f3f3b', front: D_EAST, ...garage(2.6, 2.4, '#8d9091') },
  w1409184797: { ...HOUSE, walls: 'brick', wall: '#a3492f', roof: '#35363a', front: D_EAST, plinth: 0.85, eaves: 3.8, roofHeight: 4.4, dormerAt: [{ side: 'right', at: 5, w: 4, kind: 'shed', colour: '#8f918c' }],
    openings: {
      front: [{ at: 6.2, w: 1.45, h: 1.45, y: 2, panes: 2 }, { at: 4.45, w: 1.5, h: 1.4, y: 5.1, panes: 2 }, { at: 3.3, w: 0.6, h: 0.45, y: 0.25 }, { at: 6.2, w: 1, h: 0.45, y: 0.25 }],
      left: [{ at: -1, w: 0.95, h: 2.1, y: 1, kind: 'door', colour: '#e9e8e3', panes: 3, main: true }],
      right: [{ at: 2.4, w: 0.9, h: 0.9, y: 2.2 }, { at: 2.4, w: 0.8, h: 0.45, y: 0.25 }, { at: 4.6, w: 0.8, h: 0.45, y: 0.25 }],
    },
    garden: { street: [{ fence: 0.8, colour: '#85827a', rails: true, m: 6.7 }, { path: 'gravel', m: 1.2, gate: { h: 0.8, colour: '#85827a' } }, { fence: 0.8, colour: '#85827a', rails: true, m: 10.8 }, { drive: 'gravel', m: 4.5 }, { open: true, m: 4.3 }], left: { shrubs: 3 }, plants: [[-5.5, 2, 'fruit', 3.3], [-7, -4, 'bush', 3]] } },
  w1409187423: { ...SHED, wall: '#8a3a30', roof: '#35363a', front: D_EAST, ...garage(1.6, 2.4, '#4a3428') },
  w1409184793: { ...HOUSE, stepRail: '#1f2022', walls: 'brick', wall: '#c2a765', trim: '#4f7a4c', roof: '#4a4a48', front: D_EAST, plinth: 0.8, roofWindows: 1, roofWindowSide: 'right',
    openings: {
      front: [{ at: 4.5, w: 1.55, h: 1.45, y: 2, awning: '#b98a5a' }, { at: 3.4, w: 1.05, h: 1.2, y: 4.8 }, { at: 5, w: 1.05, h: 1.2, y: 4.8 }, { at: 4.5, w: 1.2, h: 0.4, y: 0.3 }],
      left: [{ at: -2, w: 1.4, h: 1.3, y: 2, awning: '#b98a5a' }],
      right: [{ at: 1.6, w: 1.4, h: 1.2, y: 2 }, { at: 5, w: 0.95, h: 2.1, y: 0.9, kind: 'door', colour: '#4a3428', main: true }],
    },
    garden: { street: [{ fence: 0.75, colour: '#7d7465', m: 16.5 }, { drive: 'gravel', m: 4 }, { open: true, m: 4 }], right: { fence: 0.7, colour: '#7d7465', rails: true } } },
  w1409187424: { ...SHED, wall: '#a99c7f', trim: '#a99c7f', roof: '#4a4a48', front: D_EAST, ...garage(4.4, 2.3, '#3f6b43') },
  w1409184800: { ...HOUSE, walls: 'render', wall: '#e6e6e2', trim: '#4a3a30', roof: '#7a6446', front: D_EAST, plinth: 0.95, eaves: 3.7, roofHeight: 4.7, dormers: 1, dormer: 'shed',
    openings: {
      front: [{ at: 2.1, w: 1.35, h: 1.35, y: 1.95, panes: 2 }, { at: 6.1, w: 0.7, h: 1.2, y: 2.1 }, { at: 3.9, w: 1.35, h: 1.1, y: 4.4, panes: 2 }, { at: 2.1, w: 0.9, h: 0.45, y: 0.3 }, { at: 6.1, w: 0.7, h: 0.45, y: 0.3 }],
      right: [{ at: 2, w: 1.3, h: 1.3, y: 1.95 }, { at: 4.5, w: 0.6, h: 0.6, y: 2.6 }, { at: 5.9, w: 0.9, h: 2, y: 1, kind: 'door', colour: '#3a2a22', main: true }],
      left: [{ at: -6, w: 1.4, h: 1.4, y: 1.9, panes: 2 }],
    },
    garden: { street: [{ fence: 0.75, colour: '#7d6f60', m: 18.2 }, { drive: 'gravel', m: 4 }, { fence: 0.75, colour: '#7d6f60', m: 3.8 }], walk: 'gravel', plants: [[-3.2, 4, 'leafy', 3.5], [-6, -8, 'leafy', 13]] } },
  w1409187425: { ...SHED, boards: 'lying', wall: '#e6e6e2', roof: '#3a3b3d', front: D_EAST, ...garage(2.1, 2.5, '#dcdcd8', 'garage') },
  w1409184796: { ...HOUSE, stepRail: '#1f2022', walls: 'brick', wall: '#dcdcd8', gable: '#b3b1a4', trim: '#b3b1a4', roof: '#b5503a', front: D_EAST, porch: 'hung', plinth: 0.7, eaves: 3.4, roofHeight: 4.3, dormers: 1, dormer: 'shed',
    openings: {
      front: [{ at: 1.85, w: 1.2, h: 1.35, y: 1.75, panes: 2 }, { at: 5.5, w: 1.2, h: 1.35, y: 1.75, panes: 2 }, { at: 3.7, w: 1.15, h: 1.25, y: 4.5, panes: 2 }],
      right: [{ at: 1.4, w: 1.15, h: 1.3, y: 1.75, panes: 2 }, { at: 5.7, w: 0.9, h: 2, y: 1, kind: 'door', colour: '#a8622c', main: true }],
      left: [{ at: -1.8, w: 1.5, h: 1.3, y: 1.75, panes: 3 }],
    },
    garden: { street: [{ wall: 0.7, colour: '#7d7468', m: 17.6 }, { drive: 'gravel', m: 3 }, { wall: 0.7, colour: '#7d7468', m: 4.4 }], right: { wall: 0.7, colour: '#7d7468' }, plants: [[2, 0.7, 'bush', 0.9], [4.6, 0.7, 'bush', 0.9], [-10, 3, 'bush', 3]] } },
  w1409184795: { ...SHED, wall: '#cfccbf', roof: '#6e4a3e', front: D_EAST, ...garage(1.9, 2.4, '#d6d3c6') },
  w1409184792: { ...HOUSE, walls: 'render', wall: '#9dbdd3', roof: '#77776f', front: D_EAST, porch: 'hung', plinth: 0.8, eaves: 4, roofHeight: 3.7, flat: { side: 'right', w: 4.9 },
    openings: {
      front: [{ at: 2.5, w: 0.9, h: 1.2, y: 2 }, { at: 4.9, w: 0.9, h: 1.2, y: 2 }, { at: 3.7, w: 1.4, h: 1.1, y: 4.8, panes: 2 }, { at: 2.5, w: 0.95, h: 0.45, y: 0.25 }, { at: 5, w: 0.95, h: 0.45, y: 0.25 }, { at: -2.4, w: 4.2, h: 2.3, kind: 'open' }],
      left: [{ at: -5.8, w: 2.8, h: 1.3, y: 1.9, panes: 4, awning: '#b9c4cc' }, { at: -3.5, w: 0.5, h: 0.8, y: 2.4 }, { at: -2.2, w: 0.9, h: 2.1, y: 1.1, kind: 'door', colour: '#34508f', main: true }, { at: -1, w: 0.5, h: 0.8, y: 2.4 }],
    },
    garden: { street: [{ hedge: 1.2, m: 12.3 }, { drive: 'asphalt', m: 6 }, { open: true, m: 9.2 }], left: { hedge: 1.2 }, right: { hedge: 1.2 }, walk: 'slabs', plants: [[-3, 2, 'stone', 0.8], [-1, -14, 'birch', 12]] } },
  w1409228011: { ...BOARDED, wall: '#9a9e9b', roof: '#5d5850', front: D_EAST, porch: 'hung', plinth: 0.5, eaves: 3.8, roofHeight: 4.3, dormers: 1, dormer: 'shed',
    openings: {
      front: [{ at: 5.5, w: 1.3, h: 1.3, y: 1.5, panes: 2 }, { at: 4, w: 1.3, h: 1.3, y: 4.2, panes: 2 }, { at: 4, w: 0.9, h: 0.5, y: 6.1, round: 'half' }, { at: 5.4, w: 1, h: 0.35, y: 0.1 }],
      left2: [{ at: -1.3, w: 0.6, h: 1, y: 1.8 }, { at: -3.4, w: 0.95, h: 2.1, y: 0.6, kind: 'door', colour: '#e4e4de', main: true }],
      right: [{ at: 2, w: 0.6, h: 1.2, y: 1.6 }, { at: 4.7, w: 1.2, h: 1.2, y: 1.6, panes: 2 }],
    },
    garden: { street: [{ drive: 'gravel', m: 6.1 }, { fence: 0.9, colour: WHITE, m: 17.9 }], right: { hedge: 1.3 }, plants: [[12.6, 1, 'fruit', 2.5], [15.6, 0, 'fruit', 4.5]] } },
  w1409228012: { ...HOUSE, stepRail: '#1f2022', walls: 'render', wall: '#e9e8e4', gable: '#2e2825', trim: '#4a4d50', roof: '#51413b', front: D_EAST, porch: 'hung', plinth: 0.9, eaves: 4.1,
    openings: {
      front: [{ at: 2.1, w: 1.4, h: 1.4, y: 2.1, panes: 2 }, { at: 5.6, w: 0.75, h: 0.8, y: 2.7 }, { at: 3.7, w: 1.3, h: 1.3, y: 4.8, panes: 2 }, { at: 2, w: 0.8, h: 0.5, y: 0.3 }, { at: 5.6, w: 0.8, h: 0.5, y: 0.3 }],
      right: [{ at: 2.2, w: 1, h: 2.1, y: 1, kind: 'door', colour: '#7a4a2c', main: true }, { at: 4.5, w: 0.5, h: 0.9, y: 2.3 }, { at: 6.5, w: 0.5, h: 1.4, y: 1.9 }],
    },
    garden: { street: [{ wall: 0.75, colour: '#6f6a5e', m: 21.5 }, { drive: 'gravel', m: 4 }], plants: [[-5, 5, 'fruit', 3.5]] } },
  // the east side from the north
  w1409185072: { ...BOARDED, wall: '#dcdcd3', roof: '#c4512f', ridge: ALONG, front: D_WEST, porch: 'gabled', plinth: 0.75, eaves: 3.8, roofHeight: 4.6, dormers: 2, dormer: 'gabled',
    openings: {
      front: [{ at: 2.7, w: 1.05, h: 2.1, y: 1.05, kind: 'door', colour: '#e9e8e3', panes: 3, main: true }, { at: 6.1, w: 1.4, h: 1.3, y: 2.1, panes: 2, bars: true }, { at: 10.5, w: 1.4, h: 1.3, y: 2.1, panes: 2, bars: true }, { at: 6.1, w: 0.8, h: 0.4, y: 0.25 }],
      right: [{ at: 2, w: 1.2, h: 0.7, y: 2.7 }, { at: 4.6, w: 1.2, h: 0.7, y: 2.7 }, { at: 7.2, w: 1.2, h: 0.7, y: 2.7 }, { at: 4.7, w: 1.8, h: 1.1, y: 5, panes: 2 }],
    },
    garden: { street: [{ path: 'slabs', m: 1.3 }, { fence: 0.8, colour: '#e4e4de', m: 19.2 }], plants: [[8.5, 1.5, 'fruit', 3], [12.2, 1.5, 'fruit', 3]] } },
  w1409187421: { ...SHED, wall: '#dcdcd3', roof: '#c4512f', front: D_WEST, ...garage(2.6, 2.4, '#e4e4de') },
  w1409185071: { ...BOARDED, wall: '#a9abae', roof: '#8f4630', ridge: ALONG, front: D_WEST, plinth: 0.5,
    openings: {
      front: [{ at: 2.1, w: 1.55, h: 1.9, y: 1.1, panes: 2 }, { at: 6.1, w: 2.1, h: 1.4, y: 1.6, panes: 3 }],
      left: [{ at: 1.1, w: 0.9, h: 0.55, y: 2.4 }, { at: 6.5, w: 1.3, h: 0.55, y: 2.4 }, { at: 4.7, w: 1.6, h: 1.4, y: 4.7, panes: 2 }],
      right: [{ at: 4.7, w: 1.2, h: 1.4, y: 4.7, panes: 2 }, { at: 4.2, w: 0.7, h: 1.6, y: 1.5 }, { at: 6.8, w: 0.95, h: 2.1, kind: 'door', colour: '#e9e8e3', main: true }],
    },
    garden: { street: [{ drive: 'gravel', m: 3 }, { shrubs: 1.3, m: 1.2 }, { hedge: 1.6, m: 12.3 }, { path: 'gravel', m: 0.8 }, { hedge: 1.6, m: 4.7 }] } },
  w1409185069: { ...BOARDED, wall: '#353b3c', roof: '#87402c', ridge: ALONG, front: D_WEST, porch: 'gabled', plinth: 0.8, eaves: 3.9, roofHeight: 4, dormers: 1, dormer: 'gabled',
    openings: {
      front: [{ at: 1.8, w: 1.6, h: 1.7, y: 1.85, panes: 2 }, { at: 4.5, w: 1, h: 2.1, y: 0.4, kind: 'door', colour: '#e9e8e3', main: true }, { at: 6, w: 1, h: 1.65, y: 1.2 }, { at: 8.6, w: 1.6, h: 1.7, y: 1.85, panes: 2 }, { at: 8.6, w: 1.1, h: 0.45, y: 0.25 }],
      left: [{ at: 2.4, w: 1.6, h: 1.4, y: 1.9, panes: 2 }, { at: 3.7, w: 1.3, h: 1.5, y: 4.8, panes: 2 }],
    },
    garden: { street: [{ open: true, m: 2.7 }, { drive: 'gravel', m: 4 }, { fence: 0.8, colour: BLACK, iron: true, m: 5.2 }, { path: 'slabs', m: 1.2 }, { fence: 0.8, colour: BLACK, iron: true, m: 2.6 }, { hedge: 1.8, m: 11.8 }], plants: [[9.5, 3, 'bush', 3.5]] } },
  w1409185068: { ...SHED, wall: '#353b3c', roof: '#87402c', front: D_WEST, ...garage(3, 2.5, '#e4e4de', 'garage') },
  w1409340101: { ...HOUSE, walls: 'brick', wall: '#d3d0c6', roof: '#6e3230', ridge: ALONG, front: D_WEST, chimneys: 0, porch: 'hung', plinth: 0.9,
    openings: {
      front: [{ at: 2.1, w: 1.3, h: 1.3, y: 2.05 }, { at: 5.3, w: 0.95, h: 2.1, y: 0.4, kind: 'door', colour: '#e9e8e3', panes: 3, main: true }, { at: 5.3, w: 0.8, h: 0.4, y: 3 }, { at: 8.4, w: 1.2, h: 1.3, y: 2.05 }, { at: 8.4, w: 0.9, h: 0.4, y: 0.3 }, { at: 11.6, w: 0.9, h: 1.4, y: 1.9 }, { at: 12.8, w: 0.9, h: 1.4, y: 1.9 }],
      right: [{ at: 3.5, w: 3, h: 1.3, y: 1.9, panes: 4 }, { at: 3.5, w: 1.2, h: 1.2, y: 4.8 }],
    },
    garden: { street: [{ open: true, m: 1.5 }, { drive: 'gravel', m: 4.5 }, { fence: 0.9, colour: '#8f9290', mesh: true, m: 16.5 }, { open: true, m: 3 }], right: { hedge: 1.3 }, walk: 'slabs', plants: [[-6.4, -4, 'leafy', 7.5], [-6, 1, 'fruit', 3.3]] } },
  w1409340104: { ...HOUSE, walls: 'render', wall: '#e4e6e6', trim: '#4a3a30', roof: '#a5432f', ridge: ALONG, front: D_WEST, chimneys: 0, porch: 'gabled', plinth: 0.85, flat: { side: 'right', w: 4.4, h: 3.4 },
    openings: {
      front: [{ at: 1.8, w: 1.15, h: 1.3, y: 1.85, panes: 2 }, { at: 4.7, w: 0.9, h: 2, y: 0.4, kind: 'door', colour: '#3a2a22', panes: 3, main: true }, { at: 4.7, w: 0.75, h: 0.4, y: 2.95 }, { at: 7.6, w: 1.15, h: 1.3, y: 1.85, panes: 2 }, { at: 7.6, w: 0.8, h: 0.35, y: 0.3 }, { at: 10.6, w: 1.6, h: 1.4, y: 1.4, panes: 2 }, { at: 12.5, w: 1.6, h: 1.4, y: 1.4, panes: 2 }],
      left: [{ at: 2.2, w: 1.3, h: 1.4, y: 1.85, panes: 2 }, { at: 3.8, w: 1.3, h: 1.4, y: 4.7, panes: 2 }],
    },
    garden: { street: [{ drive: 'gravel', m: 3 }, { fence: 0.9, colour: '#5b3a2c', m: 6.7 }, { path: 'slabs', m: 1 }, { fence: 0.9, colour: '#5b3a2c', m: 15.3 }], plants: [[0.9, 3.4, 'fruit', 1.8], [8.4, 2.7, 'bush', 1.5], [15, 0, 'thuja', 4]] } },
  w1409340098: { ...SHED, wall: '#e6e6e2', roof: '#3a3b3d', front: D_WEST, openings: { front: [{ at: 1.9, w: 2.3, h: 2, kind: 'gate', colour: '#3f2d22' }, { at: 4.7, w: 2.3, h: 2, kind: 'gate', colour: '#3f2d22' }] } },
  w1409340100: { ...BOARDED, chimneys: [{ colour: 'metal' }], wall: '#d6d8c8', roof: '#5f3a30', ridge: ALONG, front: D_WEST, porch: 'hung', plinth: 0.75, eaves: 3.4, roofHeight: 3.9,
    openings: {
      front: [{ at: 0.8, w: 0.5, h: 0.6, y: 2.4 }, { at: 2.35, w: 0.9, h: 2, y: 0.95, kind: 'door', colour: '#8f9296', panes: 3, main: true }, { at: 3.8, w: 0.55, h: 0.7, y: 2.4 }, { at: 6.1, w: 1.15, h: 1.1, y: 1.8 }, { at: 6.1, w: 0.8, h: 0.4, y: 0.25 }],
      front2: [{ at: 2.2, w: 3.8, h: 1.4, y: 1.3, panes: 4 }],
    },
    garden: { street: [{ fence: 0.8, colour: BLACK, iron: true, m: 3.1 }, { drive: 'gravel', m: 2.8 }, { fence: 0.8, colour: BLACK, iron: true, m: 20.6 }], walk: 'slabs', plants: [[-5.5, 3, 'bush', 2], [-7.5, 3, 'birch', 3], [5.2, 3.9, 'bush', 1.6], [11.4, 3, 'spruce', 2.4], [15.6, 2.3, 'fruit', 2.3]] } },
  w1409340103: { ...SHED, wall: '#d6d8c8', roof: '#7d4a3a', front: D_WEST, ...garage(3.6, 4.8, '#d6d8c8', 'garage') },
  w1409340105: { ...SHED, wall: '#a9b0b8', roof: '#45464a', front: D_WEST, ...garage(2.8, 2.8, '#e6e6e2', 'garage') },
  w1409229453: { ...HOUSE, chimneys: [{ colour: 'metal' }], stepRail: '#1f2022', walls: 'render', wall: '#dcc592', roof: '#2b2c30', ridge: ALONG, front: D_WEST, porch: 'hung', plinth: 0.9, eaves: 4, roofHeight: 4.3, dormers: 1, dormer: 'shed',
    openings: {
      front: [{ at: 1.8, w: 1.5, h: 1.5, y: 2.1, panes: 2 }, { at: 3.7, w: 0.75, h: 0.8, y: 2.8 }, { at: 5, w: 1, h: 2.2, y: 1, kind: 'door', colour: '#e9e8e3', main: true }, { at: 7.3, w: 1.5, h: 1.5, y: 2.1, panes: 2 }, { at: 7.5, w: 0.5, h: 0.4, y: 0.25 }],
      left: [{ at: 5.8, w: 0.5, h: 0.8, y: 2.4 }, { at: 5.4, w: 1.2, h: 1.4, y: 4.8, panes: 2 }],
      right: [{ at: 5.4, w: 1.3, h: 1.4, y: 2.1, panes: 2 }, { at: 4.6, w: 1.6, h: 1.8, y: 4.5, panes: 2 }],
    },
    garden: { street: [{ drive: 'gravel', m: 6.5 }, { fence: 0.9, colour: BLACK, rails: true, m: 17 }], walk: 'slabs', plants: [[10.5, -3, 'bush', 2.5]] } },
  w1409239438: { ...SHED, wall: BLACK, roof: '#2b2c30', trim: BLACK, front: D_WEST, ...garage(2.5, 2.4, BLACK) },
  w1409239439: { ...SHED, wall: '#6688a3', roof: '#3a3b3d', roofShape: 'flat', front: D_WEST,
    openings: { front: [{ at: 1.75, w: 2.6, h: 2.2, kind: 'garage', colour: BLACK }, { at: 3.9, w: 0.9, h: 2.1, kind: 'door', colour: BLACK }], left: [{ at: -2, w: 0.6, h: 0.5, y: 1.7 }, { at: -3.3, w: 0.6, h: 0.5, y: 1.7 }, { at: -4.6, w: 0.6, h: 0.5, y: 1.7 }] } },
  w1409229446: { ...HOUSE, chimneys: [{ colour: 'metal' }], stepRail: '#1f2022', walls: 'render', wall: '#e9e8e4', gable: '#5f82a3', trim: '#4a4d50', roof: '#333336', ridge: ALONG, front: D_WEST, plinth: 0.9, eaves: 4, roofHeight: 4.2, solar: { cols: 4, at: 7.8 }, dormerAt: [{ at: 5, w: 2.4, kind: 'shed' }], flat: { side: 'right', w: 3.4 },
    openings: {
      front: [{ at: 0.95, w: 1.6, h: 2.2, kind: 'open', deep: 1.3, back: [{ at: 0.8, w: 0.95, h: 2.1, kind: 'door', colour: '#3a3e42', main: true }] }, { at: 2.4, w: 0.45, h: 2, y: 1.6 }, { at: 2.3, w: 0.95, h: 0.95, y: 4.6, round: true }],
      front2: [{ at: 1.3, w: 2.1, h: 1.4, y: 2.2, panes: 3 }, { at: 1.3, w: 1, h: 0.45, y: 0.25 }, { at: 4.6, w: 0.4, h: 2, y: 1.6 }],
      left: [{ at: 3.8, w: 1.3, h: 1.4, y: 4.7, panes: 2 }],
    },
    garden: { street: [{ open: true, m: 2.5 }, { drive: 'asphalt', m: 6 }, { fence: 0.9, colour: WHITE, m: 15.5 }], right: { fence: 0.9, colour: WHITE }, walk: 'slabs' } },
  // Radhusvägen, the east side from the north
  w1409230980: { ...VILLA, wall: '#9c4a35', gable: '#2a3b47', roof: '#35383b',
    openings: { front: [{ at: 1.8, w: 2.8, h: 1.4, y: 1.2, panes: 4 }, { at: 8.9, w: 6.4, h: 2.2, kind: 'open', deep: 1.5, rail: WHITE, back: [{ at: 0.9, w: 0.95, h: 2.1, kind: 'door', colour: '#3a2a22', main: true }, { at: 4.2, w: 4, h: 1.2, y: 0.8, panes: 4 }] }] },
    garden: { street: [{ wall: 1, colour: '#a39a78', behind: 1.4, m: 11 }, { drive: 'asphalt', m: 3.5 }, { wall: 0.8, colour: '#a39a78', m: 6 }], plants: [[0, 2, 'bush', 2.5], [4, 3.5, 'bush', 2.8], [15, 0, 'fruit', 4], [19, -4, 'leafy', 6]] } },
  w1409230981: { ...VILLA, wall: '#d9d6c8', roof: '#2f2f30', porch: 'hung', plinth: 1.5, sides: { left: { wall: '#9a4a38', walls: 'brick' }, right: { wall: '#9a4a38', walls: 'brick' } },
    openings: { front: [{ at: 1.9, w: 2.4, h: 2, y: -0.6, kind: 'garage', colour: '#e8e8e4' }, { at: 4.4, w: 0.95, h: 1.9, y: -0.4, kind: 'door', colour: '#7a5030' }, { at: 2, w: 1.3, h: 1.2, y: 2.4, awning: '#9a4a3c' }, { at: 4.6, w: 1, h: 1.2, y: 2.4, awning: '#9a4a3c' }, { at: 6.6, w: 0.9, h: 1.2, y: 2.4, awning: '#9a4a3c' }, { at: 8.5, w: 1, h: 2.1, kind: 'door', colour: '#9a6334', main: true }, { at: 11.3, w: 3, h: 1.4, y: 2.2, panes: 3 }],
      left: [{ at: -2, w: 0.9, h: 1.1, y: 2.4 }] },
    garden: { street: [{ wall: 0.7, colour: '#8b8377', behind: 1, m: 2 }, { drive: 'asphalt', m: 4 }, { wall: 0.7, colour: '#8b8377', m: 2 }, { path: 'slabs', m: 1.6 }, { wall: 0.7, colour: '#8b8377', behind: 1, m: 7 }], plants: [[11.5, 6, 'bush', 2.8], [-2, 1, 'leafy', 5.5]] } },
  w1409339887: { ...VILLA, wall: '#a9502f', roof: '#34373c', plinth: 1.2,
    openings: { front: [{ at: 2.2, w: 3, h: 1.8, y: -0.7, kind: 'gate', colour: '#3f2d22' }, { at: 3.1, w: 5.4, h: 2.2, y: 1.25, kind: 'open', deep: 1.5, rail: BLACK, back: [{ at: 2.9, w: 1.2, h: 1.1, y: 0.9 }, { at: 4.8, w: 0.9, h: 2.05, kind: 'door', colour: '#7a4a2a', panes: 3, main: true }] }, { at: 7.8, w: 0.6, h: 0.6, y: 2.4 }, { at: 11.2, w: 3.5, h: 1.2, y: 1.9, panes: 4 }] },
    garden: { street: [{ drive: 'gravel', m: 3, deep: 5 }, { drive: 'asphalt', m: 4 }, { wall: 0.9, colour: STONE, m: 16 }], plants: [[3, 6, 'bush', 2.8], [7.8, 1.5, 'bush', 1.8], [17, 8, 'leafy', 11]] } },
  w1409339849: { ...VILLA, wall: '#ebe9e2', trim: '#7d3530', roof: '#a34a3c', plinth: 0.15,
    openings: { front: [{ at: 2.6, w: 4.4, h: 2.2, kind: 'open' }, { at: 7.5, w: 1.2, h: 1.3, y: 1, awning: '#a8433c' }, { at: 10.5, w: 1.2, h: 1.3, y: 1, awning: '#a8433c' }, { at: 14.6, w: 3.6, h: 1.1, y: 1.1, panes: 3, awning: '#a8433c' }],
      left: [{ at: -7, w: 0.95, h: 2.1, kind: 'door', colour: '#7d3530', main: true }] },
    garden: { street: [{ stones: 0.3, m: 3 }, { drive: 'asphalt', m: 3.5 }, { wall: 0.75, colour: '#8a8578', m: 14 }], right: { fence: 1.1, colour: '#8a8578', rails: true }, plants: [[-3, 6, 'leafy', 2.5]] } },
  w1409339853: { ...VILLA, wall: '#a4512f', trim: '#2e3033', roof: '#383b3f', plinth: 0.7, porch: 'steps',
    openings: { front: [{ at: 1.9, w: 1, h: 1.3, y: 1.6 }, { at: 4.7, w: 0.75, h: 0.75, y: 2.2 }, { at: 10.1, w: 7.4, h: 2.3, kind: 'open', deep: 1.6, rail: BLACK, back: [{ at: 1, w: 0.95, h: 2.1, kind: 'door', colour: '#3a3e42', main: true }, { at: 4.8, w: 3.6, h: 1.6, y: 0.5, panes: 5 }] }],
      right: [{ at: 6.8, w: 1, h: 1.2, y: 1.7 }] },
    garden: { street: [{ drive: 'asphalt', m: 3.5 }, { wall: 0.7, colour: '#756c62', m: 2 }, { path: 'slabs', m: 1.6 }, { wall: 0.7, colour: '#756c62', m: 11 }], plants: [[-3, 4.5, 'leafy', 3.5], [15.5, 6, 'bush', 2.5]] } },
  w1409339854: { ...VILLA, wall: '#a5553a', trim: '#e9e6da', roof: '#45464a', plinth: 0.7,
    openings: { front2: [{ at: 1.9, w: 1.4, h: 1.3, y: 1.6, panes: 2 }, { at: 4.8, w: 1.4, h: 1.3, y: 1.6, panes: 2 }], front: [{ at: 3.5, w: 6.3, h: 2.2, kind: 'open', deep: 1.6, rail: '#b9b8b4', back: [{ at: 0.8, w: 0.9, h: 2, kind: 'door', colour: '#4a1f1b', main: true }, { at: 3.3, w: 1.5, h: 1.1, y: 0.9, panes: 2 }] }] },
    garden: { street: [{ drive: 'asphalt', m: 3.5 }, { wall: 0.7, colour: '#55524a', m: 7 }, { path: 'slabs', m: 1.1 }, { wall: 0.7, colour: '#55524a', m: 6 }], right: { hedge: 1.3 }, plants: [[-4, 5, 'bush', 2.2], [-2.5, 6, 'bush', 2.2]] } },
  w1409339888: { ...VILLA, wall: '#9a4a33', trim: '#54382c', roof: '#3a3b3e', plinth: 0.2,
    openings: { front: [{ at: 4, w: 1.4, h: 1.25, y: 1 }, { at: 9.1, w: 0.95, h: 2.1, kind: 'door', colour: '#54342a', main: true }, { at: 13, w: 3.7, y: 0.2, h: 3.2, kind: 'hatch', walls: 'wood', boards: 'standing', colour: '#3f2a22' }, { at: 13, w: 3.3, h: 1.45, y: 0.95, panes: 4 }] },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { wall: 0.75, colour: '#77706a', m: 18 }], plants: [[4, 6, 'leafy', 13], [2, 6, 'pine', 4], [9, 7.5, 'pine', 3], [16.5, 0, 'thuja', 3.5]] } },
  w1409339890: { ...VILLA, stepRail: '#1f2022', wall: '#b4512f', roof: '#2e2c2e', plinth: 0.65,
    openings: { front: [{ at: 2.4, w: 2.9, h: 1.9, y: -0.7, kind: 'gate', colour: '#22221f' }, { at: 1.9, w: 1.35, h: 1.2, y: 1.6 }, { at: 4.4, w: 0.7, h: 0.6, y: 2.2 }, { at: 6.1, w: 0.7, h: 0.6, y: 2.2 }, { at: 7.9, w: 1.1, h: 2.1, kind: 'door', colour: '#85888d', main: true }, { at: 10.8, w: 2.5, h: 1.6, y: 1.2, panes: 2 }],
      right: [{ at: -2.5, w: 0.9, h: 1.4, y: 1.1 }] },
    garden: { street: [{ drive: 'asphalt', m: 5 }, { wall: 0.85, colour: '#85837c', m: 17 }], walk: 'gravel', plants: [[5, 1.5, 'bush', 2], [10, 6, 'bush', 1.7], [5, 6.5, 'bush', 1.2], [12, 6.5, 'bush', 1.2], [-6, 2, 'leafy', 5]] } },
  w1409339889: { ...VILLA, wall: '#e9e8e3', roof: '#8f9396', plinth: 0.7, windows: 'cross', chimneys: 0,
    openings: { front: [{ at: 1.9, w: 1.4, h: 1.25, y: 1.55 }, { at: 4.4, w: 1.4, h: 1.25, y: 1.55 }], front2: [{ at: 1.4, w: 0.95, h: 2.1, y: 0.7, kind: 'door', colour: '#e9e8e3' }, { at: 4.8, w: 1.3, h: 1.25, y: 1.5 }], left: [{ at: -1.6, w: 0.95, h: 2.1, kind: 'door', colour: '#e9e8e3', main: true }] },
    garden: { street: [{ drive: 'gravel', m: 4 }, { fence: 1.1, colour: '#8b857b', m: 2 }, { wall: 0.8, colour: '#9a8b78', behind: 2.6, m: 14 }], left: { hedge: 2 } } },
  w1409228009: { ...SHED, walls: 'render', wall: '#ecebe7', roof: '#8a4636', front: 104 },
  // Östergatan, the west side from the north
  w1409347765: { ...HOUSE, stepRail: '#1f2022', walls: 'render', wall: '#e3e0d0', trim: '#e3e0d0', roof: '#b5482f', front: O_EAST, plinth: 0.75, eaves: 3.9, roofHeight: 4.2, dormers: 1, dormer: 'shed', dormerAt: { at: 6, w: 2.6, colour: '#e3e0d0' }, roofWindows: 1,
    openings: {
      front: [{ at: 2.1, w: 1.85, h: 1.2, y: 1.85 }, { at: 5.2, w: 0.55, h: 0.6, y: 2.5 }, { at: 6.5, w: 0.9, h: 2, y: 1, kind: 'door', colour: '#e9e8e3', main: true }, { at: 9.2, w: 1.4, h: 1.25, y: 1.85 }, { at: 2.5, w: 1.6, h: 0.4, y: 0.2 }],
      left: [{ at: 6.5, w: 1.6, h: 1.2, y: 1.85, panes: 2 }, { at: 4.6, w: 1.5, h: 1.9, y: 4.1, panes: 2 }],
      right: [{ at: 6.1, w: 1.1, h: 1.2, y: 1.85 }, { at: 4.4, w: 1.1, h: 1.2, y: 4.4 }, { at: 2.5, w: 0.7, h: 0.4, y: 0.2 }, { at: 6, w: 0.7, h: 0.4, y: 0.2 }],
    },
    garden: { street: [{ fence: 1, colour: BLACK, iron: true, pillars: '#8d8f90', m: 13.9 }, { path: 'gravel', m: 1.7 }, { fence: 1, colour: BLACK, iron: true, pillars: '#8d8f90', m: 4.4 }, { drive: 'gravel', m: 3.3 }, { fence: 1, colour: BLACK, behind: 1.8, iron: true, pillars: '#8d8f90', m: 9.7 }], right: { hedge: 1.8 }, plants: [[4, 1, 'bush', 1.2], [8.7, 1, 'bush', 1.2]] } },
  w1409347768: { ...SHED, wall: '#e3e0d0', roof: '#b5482f', front: O_EAST, ...garage(2.5, 2.5, '#d9d6c6') },
  w1409347769: { ...BOARDED, glassRooms: [{ wall: 'left', deep: 2.8, colour: WHITE }], stepRail: '#1f2022', wall: '#7d8481', trim: WHITE, roof: '#4b4844', front: O_EAST, porch: 'hung', plinth: 0.6,
    openings: {
      front: [{ at: 2.4, w: 1.5, h: 1.4, y: 1.65, panes: 2 }, { at: 5.4, w: 0.9, h: 2, y: 0.9, kind: 'door', colour: '#23282a', main: true }, { at: 2.4, w: 0.7, h: 0.35, y: 0.2 }],
      left: [{ at: 4.2, w: 1.1, h: 1.2, y: 4.1, panes: 2 }],
      right: [{ at: 4.2, w: 0.7, h: 0.9, y: 4.2 }],
    },
    garden: { street: [{ shrubs: 0.6, m: 14.7 }, { drive: 'gravel', m: 8 }, { shrubs: 0.7, m: 0.8 }], left: { hedge: 1.7 }, walk: 'slabs', plants: [[-1.5, -5, 'thuja', 5]] } },
  w1409347764: { ...HOUSE, stepRail: '#1f2022', walls: 'render', wall: '#c9c8c0', roof: '#37363a', front: O_EAST, plinth: 0.7, eaves: 4, roofHeight: 4.05, dormers: 1, dormer: 'shed', dormerAt: { at: 5.5, w: 2.4 },
    openings: {
      front: [{ at: 2.2, w: 1.4, h: 1.25, y: 1.75, panes: 2 }, { at: 4.4, w: 0.55, h: 0.65, y: 2.3 }, { at: 5.7, w: 0.95, h: 2.05, y: 0.9, kind: 'door', colour: '#e9e8e3', main: true }, { at: 7, w: 0.55, h: 0.65, y: 2.3 }, { at: 9.2, w: 1.4, h: 1.25, y: 1.75, panes: 2 }, { at: 9.3, w: 0.6, h: 0.45, y: 0.2 }],
      left: [{ at: 2.5, w: 1, h: 1.2, y: 1.8 }, { at: 4.1, w: 0.9, h: 1.1, y: 4.4 }],
      right: [{ at: 1.5, w: 1, h: 1.2, y: 1.8, panes: 2 }, { at: 4.3, w: 1, h: 1.2, y: 1.8, panes: 2 }, { at: 3.5, w: 0.9, h: 1.1, y: 4.4 }, { at: 1.5, w: 0.7, h: 0.4, y: 0.2 }, { at: 4.3, w: 0.7, h: 0.4, y: 0.2 }],
    },
    garden: { street: [{ drive: 'gravel', m: 4.5 }, { fence: 1.1, colour: BLACK, iron: true, pillars: STONE, m: 8.4 }, { path: 'slabs', m: 1.7, gate: { h: 1.1, colour: BLACK, iron: true, leaves: 2 } }, { fence: 1.1, colour: BLACK, iron: true, pillars: STONE, m: 12.4 }], left: { hedge: 2.5 }, right: { hedge: 1.8 }, plants: [[-3, 1.5, 'thuja', 7], [-4.5, 1.5, 'thuja', 6.5], [9.4, 2, 'fruit', 3]] } },
  w1409347763: { ...HOUSE, stepRail: '#1f2022', walls: 'render', wall: '#a0a3a5', roof: '#74797a', front: O_EAST, porch: 'hung', plinth: 0.75,
    openings: {
      front: [{ at: 2.6, w: 1.8, h: 1.1, y: 1.8, panes: 3 }, { at: 7.5, w: 1.2, h: 1.1, y: 1.8, panes: 2 }, { at: 2.5, w: 1.2, h: 0.3, y: 0.4, panes: 2 }, { at: 7.5, w: 1.2, h: 0.3, y: 0.4, panes: 2 }],
      right: [{ at: 2, w: 1, h: 1.1, y: 1.8, panes: 2 }, { at: 4.4, w: 0.95, h: 2.05, y: 0.9, kind: 'door', colour: '#e9e8e3', main: true }, { at: 6.3, w: 0.6, h: 0.7, y: 2.2 }, { at: 4.4, w: 1.1, h: 1.2, y: 4.4, panes: 2 }, { at: 2, w: 0.7, h: 0.35, y: 0.3 }],
      left: [{ at: -1.4, w: 0.9, h: 1.9, kind: 'door', colour: '#8d9091' }, { at: 4.4, w: 1.2, h: 1.6, y: 4.1, panes: 2 }],
    },
    garden: { street: [{ drive: 'gravel', m: 3.4 }, { drive: 'asphalt', m: 3 }, { fence: 1, colour: BLACK, iron: true, on: { wall: 0.5, colour: '#a0a3a5' }, pillars: '#a0a3a5', m: 12.2 }, { path: 'gravel', m: 1.3 }, { fence: 1, colour: BLACK, iron: true, on: { wall: 0.5, colour: '#a0a3a5' }, pillars: '#a0a3a5', m: 3.6 }], right: { hedge: 1.8 }, plants: [[5, 1.3, 'fruit', 3.7]] } },
  w1409347762: { ...BOARDED, stepRail: '#7a6248', wall: '#6d7279', windows: 'cross', roof: '#3e3c3d', front: O_EAST, porch: 'hung', plinth: 0.6,
    openings: {
      front: [{ at: 1.75, w: 1.9, h: 1.15, y: 1.65, panes: 2, out: 0.7, from: 0, roof: '#8a8c8c' }, { at: 7.9, w: 1.4, h: 1.4, y: 1.7, panes: 2 }, { at: 5.1, w: 0.7, h: 0.35, y: 0.15 }],
      right: [{ at: 1.9, w: 1.1, h: 1.3, y: 1.7, panes: 2 }, { at: 4.3, w: 0.95, h: 2.05, y: 0.8, kind: 'door', colour: BLACK, main: true }, { at: 5.9, w: 0.5, h: 1.2, y: 1.8 }, { at: 3.45, w: 1, h: 1.1, y: 4.5, panes: 2 }],
      left: [{ at: 1.4, w: 1, h: 1.2, y: 1.8, panes: 2 }, { at: 3.45, w: 1, h: 1.1, y: 4.5, panes: 2 }],
    },
    garden: { street: [{ hedge: 2.1, m: 18.2 }, { drive: 'slabs', m: 6.5 }, { shrubs: 0.7, m: 1.8 }], plants: [[17.6, -1, 'leafy', 8]] } },
  w1409347770: { ...SHED, wall: '#4a4d50', roof: '#3a3b3d', roofShape: 'flat', front: O_EAST, ...garage(2.1, 2.4, BLACK) },
  w1409347761: { ...HOUSE, stepRail: '#1f2022', walls: 'render', wall: '#e6e6e4', gable: '#c99a3c', roof: '#403b37', front: O_EAST, plinth: 0.7, dormers: 1, dormer: 'shed', dormerAt: { at: 3.6, w: 2.7, colour: '#c99a3c' },
    openings: {
      front: [{ at: 3.6, w: 0.95, h: 2, y: 0.95, kind: 'door', colour: '#e9e8e3', main: true }, { at: 6.5, w: 1.3, h: 1.2, y: 1.75 }, { at: 6.5, w: 0.9, h: 0.4, y: 0.2 }],
      left: [{ at: 3.1, w: 1.1, h: 1.1, y: 1.8 }, { at: 6.1, w: 1.1, h: 1.1, y: 1.8 }, { at: 3.1, w: 0.9, h: 0.4, y: 0.2 }, { at: 6.1, w: 0.9, h: 0.4, y: 0.2 }, { at: 4.65, w: 2.6, h: 1.15, y: 4.5, panes: 4 }],
      right: [{ at: 2.3, w: 1.1, h: 1.2, y: 1.8 }, { at: 4.8, w: 1.6, h: 1.9, y: 4.3, panes: 2 }],
    },
    garden: { street: [{ fence: 0.9, colour: '#c99a3c', rails: true, m: 5 }, { path: 'slabs', m: 1.2 }, { fence: 0.9, colour: '#c99a3c', rails: true, m: 8.8 }, { drive: 'gravel', m: 4.1 }, { fence: 0.9, colour: '#c99a3c', rails: true, m: 3.9 }], left: { fence: 0.9, colour: '#c99a3c', rails: true }, plants: [[-3, 1.5, 'fruit', 3.7], [13, -8, 'thuja', 6.5]] } },
  // the corner house looks north to Tallgatan
  w1409528015: { ...HOUSE, sides: { left: { wall: '#a8452f', walls: 'brick' }, right: { wall: '#a8452f', walls: 'brick' } }, stepRail: '#1f2022', type: 'low', walls: 'brick', wall: '#dddcd5', roof: '#4c4b4b', front: 12, plinth: 0.55, trim: WHITE,
    openings: {
      front: [{ at: 2.7, w: 1.7, h: 1.05, y: 1.6 }, { at: 5.8, w: 0.75, h: 0.7, y: 1.9 }, { at: 7.9, w: 1.3, h: 2, y: 0.55, kind: 'door', colour: '#6b4a30', main: true }, { at: 11.5, w: 0.75, h: 0.7, y: 1.9 }, { at: 13.7, w: 1.5, h: 1.1, y: 1.5 }, { at: 16.7, w: 1.5, h: 1.1, y: 1.5 }],
      left: [{ at: 6.4, w: 2, h: 1.35, y: 1.2 }, { at: 9.8, w: 1, h: 1.35, y: 1.2 }, { at: 1.3, w: 0.8, h: 0.4, y: 0.1 }, { at: 3.1, w: 0.8, h: 0.4, y: 0.1 }, { at: 4.9, w: 0.8, h: 0.4, y: 0.1 }],
    },
    garden: { street: [{ wall: 0.5, colour: '#a59b86', m: 10.1 }, { path: 'slabs', m: 1.6 }, { wall: 0.5, colour: '#a59b86', m: 18.3 }], left: { wall: 0.5, colour: '#a59b86' }, plants: [[1.5, 1.2, 'bush', 1.4], [10.5, 1.5, 'fruit', 2], [14, 1.5, 'fruit', 2]] } },
  w1409347795: { ...SHED, walls: 'brick', wall: '#dddcd5', roof: '#3a3b3d', roofShape: 'flat', front: 12, trim: BLACK },
  w1409627124: { ...BOARDED, stepRail: WHITE, wall: '#b9b88c', roof: '#b9553a', front: O_EAST, porch: 'balcony', plinth: 0.6, dormers: 1, dormer: 'gabled', dormerAt: { at: 4.8, w: 2.4 },
    openings: {
      front: [{ at: 2.5, w: 1.3, h: 1.2, y: 1.6, panes: 2 }, { at: 7.3, w: 1.3, h: 1.2, y: 1.6, panes: 2 }],
      right: [{ at: 2.7, w: 1.1, h: 1.3, y: 1.6, panes: 2 }, { at: 5.1, w: 0.95, h: 2, y: 0.8, kind: 'door', colour: '#d6d3c6', main: true }, { at: 2.9, w: 0.9, h: 1.1, y: 4.3, panes: 2 }, { at: 5.1, w: 0.85, h: 1.9, y: 4 }],
      left: [{ at: 3.3, w: 0.9, h: 1.2, y: 4.3 }, { at: 5.6, w: 0.9, h: 1.2, y: 4.3 }],
    },
    garden: { street: [{ open: true, m: 12.5 }, { hedge: 1.7, m: 11 }, { drive: 'gravel', m: 7 }], walk: 'slabs', plants: [[7.5, 1.5, 'fruit', 3]] } },
  w1409527510: { ...SHED, wall: '#b9b88c', roof: '#b9553a', front: O_EAST, openings: { front: [{ at: 0.8, w: 0.5, h: 0.6, y: 1.2 }, { at: 3.3, w: 2.8, h: 2.1, kind: 'garage', colour: '#e6e6e2' }] } },
  // the terraces on the west side, each home from the south; the last of the northern row is its garages and the wing at the end
  w1409241338: { ...ROW, homes: 5, roofWindows: 1, each: [
    { ...front('#7a4526', { k: 1.2 }), solar: { cols: 7 }, garden: { street: [{ wall: 0.5, colour: '#8b8377', m: 9 }, { path: 'slabs', m: 1.5 }, { wall: 0.5, colour: '#8b8377', m: 5 }, { drive: 'asphalt', m: 3 }, { open: true, m: 0.6 }], plants: [[-2, 4.5, 'fruit', 3.5], [1.5, 5, 'fruit', 3]] } },
    { ...front('#e6e0cf', { from: 4.1 }), garden: { street: [{ hedge: 1.2, m: 9 }, { drive: 'blocks', m: 4 }, { open: true, m: 0.6 }], plants: [[2, 3.5, 'bush', 2.4]] } },
    { ...front('#5e2c1e'), garden: { street: [{ fence: 0.8, boards: true, colour: '#7d7468', m: 3.8 }, { path: 'slabs', m: 1.9 }, { fence: 0.8, boards: true, colour: '#7d7468', m: 4.3 }, { drive: 'asphalt', m: 3 }, { open: true, m: 0.6 }] } },
    { ...front('#eeeae0'), garden: { street: [{ open: true, m: 4 }, { path: 'gravel', m: 1.5 }, { fence: 1, mesh: true, colour: '#6e6f6e', m: 5 }, { drive: 'blocks', m: 4 }, { open: true, m: 0.6 }] } },
    { ...front('#a5622d', { awning: '#c9b8a0' }), garden: { street: [{ fence: 0.9, boards: true, colour: BLACK, m: 2.5 }, { path: 'slabs', m: 1.5 }, { fence: 0.9, boards: true, colour: BLACK, m: 6 }, { drive: 'asphalt', m: 4 }, { drive: 'asphalt', m: 8 }] } },
  ] },
  w1409242437: { ...ROW, homes: 6, each: [
    { ...front('#6b5a4a'), garden: { street: [{ fence: 0.5, colour: WHITE, behind: 1.5, m: 7 }, { drive: 'asphalt', m: 3 }, { open: true, m: 0.6 }] } },
    { ...front('#46545a', { trim: '#46545a' }), garden: { street: [{ wall: 0.7, colour: '#77767a', m: 5.5 }, { path: 'blocks', m: 2 }, { wall: 0.7, colour: '#77767a', m: 2.5 }, { drive: 'blocks', m: 3.5 }, { open: true, m: 0.6 }] } },
    { ...front('#b9b3a6'), garden: { street: [{ hedge: 1.5, m: 4 }, { path: 'slabs', m: 1.5 }, { hedge: 1.5, m: 4.5 }, { drive: 'asphalt', m: 3 }, { open: true, m: 0.6 }] } },
    { ...front('#2c3f94'), garden: { street: [{ fence: 1.3, boards: true, colour: '#8f3b37', m: 5 }, { open: true, m: 2 }, { fence: 1.3, boards: true, colour: '#8f3b37', m: 1.5 }, { drive: 'blocks', m: 4 }, { open: true, m: 0.6 }] } },
    { wall: '#ecece8', trim: '#4a4d50',
      openings: { front: [{ at: 1.6, w: 1.4, h: 1.2, y: 0.95 }, { at: 4.2, w: 0.95, h: 2.1, kind: 'door', colour: BLACK, main: true }, { at: 5.8, w: 0.5, h: 0.5, y: 1.6 }, { at: 8, w: 1.1, h: 1.1, y: 1.05 }, { at: 10.8, w: 2.4, h: 2.1, y: 0.15, kind: 'hatch', colour: '#8f908c' }] },
      garden: { street: [{ hedge: 1.2, m: 3.5 }, { path: 'slabs', m: 2 }, { hedge: 1.2, m: 7 }] } },
    { wall: '#8f908c', walls: 'wood', boards: 'lying',
      openings: { front: [{ at: 0.9, w: 0.95, h: 2.1, kind: 'door', colour: '#2f4450', main: true }], front2: [{ at: 1.9, w: 2.4, h: 2.1, kind: 'garage', colour: '#a3a6aa' }, { at: 4.6, w: 2.4, h: 2.1, kind: 'garage', colour: '#a3a6aa' }] },
      garden: { street: [{ drive: 'asphalt', m: 5.5 }, { hedge: 1, m: 5 }, { open: true, m: 2 }], plants: [[14, 5, 'fruit', 3.8]] } },
  ] },
  // the terraces' carports, from the south (the first two of the southern row stand in tile +1_-4)
  w1409241341: { ...BOARD_WALL, wall: '#e8e8e4', trim: '#e8e8e4' },
  w1409241342: { ...BOARD_WALL, wall: '#2b2b2a', trim: '#2b2b2a' },
  w1409241343: { ...BOARD_WALL, wall: '#e8e8e4', trim: '#e8e8e4' },
  w1409242436: { ...BOARD_WALL, wall: '#e8e8e4', trim: '#e8e8e4' },
  w1409242435: { ...BOARD_WALL, wall: '#52636b', trim: '#52636b', roof: '#8a3f3a' },
  w1409242434: { ...BOARD_WALL, wall: '#e8e8e4', trim: '#e8e8e4' },
  w1409242433: { ...BOARD_WALL, wall: '#8a3a35', trim: '#8a3a35' },
  // Kungsgatan's east side from the north
  w1409178997: { ...HOUSE, glassRooms: [{ wall: 'right', deep: 2.8, sill: 1.2, colour: WHITE }], stepRail: '#1f2022', walls: 'brick', wall: '#d8d3c8', roof: '#4a4541', windows: 'split', front: WEST, plinth: 0.75, dormers: 1, dormer: 'shed', dormerAt: { at: 6.6, w: 4.4, colour: BLACK },
    openings: {
      front: [{ at: 1.9, w: 1.1, h: 1.2, y: 1.85, panes: 2 }, { at: 5.5, w: 0.5, h: 0.7, y: 2.35 }, { at: 7, w: 1, h: 2.1, y: 0.95, kind: 'door', colour: BLACK, main: true }, { at: 10.5, w: 2.8, h: 1.3, y: 1.75, panes: 4 }, { at: 1.8, w: 0.75, h: 0.5, y: 0.15 }, { at: 10.5, w: 0.75, h: 0.5, y: 0.15 }],
      right: [{ at: 4, w: 0.9, h: 1.7, y: 4.3 }],
    },
    garden: { street: [{ drive: 'gravel', m: 3 }, { fence: 0.9, colour: BLACK, iron: true, m: 9.3 }, { path: 'slabs', m: 1.3 }, { fence: 0.9, colour: BLACK, iron: true, m: 11.4 }], plants: [[14.5, 1.5, 'bush', 1.7]] } },
  w1409178999: { ...HOUSE, walls: 'brick', wall: '#a5432c', roof: '#3a3b3d', windows: 'split', front: WEST, porch: 'flat', plinth: 0.85, dormers: 1, dormer: 'gabled', dormerAt: { at: 5.4, w: 1.9, colour: '#8f2f28' },
    openings: {
      front: [{ at: 2, w: 1.3, h: 1.35, y: 1.85, panes: 2 }, { at: 4.1, w: 0.6, h: 0.75, y: 2.45 }, { at: 5.2, w: 0.9, h: 2.1, y: 1, kind: 'door', colour: '#6b4a30', main: true }, { at: 6.5, w: 0.55, h: 0.75, y: 2.45 }, { at: 8.5, w: 1.25, h: 1.35, y: 1.85, panes: 2 }, { at: 2, w: 0.9, h: 0.5, y: 0.2 }, { at: 8.5, w: 0.9, h: 0.5, y: 0.2 }],
      left: [{ at: -1.9, w: 1.4, h: 1.35, y: 1.85, panes: 2 }, { at: -5.8, w: 1, h: 1.4, y: 1.8 }, { at: 5, w: 1.4, h: 1.4, y: 4.5, panes: 2 }, { at: -1.9, w: 0.9, h: 0.5, y: 0.2 }, { at: -5.8, w: 0.9, h: 0.5, y: 0.2 }],
    },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { fence: 0.8, colour: BLACK, iron: true, m: 20.5 }], right: { hedge: 0.9 }, walk: 'slabs', plants: [[13.5, 2, 'bush', 2]] } },
  lm2688_5321: { ...SHED, wall: '#8f2f28', roof: '#3a3b3d', front: WEST, ...garage(2.2, 2.6, BLACK) },
  w1409178998: { ...BOARDED, wall: '#3f7596', roof: '#4b4743', windows: 'split', front: WEST, porch: 'hung', plinth: 0.7,
    openings: {
      front: [{ at: 1, w: 0.8, h: 1, y: 2.05 }, { at: 2.4, w: 0.95, h: 2.1, y: 0.95, kind: 'door', colour: '#4a3428', main: true }, { at: 3.8, w: 0.8, h: 1, y: 2.05 }, { at: 6.5, w: 1.6, h: 1.55, y: 1.5, panes: 2 }],
      left: [{ at: -2.6, w: 1.4, h: 1.4, y: 1.6, panes: 2 }, { at: 4.6, w: 1.4, h: 1.3, y: 4.4, panes: 2 }],
      right: [{ at: 5.7, w: 1.4, h: 1.3, y: 1.6, panes: 2 }, { at: 4.6, w: 1.4, h: 1.3, y: 4.4, panes: 2 }],
    },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { stones: 0.6, m: 15.5 }, { open: true, m: 5 }], left: { hedge: 0.9 }, right: { hedge: 1 }, walk: 'slabs', plants: [[4.5, 0.6, 'bush', 0.6]] } },
  w1409178995: { ...HOUSE, walls: 'brick', wall: '#dad8cf', trim: '#4a6a94', roof: '#5e5046', windows: 'split', front: WEST, porch: 'steps', plinth: 0.5, chimneys: 0,
    openings: {
      front: [{ at: 1.7, w: 1.4, h: 1.35, y: 1.4, panes: 2 }, { at: 5, w: 1.4, h: 1.35, y: 1.4, panes: 2 }, { at: 1.7, w: 0.8, h: 0.35, y: 0.1 }, { at: 5, w: 0.8, h: 0.35, y: 0.1 }],
      left: [{ at: -3.6, w: 1.2, h: 1.3, y: 4.2, panes: 2 }],
      right2: [{ at: 1.4, w: 0.95, h: 2, y: 0.5, kind: 'door', colour: '#4a3428', main: true }],
    },
    garden: { street: [{ drive: 'slabs', m: 4 }, { hedge: 1.75, m: 12.7 }, { path: 'slabs', m: 1.5 }, { hedge: 1.75, m: 5.3 }], plants: [[1, 2.5, 'leafy', 4], [9.5, 1, 'bush', 1.8]] } },
  w1409179000: { ...SHED, walls: 'render', wall: '#d8d5cb', trim: '#4a6a94', roof: '#77716a', front: WEST, ...garage(1.9, 2.6, '#2f4a78', 'garage') },
  w1409183104: { ...SHED, walls: 'brick', wall: '#a0522f', roof: '#3a3b3d', front: WEST, openings: { front: [{ at: -2.2, w: 2.6, h: 2.1, kind: 'open' }, { at: 1.8, w: 0.95, h: 2, kind: 'door', colour: '#5a3a22' }] } },
  // Tallgatan by Dalgatan's crossing
  w1409228010: { ...BOARDED, stepRail: WHITE, wall: '#c9ced3', roof: '#3e3d3a', windows: 'cross', front: 12, porch: 'hung', plinth: 0.8, chimneys: 1, roofHeight: 4,
    openings: {
      front: [{ at: 2.3, w: 2.5, h: 1.35, y: 1.9, panes: 3, out: 1.1, from: 0, roof: '#a9aba8' }, { at: 5.8, w: 0.55, h: 0.7, y: 2.3 }, { at: 6.8, w: 0.9, h: 2.05, y: 0.95, kind: 'door', colour: '#e9e8e3', main: true }, { at: 7.9, w: 0.55, h: 0.7, y: 2.3 }, { at: 12.5, w: 2.8, h: 1.8, y: 1.1, panes: 4 }],
      left: [{ at: -2, w: 1.2, h: 1.3, y: 1.8, panes: 2 }, { at: 4, w: 1.1, h: 1.2, y: 4.4, panes: 2 }, { at: 3, w: 0.8, h: 0.45, y: 0.2 }],
      right: [{ at: 4, w: 1.4, h: 1.5, y: 1.4, panes: 2 }, { at: 3, w: 0.6, h: 0.9, y: 4.4 }, { at: 5.2, w: 0.6, h: 0.9, y: 4.4 }],
    },
    garden: { street: [{ fence: 0.9, colour: WHITE, iron: true, m: 10.1 }, { path: 'blocks', m: 1.3, gate: { h: 0.9, colour: WHITE, iron: true } }, { fence: 0.9, colour: WHITE, iron: true, m: 3.1 }, { drive: 'asphalt', m: 4.3 }, { fence: 0.9, colour: WHITE, iron: true, m: 16.2 }], left: { fence: 0.9, colour: WHITE, iron: true }, plants: [[21, 4, 'birch', 16]] } },
  w1409340099: { ...BOARDED, wall: '#a02c25', roof: '#3b3a38', windows: 'split', ridge: 14, front: 284, porch: 'hung', plinth: 0.9, eaves: 4, roofHeight: 4, roofWindows: 1,
    openings: {
      front: [{ at: 3.8, w: 0.7, h: 1, y: 2.2 }, { at: 5, w: 0.95, h: 2.1, y: 1, kind: 'door', colour: '#e9e8e3', main: true }, { at: 7.6, w: 1.2, h: 1.4, y: 1.9, panes: 2 }],
      left: [{ at: -2, w: 1.6, h: 1.55, y: 1.9, panes: 2 }, { at: -6.3, w: 1.6, h: 1.55, y: 1.9, panes: 2 }, { at: -4.6, w: 1.6, h: 1.3, y: 4.5, panes: 2 }, { at: -2, w: 1, h: 0.5, y: 0.2 }, { at: -6.3, w: 1, h: 0.5, y: 0.2 }],
    },
    garden: { street: [{ hedge: 1.15, m: 14 }, { drive: 'gravel', m: 4 }], left: { hedge: 1.15 }, walk: 'gravel', plants: [[-3, -8, 'bush', 2.6]] } },
  lm3094_7011: { ...SHED, wall: '#a02c25', roof: '#3b3a38', front: 284, ...garage(-2.8, 2.5, '#e9e8e3') },
  w1409340097: { ...HOUSE, walls: 'render', wall: '#e3c2b4', roof: '#35353a', front: 193, plinth: 0.4, solar: { cols: 6, side: 'right' },
    openings: {
      front: [{ at: 4.9, w: 1, h: 1.1, y: 1.3 }, { at: 5.9, w: 0.8, h: 2, y: 0.4, kind: 'door', colour: '#e9e8e3', panes: 1, main: true }, { at: 8.8, w: 1.2, h: 2, y: 0.45, panes: 2 }, { at: 10.2, w: 1.2, h: 2, y: 0.45, panes: 2 }, { at: 11.6, w: 1.2, h: 2, y: 0.45, panes: 2 }, { at: 13, w: 1.2, h: 2, y: 0.45, panes: 2 }],
      left: [{ at: -1.8, w: 1.1, h: 1.2, y: 1.3, awning: '#7d2a2e' }],
    },
    garden: { street: [{ wall: 0.5, colour: '#8f8d88', m: 8 }, { wall: 0.7, colour: '#8f8d88', m: 10 }, { path: 'slabs', m: 2 }, { wall: 0.8, colour: '#8f8d88', m: 17.5 }], left: { fence: 0.8, rails: true, colour: BLACK }, plants: [[-3.5, 1, 'fruit', 4]] } },
  // Östergatan, between w1409347763 and w1409347764
  lm3911_5959: { ...HOUSE, walls: 'brick', wall: '#dcd8cb', gable: '#1f3a30', roof: '#2b2c2d', windows: 'split', front: O_EAST, plinth: 0.65, ridge: ALONG, eaves: 3.9, roofHeight: 4.2, solar: { cols: 8, rows: 2 },
    openings: {
      front: [{ at: 2.4, w: 2.3, h: 1.5, y: 1.85, panes: 3 }, { at: 7.2, w: 1.45, h: 1.5, y: 1.85, panes: 2 }, { at: 2.5, w: 1.5, h: 0.4, y: 0.15 }, { at: 7.2, w: 1.5, h: 0.4, y: 0.15 }],
      front2: [{ at: 1.9, w: 2.5, h: 2, kind: 'garage', colour: BLACK }, { at: 1.9, w: 3, h: 1.1, y: 2.5, panes: 3 }],
      right: [{ at: 2, w: 1, h: 1.6, y: 1.7 }, { at: 5.6, w: 1.5, h: 2.2, y: 0.95, kind: 'open', deep: 1.2, back: [{ at: 0.75, w: 0.95, h: 2.05, kind: 'door', colour: '#6b4a30', main: true }] }, { at: 7.6, w: 0.6, h: 0.8, y: 2.3 }, { at: 5, w: 1.3, h: 1.3, y: 4.5, panes: 2 }],
    },
    garden: { street: [{ fence: 0.9, colour: BLACK, iron: true, pillars: '#a3a19a', m: 5.6 }, { drive: 'asphalt', m: 3.7 }, { fence: 0.9, colour: BLACK, iron: true, pillars: '#a3a19a', m: 10.7 }, { drive: 'asphalt', m: 5 }, { fence: 0.9, colour: BLACK, iron: true, pillars: '#a3a19a', m: 2 }], walk: 'slabs', plants: [[-0.3, 1.5, 'spruce', 3], [-6, 2, 'bush', 1.6]] } },
};

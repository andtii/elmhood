// How the houses on Radhusvägen's south end and on Dalgatan look, as seen in Street View (refs.md says when, what is seen and what is
// guessed). Walls' heights, roofs' pitches and ridges are the laser's where it could measure; the terrace is given its. A
// garden's stretches run from the left as seen from the street; their lengths are by eye.
import type { HomeLook, HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#efeeea', BLACK = '#23282a';
/** The villas look west to the street, the terrace east. */
const WEST = 283, EAST = 103;
/** One storey under a low roof, the long side to the street; nothing it doesn't say. */
const VILLA = { type: 'low', walls: 'render', trim: WHITE, windows: 'plain', front: WEST, dormers: 0, bay: false, chimneys: 1, gable: false, garage: false, porch: 'steps', plinth: 0.3 } as const satisfies Partial<TileLook>;

/**
 * A piece of the terrace. The map's outline is cut where its back steps, 5 m north of the walls between the five homes: so each
 * piece has the last two windows of the home to the south first, then the next home's window, door and narrow window.
 */
const piece = (door: string, garden: HomeLook['garden'], more?: Partial<HomeLook>): HomeLook => ({
  ...more, garden, openings: { front: [{ at: 1.1, w: 1.2, h: 1.2, y: 1.2 }, { at: 2.7, w: 0.8, h: 0.6, y: 1.8 }, { at: 7.1, w: 1.35, h: 1.2, y: 1.2 }, { at: 9.6, w: 1, h: 2.2, kind: 'door', colour: door, main: true }, { at: 10.9, w: 0.5, h: 1.2, y: 1.2 }] },
});

/** A roof on posts, open to the street. */
const CARPORT = { plain: 'carport', walls: 'wood', roof: '#3a3b3d' } as const satisfies Partial<TileLook>;
/** The terraces': before the right end of each home, its long wall of boards to the neighbour. */
const BOARD_WALL = { ...CARPORT, front: EAST, carportWalls: ['right'] } as const satisfies Partial<TileLook>;

/** A garage or a shed, to the street. */
const SHED = { plain: true, trim: WHITE, front: WEST } as const satisfies Partial<TileLook>;

/** The southern terrace: one storey over a cellar, boarded, an almost flat roof with a black edge, a light chimney, a cellar garage at the right end. */
const LOW = { ...VILLA, front: 106, walls: 'wood', boards: 'lying', wall: '#ebeae5', roof: '#3a3b3d', roofShape: 'flat', porch: 'hung', plinth: 0.9, sides: { left: { wall: '#e8e6df', walls: 'brick' }, right: { wall: '#e8e6df', walls: 'brick' } } } as const satisfies Partial<TileLook>;
type Openings = NonNullable<NonNullable<TileLook['openings']>['front']>;
/** Its front as most have it: a wide window, the door, a window, the garage under it (`gate`, its colour). */
const low = (door: string, gate?: string, awning?: string): Openings => [
  { at: 2.2, w: 2.5, h: 1, y: 1.8, panes: 2, awning }, { at: 5.1, w: 1, h: 2, kind: 'door', colour: door, main: true }, { at: 7, w: 1.9, h: 1, y: 1.8, panes: 2, awning },
  { at: 1, w: 0.5, h: 0.35, y: 0.3 }, { at: 3.4, w: 0.5, h: 0.35, y: 0.3 }, ...(gate ? [{ at: 7.5, w: 2.8, h: 1.9, y: -0.4, kind: 'garage', colour: gate } as const] : []),
];

/** Dalgatan's houses: rooms in the roof over a cellar. The west side has its gables to the street, the east side its long sides. */
const HOUSE = { type: 'attic', trim: WHITE, windows: 'plain', dormers: 0, bay: false, chimneys: 1, gable: false, garage: false, porch: 'steps', roofShape: 'gabled' } as const satisfies Partial<TileLook>;
/** Their garages, at the end of the drives. */
const GARAGE = { plain: true, walls: 'wood', boards: 'standing', trim: WHITE } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  // the east side from the north
  w1409339859: { ...VILLA, type: 'attic', wall: '#dcdbd8', walls: 'wood', boards: 'lying', roof: '#57534f', roofShape: 'hipped', plinth: 0.9, chimneys: 0, ridge: 13, dormers: 1, dormer: 'shed', dormerAt: { at: 6.2, w: 6 },
    openings: { front: [{ at: 2.5, w: 1.4, h: 1.2, y: 1.8, awning: '#3f4246' }, { at: 5.5, w: 1.3, h: 2.1, kind: 'door', colour: '#b57a45', main: true }, { at: 8.7, w: 0.45, h: 1.5, y: 1.4 }, { at: 10.6, w: 1.2, h: 1.1, y: 1.8, awning: '#3f4246' }, { at: 10.5, w: 1.2, h: 0.5, y: 0.2 }] },
    garden: { street: [{ fence: 0.9, boards: true, colour: '#c4c5c2', m: 9 }, { drive: 'blocks', m: 3 }, { fence: 0.9, boards: true, colour: '#c4c5c2', m: 7 }], left: { hedge: 2 }, plants: [[0.5, 5.5, 'fruit', 3.5], [-3, 5.5, 'fruit', 3], [11, 6, 'bush', 1.2]] } },
  w1409242429: { ...VILLA, stepRail: '#1f2022', type: 'attic', wall: '#e8e6dc', walls: 'brick', roof: '#2f3034', plinth: 1.1, sides: { left: { wall: '#8f4634' }, right: { wall: '#8f4634' } }, roofWindows: 3, balconies: [{ wall: 'right', w: 2.5, deep: 1.1, colour: '#7d8a82', bars: true }],
    openings: { front: [{ at: 1.5, w: 1, h: 1.1, y: 2.3 }, { at: 3.2, w: 0.5, h: 1.1, y: 2.3 }, { at: 5.2, w: 1.3, h: 2.1, kind: 'door', colour: '#7a5132', main: true }, { at: 8.9, w: 1.05, h: 1.3, y: 1.9 }, { at: 1.5, w: 0.8, h: 0.45, y: 0.3 }, { at: 8.9, w: 0.8, h: 0.45, y: 0.3 }] },
    garden: { street: [{ fence: 1.1, rails: true, colour: '#6b594c', m: 8 }, { path: 'gravel', m: 1.5 }, { fence: 1.1, rails: true, colour: '#6b594c', m: 7 }, { drive: 'gravel', m: 3.3 }], left: { hedge: 1.5 }, plants: [[13.5, 4, 'leafy', 6]] } },
  w1409242426: { ...VILLA, plain: 'carport', wall: '#8d8f90', roof: '#5a5c5e' },
  w1409339855: { ...VILLA, wall: '#d6d5d6', roof: '#454a55', porch: 'gabled', plinth: 0.25, chimneys: 0,
    openings: { front: [{ at: 3, w: 1.2, h: 1.15, y: 1.2 }, { at: 5.2, w: 1.2, h: 1.15, y: 1.2 }, { at: 7.2, w: 1.1, h: 2.1, kind: 'door', colour: '#77797c', main: true }, { at: 9.3, w: 1.2, h: 0.4, y: 1.95 }, { at: 12, w: 1.25, h: 1.15, y: 1.2 }] },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { shrubs: 1.3, m: 5.5 }, { path: 'slabs', m: 1.6 }, { shrubs: 1.3, m: 8 }], right: { fence: 1.2, colour: '#85878a' }, plants: [[1.5, 0.7, 'bush', 0.9], [10.5, 0.7, 'bush', 0.9], [13, 0.7, 'bush', 0.9]] } },
  w1409242431: { ...VILLA, stepRail: '#1f2022', wall: '#5c5d5f', roof: '#b5603f', plinth: 1.1, sides: { left: { wall: '#8e3f2c', walls: 'brick' }, right: { wall: '#8e3f2c', walls: 'brick' } }, porch: 'hung',
    openings: { front: [{ at: 2, w: 1.5, h: 1.4, y: 1.9, awning: '#8a2c28' }, { at: 4.8, w: 0.6, h: 0.95, y: 2.3 }, { at: 5.9, w: 0.6, h: 0.95, y: 2.3 }, { at: 7, w: 0.6, h: 0.95, y: 2.3 }, { at: 8.7, w: 1.05, h: 2.1, kind: 'door', colour: '#a8322f', main: true }, { at: 10.5, w: 1.4, h: 1.4, y: 1.9, awning: '#8a2c28' }, { at: 13, w: 0.9, h: 1.4, y: 1.9, awning: '#8a2c28' }, { at: 10.4, w: 0.85, h: 0.6, y: 0.15 }] },
    garden: { street: [{ drive: 'gravel', m: 3 }, { fence: 1, boards: true, colour: '#aeb6bf', m: 19 }], plants: [[-3.5, 5.5, 'fruit', 4.5], [17.5, 3, 'leafy', 4]] } },
  w1409242432: { ...VILLA, stepRail: '#c9cac8', wall: '#ebebe8', roof: '#3b3a3c', plinth: 0.55, chimneys: 0,
    openings: { front: [{ at: [1, 3, 5.55, 7.45], w: 0.55, h: 1.2, y: 1.5, kind: 'hatch', colour: '#1f2423' }, { at: 13.2, w: 3.8, y: 0.45, h: 0.65, kind: 'hatch', walls: 'wood', boards: 'standing', colour: '#1f2423' }, { at: 2, w: 1.35, h: 1.2, y: 1.5 }, { at: 6.5, w: 1.25, h: 1.2, y: 1.5 }, { at: 8.9, w: 1.5, h: 2.1, kind: 'door', colour: '#20282a', main: true }, { at: 13.2, w: 3.6, h: 1.5, y: 1.1, panes: 4 }] },
    garden: { street: [{ drive: 'slabs', m: 3 }, { open: true, m: 0.8 }, { fence: 0.9, colour: '#1d1f20', m: 13.7 }, { open: true, m: 5.5 }], walk: 'slabs', plants: [[1, 1, 'bush', 1.2], [2.7, 1, 'bush', 1.2], [4.4, 1, 'bush', 1.2], [6.1, 1, 'bush', 1.2], [7.6, 1, 'bush', 1.2], [11, 1.2, 'bush', 1.5]] } },
  // south of the lane the street turns: these look north-west
  w1409339860: { ...VILLA, front: 309, wall: '#b85a38', walls: 'brick', trim: BLACK, windows: 'split', roof: '#4a4d50', roofShape: 'flat', plinth: 0.2, chimneys: 2,
    openings: { front: [{ at: 3, w: 2.7, h: 1.15, y: 1.1, panes: 2 }], front2: [{ at: 0.9, w: 0.9, h: 2.05, kind: 'door', colour: '#222426', main: true }, { at: 2.6, w: 0.5, h: 1.2, y: 1.1, bars: 'plain' }, { at: 4.8, w: 1.25, h: 1.25, y: 1.1 }, { at: 7.6, w: 1.25, h: 1.25, y: 1.1 }] },
    garden: { street: [{ drive: 'asphalt', m: 7.5 }, { hedge: 2.4, m: 16 }], right: { hedge: 2.4 } } },
  w1409339851: { ...VILLA, stepRail: '#1f2022', type: 'attic', front: 311, wall: '#cfccc6', walls: 'brick', trim: '#55585c', windows: 'split', roof: '#333436', plinth: 0.75, roofWindows: 3,
    openings: { front: [{ at: 3.4, w: 1.4, h: 1.15, y: 1.5 }, { at: 5.6, w: 0.6, h: 0.6, y: 2.05, bars: 'plain' }, { at: 7.7, w: 1, h: 2.1, kind: 'door', colour: '#3c3e41', main: true }, { at: 11.8, w: 2.5, h: 1.5, y: 1.2, panes: 3 }, { at: 3.3, w: 0.7, h: 0.4, y: 0.2 }],
      left: [{ at: 2.6, w: 1, h: 1.2, y: 1.5 }, { at: 6.7, w: 1, h: 1.2, y: 1.5 }] },
    garden: { street: [{ fence: 1.3, colour: BLACK, iron: true, m: 13 }, { path: 'slabs', m: 1.5 }, { fence: 1.3, colour: BLACK, iron: true, m: 12 }], left: { fence: 1.3, colour: BLACK, iron: true }, right: { fence: 1.3, colour: BLACK, iron: true }, plants: [[4.5, 0.8, 'thuja', 2], [13.3, 2, 'bush', 1.7], [-4, 2, 'bush', 1.5], [-6, 5, 'leafy', 2.5], [-6, 7, 'bush', 2]] } },
  w1409339857: { ...VILLA, glassRooms: [{ wall: 'right', deep: 3, sill: 1.2, colour: '#8fa898' }], stepRail: '#1f2022', type: 'attic', front: 307, wall: '#cdb27a', walls: 'brick', windows: 'split', roof: '#3a3536', plinth: 1,
    openings: { front: [{ at: 2.8, w: 1.2, h: 1.2, y: 1.5 }, { at: 4.8, w: 0.6, h: 0.6, y: 2.05, bars: 'plain' }, { at: 6.8, w: 0.95, h: 2, kind: 'door', colour: '#3f5f4c', main: true }, { at: 10.5, w: 2.7, h: 1.7, y: 1.35, panes: 3 }, { at: 2.8, w: 0.6, h: 0.4, y: 0.25 }, { at: 12, w: 1, h: 0.5, y: 0.2 }],
      left: [{ at: 2.6, w: 1, h: 1.2, y: 1.5 }, { at: 6.8, w: 1, h: 1.2, y: 1.5 }] },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { hedge: 1.1, m: 13 }, { open: true, m: 1.3 }, { hedge: 1.1, m: 4 }], walk: 'slabs', right: { hedge: 1.7 }, plants: [[5, 7.5, 'fruit', 2.8], [-0.5, 1.5, 'bush', 1.3]] } },
  w1409339850: { ...VILLA, glassRooms: [{ wall: 'right', deep: 3, colour: WHITE, roof: '#2f3032' }], type: 'attic', front: 309, wall: '#a9482f', walls: 'brick', windows: 'split', roof: '#2f3032', gable: '#2b2d2f', plinth: 0.8, chimneys: 0,
    openings: { front: [{ at: 2.5, w: 1.3, h: 1.2, y: 1.6 }, { at: 4.5, w: 0.9, h: 0.4, y: 2.3 }, { at: 6.2, w: 1.3, h: 2.1, kind: 'door', colour: '#e8e8e6', main: true }, { at: 9, w: 1.4, h: 1.2, y: 1.6 }, { at: 2.8, w: 0.7, h: 0.4, y: 0.2 }, { at: 9, w: 0.7, h: 0.4, y: 0.2 }] },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { wall: 0.5, colour: '#8f887c', behind: 2, m: 18 }], plants: [[2.7, 4, 'fruit', 4]] } },
  w1409339861: { ...VILLA, chimneys: [{ colour: 'metal' }], front: 311, wall: '#a5532f', walls: 'brick', roof: '#3b4048', plinth: 0.65,
    openings: { front: [{ at: 10.65, w: 6.4, y: 0.65, h: 2.3, kind: 'hatch', walls: 'render', colour: '#dedddb' }, { at: 2, w: 1.5, h: 1.3, y: 1.5 }, { at: 4.6, w: 1.3, h: 2.1, kind: 'door', colour: '#ececea', main: true }, { at: 6.4, w: 0.6, h: 0.6, y: 2.05 }, { at: 10.4, w: 2.6, h: 1.4, y: 1.2, panes: 3 }, { at: 12.7, w: 0.9, h: 2.1, y: 0.65, kind: 'door', colour: '#dedddb' }],
      left: [{ at: -1.6, w: 0.8, h: 0.8, y: 1.9 }] },
    garden: { street: [{ drive: 'asphalt', m: 5 }, { wall: 0.7, colour: '#8b8478', behind: 2, m: 22 }] } },
  // the terrace on the west side from the south
  w1409241344: { ...VILLA, type: 'attic', walls: 'brick', front: EAST, homes: 6, wall: '#b5633f', roof: '#a63a2c', roofShape: 'gabled', eaves: 2.9, roofHeight: 3.6, plinth: 0.15, roofWindows: 2, each: [
    { openings: { front: [{ at: 2.4, w: 4, h: 2.2, kind: 'open', deep: 5 }, { at: 6.9, w: 1.35, h: 1.2, y: 1.2 }, { at: 9.3, w: 1, h: 2.2, kind: 'door', colour: '#a5622d', main: true }, { at: 10.7, w: 0.5, h: 1.2, y: 1.2 }] },
      garden: { street: [{ fence: 0.9, colour: '#3b3a35', m: 6.5 }, { drive: 'blocks', m: 4 }, { fence: 0.9, colour: '#3b3a35', m: 1.5 }], plants: [[1.5, 3, 'bush', 2], [11.5, 3, 'bush', 2.5]] } },
    // (each piece's street: first what lies before the right end of the home to the south, its carport and drive, then the next home's from its wall on)
    piece('#5a4334', { street: [{ fence: 0.9, colour: '#3b3a35', m: 5 }, { hedge: 2, m: 6 }, { path: 'slabs', m: 1.5 }] }),
    piece('#a51f2b', { street: [{ hedge: 2, m: 0.7 }, { drive: 'slabs', m: 3.6 }, { open: true, m: 0.6 }, { fence: 1.3, boards: true, colour: '#85817a', m: 4 }, { drive: 'slabs', m: 3.4 }], plants: [[5.9, 4, 'spruce', 10]] }, { roofWindows: 3 }),
    piece('#a5622d', { street: [{ drive: 'slabs', m: 4.6 }, { open: true, m: 0.4 }, { wall: 0.6, colour: '#857a70', m: 5 }, { path: 'slabs', m: 2.4 }], plants: [[6.9, 4, 'thuja', 3]] }, { solar: { cols: 4, rows: 2, at: 2.6 } }),
    piece(BLACK, { street: [{ open: true, m: 1.5 }, { drive: 'slabs', m: 3 }, { open: true, m: 0.6 }, { hedge: 2.3, m: 6.6 }, { path: 'slabs', m: 1.2 }] }),
    { openings: { front: [{ at: 1.1, w: 1.2, h: 1.2, y: 1.2 }, { at: 2.7, w: 0.8, h: 0.6, y: 1.8 }], front2: [{ at: 2, w: 1.2, h: 1.2, y: 1.1 }, { at: 4.6, w: 0.95, h: 2.1, kind: 'door', colour: WHITE, main: true }] },
      garden: { street: [{ hedge: 2.3, m: 1.2 }, { drive: 'asphalt', m: 3.5 }, { open: true, m: 21 }] } },
  ] },
  // the southern terrace, each home a house of its own on the map, from the south
  w1409347784: { ...LOW, wall: '#dfddd5', boards: 'standing', plinth: 0.8,
    openings: { front: [{ at: 0.9, w: 1, h: 2, kind: 'door', colour: '#7d828a' }, { at: 2.9, w: 2.5, h: 2.1, kind: 'garage', colour: '#85898d' }, { at: 5.2, w: 0.8, h: 1, y: 1.7 }, { at: 7.2, w: 0.8, h: 1, y: 1.7 }, { at: 9.2, w: 0.95, h: 2, kind: 'door', colour: '#7d828a', main: true }, { at: 11.2, w: 2, h: 1, y: 1.7, panes: 2 }] },
    garden: { street: [{ hedge: 1.2, m: 6 }, { drive: 'blocks', m: 5 }, { hedge: 1.2, m: 4 }], left: { hedge: 1.2 }, plants: [[11, 5.5, 'leafy', 2.5]] } },
  w1409347783: { ...LOW, wall: '#dcd8ce', boards: 'standing', windows: 'cross',
    openings: { front: [{ at: 1.4, w: 1.1, h: 1, y: 1.8 }, { at: 3.3, w: 1.1, h: 1, y: 1.8 }, { at: 5.3, w: 1, h: 2, kind: 'door', colour: '#4a2a1e', main: true }, { at: 6.7, w: 0.75, h: 1, y: 1.8 }, { at: 7.9, w: 0.75, h: 1, y: 1.8 }, { at: 7.5, w: 2.8, h: 1.9, y: -0.4, kind: 'garage', colour: '#8d9aa6' }] },
    garden: { street: [{ hedge: 1.2, m: 5.5 }, { drive: 'asphalt', m: 4 }, { open: true, m: 0.6 }], plants: [[2, 6, 'birch', 10], [4.8, 5, 'bush', 1.5]] } },
  w1409347782: { ...LOW, stepRail: WHITE, wall: '#e6e4dd', boards: 'standing', openings: { front: low('#e8e8e4', '#8c979f') },
    garden: { street: [{ hedge: 1.2, m: 5.5 }, { drive: 'asphalt', m: 3.8 }, { open: true, m: 0.6 }] } },
  w1409347781: { ...LOW, openings: { front: low('#3a2622', '#7f8b96') },
    garden: { street: [{ hedge: 1.05, m: 5 }, { drive: 'asphalt', m: 4 }, { open: true, m: 0.6 }], plants: [[2, 2, 'bush', 1.3]] } },
  w1409347780: { ...LOW, stepRail: '#1f2022',
    openings: { front2: [{ at: 1.9, w: 2.3, h: 1, y: 1.8, panes: 2 }, { at: 4.7, w: 0.95, h: 2, kind: 'door', colour: BLACK, main: true }, { at: 1, w: 0.5, h: 0.4, y: 0.3 }, { at: 3.1, w: 0.5, h: 0.4, y: 0.3 }], front: [{ at: 1.7, w: 2.6, h: 2, kind: 'gate', colour: BLACK }] },
    garden: { street: [{ hedge: 1.3, m: 6 }, { drive: 'asphalt', m: 3.6 }, { open: true, m: 0.6 }], plants: [[3.5, 3, 'thuja', 6]] } },
  w1409347779: { ...LOW, stepRail: '#8d9091', openings: { front: low('#8a8c8e', '#8d8f90', '#c4562f') },
    garden: { street: [{ hedge: 2.4, m: 5.5 }, { drive: 'asphalt', m: 3.7 }, { open: true, m: 0.6 }], plants: [[0.5, 3, 'bush', 2]] } },
  w1409347785: { ...LOW, wall: '#e8e6df', boards: 'standing', windows: 'cross',
    openings: { front: [{ at: 1.5, w: 1.3, h: 1, y: 1.8, awning: '#c9a49a' }, { at: 2.95, w: 1.3, h: 1, y: 1.8, awning: '#c9a49a' }, { at: 5.1, w: 1, h: 2, kind: 'door', colour: '#9a4f24', main: true }, { at: 6.5, w: 0.9, h: 1, y: 1.8 }, { at: 7.6, w: 0.9, h: 1, y: 1.8 }] },
    garden: { street: [{ fence: 0.9, rails: true, colour: '#8a8468', m: 4 }, { path: 'slabs', m: 1.2 }, { fence: 0.9, rails: true, colour: '#8a8468', m: 3.3 }], plants: [[3.7, 5.5, 'leafy', 5], [12, 7, 'leafy', 3.5]] } },
  w1409347778: { ...LOW, wall: '#e9e7e2',
    openings: { front2: [{ at: 1.4, w: 1.1, h: 1, y: 1.8 }, { at: 3.2, w: 1.1, h: 1, y: 1.8 }, { at: 5.1, w: 0.95, h: 2, kind: 'door', colour: BLACK, main: true }], front: [{ at: 1.5, w: 2.6, h: 2.1, kind: 'gate', colour: BLACK }] },
    garden: { street: [{ hedge: 1.5, m: 7 }, { drive: 'asphalt', m: 3 }, { open: true, m: 0.6 }], plants: [[0.5, 6, 'leafy', 4.5]] } },
  w1409347777: { ...LOW, plain: true, wall: '#2b2b2a', trim: BLACK, boards: 'standing', garage: BLACK },
  // the villas' garages and sheds from the north
  w1409242428: { ...SHED, wall: '#e9e8e4', roof: '#3a3b3d', openings: { front: [{ at: 2.1, w: 3, h: 2, kind: 'garage', colour: '#a3a6aa' }, { at: 4.6, w: 0.85, h: 2, kind: 'door', colour: '#4d6b58', main: true }] } },
  w1409242427: { ...SHED, wall: '#e8e6dc', roof: '#2f3034', openings: { front: [{ at: 1.5, w: 2, h: 2, kind: 'gate', colour: BLACK }, { at: 3.2, w: 0.8, h: 2, kind: 'door', colour: '#7a5132', main: true }] } },
  w1409242423: { ...SHED, wall: '#ebebe8', walls: 'render', roof: '#3b3a3c', roofShape: 'flat', garage: '#2c2f31' },
  w1409347788: { ...SHED, front: 311, wall: '#d8d5cd', walls: 'wood', roof: '#333436', garage: '#cfd4d6' },
  w1409347789: { ...SHED, front: 307, wall: '#6f8a78', walls: 'wood', boards: 'standing', roof: '#b9bcbd', openings: { front: [{ at: 1.8, w: 2.4, h: 2, kind: 'garage', colour: WHITE }, { at: 4.1, w: 0.9, h: 2, kind: 'door', colour: WHITE, main: true }] } },
  w1409347790: { ...SHED, front: 309, wall: '#eceae5', walls: 'wood', boards: 'standing', roof: '#2f3032', openings: { front: [{ at: 2, w: 2.5, h: 2, kind: 'garage', colour: WHITE }, { at: 4.7, w: 0.9, h: 2, kind: 'door', colour: WHITE, main: true }] } },
  // the terraces' carports from the south; the last two are the next terrace's, in tile +1_-3
  w1409241347: { ...BOARD_WALL, wall: '#8d8f90', trim: '#8d8f90' },
  w1409241346: { ...BOARD_WALL, wall: '#c9cac8', trim: '#c9cac8', roof: '#8a3f3a' },
  lm3959_8292: { ...BOARD_WALL, wall: '#c9cac8', trim: '#c9cac8', roof: '#8a3f3a' },
  w1409241345: { ...BOARD_WALL, wall: '#e8e8e4', trim: '#e8e8e4' },
  w1409241339: { ...BOARD_WALL, wall: '#2b2b2a', trim: '#2b2b2a' },
  w1409241340: { ...BOARD_WALL, wall: '#34463f', trim: '#34463f' },
  // Dalgatan, the east side from the north
  w1409229448: { ...HOUSE, stepRail: '#1f2022', walls: 'render', wall: '#e0d0a2', roof: '#3f3d3c', front: 282, porch: 'hung', plinth: 0.9, eaves: 4, roofWindows: 1,
    openings: {
      front: [{ at: 2.3, w: 2.1, h: 1.4, y: 2.2 }, { at: 5.4, w: 1, h: 2.2, y: 1, kind: 'door', colour: '#e9e8e3', main: true }, { at: 8.5, w: 2.1, h: 1.4, y: 2.2 }, { at: 2.3, w: 1, h: 0.5, y: 0.3 }, { at: 8.5, w: 1, h: 0.5, y: 0.3 }],
      left: [{ at: 2.5, w: 1.7, h: 2, kind: 'gate', colour: '#e9e8e3' }, { at: 6.5, w: 0.8, h: 1.4, y: 2.2 }, { at: 6.5, w: 0.8, h: 0.5, y: 0.3 }, { at: 4.8, w: 1.3, h: 1.3, y: 4.3, panes: 2 }],
    },
    garden: { street: [{ drive: 'gravel', m: 4 }, { wall: 0.3, colour: '#7d7f74', m: 6.2 }, { path: 'slabs', m: 1.3 }, { wall: 0.3, colour: '#7d7f74', m: 11.5 }], right: { fence: 0.8, colour: BLACK }, screens: [{ fence: 3, colour: '#8a7a66', from: [11.3, 0.2], to: [15.3, 0.2] }], plants: [[16, 3, 'leafy', 6]] } },
  w1409239440: { ...GARAGE, wall: '#d8b45c', roof: '#3a3b3d', roofShape: 'flat', front: 282, openings: { front: [{ at: 1.8, w: 2.4, h: 2, kind: 'garage', colour: '#e6e6e2' }, { at: 4.2, w: 0.85, h: 2, kind: 'door', colour: '#e6e6e2' }] } },
  w1409229447: { ...HOUSE, stepRail: '#1f2022', walls: 'brick', wall: '#a34a2f', trim: BLACK, roof: '#46464a', front: 288, porch: 'hung', plinth: 0.5, balconies: [{ wall: 'right', w: 2.4, colour: BLACK, bars: true }],
    openings: {
      front: [{ at: 2.7, w: 1, h: 2.1, y: 0.8, kind: 'door', colour: '#a0683a', main: true }, { at: 6, w: 1.45, h: 1.4, y: 1.7, panes: 2 }, { at: 6, w: 0.8, h: 0.45, y: 0.02 }],
      left: [{ at: 1.8, w: 1, h: 1.2, y: 1.7 }, { at: 4.5, w: 0.9, h: 2, kind: 'door', colour: BLACK }, { at: 6.3, w: 0.6, h: 1.2, y: 1.7 }, { at: 2.9, w: 1, h: 1.3, y: 4.2 }, { at: 5, w: 1, h: 1.3, y: 4.2 }],
    },
    garden: { street: [{ drive: 'gravel', m: 4.5 }, { hedge: 1.2, m: 4.1 }, { path: 'slabs', m: 1.6 }, { hedge: 1.2, m: 9.8 }], plants: [[11.5, 2, 'leafy', 3], [9.3, 1.8, 'fruit', 2.5], [1.3, 0.9, 'bush', 0.8], [4.3, 0.9, 'bush', 0.8]] } },
  w1409239441: { ...GARAGE, wall: BLACK, trim: BLACK, roof: '#2b2c30', front: 288, openings: { front: [{ at: 2.9, w: 2.5, h: 2, kind: 'gate', colour: BLACK }] } },
  w1409229449: { ...HOUSE, stepRail: '#8d9091', walls: 'brick', wall: '#cbc8c0', gable: '#6c7074', roof: '#54402f', front: 294, porch: 'hung', plinth: 0.8, eaves: 3.8,
    openings: {
      front: [{ at: 3.1, w: 1, h: 2.1, y: 1, kind: 'door', colour: '#e9e8e3', main: true }, { at: 6.9, w: 2.5, h: 1.5, y: 1.8, panes: 3 }, { at: 6.9, w: 0.75, h: 0.5, y: 0.3 }],
      front2: [{ at: 1.7, w: 2.4, h: 2, kind: 'garage', colour: '#e6e6e2' }, { at: 3.8, w: 0.85, h: 2, kind: 'door', colour: '#e6e6e2' }],
      left2: [{ at: 2, w: 0.8, h: 1.3, y: 1.8 }, { at: 5.2, w: 0.9, h: 2, kind: 'door', colour: '#e6e6e2' }, { at: 6.7, w: 0.5, h: 1, y: 1.9 }, { at: 3, w: 1.1, h: 1.3, y: 4.2 }, { at: 5.4, w: 1.1, h: 1.3, y: 4.2 }],
    },
    garden: { street: [{ drive: 'asphalt', m: 7 }, { fence: 1.3, boards: true, colour: '#8d8f90', m: 3.6 }, { path: 'slabs', m: 1.2 }, { fence: 1.3, boards: true, colour: '#8d8f90', m: 13.2 }], left: { hedge: 1.2 }, right: { hedge: 1.2 }, plants: [[20, 0, 'fruit', 2.5]] } },
  w1409229451: { ...HOUSE, walls: 'brick', wall: '#dcdad2', roof: '#3e3d3e', ridge: 31, front: 301, plinth: 1, eaves: 3.8, roofHeight: 3.4,
    openings: {
      front: [{ at: 2, w: 1.4, h: 1.2, y: 2.1 }, { at: 7.1, w: 6.4, h: 2.6, y: 1, kind: 'open', deep: 1.4, rail: BLACK, back: [{ at: 2.3, w: 0.95, h: 2.1, kind: 'door', colour: BLACK, main: true }, { at: 4.7, w: 1.3, h: 1.2, y: 1 }] }, { at: 2.1, w: 0.8, h: 0.5, y: 0.4 }],
      left: [{ at: 2, w: 0.8, h: 1.3, y: 2 }, { at: 4.6, w: 0.8, h: 0.5, y: 0.4 }, { at: 4.2, w: 1, h: 1.3, y: 4.2 }],
    },
    garden: { street: [{ drive: 'gravel', m: 7.5 }, { hedge: 1.1, m: 17 }, { open: true, m: 2 }], right: { hedge: 1.2 }, walk: 'gravel', plants: [[8.3, 1.2, 'bush', 2], [13, 1, 'leafy', 4], [18, 3, 'leafy', 5]] } },
  w1409239442: { ...GARAGE, wall: '#dcdad2', roof: '#3e3d3e', front: 301, openings: { front: [{ at: 2.7, w: 2.5, h: 2, kind: 'garage', colour: '#4a4d50' }] } },
  w1409229452: { ...HOUSE, walls: 'brick', wall: '#d6d3cb', gable: '#2b2d2f', roof: '#8d4a38', ridge: 44, front: 314, porch: 'gabled', plinth: 0.9, eaves: 3.9, roofHeight: 3.1,
    openings: {
      front: [{ at: 2.8, w: 1, h: 2.1, y: 0.9, kind: 'door', colour: '#e9e8e3', main: true }, { at: 6.5, w: 3.4, h: 1.5, y: 1.9, panes: 4 }, { at: 6.5, w: 0.8, h: 0.5, y: 0.3 }],
      left: [{ at: 2.6, w: 1, h: 1.3, y: 1.9, panes: 2 }, { at: 2.6, w: 0.8, h: 0.5, y: 0.3 }, { at: 6, w: 0.9, h: 2, y: 0.1, kind: 'door', colour: '#e9e8e3' }, { at: 7.8, w: 0.7, h: 1, y: 2 }, { at: 3.7, w: 1.1, h: 1.1, y: 4.1, awning: '#8d8f90' }, { at: 5.7, w: 1.1, h: 1.1, y: 4.1 }],
    },
    garden: { street: [{ drive: 'asphalt', m: 6 }, { open: true, m: 3 }], right: { fence: 1.2, colour: WHITE }, plants: [[9, 1.5, 'fruit', 2.8], [18, 1, 'bush', 2.5]] } },
  w1409239443: { ...GARAGE, walls: 'render', wall: '#dcdad2', gable: '#2b2d2f', roof: '#8d4a38', front: 314, garage: '#e6e6e2' },
  // the west side from the north
  w1409228006: { ...HOUSE, stepRail: '#8d9091', walls: 'render', wall: '#ecebe7', trim: '#b9bbba', roof: '#9c4a34', ridge: 14, front: 104, plinth: 0.5, eaves: 3.8, roofHeight: 4, roofWindows: 1,
    openings: {
      front: [{ at: 3.2, w: 1.1, h: 1.6, y: 3.85, panes: 2 }],
      right: [{ at: 3.2, w: 0.7, h: 1.4, y: 1.7 }, { at: 4.7, w: 0.9, h: 2.1, y: 0.7, kind: 'door', colour: '#27409a', main: true }, { at: 6.2, w: 0.6, h: 1.4, y: 1.7 }],
      front2: [{ at: 1.8, w: 1, h: 1.7, y: 0.7, panes: 2 }, { at: 4.2, w: 1, h: 1.7, y: 0.7, panes: 2 }],
      left2: [{ at: -1.5, w: 1.2, h: 1.2, y: 1.6, panes: 2 }],
    },
    garden: { street: [{ open: true, m: 21.5 }, { drive: 'gravel', m: 3.5 }], left: { hedge: 3 }, plants: [[2, -2, 'fruit', 4]] } },
  w1409228007: { ...HOUSE, walls: 'brick', wall: '#cfcdc6', gable: '#e4e3dc', roof: '#3b3e42', ridge: 110, front: 110, porch: 'gabled', plinth: 0.4, eaves: 3.5, roofHeight: 4.6, dormers: 1, dormer: 'shed',
    openings: {
      front: [{ at: 1.5, w: 0.8, h: 0.85, y: 1.7 }, { at: 6.3, w: 1.3, h: 1.3, y: 1.5 }, { at: 3.4, w: 1.3, h: 1.3, y: 4.1 }, { at: 5.5, w: 1.3, h: 1.3, y: 4.1 }],
      right: [{ at: 2.5, w: 1.1, h: 1, y: 1.6, panes: 2 }, { at: 8.6, w: 1.1, h: 1, y: 1.6, panes: 2 }, { at: 8.6, w: 0.8, h: 0.4, y: 0.1 }],
      left: [{ at: -2.6, w: 0.95, h: 2.1, y: 0.4, kind: 'door', colour: '#e9e8e3', main: true }],
    },
    garden: { street: [{ fence: 0.8, colour: WHITE, rails: true, m: 12.3 }, { path: 'slabs', m: 1.7 }, { fence: 0.8, colour: WHITE, rails: true, m: 14 }, { drive: 'asphalt', m: 3.5 }], left: { hedge: 2.2 }, plants: [[-4.5, 1, 'fruit', 4.5], [10, 1.5, 'fruit', 5]] } },
  w1409228008: { ...CARPORT, wall: '#e9e8e3', trim: '#e9e8e3', roof: '#3b3e42' },
  // Östergatan's west side from the north
  w1409527513: { ...HOUSE, chimneys: [{ colour: 'metal' }], sides: { left: { wall: '#d0a448', walls: 'wood', boards: 'standing' } }, walls: 'brick', wall: '#c49a55', roof: '#2f3033', windows: 'cross', front: 103, porch: 'flat', plinth: 0.8,
    openings: {
      front: [{ at: 2.4, w: 1.2, h: 1.2, y: 1.8, panes: 2, awning: '#8d8f90' }, { at: 5.5, w: 0.6, h: 0.65, y: 2, bars: 'plain' }, { at: 7, w: 0.95, h: 2.1, y: 0.9, kind: 'door', colour: '#e9e8e3', main: true }, { at: 2.4, w: 0.8, h: 0.5, y: 0.2 }, { at: 5.4, w: 0.8, h: 0.5, y: 0.2 }],
      right: [{ at: 1.6, w: 0.6, h: 0.8, y: 2 }, { at: 3.1, w: 0.6, h: 0.8, y: 2 }, { at: 1, w: 0.6, h: 0.5, y: 0.2 }, { at: 3.85, w: 1.1, h: 1.2, y: 4.4, panes: 2 }],
      left2: [{ at: -1.8, w: 1.1, h: 1.2, y: 1.8, panes: 2, awning: '#8d8f90' }, { at: -3.9, w: 1.1, h: 1.2, y: 4.4, panes: 2 }],
      left: [{ at: 1.6, w: 0.6, h: 1.4, y: 0.9, bars: 'plain' }],
    },
    garden: { street: [{ fence: 0.9, rails: true, colour: '#6b594c', m: 12.3 }, { path: 'slabs', m: 1.7 }], left: { fence: 0.8, mesh: true, colour: '#b9bbba' }, plants: [[1.5, 3, 'birch', 4.5], [-0.5, 1, 'bush', 1.5]] } },
  w1409347775: { ...HOUSE, walls: 'brick', wall: '#e6e3da', gable: '#20252a', windows: 'split', roof: '#54443c', front: 103, porch: 'gabled', plinth: 0.9, dormers: 1, dormer: 'shed', dormerAt: { at: 7, w: 4.2, colour: '#20252a' }, balconies: [{ wall: 'left', at: 3.45, w: 5, y: 3.9, deep: 1, colour: WHITE }],
    openings: {
      front: [{ at: 2.3, w: 1.2, h: 1.3, y: 1.75, panes: 2 }, { at: 7, w: 1.6, h: 1.25, y: 1.75, panes: 2 }, { at: 9.4, w: 0.6, h: 0.6, y: 2.35, bars: 'plain' }, { at: 11.1, w: 0.95, h: 2.1, y: 0.9, kind: 'door', colour: '#2b2d2f', main: true }, { at: 2.8, w: 0.8, h: 0.45, y: 0.2 }, { at: 7, w: 0.8, h: 0.45, y: 0.2 }],
      left: [{ at: 1.9, w: 1.1, h: 1.3, y: 1.75, panes: 2 }, { at: 3.45, w: 2.4, h: 2, y: 4, panes: 3 }],
    },
    garden: { street: [{ fence: 1, colour: BLACK, m: 21 }, { drive: 'slabs', m: 2 }, { drive: 'asphalt', m: 4.5 }], left: { hedge: 1.7 }, walk: 'slabs', plants: [[1.5, 0.8, 'bush', 1]] } },
  w1409347798: { ...GARAGE, wall: '#e6e3da', roof: '#54443c', front: 103, openings: { front: [{ at: 2.6, w: 3, h: 2.1, kind: 'gate', colour: BLACK }] } },
  w1409347776: { ...HOUSE, stepRail: '#1f2022', walls: 'brick', wall: '#b3935a', windows: 'split', roof: '#2b2f36', front: 104, porch: 'hung', plinth: 0.8,
    openings: {
      front: [{ at: 2.7, w: 1.35, h: 1.3, y: 1.95, panes: 2 }, { at: 6.1, w: 1, h: 2.05, y: 1, kind: 'door', colour: '#e9e8e3', main: true }, { at: 2.7, w: 0.7, h: 0.5, y: 0.3 }],
      right: [{ at: 1.5, w: 0.7, h: 0.8, y: 2.1 }, { at: 3, w: 1, h: 2.1, kind: 'door', colour: '#e9e8e3' }, { at: 6.1, w: 1.1, h: 1.2, y: 1.9, panes: 2 }, { at: 6.1, w: 0.7, h: 0.4, y: 0.2 }, { at: 3.1, w: 1.2, h: 1.2, y: 4.4, panes: 2 }, { at: 5.3, w: 1.2, h: 1.2, y: 4.4, panes: 2 }],
    },
    garden: { street: [{ fence: 0.8, rails: true, colour: BLACK, m: 20.3 }, { drive: 'asphalt', m: 4 }, { fence: 0.8, rails: true, colour: BLACK, m: 2.7 }], walk: 'slabs', plants: [[9.3, 3, 'fruit', 1.8], [17, 3, 'fruit', 2.3]] } },
  w1409347799: { ...GARAGE, wall: '#2b2d2f', trim: BLACK, roof: '#2b2f36', front: 104, openings: { front: [{ at: 2.8, w: 0.9, h: 2, kind: 'door', colour: '#e9e8e3' }] } },
  w1409527511: { ...HOUSE, stepRail: WHITE, walls: 'wood', boards: 'standing', wall: '#24406f', roof: '#45403c', ridge: 20, front: 110, porch: 'gabled', plinth: 0.65, eaves: 3.5, roofHeight: 4.3,
    openings: {
      front: [{ at: 2.2, w: 1.15, h: 1.15, y: 1.8 }, { at: 5.4, w: 1, h: 2.05, y: 0.9, kind: 'door', colour: '#e9e8e3', main: true }, { at: 2.4, w: 0.6, h: 0.35, y: 0.2 }],
      right: [{ at: 1.3, w: 0.6, h: 1, y: 1.8 }, { at: 2.6, w: 0.95, h: 2, y: 0.1, kind: 'door', colour: '#e9e8e3' }, { at: 5.9, w: 1, h: 1.1, y: 1.8 }, { at: 10.7, w: 1.2, h: 1, y: 1.6 }, { at: 4.8, w: 1, h: 1.2, y: 4.2 }, { at: 7, w: 1, h: 1.2, y: 4.2 }],
      left: [{ at: 1.5, w: 1.1, h: 1.2, y: 1.6, panes: 2 }, { at: 9.8, w: 1, h: 1.3, y: 1.8 }, { at: 9.9, w: 0.5, h: 0.5, y: 0.2 }, { at: 5.3, w: 1, h: 1.2, y: 4.2 }, { at: 7.4, w: 1, h: 1.2, y: 4.2 }],
    },
    garden: { street: [{ fence: 0.8, rails: true, colour: '#8d8a84', m: 19.1 }, { drive: 'gravel', m: 3.5 }, { fence: 0.8, rails: true, colour: '#8d8a84', m: 2.4 }], walk: 'slabs', plants: [[0, 3, 'bush', 2], [21, 2, 'leafy', 5]] } },
  w1409347793: { ...HOUSE, stepRail: '#1f2022', walls: 'brick', wall: '#cfccc4', windows: 'split', roof: '#6b3a32', front: 120, porch: 'hung', plinth: 0.8,
    openings: {
      front: [{ at: 2.7, w: 1.3, h: 1.25, y: 1.9, panes: 2 }, { at: 6, w: 0.9, h: 2.1, y: 1, kind: 'door', colour: '#e9e8e3', main: true }, { at: 2.7, w: 0.65, h: 0.5, y: 0.3 }],
      right: [{ at: 1.3, w: 0.7, h: 0.8, y: 2 }, { at: 2.7, w: 1, h: 2.1, kind: 'door', colour: '#e9e8e3' }, { at: 5.6, w: 1.2, h: 1.3, y: 1.8, panes: 2 }, { at: 3.1, w: 1.2, h: 1.2, y: 4.4, panes: 2 }, { at: 5.2, w: 1.2, h: 1.2, y: 4.4, panes: 2 }],
      left: [{ at: 6, w: 1.3, h: 1.3, y: 1.8, panes: 2 }, { at: 6, w: 0.7, h: 0.4, y: 0.3 }, { at: 3.1, w: 1.2, h: 1.2, y: 4.4, panes: 2 }, { at: 5.2, w: 1.2, h: 1.2, y: 4.4, panes: 2 }],
    },
    garden: { street: [{ fence: 0.7, boards: true, colour: '#857a70', m: 17.4 }, { drive: 'gravel', m: 4 }, { fence: 0.7, boards: true, colour: '#857a70', m: 4.1 }], walk: 'slabs', plants: [[-4, 1.5, 'bush', 2.5]] } },
  w1409347800: { ...GARAGE, wall: '#4a3428', trim: '#4a3428', roof: '#54443c', front: 120, openings: { front: [{ at: 1.7, w: 2.5, h: 2, kind: 'garage', colour: '#e6e6e2' }] } },
  w1409527509: { ...HOUSE, chimneys: [{ colour: 'metal', side: 'front' }], sides: { front2: { wall: '#5c6673', walls: 'wood', boards: 'lying' } }, stepRail: '#3a3b3d', walls: 'brick', wall: '#b8965c', windows: 'split', roof: '#3a3f47', ridge: 35, front: 125, porch: 'hung', plinth: 0.9, eaves: 3.8, roofHeight: 4, balconies: [{ wall: 'right', at: 5, w: 3.4, y: 3.9, colour: '#8d9091' }],
    openings: {
      front: [{ at: 2.6, w: 1.4, h: 1.2, y: 2, panes: 2 }, { at: 7.8, w: 1.4, h: 1.2, y: 2, panes: 2 }],
      front2: [{ at: 2.1, w: 2.2, h: 0.95, y: 1.8, panes: 3 }],
      right: [{ at: 2, w: 1.3, h: 1.3, y: 1.8, panes: 2 }, { at: 4.4, w: 1, h: 2.1, y: 1, kind: 'door', colour: '#3f2d22', main: true }, { at: 2.8, w: 1.1, h: 1.2, y: 4.4, panes: 2 }, { at: 4.6, w: 0.8, h: 1.8, y: 4 }],
    },
    garden: { street: [{ hedge: 1.8, m: 21.2 }, { drive: 'gravel', m: 5.8 }], plants: [[-3, -1, 'thuja', 7.5], [-4, -1, 'thuja', 7]] } },
  w1409347792: { ...GARAGE, walls: 'brick', wall: '#e4e3dc', trim: '#8d9091', roof: '#3a3b3d', roofShape: 'flat', front: 125, openings: { front: [{ at: -1.8, w: 2.8, h: 2.1, kind: 'garage', colour: '#3f2d22' }] } },
  w1409231336: { ...HOUSE, walls: 'wood', boards: 'standing', wall: '#a9adab', windows: 'split', roof: '#2c2e31', front: 133, porch: 'gabled', plinth: 0.65, eaves: 3.6, roofHeight: 4, dormers: 1, dormer: 'shed', dormerAt: { at: 4.6, w: 2.4 }, balconies: [{ wall: 'left', at: 6.7, w: 3.4, y: 3.9, colour: WHITE }],
    openings: {
      front: [{ at: 2.6, w: 0.95, h: 2.1, y: 0.7, kind: 'door', colour: '#e9e8e3', main: true }, { at: 6.9, w: 1.3, h: 1.2, y: 1.65, panes: 2 }],
      left: [{ at: 4.6, w: 1, h: 1.3, y: 1.7, panes: 2 }, { at: 9.1, w: 0.7, h: 1.1, y: 1.7 }, { at: 6.7, w: 1.8, h: 1.7, y: 4, panes: 2 }],
      right: [{ at: 4.3, w: 1.1, h: 1.3, y: 4.2, panes: 2 }],
    },
    garden: { street: [{ drive: 'gravel', m: 4 }, { fence: 0.9, colour: '#857a70', m: 2.5 }, { path: 'slabs', m: 1.6, gate: { h: 0.7, colour: '#5f5850' } }, { fence: 0.9, colour: '#857a70', m: 17.4 }], plants: [[-2.5, 3, 'bush', 1.3], [5, 0.8, 'bush', 1], [11.8, 1, 'fruit', 2]] } },
  w1409231334: { ...GARAGE, wall: '#a5aaa8', roof: '#4a4c4f', front: 134, openings: { front: [{ at: 3.9, w: 2.4, h: 2.1, kind: 'gate', colour: BLACK }] } },
  w1409231335: { ...HOUSE, walls: 'wood', boards: 'lying', wall: '#dedcd2', windows: 'split', roof: '#2b302f', front: 133, porch: 'hung', chimneys: 0, plinth: 0.6, sides: { right: { wall: '#bd9a5c', walls: 'brick' } }, dormerAt: [{ side: 'front', at: 4.6, w: 2.8, kind: 'shed' }],
    openings: {
      front: [{ at: 2.2, w: 1.2, h: 1.2, y: 1.6, panes: 2 }, { at: 7.5, w: 1.2, h: 1.2, y: 1.6, panes: 2 }, { at: 2.4, w: 0.8, h: 0.4, y: 0.1 }, { at: 5, w: 0.8, h: 0.4, y: 0.1 }, { at: 7.5, w: 0.8, h: 0.4, y: 0.1 }],
      right: [{ at: 2.1, w: 1.1, h: 1.1, y: 1.6, panes: 2 }, { at: 5.4, w: 0.95, h: 2.05, y: 0.6, kind: 'door', colour: '#3a3e42', main: true }, { at: 3.9, w: 0.7, h: 1.2, y: 4.3, kind: 'hatch', colour: WHITE }, { at: [3.2, 4.6], w: 0.7, h: 1.2, y: 4.3 }],
      left: [{ at: 2.8, w: 2.6, h: 2, kind: 'door', colour: '#5a4334' }, { at: 5.8, w: 1, h: 2, kind: 'door', colour: '#5a4334' }, { at: 6.7, w: 1.1, h: 1.1, y: 2.4, panes: 2 }, { at: 4.4, w: 1.1, h: 1.3, y: 4.5, panes: 2 }],
    },
    garden: { street: [{ fence: 0.75, colour: BLACK, m: 20.8 }, { drive: 'gravel', m: 6.2 }, { shrubs: 1.2, m: 1.5 }], left: { fence: 0.75, colour: BLACK }, walk: 'slabs', plants: [[-3, 3, 'leafy', 3]] } },
  w1409239437: { ...GARAGE, wall: '#2b2d2f', trim: BLACK, roof: '#2b302f', roofShape: 'flat', front: 133, garage: '#3a3b3d' },
  // Östra Gölshultsvägen's east side, by Elmiers väg
  w1409192415: { ...HOUSE, walls: 'render', wall: '#e6d9b5', roof: '#45413f', windows: 'split', front: 287, porch: 'hung', plinth: 0.55, eaves: 3.9, roofHeight: 3.8, dormerAt: [{ side: 'left', at: 5, w: 2.4, kind: 'shed' }],
    openings: {
      front: [{ at: 1.9, w: 1.35, h: 1.45, y: 1.65, panes: 2 }, { at: 4.9, w: 1.35, h: 1.45, y: 1.65, panes: 2 }, { at: 3.3, w: 1.4, h: 1.4, y: 4.3, panes: 2 }, { at: 1.9, w: 1.2, h: 0.35, y: 0.15 }],
      left: [{ at: -1.8, w: 1.2, h: 1.3, y: 1.65, panes: 2 }, { at: 5, w: 0.95, h: 2.05, y: 0.55, kind: 'door', colour: '#4a3428', main: true }],
      right: [{ at: 1.7, w: 1, h: 1.3, y: 1.65 }, { at: 7, w: 1, h: 1.3, y: 1.65 }],
    },
    garden: { street: [{ wall: 0.9, colour: '#a3a19a', m: 31.5 }, { drive: 'asphalt', m: 3.5 }], walk: 'slabs', plants: [[-1, 4, 'fruit', 6], [6, 3, 'bush', 3]] } },
  w1409192416: { ...CARPORT, wall: '#e6dfc8', trim: WHITE, roof: '#45413f', front: 287, carportWalls: ['left', 'right', 'back'] },
  w1409192413: { ...VILLA, walls: 'brick', wall: '#dededa', roof: '#3c3b3c', trim: BLACK, chimneys: 2, front: 222, plinth: 0.1,
    openings: {
      front: [{ at: 4, w: 6.6, h: 2.3, kind: 'open', deep: 6 }],
      front2: [{ at: 3.1, w: 0.75, h: 0.75, y: 1.1, round: true }, { at: 5.2, w: 2.2, h: 1.8, y: 0.4, panes: 2 }, { at: 6.95, w: 0.9, h: 2.1, kind: 'door', colour: '#e9e8e3', panes: 2, main: true }, { at: 8.1, w: 1, h: 1.8, y: 0.4 }],
    },
    garden: { street: [{ hedge: 1.2, m: 6 }, { open: true, m: 3 }, { drive: 'asphalt', m: 6.5 }, { open: true, m: 2 }, { stones: 0.5, m: 10 }], walk: 'slabs', plants: [[17, 3, 'leafy', 14]] } },
};

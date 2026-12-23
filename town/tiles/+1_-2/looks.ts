// How the houses round Dalgatan, Storgatan, Kungsgatan and Östergatan look, as seen in Street View (refs.md
// says when, what is seen and what is guessed). Walls' heights, roofs' pitches and ridges are the laser's
// where it could measure; a line gives them only where it couldn't. A garden's stretches run from the left as
// seen from the street; their lengths are by eye.
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#efeeea', GREEN = '#2f4a36', BROWN = '#3a2a22', BLACK = '#1e1f21', PICKET = '#6b4a35', GREY = '#8c8f8c';
/** None of these has any of it, unless its line says so. */
const BARE = { dormers: 0, bay: false, chimneys: 0, porch: 'steps', gable: false, garage: false } as const satisfies Partial<TileLook>;
/** Which way they look: Dalgatan's west side east, its east side west; Storgatan's and Trädgårdsgatan's south sides north, their north sides south. */
const EAST = 99, WEST = 279, NORTH = 10, SOUTH = 190;

/** The way in is in the middle of a side wall, not towards the street. Where along it, and the windows by it, are guesses. */
const door = (colour: string) => [{ at: 2.4, w: 1.2, h: 1.2, panes: 2 }, { at: 5.4, w: 0.95, h: 2.05, kind: 'door', colour, main: true }, { at: 8.4, w: 1.2, h: 1.2, panes: 2 }] as const;

// rooms in the roof and the gable to the street, the way in at the side
const GABLE = { ...BARE, type: 'attic', trim: WHITE, windows: 'split', chimneys: 1, plinth: 0.6 } as const satisfies Partial<TileLook>;
const RENDER = { ...GABLE, walls: 'render' } as const satisfies Partial<TileLook>;
const BOARDS = { ...GABLE, walls: 'wood', boards: 'standing' } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  // Dalgatan, the east side from the north
  w1408923446: { ...GABLE, type: 'low', walls: 'brick', wall: '#9c4f38', windows: 'cross', roof: '#3e4644', front: WEST, openings: { left: door('#e9e6de') }, plinth: 0.4, garden: { street: [{ drive: 'blocks', m: 4 }, { fence: 0.9, colour: WHITE, m: 7.5 }, { open: true, m: 0.9, gate: { h: 0.85, colour: '#e8eaec' } }, { fence: 0.9, colour: WHITE, m: 3.6 }], plants: [[9, 3, 'bush', 1.2]] } },
  w1408923442: { plain: true, walls: 'brick', wall: '#9c4f38', roof: '#4a4643' },
  w1408923444: { ...GABLE, stepRail: '#4f6d8c', walls: 'brick', wall: '#b39a62', roof: '#4c4742', front: WEST, roofWindows: 1, roofWindowSide: 'left', plinth: 1,
    // (0 to 5 m of the front, below: behind a bush)
    openings: { left: door(BROWN), front: [{ at: 6.4, w: 2.5, h: 2, y: -1, kind: 'garage', colour: '#3f2e26' }, { at: 6.5, w: 1.6, h: 1.4, y: 2.4 }, { at: 4.2, w: 1.6, h: 2.1, y: 4.2, panes: 2 }] },
    balconies: [{ wall: 'front', at: 4.3, w: 2.3, y: 4.15, colour: '#4aa39c' }], garden: { street: [{ fence: 0.9, colour: PICKET, m: 12 }, { drive: 'asphalt', m: 4 }], plants: [[4, 2, 'bush', 2]] } },
  w1409178698: { ...GABLE, walls: 'brick', wall: '#a4543c', windows: 'cross', roof: '#3a3634', front: WEST, openings: { left: door('#5a3a22') }, porch: 'flat', dormers: 1, dormer: 'gabled', garden: { street: [{ drive: 'slabs', m: 7 }, { fence: 0.9, colour: PICKET, m: 13 }], plants: [[4.5, 4, 'leafy', 6], [10, 4, 'fruit', 4], [2, 6, 'bush', 1]] } },
  w1409178697: { ...RENDER, wall: '#dcdcd8', roof: '#9a4a38', chimneys: 0, front: WEST, openings: { right: door(BROWN) }, dormers: 1, dormer: 'shed', roofHeight: 3.4, plinth: 0.5, garden: { street: [{ wall: 0.6, colour: '#8f9092', m: 3 }, { path: 'slabs', m: 1.5 }, { wall: 0.6, colour: '#8f9092', behind: 0.9, m: 9 }, { drive: 'blocks', m: 4 }], plants: [[-1, 4, 'fruit', 4], [2, 5, 'fruit', 4.5]] } },
  w1409178696: { ...RENDER, wall: '#e6e6e4', roof: '#a84a35', front: WEST, openings: { left: door(BROWN) }, dormers: 1, dormer: 'gabled', plinth: 0.7, garden: { street: [{ drive: 'slabs', m: 4 }, { hedge: 1.2, m: 14 }], plants: [[11, 4, 'leafy', 10]] } },
  lm3797_4129: { plain: 'carport', walls: 'wood', wall: '#ecebe7', trim: '#ecebe7', roof: '#8a8c8c', front: WEST },
  w1409179875: { plain: true, walls: 'wood', wall: '#7d2226', trim: WHITE, garage: '#7c2219', garageDoors: 'wide' },
  // the west side from the north
  w1106018893: { ...GABLE, walls: 'brick', wall: '#a0523a', windows: 'plain', roof: '#3b3936', front: EAST, plinth: 0.5,
    // (the garage in its cellar, 2.3 m wide at 8.9 of the right wall, is left out: its drive goes to the lane beside the house, which no word says yet)
    openings: {
      left: door(BROWN),
      front: [{ at: 1.05, w: 1.5, h: 1.45, y: 1.65, panes: 2 }, { at: 3.95, w: 1.35, h: 0.55, y: 0.15, panes: 2 }, { at: 5.2, w: 0.9, h: 1.4, y: 1.75 }, { at: 4.9, w: 0.8, h: 2, y: 3.85, kind: 'door', colour: WHITE }, { at: 5.75, w: 0.75, h: 1.2, y: 4.6 }],
      right: [{ at: 2.3, w: 1.4, h: 1.4, y: 2.1 }, { at: 5.7, w: 0.65, h: 0.65, y: 2.85 }, { at: 5.7, w: 0.9, h: 0.9, y: 0.1 }],
    },
    balconies: [{ wall: 'front', at: 5.3, w: 2.1, y: 3.8, colour: '#33363a', bars: true }], garden: { street: [{ fence: 0.9, colour: BLACK, iron: true, m: 2 }, { path: 'slabs', m: 1.5 }, { fence: 0.9, colour: BLACK, iron: true, m: 12 }], plants: [[8, 3, 'bush', 1.3]] } },
  w1408922675: { ...RENDER, wall: '#cdbf98', trim: BROWN, roof: '#6e4038', front: NORTH, openings: { front: [{ at: 1.8, w: 1.2, h: 1.2, panes: 2 }, { at: 4.4, w: 1.2, h: 1.2, panes: 2 }, { at: 7.6, w: 0.95, h: 2.05, kind: 'door', colour: '#6b4a35', main: true }] }, garden: { street: [{ stones: 0.8, behind: 1.6, m: 16.5 }, { path: 'gravel', m: 1 }, { stones: 0.8, behind: 1.6, m: 6.5 }, { drive: 'gravel', m: 6, deep: 5 }], left: { wall: 0.8, colour: '#8f8b84' }, plants: [[1, 2, 'leafy', 7], [7, 3, 'leafy', 8]] } },
  w1408922620: { ...RENDER, wall: '#e2e3e3', roof: '#b9bcbd', front: EAST, openings: { left: door(GREY) }, porch: 'hung', dormerAt: [{ side: 'left', at: 6.7, w: 2.4, kind: 'gabled' }, { side: 'right', at: 6.7, w: 2.4, kind: 'gabled' }], roofHeight: 4.2, garden: { street: [{ wall: 0.8, colour: '#4a4b4d', m: 5 }, { path: 'slabs', m: 1.6 }, { wall: 0.8, colour: '#4a4b4d', m: 5 }, { drive: 'asphalt', m: 4 }], plants: [[-1, 4, 'fruit', 4], [2, 2, 'bush', 0.8], [7, 2, 'bush', 0.8]] } },
  w1409168473: { plain: true, walls: 'render', wall: '#e8e8e4', trim: WHITE, roof: '#6b6e6e', garage: '#3c4644', garageDoors: 'wide' },
  w1408922621: { ...RENDER, wall: '#e0d3b4', trim: GREEN, roof: '#95503c', front: EAST, openings: { right: door(BROWN) }, dormerAt: [{ side: 'left', at: 6, w: 2.4, kind: 'gabled' }, { side: 'right', at: 6, w: 2.4, kind: 'gabled' }], garden: { street: [{ fence: 1.1, colour: GREY, mesh: true, on: { wall: 0.6, colour: '#8f8b84' }, m: 13 }, { drive: 'gravel', m: 3 }], plants: [[3, 4, 'fruit', 3], [7, 5, 'fruit', 3.5]] } },
  w1408922615: { ...RENDER, wall: '#ebebe6', roof: '#6b6e6e', front: EAST, openings: { right: door('#5a3a22') }, porch: 'hung', dormerAt: [{ side: 'left', at: 7.5, w: 2.4, kind: 'gabled' }], roofHeight: 4.7, garden: { street: [{ drive: 'gravel', m: 5 }, { wall: 0.7, colour: '#8f9092', m: 12 }], plants: [[3, 4.2, 'bush', 1.4], [6, 4.2, 'bush', 1.4]] } },
  w1408922622: { plain: true, walls: 'wood', wall: '#8f95a6', trim: WHITE, roof: '#4a4643', garage: WHITE, garageDoors: 'wide' },
  w1408922623: { ...BOARDS, wall: '#8f94a5', windows: 'plain', roof: '#453b38', front: EAST, openings: { right: door(BROWN) }, porch: 'gabled', dormerAt: [{ side: 'left', at: 8, w: 5.5, kind: 'shed' }], plinth: 0.7, garden: { walk: 'slabs', street: [{ fence: 0.9, boards: true, colour: '#8b8378', m: 14 }, { open: true, m: 4 }, { drive: 'asphalt', m: 6 }], plants: [[5, 5, 'leafy', 8], [-1, 2, 'bush', 2.6]] } },
  w1409184791: { ...BOARDS, wall: '#d9b850', roof: '#8a3f30', front: EAST, porch: 'hung', plinth: 0.8,
    // (the drive's foot hides behind shrubs: how deep it lies is by eye. The side wall was seen at a slant: its places are shares of its length)
    openings: {
      front: [{ at: 2, w: 2.35, h: 2, y: -1.25, kind: 'garage', colour: '#3b4450' }, { at: 5.7, w: 0.9, h: 0.5, y: 0.35 }, { at: 5.5, w: 1.25, h: 1.2, y: 2, panes: 2 }, { at: 3.65, w: 1.25, h: 1.1, y: 4.8, panes: 2 }],
      right: [{ at: 4.2, w: 0.6, h: 0.55, y: 2.55 }, { at: 5.4, w: 0.95, h: 2.05, kind: 'door', colour: '#e9e6de', main: true }, { at: 8.9, w: 1.25, h: 1.2, y: 1.9, panes: 2 }, { at: 8.9, w: 0.8, h: 0.45, y: 0.25 }],
    },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { fence: 0.8, colour: GREEN, mesh: true, m: 12.5 }, { path: 'slabs', m: 1.3 }, { fence: 0.8, colour: GREEN, mesh: true, m: 4.7 }], plants: [[6, 4.4, 'bush', 2.2], [3, 4.6, 'bush', 1.6]] } },
  w1409184798: { ...BOARDS, wall: '#8fa588', roof: '#35373a', front: EAST, openings: { right: door('#e9e6de') }, porch: 'hung', roofHeight: 3.4, plinth: 0.8, garden: { street: [{ fence: 0.6, colour: BLACK, iron: true, m: 10 }, { drive: 'gravel', m: 7 }], plants: [[4.5, 5, 'leafy', 6]] } },
  // Storgatan, the north side from the west: their long sides to the street
  w554354788: { walls: 'brick', wall: '#8a4a38', trim: WHITE, windows: 'cross', roof: '#3a4246', roofShape: 'gabled', roofHeight: 4 },
  w1106018895: { ...BOARDS, type: 'low', wall: '#e6e6e0', windows: 'plain', roof: '#33353b', door: WHITE, chimneys: 0, front: SOUTH, garden: { street: [{ drive: 'gravel', m: 3 }, { hedge: 1.6, m: 15 }] } },
  w1106018896: { ...GABLE, stepRail: '#1f2022', walls: 'brick', wall: '#a9502f', windows: 'plain', roof: '#2b2d31', door: BLACK, solar: { cols: 6, rows: 2 }, front: SOUTH, garden: { street: [{ fence: 0.8, colour: BLACK, behind: 2, m: 3 }, { drive: 'blocks', m: 3 }, { fence: 0.8, colour: BLACK, m: 12 }], plants: [[10, 4, 'fruit', 3]] } },
  w1408923441: { ...GABLE, walls: 'brick', wall: '#b0685a', windows: 'plain', roof: '#8a857a', front: SOUTH, garden: { street: [{ fence: 0.9, colour: '#a8483f', m: 13 }, { open: true, m: 3 }], plants: [[-1, 4, 'birch', 12], [3, 3, 'bush', 1.8], [6, 3, 'bush', 1.6], [9, 3, 'bush', 1.8]] } },
  // the south side
  w1408922624: { ...GABLE, type: 'low', walls: 'brick', wall: '#b8965a', windows: 'plain', roof: '#4a4240', door: WHITE, front: NORTH, garage: '#b5602c', garageSide: 'left', garden: { street: [{ drive: 'slabs', m: 4 }, { wall: 0.6, colour: '#8b8d7e', behind: 1.5, m: 16 }], plants: [[-1, 5, 'birch', 13], [9, 4, 'bush', 2]] } },
  w1409175617: { ...RENDER, wall: '#e2e2e0', windows: 'cross', roof: '#34383e', door: BLACK, front: NORTH, porch: 'gabled', dormers: 1, dormer: 'gabled', roofHeight: 3.6, plinth: 0.7, garden: { street: [{ stones: 0.7, behind: 1.1, m: 6 }, { path: 'slabs', m: 1.5 }, { stones: 0.7, behind: 1.1, m: 9 }, { fence: 0.8, colour: WHITE, m: 2 }], plants: [[12, 5, 'fruit', 4.5]] } },
  w1409178300: { ...GABLE, stepRail: '#1f2022', walls: 'brick', wall: '#c9a878', roof: '#6e4038', front: NORTH,
    openings: { front: [{ at: 2.4, w: 1.4, h: 1.3, y: 1.7, panes: 2 }, { at: 6.2, w: 2.6, h: 2.5, y: 0.8, kind: 'open', deep: 1.4, rail: '#3a3b3d', back: [{ at: 1.3, w: 0.95, h: 2.1, kind: 'door', colour: '#a8743f', main: true }] }, { at: 10, w: 1.4, h: 1.3, y: 1.7, panes: 2 }] },
    dormers: 1, dormer: 'gabled', roofHeight: 4, plinth: 0.8, garden: { street: [{ wall: 0.3, colour: '#a3a19a', m: 6 }, { path: 'slabs', m: 1.5 }, { wall: 0.3, colour: '#a3a19a', m: 7 }], plants: [[1.5, 4, 'bush', 2.2], [10, 4, 'bush', 2.2], [12, 4, 'bush', 1.8]] } },
  // Trädgårdsgatan, the north side from the west: the gable to the street
  w1408922616: { ...RENDER, type: 'two', wall: '#e4e4e2', windows: 'plain', roof: '#5a5d60', chimneys: 0, ridge: NORTH, front: WEST, plinth: 1, balcony: WHITE,
    openings: { front: [{ at: 2, w: 1.2, h: 1.2, y: 1.9, panes: 2 }, { at: 5.2, w: 0.95, h: 2.05, y: 1, kind: 'door', colour: '#7d8b96', main: true }, { at: 8.4, w: 1.2, h: 1.2, y: 1.9, panes: 2 }] },
    garden: { street: [{ drive: 'blocks', m: 7 }, { hedge: 1.2, m: 3.4 }, { path: 'slabs', m: 1.3 }, { hedge: 1.2, m: 10.8 }], right: { hedge: 1.2 }, plants: [[13.5, -3, 'thuja', 1.8], [13.5, -6, 'thuja', 1.6]] } },
  w1409178699: { ...RENDER, type: 'low', roofShape: 'gabled', ridge: NORTH, wall: '#dededa', windows: 'plain', roof: '#2f3236', chimneys: 0, solar: { cols: 6 }, front: WEST, openings: { left: [{ at: -2.4, w: 0.95, h: 2.05, kind: 'door', colour: BLACK, main: true }] }, garden: { street: [{ drive: 'asphalt', m: 9.5 }, { open: true, m: 16.5 }], right: { wall: 0.4, colour: '#a3a19a' } } },
  lm3659_4383: { plain: true, walls: 'render', wall: WHITE, trim: WHITE, front: WEST, openings: { front: [{ at: 1.55, w: 2.4, h: 2, kind: 'garage', colour: BLACK }, { at: 4.4, w: 2.4, h: 2, kind: 'garage', colour: BLACK }] } },
  w1409178302: { ...RENDER, stepRail: WHITE, wall: '#e0ded6', windows: 'cross', roof: '#a5483a', ridge: NORTH, front: EAST, dormers: 1, dormer: 'gabled', balconies: [{ wall: 'left', w: 2.2, deep: 1, colour: '#e8e6dc' }],
    openings: { front: [{ at: 1.8, w: 1.2, h: 1.2, panes: 2 }, { at: 4.4, w: 1.2, h: 1.2, panes: 2 }, { at: 7, w: 0.95, h: 2.05, kind: 'door', colour: '#8f9290', main: true }] },
    garden: { street: [{ hedge: 1.6, m: 15 }, { drive: 'asphalt', m: 3.5 }, { hedge: 1.6, m: 7 }], left: { hedge: 1.6 }, walk: 'slabs' } },
  // the south side
  w1409178994: { ...BOARDS, ridge: NORTH, wall: '#54565a', windows: 'cross', roof: '#303236', door: WHITE, front: NORTH, porch: 'balcony', roofHeight: 4.2, garden: { street: [{ hedge: 1.2, m: 3 }, { drive: 'slabs', m: 4 }, { fence: 0.8, colour: PICKET, m: 10 }], plants: [[7, 4, 'fruit', 3], [-2, 4, 'leafy', 7]] } },
  w1409178700: { ...BOARDS, wall: '#7d1f22', roof: '#38332f', front: NORTH, openings: { left: door('#e9e6de') }, porch: 'flat', dormers: 1, dormer: 'gabled', garden: { street: [{ drive: 'slabs', m: 4 }, { fence: 0.8, colour: PICKET, m: 10 }], plants: [[7, 3, 'bush', 2.2]] } },
  // Kungsgatan, the east side from the north; the last one is the shed across the street
  w1408922618: { plain: true, walls: 'render', wall: '#c9c5bd', roofShape: 'hipped', roof: '#c4553c', trim: WHITE, front: WEST, garage: '#c9ccd0' },
  w1408922614: { ...RENDER, stepRail: '#2b2d2f', wall: '#b9b9b8', windows: 'plain', roof: '#b5553c', roofShape: 'hipped', front: WEST, porch: 'hung', plinth: 0.6, dormerAt: [{ at: 6.4, w: 4.6, kind: 'shed' }, { side: 'left', at: 4.9, w: 2.8, kind: 'shed' }, { side: 'right', at: 4.9, w: 2.8, kind: 'shed' }],
    openings: {
      front: [{ at: 2.5, w: 1.9, h: 1.3, y: 1.4, panes: 3 }, { at: 6.3, w: 1, h: 2.1, kind: 'door', colour: BROWN, main: true }, { at: 8.1, w: 0.4, h: 0.9, y: 1.8 }, { at: 10.7, w: 1.9, h: 1.3, y: 1.4, panes: 3 }],
      right: [{ at: 2.6, w: 1.3, h: 1.4, y: 1.3, panes: 2 }, { at: 6.8, w: 1.2, h: 1.4, y: 1.3, panes: 2 }],
    },
    garden: { street: [{ wall: 1.1, colour: '#8d8d87', behind: 2, m: 19 }, { drive: 'slabs', m: 4 }], plants: [[8, 5, 'bush', 2], [-4, 5, 'leafy', 7]] } },
  w1408922617: { ...BOARDS, stepRail: '#8a97a3', type: 'two', wall: '#a3adba', band: { colour: '#75342f', y: 3.4, h: 0.2 }, windows: 'plain', roof: '#35363a', front: WEST, balconies: [{ at: 9.2, w: 2, y: 3.4, deep: 0.9, colour: WHITE }], porch: 'gabled', plinth: 0.4,
    openings: {
      front: [{ at: 4, w: 0.8, h: 1.3, y: 1.7 }, { at: 8.8, w: 2, h: 1.3, y: 1.7, panes: 2 }, { at: 4, w: 0.75, h: 1.4, y: 3.9 }, { at: 8.2, w: 1.2, h: 1.3, y: 4 }, { at: 9.4, w: 0.7, h: 1.9, y: 3.4 }],
      left: [{ at: 2.2, w: 1.1, h: 1.2, y: 1.8 }, { at: 5.7, w: 1, h: 2.1, kind: 'door', colour: '#e8e6e2', main: true }, { at: 4.3, w: 1.1, h: 1.3, y: 4 }],
      right: [{ at: 2.2, w: 1.3, h: 1.2, y: 1.8, panes: 2 }, { at: 2.2, w: 1.4, h: 1.3, y: 4 }],
    },
    garden: { street: [{ drive: 'gravel', m: 4 }, { stones: 0.9, behind: 2, m: 23 }], left: { wall: 0.6, colour: '#a3a19a' } } },
  w1408922619: { ...RENDER, type: 'two', wall: '#dcc98e', windows: 'plain', roof: '#4a4845', front: WEST, porch: 'hung', roofWindows: 2,
    balconies: [1.4, 4.2].flatMap((y) => [2.6, 12.9].map((at) => ({ at, w: 4, y, colour: '#a9b0b8' }))), plinth: 0.9,
    openings: { front: [{ at: 2.3, w: 2.5, h: 1.3, y: 2.4, panes: 3, awning: '#5a6480' }, { at: 5.8, w: 0.8, h: 0.85, y: 2.8 }, { at: 8.2, w: 1.7, h: 2.3, kind: 'door', colour: '#3b2a22', main: true }, { at: 10.6, w: 0.8, h: 0.85, y: 2.8 }, { at: 13.2, w: 2.5, h: 1.3, y: 2.4, panes: 3, awning: '#5a6480' },
      { at: 8.2, w: 1.1, h: 1.2, y: 4.3 }, { at: 2.3, w: 2.5, h: 1.3, y: 5.3, panes: 3, awning: '#5a6480' }, { at: 5.8, w: 0.8, h: 0.8, y: 5.8 }, { at: 10.6, w: 0.8, h: 0.8, y: 5.8 }, { at: 13.2, w: 2.5, h: 1.3, y: 5.3, panes: 3, awning: '#5a6480' }] },
    garden: { street: [{ hedge: 1.4, m: 9 }, { path: 'slabs', m: 2.5 }, { hedge: 1.4, m: 10 }, { drive: 'gravel', m: 3.5 }], plants: [[4.3, 1.5, 'bush', 2], [18, 0, 'leafy', 9]] } },
  w1409178996: { ...RENDER, wall: '#56704c', windows: 'plain', roof: '#9a4a35', ridge: 9, front: WEST, eaves: 3.9, roofHeight: 4, dormers: 1, dormer: 'shed', porch: 'flat', plinth: 0.9, carport: 'left',
    openings: {
      front: [{ at: 2.5, w: 2.2, h: 1.4, y: 2.2, panes: 3, awning: '#c9cbc8' }, { at: 6.2, w: 1, h: 2.2, y: 1.3, kind: 'door', colour: '#a8434a', panes: 2, main: true }, { at: 9.8, w: 2.2, h: 1.4, y: 2.2, panes: 3, awning: '#c9cbc8' }],
      right: [{ at: 2, w: 1.2, h: 1.4, y: 2.2, panes: 2 }, { at: 5.1, w: 1.2, h: 1.3, y: 4.9, panes: 2 }],
    },
    garden: { street: [{ drive: 'gravel', m: 3 }, { wall: 0.2, colour: '#8b8d7e', m: 4 }, { path: 'slabs', m: 2.5 }, { wall: 0.2, colour: '#8b8d7e', m: 17 }], right: { shrubs: 2 }, plants: [[3.2, 1.5, 'bush', 2], [8.3, 1.5, 'bush', 2], [17, -1, 'fruit', 4], [18, -4, 'fruit', 5]] } },
  w1409332316: { plain: true, walls: 'wood', boards: 'standing', wall: '#7a6a52', trim: '#7a6a52', roof: '#5e4234', ridge: 9 },
  // Östergatan, the west side from the north
  w1409178301: { ...RENDER, stepRail: '#1f2022', wall: '#ddd8c4', trim: BROWN, windows: 'plain', roof: '#54392f', ridge: 6, front: EAST, eaves: 3.9, roofHeight: 4, roofWindows: 1, plinth: 0.8,
    openings: {
      front: [{ at: 2.9, w: 2, h: 1.4, y: 2 }, { at: 7.7, w: 0.95, h: 2.2, y: 1, kind: 'door', colour: '#3f2a22', main: true }],
      left: [{ at: 7.4, w: 1.3, h: 1.3, y: 2 }, { at: 4.6, w: 1.1, h: 1.3, y: 4.6 }, { at: 6.4, w: 1.1, h: 1.3, y: 4.6 }],
      right: [{ at: 2.6, w: 1.1, h: 1.2, y: 2, panes: 2 }, { at: 5.4, w: 0.5, h: 0.6, y: 2.6 }, { at: 5.4, w: 1.3, h: 1.1, y: 4.7 }],
    },
    garden: { street: [{ drive: 'gravel', m: 4.5 }, { hedge: 0.7, m: 9 }, { path: 'slabs', m: 1.4, gate: { h: 0.75, colour: '#4a4038', iron: true } }, { hedge: 0.7, m: 8 }], right: { hedge: 0.7 }, plants: [[5, 1.2, 'flowers'], [18, 0, 'spruce', 11]] } },
  w1409178303: { ...GABLE, walls: 'brick', wall: '#b3965e', roof: '#c8603f', chimneys: 0, ridge: 7, front: EAST, eaves: 4, roofHeight: 4, dormers: 1, dormer: 'shed', porch: 'hung', plinth: 0.8,
    openings: {
      front: [{ at: 2.4, w: 1.3, h: 1.3, y: 2.4, panes: 2 }, { at: 7, w: 1.3, h: 1.3, y: 2.4, panes: 2 }],
      right: [{ at: 2.7, w: 1.2, h: 1.3, y: 2.3, panes: 2 }, { at: 5.4, w: 0.95, h: 2.1, kind: 'door', colour: '#e9e6de', main: true }, { at: 3.4, w: 1.2, h: 1.2, y: 4.8, panes: 2 }, { at: 5.8, w: 1.2, h: 1.2, y: 4.8, panes: 2 }],
    },
    garden: { street: [{ open: true, m: 4 }, { fence: 0.8, colour: '#8a8478', behind: 2, m: 20 }, { fence: 0.8, colour: '#8a8478', m: 2 }, { drive: 'slabs', m: 6 }], plants: [[5, 2, 'fruit', 2.5]] } },
  lm4443_2831: { plain: true, walls: 'brick', wall: '#b5663f', trim: '#40342e', roof: '#3a3835', roofShape: 'flat', front: EAST, garage: '#4b3a34' },
  w1408923708: { plain: 'carport', wall: '#4a3830', roof: '#3a3835', trim: '#4a3830', front: EAST },
  w1408923706: { ...GABLE, type: 'low', walls: 'brick', wall: '#b5663f', windows: 'plain', roof: '#56504b', front: EAST, plinth: 0.9,
    openings: { front: [{ at: 3.8, w: 1.6, h: 1.2, y: 2, awning: '#b0584c' }, { at: 8.4, w: 1.6, h: 1.2, y: 2, awning: '#b0584c' }], left: door(BROWN) },
    garden: { street: [{ stones: 0.5, behind: 1.2, m: 11 }, { open: true, m: 1 }, { drive: 'slabs', m: 3 }, { drive: 'asphalt', m: 3.5 }], walk: 'slabs', left: { shrubs: 2 }, right: { fence: 0.9, colour: '#8a8478', rails: true }, plants: [[5.6, 4, 'thuja', 7], [6.8, 4, 'thuja', 7], [0, 1.5, 'thuja', 1.8], [1.5, 1.5, 'thuja', 1.6]] } },
  w1409178299: { ...RENDER, stepRail: WHITE, wall: '#e6cfa2', windows: 'cross', roof: '#6f3d31', ridge: 9, front: EAST, eaves: 4.1, roofHeight: 4.6, dormers: 1, dormer: 'shed', porch: 'hung', plinth: 1,
    openings: { front: [{ at: 2.9, w: 2, h: 1.4, y: 2.4, panes: 3, bars: true }, { at: 5.8, w: 0.7, h: 0.8, y: 3 }, { at: 7.5, w: 1, h: 2.1, y: 1.4, kind: 'door', colour: WHITE, panes: 2, main: true }, { at: 10, w: 1.5, h: 1.4, y: 2.4, panes: 2, bars: true }] },
    garden: { street: [{ fence: 0.9, colour: '#30352f', m: 14.3 }, { path: 'slabs', m: 1.6 }, { fence: 0.9, colour: '#30352f', m: 4.5 }, { drive: 'gravel', m: 7 }, { fence: 0.9, colour: '#30352f', m: 2 }, { open: true, m: 1 }], plants: [[-5, 2, 'leafy', 4], [-3, -1, 'bush', 2.5]] } },
  w1409179876: { plain: true, walls: 'brick', wall: '#b3965e', roof: '#c8603f', trim: WHITE, front: EAST, garage: WHITE },
  w1409347766: { ...GABLE, stepRail: '#8a3a32', walls: 'brick', wall: '#c0a266', trim: '#6e3329', windows: 'plain', roof: '#a9503f', front: EAST, plinth: 0.9,
    openings: {
      front: [{ at: 2, w: 1.3, h: 1.3, y: 1.9 }, { at: 3.9, w: 0.6, h: 0.6, y: 2.6 }, { at: 5.3, w: 1, h: 2.1, y: 1.1, kind: 'door', colour: '#55585c', main: true }, { at: 6.8, w: 0.6, h: 0.6, y: 2.6 }, { at: 8.9, w: 1.3, h: 1.3, y: 1.9 }],
      right: [{ at: 4.2, w: 0.7, h: 1.3, y: 1.9 }, { at: 4.8, w: 0.9, h: 1.2, y: 4.6, panes: 2 }],
    },
    garden: { street: [{ fence: 0.9, colour: '#8a4038', rails: true, m: 15 }, { path: 'slabs', m: 1.6 }, { fence: 0.9, colour: '#8a4038', rails: true, m: 9 }], right: { fence: 0.9, colour: '#8a4038', rails: true }, plants: [[9.5, 3.5, 'fruit', 4], [3, 1, 'bush', 1.5], [7.3, 1, 'bush', 1.5], [10.4, 1, 'bush', 1.7]] } },
  // the east side
  w1409185070: { ...GABLE, type: 'low', walls: 'brick', wall: '#c9c6bf', gable: '#2b2b2d', roof: '#55564e', chimneys: 2, front: WEST, porch: 'gabled', plinth: 0.6,
    openings: {
      front: [{ at: 3.3, w: 3.6, h: 1.4, y: 1.4, panes: 4, awning: '#7d2a2e' }, { at: 7.8, w: 1.5, h: 2.1, kind: 'door', colour: '#3a2422', panes: 2, main: true }, { at: 10.7, w: 0.9, h: 1.2, y: 1.7 }, { at: 13.3, w: 0.9, h: 1.2, y: 1.7 }],
      front2: [{ at: -1.7, w: 2.6, h: 2.1, kind: 'garage', colour: '#dfe2e6' }, { at: 2.5, w: 4.2, h: 2.2, kind: 'open', deep: 5.5 }],
    },
    garden: { street: [{ hedge: 1.3, m: 3 }, { drive: 'asphalt', m: 6.5 }, { wall: 0.5, colour: '#a39f92', behind: 1, m: 24 }], left: { hedge: 1.3 }, plants: [[17, 2.6, 'bush', 1.7]] } },
};

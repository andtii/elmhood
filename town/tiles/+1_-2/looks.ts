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
  w1408923446: { ...GABLE, type: 'low', walls: 'brick', wall: '#9c4f38', windows: 'cross', roof: '#3e4644', front: WEST, openings: { left: door('#e9e6de') }, plinth: 0.4, garden: { street: [{ drive: 'blocks', m: 4 }, { fence: 0.9, colour: WHITE, m: 12 }], plants: [[9, 3, 'bush', 1.2]] } },
  w1408923442: { plain: true, walls: 'brick', wall: '#9c4f38', roof: '#4a4643' },
  w1408923444: { ...GABLE, walls: 'brick', wall: '#b39a62', roof: '#4c4742', front: WEST, openings: { left: door(BROWN) }, roofWindows: 1, roofWindowSide: 'left', balcony: '#4aa39c', plinth: 1, garden: { street: [{ fence: 0.9, colour: PICKET, m: 12 }, { drive: 'asphalt', m: 4 }], plants: [[4, 2, 'bush', 2]] } },
  w1409178698: { ...GABLE, walls: 'brick', wall: '#a4543c', windows: 'cross', roof: '#3a3634', front: WEST, openings: { left: door('#5a3a22') }, porch: 'flat', dormers: 1, dormer: 'gabled', garden: { street: [{ drive: 'slabs', m: 7 }, { fence: 0.9, colour: PICKET, m: 13 }], plants: [[4.5, 4, 'leafy', 6], [10, 4, 'fruit', 4], [2, 6, 'bush', 1]] } },
  w1409178697: { ...RENDER, wall: '#dcdcd8', roof: '#9a4a38', chimneys: 0, front: WEST, openings: { right: door(BROWN) }, dormers: 1, dormer: 'shed', roofHeight: 3.4, plinth: 0.5, garden: { street: [{ wall: 0.6, colour: '#8f9092', m: 3 }, { path: 'slabs', m: 1.5 }, { wall: 0.6, colour: '#8f9092', behind: 0.9, m: 9 }, { drive: 'blocks', m: 4 }], plants: [[-1, 4, 'fruit', 4], [2, 5, 'fruit', 4.5]] } },
  w1409178696: { ...RENDER, wall: '#e6e6e4', roof: '#a84a35', front: WEST, openings: { left: door(BROWN) }, dormers: 1, dormer: 'gabled', carport: 'left', plinth: 0.7, garden: { street: [{ drive: 'slabs', m: 4 }, { hedge: 1.2, m: 14 }], plants: [[11, 4, 'leafy', 10]] } },
  w1409179875: { plain: true, walls: 'wood', wall: '#7d2226', trim: WHITE, garage: '#7c2219', garageDoors: 'wide' },
  // the west side from the north
  w1106018893: { ...GABLE, walls: 'brick', wall: '#a0523a', windows: 'plain', roof: '#3b3936', front: EAST, openings: { left: door(BROWN) }, balcony: '#33363a', plinth: 0.5, garden: { street: [{ fence: 0.9, colour: BLACK, m: 2 }, { path: 'slabs', m: 1.5 }, { fence: 0.9, colour: BLACK, m: 12 }], plants: [[8, 3, 'bush', 1.3]] } },
  w1408922675: { ...RENDER, wall: '#cdbf98', trim: BROWN, roof: '#6e4038', front: EAST, garden: { street: [{ stones: 0.8, behind: 1.6, m: 16 }], plants: [[1, 2, 'leafy', 7], [7, 2, 'leafy', 8]] } },
  w1408922620: { ...RENDER, wall: '#e2e3e3', roof: '#b9bcbd', front: EAST, openings: { left: door(GREY) }, porch: 'hung', dormers: 1, dormer: 'gabled', roofHeight: 4.2, garden: { street: [{ wall: 0.8, colour: '#4a4b4d', m: 5 }, { path: 'slabs', m: 1.6 }, { wall: 0.8, colour: '#4a4b4d', m: 5 }, { drive: 'asphalt', m: 4 }], plants: [[-1, 4, 'fruit', 4], [2, 2, 'bush', 0.8], [7, 2, 'bush', 0.8]] } },
  w1409168473: { plain: true, walls: 'render', wall: '#e8e8e4', trim: WHITE, roof: '#6b6e6e', garage: '#3c4644', garageDoors: 'wide' },
  w1408922621: { ...RENDER, wall: '#e0d3b4', trim: GREEN, roof: '#95503c', front: EAST, openings: { right: door(BROWN) }, dormers: 1, dormer: 'gabled', garden: { street: [{ stones: 0.6, m: 13 }, { drive: 'gravel', m: 3 }], plants: [[3, 4, 'fruit', 3], [7, 5, 'fruit', 3.5]] } },
  w1408922615: { ...RENDER, wall: '#ebebe6', roof: '#6b6e6e', front: EAST, openings: { right: door('#5a3a22') }, porch: 'hung', roofHeight: 4.7, garden: { street: [{ drive: 'gravel', m: 5 }, { wall: 0.7, colour: '#8f9092', m: 12 }], plants: [[3, 3, 'bush', 1.6], [6, 3, 'bush', 1.6]] } },
  w1408922622: { plain: true, walls: 'wood', wall: '#8f95a6', trim: WHITE, roof: '#4a4643', garage: WHITE, garageDoors: 'wide' },
  w1408922623: { ...BOARDS, wall: '#8f94a5', windows: 'plain', roof: '#453b38', front: EAST, openings: { right: door(BROWN) }, porch: 'gabled', plinth: 0.7, garden: { street: [{ fence: 0.9, colour: '#8b8378', m: 13 }, { drive: 'asphalt', m: 3 }], plants: [[5, 5, 'leafy', 8], [-1, 2, 'bush', 2.6]] } },
  w1409184791: { ...BOARDS, wall: '#d9b850', roof: '#8a3f30', front: EAST, openings: { right: door('#e9e6de') }, porch: 'hung', plinth: 0.8, garden: { street: [{ drive: 'asphalt', m: 3 }, { fence: 0.8, colour: GREEN, m: 11 }], plants: [[4, 3, 'bush', 2.4], [7, 3, 'bush', 1.6]] } },
  w1409184798: { ...BOARDS, wall: '#8fa588', roof: '#35373a', front: EAST, openings: { right: door('#e9e6de') }, porch: 'hung', roofHeight: 3.4, plinth: 0.8, garden: { street: [{ fence: 0.6, colour: BLACK, m: 10 }, { drive: 'gravel', m: 7 }], plants: [[7.5, 5, 'leafy', 6]] } },
  // Storgatan, the north side from the west: their long sides to the street
  w554354788: { walls: 'brick', wall: '#8a4a38', trim: WHITE, windows: 'cross', roof: '#3a4246', roofShape: 'gabled', roofHeight: 4 },
  w1106018895: { ...BOARDS, type: 'low', wall: '#e6e6e0', windows: 'plain', roof: '#33353b', door: WHITE, chimneys: 0, front: SOUTH, garden: { street: [{ drive: 'gravel', m: 3 }, { hedge: 1.6, m: 15 }] } },
  w1106018896: { ...GABLE, walls: 'brick', wall: '#a9502f', windows: 'plain', roof: '#2b2d31', door: BLACK, front: SOUTH, garden: { street: [{ fence: 0.8, colour: BLACK, behind: 2, m: 3 }, { drive: 'blocks', m: 3 }, { fence: 0.8, colour: BLACK, m: 12 }], plants: [[10, 4, 'fruit', 3]] } },
  w1408923441: { ...GABLE, walls: 'brick', wall: '#b0685a', windows: 'plain', roof: '#8a857a', front: SOUTH, garden: { street: [{ fence: 0.9, colour: '#a8483f', m: 13 }, { open: true, m: 3 }], plants: [[-1, 4, 'birch', 12], [3, 3, 'bush', 1.8], [6, 3, 'bush', 1.6], [9, 3, 'bush', 1.8]] } },
  // the south side
  w1408922624: { ...GABLE, type: 'low', walls: 'brick', wall: '#b8965a', windows: 'plain', roof: '#4a4240', door: WHITE, front: NORTH, garage: '#b5602c', garageSide: 'left', garden: { street: [{ drive: 'slabs', m: 4 }, { wall: 0.6, colour: '#8b8d7e', behind: 1.5, m: 16 }], plants: [[-1, 5, 'birch', 13], [9, 4, 'bush', 2]] } },
  w1409175617: { ...RENDER, wall: '#e2e2e0', windows: 'cross', roof: '#34383e', door: BLACK, front: NORTH, porch: 'gabled', dormers: 1, dormer: 'gabled', roofHeight: 3.6, plinth: 0.7, garden: { street: [{ stones: 0.7, behind: 1.1, m: 6 }, { path: 'slabs', m: 1.5 }, { stones: 0.7, behind: 1.1, m: 9 }, { fence: 0.8, colour: WHITE, m: 2 }], plants: [[12, 5, 'fruit', 4.5]] } },
  w1409178300: { ...GABLE, walls: 'brick', wall: '#c9a878', roof: '#6e4038', door: '#5a3a22', front: NORTH, porch: 'flat', dormers: 1, dormer: 'gabled', roofHeight: 4, plinth: 0.8, garden: { street: [{ wall: 0.3, colour: '#a3a19a', m: 6 }, { path: 'slabs', m: 1.5 }, { wall: 0.3, colour: '#a3a19a', m: 7 }], plants: [[1.5, 4, 'bush', 2.2], [10, 4, 'bush', 2.2], [12, 4, 'bush', 1.8]] } },
  // Trädgårdsgatan, the north side from the west: the gable to the street
  w1408922616: { ...RENDER, type: 'two', wall: '#e4e4e2', windows: 'plain', roof: '#5a5d60', chimneys: 0, front: SOUTH, openings: { left: door('#e9e6de') }, plinth: 1, garden: { street: [{ hedge: 1.2, m: 7 }, { hedge: 1.8, m: 7 }], plants: [[3, 3, 'thuja', 1.8], [6, 3, 'thuja', 1.6]] } },
  w1409178699: { ...RENDER, type: 'low', roofShape: 'gabled', ridge: NORTH, wall: '#dededa', windows: 'plain', roof: '#2f3236', chimneys: 0, front: SOUTH, openings: { left: door(BROWN) }, garden: { street: [{ wall: 0.4, colour: '#a3a19a', m: 10 }, { hedge: 1.5, m: 5 }] } },
  w1409178302: { ...RENDER, wall: '#e0ded6', windows: 'cross', roof: '#a5483a', front: SOUTH, openings: { right: door(BROWN) }, dormers: 1, dormer: 'gabled', balcony: '#e8e6dc', garden: { street: [{ hedge: 1.6, m: 14 }] } },
  // the south side
  w1409178994: { ...BOARDS, ridge: NORTH, wall: '#54565a', windows: 'cross', roof: '#303236', door: WHITE, front: NORTH, porch: 'balcony', roofHeight: 4.2, garden: { street: [{ hedge: 1.2, m: 3 }, { drive: 'slabs', m: 4 }, { fence: 0.8, colour: PICKET, m: 10 }], plants: [[7, 4, 'fruit', 3], [-2, 4, 'leafy', 7]] } },
  w1409178700: { ...BOARDS, wall: '#7d1f22', roof: '#38332f', front: NORTH, openings: { left: door('#e9e6de') }, porch: 'flat', dormers: 1, dormer: 'gabled', garden: { street: [{ drive: 'slabs', m: 4 }, { fence: 0.8, colour: PICKET, m: 10 }], plants: [[7, 3, 'bush', 2.2]] } },
};

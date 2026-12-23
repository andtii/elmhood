// How the houses round Södra Krongatan, Södra Parkgatan and Dalgatan look, as seen in Street View in
// May 2026, and in June 2011 on Dalgatan and Östergatan (refs.md says what is seen and what is guessed).
// Walls' heights, roofs' pitches and ridges are the laser's where it could measure; a line gives them
// only where it couldn't.
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#efeeea', GREY = '#7a8286', BLACK = '#1e1f21', BROWN = '#3a2a22', IRON = '#26282a', STONE = '#8f8b84';
/** None of these has any of it, unless its line says so. */
const BARE = { dormers: 0, bay: false, chimneys: 0, porch: 'steps', gable: false, garage: false } as const satisfies Partial<TileLook>;
/** Which way they look: Södra Krongatan's west side east, its east side west, Södra Parkgatan's houses north. */
const EAST = 79, WEST = 259, NORTH = 348, SOUTH = 168;

// three alike, the gable with the door and a balcony over it to the street
const THREE = { ...BARE, type: 'attic', walls: 'render', wall: '#eeeeea', trim: GREY, roof: '#7d8582', windows: 'plain', door: WHITE, front: WEST, porch: 'balcony' } as const satisfies TileLook;
// Södra Parkgatan's villas: broken roofs with a gable over the front
const VILLA = { ...BARE, type: 'attic', roofShape: 'gambrel', front: NORTH, dormers: 1, chimneys: 1, windows: 'cross', plinth: 0.6 } as const satisfies Partial<TileLook>;
// Dalgatan's long low houses
const LOW = { ...BARE, type: 'low', roofShape: 'flat' } as const satisfies Partial<TileLook>;
// the four-storey blocks, alike
const BLOCK = { wall: '#e2dcc8', walls: 'render', trim: '#8c8f8c', windows: 'split', roof: '#3a4448', roofShape: 'gabled' } as const satisfies TileLook;

export const looks: HouseLooks = {
  // Södra Krongatan, the east side from the north
  w552873181: { ...BARE, type: 'attic', roofShape: 'gambrel', walls: 'render', wall: '#c4c3bd', trim: WHITE, roof: '#4a443e', windows: 'cross', chimneys: 1, dormers: 1, dormer: 'gabled', plinth: 0.6, front: WEST, garden: { street: [{ hedge: 2, m: 6 }, { path: 'gravel', m: 1.5 }, { hedge: 2, m: 5 }, { drive: 'gravel', m: 4 }] } },
  w552873182: { ...BARE, type: 'two', walls: 'wood', boards: 'lying', wall: '#e4e4e0', trim: BLACK, roof: '#3a3f42', windows: 'plain', door: BLACK, front: WEST, chimneys: 1, porch: 'balcony', garden: { street: [{ drive: 'slabs', m: 5 }, { hedge: 1.3, m: 13 }] } },
  w1408861639: { ...THREE, garden: { street: [{ open: true, m: 8 }, { drive: 'slabs', m: 4 }] } },
  w1408861640: { ...THREE, garden: { street: [{ open: true, m: 8 }, { drive: 'slabs', m: 4 }] } },
  w1408861638: { ...THREE, garden: { street: [{ open: true, m: 8 }, { drive: 'slabs', m: 4 }] } },
  // the west side
  w552873178: { ...BARE, type: 'two', walls: 'wood', boards: 'standing', wall: '#e6c878', trim: WHITE, roof: '#2c2e30', windows: 'split', chimneys: 1, dormers: 1, dormer: 'shed', plinth: 0.5, front: EAST, openings: { right: [{ at: 1.8, w: 0.95, h: 2.05, kind: 'door', colour: BROWN, main: true }, { at: 5.4, w: 1.1, h: 1.2, panes: 2 }] },
    garden: { street: [{ fence: 0.9, colour: IRON, mesh: true, pillars: STONE, m: 17 }, { path: 'slabs', m: 1.5, gate: { h: 0.9, colour: IRON, iron: true } }, { fence: 0.9, colour: IRON, mesh: true, pillars: STONE, m: 5.5 }, { open: true, m: 7 }], plants: [[15.5, 3, 'spruce', 8], [18, 3.5, 'spruce', 9]] } },
  w552873177: { ...BARE, type: 'attic', walls: 'wood', boards: 'standing', wall: '#ece9e4', trim: WHITE, roof: '#3a3533', windows: 'split', chimneys: 1, plinth: 0.5, front: EAST, garden: { street: [{ drive: 'gravel', m: 3 }, { hedge: 2, m: 6 }, { path: 'gravel', m: 1.3 }, { hedge: 2, m: 6 }] } },
  w552873176: { ...BARE, type: 'low', walls: 'brick', wall: '#a8693c', gable: '#22262a', trim: '#8a6a48', roof: '#5a4a3e', windows: 'plain', door: '#9a4a20', chimneys: 1, plinth: 0.8, front: EAST, garden: { street: [{ open: true, m: 6 }, { fence: 0.8, colour: IRON, rails: true, m: 14 }, { drive: 'gravel', m: 8.5 }] } },
  // the south stretch, from the west
  w552873191: { ...BARE, type: 'attic', walls: 'render', wall: '#e6e4da', trim: BROWN, roof: '#b5573a', windows: 'cross', chimneys: 1, dormers: 1, dormer: 'shed', plinth: 0.4, front: SOUTH, garden: { street: [{ fence: 0.9, colour: IRON, mesh: true, m: 12 }, { drive: 'gravel', m: 4 }] } },
  w552873190: { ...BARE, walls: 'brick', wall: '#d6cec2', trim: '#4a2220', roof: '#5a2f28', windows: 'plain', door: '#5a3a22', chimneys: 1, plinth: 0.7, front: SOUTH, garden: { street: [{ drive: 'gravel', m: 4 }, { fence: 0.8, colour: IRON, iron: true, m: 15 }] } },
  w552873189: { ...BARE, walls: 'render', wall: '#b99a63', trim: WHITE, roof: '#8a3f30', windows: 'split', door: WHITE, front: EAST, porch: 'hung', chimneys: 1, plinth: 0.6 },
  // behind them
  w552873188: { plain: 'carport', front: SOUTH, wall: '#dcdcd8', trim: WHITE, roof: '#8a5548' },
  w552873186: { ...BARE, type: 'attic', roofShape: 'gambrel', walls: 'wood', boards: 'standing', wall: '#d9b77c', trim: WHITE, roof: '#7a2e28', windows: 'cross', door: '#7c2219', front: EAST, porch: 'gabled', chimneys: 2, dormers: 1, dormer: 'shed', garden: { street: [{ drive: 'gravel', m: 7 }, { hedge: 2, m: 15 }] } },
  w552873187: { plain: true, roofShape: 'gambrel', wall: '#d9b27a', trim: WHITE, roof: '#8a3028', front: EAST, garage: WHITE, garageDoors: 2 },
  // Södra Parkgatan, from the west
  w552873183: { ...VILLA, walls: 'render', wall: '#dedbd0', trim: BLACK, roof: '#7a4a35', door: '#5a3a22', porch: 'gabled', garden: { street: [{ drive: 'gravel', m: 4 }, { fence: 0.9, colour: IRON, iron: true, m: 5 }, { path: 'gravel', m: 1.5 }, { fence: 0.9, colour: IRON, iron: true, m: 11 }], plants: [[8, 4, 'bush', 1.4], [11, 4, 'bush', 1.6]] } },
  w552873184: { ...VILLA, walls: 'brick', wall: '#b9603c', trim: BROWN, roof: '#2b2b29', door: BROWN, garden: { street: [{ drive: 'gravel', m: 4, gate: { h: 1.4, colour: '#b9bec0', iron: true } }, { stones: 0.4, behind: 1.1, m: 6 }, { path: 'gravel', m: 1.5 }, { stones: 0.4, behind: 1.1, m: 8 }] } },
  w552873185: { ...VILLA, walls: 'brick', wall: '#c0a06a', trim: '#6e2a28', roof: '#7d2f28', plinth: 0.8, garden: { street: [{ fence: 1, colour: IRON, iron: true, pillars: STONE, m: 15 }, { drive: 'gravel', m: 4 }], plants: [[3, 4, 'bush', 1], [6, 4, 'bush', 1], [9, 4, 'bush', 1]] } },
  // Dalgatan, the west side: long and low, brick under a flat roof, and one with its gable to the street
  w1106018892: { ...LOW, walls: 'brick', wall: '#ab5a3f', sides: { left: { wall: '#dcdad2' } }, trim: WHITE, windows: 'split', chimneys: 1, roof: '#2b2b2b', plinth: 0.4, front: EAST, garden: { street: [{ wall: 0.6, m: 15 }, { drive: 'slabs', m: 5 }], plants: [[4, 2.5, 'bush', 0.9], [7, 2.5, 'bush', 0.9], [10, 2.5, 'bush', 0.9]] } },
  w1106018891: { ...LOW, walls: 'brick', wall: '#a4523a', trim: WHITE, windows: 'split', chimneys: 1, roof: '#3f3835', front: EAST, garden: { street: [{ fence: 1.2, boards: true, colour: BROWN, m: 3 }, { drive: 'asphalt', m: 5, deep: 5 }, { wall: 1.5, colour: '#a4523a', m: 2.5 }, { open: true, m: 1.5 }], plants: [[5, 4, 'leafy', 9]] } },
  w1106018890: { plain: true, wall: '#a4523a', walls: 'brick', roof: '#4a4a48', roofShape: 'flat' },
  w1106018894: { ...BARE, type: 'low', walls: 'brick', wall: '#b0623f', trim: '#e8dcb0', roof: '#55504a', windows: 'plain', door: BROWN, front: 93, chimneys: 1, garage: BROWN, garden: { street: [{ wall: 0.7, colour: '#8e4434', m: 12 }, { drive: 'slabs', m: 7 }], plants: [[3, 4, 'shed']] } },
  // the east side
  w1106018897: { ...BARE, type: 'attic', walls: 'brick', wall: '#a9563d', gable: '#8fb0c6', trim: WHITE, roof: '#9c4f38', windows: 'split', chimneys: 1, front: WEST, garden: { street: [{ open: true, m: 1.5 }, { hedge: 1.5, m: 17.5 }, { open: true, m: 1.5 }] } },
  w1408923443: { ...BARE, type: 'low', walls: 'brick', wall: '#9a4b35', trim: WHITE, roof: '#4a4643', windows: 'split', plinth: 0.8, front: WEST, garden: { street: [{ drive: 'asphalt', m: 6 }, { stones: 0.5, behind: 1.6, m: 11 }] } },
  // Östergatan: two of a kind, a low gable to the street over a raised cellar
  w1408923439: { ...BARE, type: 'low', walls: 'brick', wall: '#cdb48a', gable: '#6b2f2b', trim: WHITE, roof: '#7d736a', windows: 'split', chimneys: 1, front: EAST, plinth: 0.9,
    // (the gable is some 7.5 m wide in life, 9.4 here: places are shares of it. The left wall beyond 5 m from the street, its door too, is a guess)
    openings: {
      front: [{ at: 6.9, w: 2.3, h: 2, y: -1.4, kind: 'garage', colour: '#5b4030' }, { at: 6.9, w: 1.3, h: 1.45, y: 1.6, panes: 2 }],
      left: [{ at: 3, w: 1.2, h: 1.2, y: 1.7 }, { at: 7, w: 0.95, h: 2.05, kind: 'door', main: true }, { at: -3.8, w: 0.7, h: 0.75, y: 2.1 }, { at: -1.7, w: 1.3, h: 1.3, y: 1.6, awning: '#b8743c' }],
    },
    garden: { street: [{ path: 'slabs', m: 1.5 }, { fence: 0.7, colour: BROWN, rails: true, m: 9 }, { drive: 'asphalt', m: 5 }] } },
  w1408923447: { ...BARE, type: 'low', walls: 'render', wall: '#e8e8e4', gable: '#55585d', trim: WHITE, roof: '#3b3e42', windows: 'split', chimneys: 2, front: EAST, garden: { street: [{ stones: 0.4, behind: 1.5, m: 13.5 }, { bed: 0.4, m: 1 }, { drive: 'gravel', m: 3 }, { hedge: 2, m: 4.5 }] } },
  // the flats
  w553840429: { ...BLOCK, walls: 'brick', wall: '#c2a068', roof: '#34373a', roofHeight: 2.1 },
  w553840430: BLOCK,
  w553840431: { ...BLOCK, roofHeight: 2.1 },
  w553840432: { ...BLOCK, walls: 'brick', wall: '#bf9a5e', roof: '#33383c', roofHeight: 2.2 },
  w553840433: { plain: true, wall: '#a9b8ae', trim: WHITE },
};

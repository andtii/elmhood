// How the houses round Gärdesgatan, Kungsgatan and Södra Esplanaden look, as seen in Street View (refs.md
// says when, what is seen and what is guessed). Walls' heights, roofs' pitches and ridges are the laser's
// where it could measure; a line gives them only where it couldn't.
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#efeeea', BLACK = '#1e1f21', BROWN = '#3a2a22', IRON = '#26282a';
/** None of these has any of it, unless its line says so. */
const BARE = { dormers: 0, bay: false, chimneys: 0, porch: 'steps', gable: false, garage: false } as const satisfies Partial<TileLook>;
/** Which way they look: the streets run a little east of north. */
const EAST = 99, WEST = 279, NORTH = 9, SOUTH = 189;

// Gärdesgatan's brick houses of one kind: a steep roof along the street, a high plinth, the way in at a gable
const STEEP = { ...BARE, type: 'attic', walls: 'brick', plinth: 0.8 } as const satisfies Partial<TileLook>;
// the same where the laser has no measure: as the one it has
const UNMEASURED = { ridge: NORTH, roofHeight: 4 } as const satisfies Partial<TileLook>;
// Kungsgatan's: the long side to the street, the door in it under a small roof
const VILLA = { ...BARE, type: 'attic', walls: 'brick', trim: WHITE, windows: 'split', chimneys: 1, porch: 'hung', plinth: 0.6 } as const satisfies Partial<TileLook>;
/** The way in is in the middle of a gable, not towards the street. Where along it, and the windows by it, are guesses. */
const door = [{ at: 2.2, w: 1.1, h: 1.2, panes: 2 }, { at: 4.6, w: 0.95, h: 2.05, kind: 'door', main: true }] as const;
/** Björnstigen bends: its houses look east by south; Södra Esplanaden's east side looks west. */
const BJORN = 108, WEST_E = 270;
// two blocks of flats of one kind
const RED = { walls: 'brick', trim: WHITE, windows: 'plain' } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  // Gärdesgatan, the east side from the north
  w1408920748: { ...STEEP, wall: '#cdb36e', trim: WHITE, roof: '#8a3a30', windows: 'split', front: WEST, porch: 'balcony', openings: { right: door }, garden: { street: [{ drive: 'asphalt', m: 4 }, { fence: 0.9, colour: '#8c8f8c', rails: true, m: 13 }, { path: 'gravel', m: 1.5 }] } },
  w1408920747: { plain: true, wall: '#2b2a28', walls: 'wood', roof: '#3a3a3a', garage: WHITE, garageDoors: 'wide' },
  w1408920749: { ...STEEP, ...UNMEASURED, wall: '#c4c1b8', trim: '#2f4a36', roof: '#333434', windows: 'split', chimneys: 1, front: WEST, porch: 'balcony', openings: { right: door }, garden: { street: [{ fence: 0.9, colour: '#6b4a35', m: 14 }, { drive: 'slabs', m: 4 }] } },
  w1408920750: { plain: true, wall: '#5f8a70', walls: 'wood', boards: 'standing', trim: '#2f5a45', roof: '#6b5a4a', roofShape: 'gabled', ridge: WEST, front: WEST, garage: WHITE },
  // its neighbour, built onto w1408920751: two black doors and an open passage by the house, under a flat roof with a deep black edge
  lm1681_5656: { plain: true, wall: '#dcdcd6', walls: 'wood', trim: '#2b2f33', roof: '#2b2f33', roofShape: 'flat', band: '#2b2f33', front: WEST, openings: { front: [{ at: 1.4, w: 2.2, h: 1.9, kind: 'garage', colour: '#2b2f33' }, { at: 3.85, w: 2.2, h: 1.9, kind: 'garage', colour: '#2b2f33' }, { at: 5.75, w: 1, h: 1.95, kind: 'open', deep: 3 }] } },
  w1408920751: { ...STEEP, wall: '#d8d6cf', gable: '#2f3133', trim: BLACK, roof: '#7d4234', windows: 'split', chimneys: 1, front: WEST, porch: 'flat', plinth: 0.5, openings: { right: door }, garden: { street: [{ drive: 'asphalt', m: 5.4 }, { open: true, m: 1.2 }, { stones: 0.7, behind: 1.3, m: 11 }, { path: 'slabs', m: 1.3, gate: { h: 0.9, colour: '#5a5f5c', iron: true } }, { stones: 0.7, behind: 1.3, m: 2 }], plants: [[3, 4, 'spruce', 8], [7, 4, 'bush', 1.8]] } },
  w1408920754: { ...BARE, stepRail: '#1f2022', type: 'low', walls: 'wood', boards: 'standing', wall: '#d9a448', trim: WHITE, roof: '#3a3633', windows: 'split', door: WHITE, chimneys: 1, front: WEST, porch: 'hung', plinth: 0.4, garden: { street: [{ drive: 'blocks', m: 5 }, { hedge: 1, m: 14 }] } },
  w1408920752: { ...BARE, type: 'low', walls: 'brick', wall: '#c9c6bb', trim: WHITE, roof: '#b5523a', windows: 'split', door: '#8c8f8c', chimneys: 1, front: WEST, porch: 'hung', plinth: 0.6, garden: { street: [{ wall: 0.4, colour: '#8f9092', m: 7 }, { path: 'slabs', m: 1.5 }, { wall: 0.4, colour: '#8f9092', m: 9 }], right: { hedge: 1 }, plants: [[3, 2.5, 'bush', 1], [9, 2.5, 'bush', 1]] } },
  // the west side
  w1408918127: { plain: true, wall: '#d8c08c', walls: 'wood', roof: '#8c8f8c', roofShape: 'flat', garage: BLACK },
  w1408918123: { ...BARE, type: 'low', roofShape: 'hipped', walls: 'brick', wall: '#d3b478', trim: WHITE, roof: '#33363b', windows: 'plain', chimneys: 1, front: EAST, plinth: 0.2, garden: { street: [{ open: true, m: 16 }, { drive: 'asphalt', m: 5 }], plants: [[3, 2, 'bush', 0.7], [6, 2.5, 'bush', 1.2], [1, 5, 'thuja', 7]] } },
  w1408918125: { plain: true, wall: '#8f8570', walls: 'wood', roof: '#4a4a48', garage: WHITE, garageDoors: 2 },
  w1408918124: { ...STEEP, ...UNMEASURED, wall: '#a99b82', trim: WHITE, roof: '#2d3033', windows: 'split', chimneys: 1, front: EAST, porch: 'hung', openings: { right: door }, garden: { street: [{ stones: 0.7, m: 14 }, { drive: 'slabs', m: 5 }], plants: [[4, 3, 'bush', 1.4], [8, 3, 'bush', 1.2]] } },
  w1408918131: { ...STEEP, ...UNMEASURED, walls: 'render', wall: '#dedbd0', trim: BROWN, roof: '#2c2e31', windows: 'split', door: '#5a3a22', chimneys: 1, dormers: 1, dormer: 'shed', front: EAST, plinth: 0.7, garden: { street: [{ drive: 'slabs', m: 4 }, { fence: 0.8, colour: IRON, iron: true, on: { wall: 0.4, colour: '#a3a19a' }, pillars: '#a3a19a', m: 6 }, { path: 'slabs', m: 1.5 }, { fence: 0.8, colour: IRON, iron: true, on: { wall: 0.4, colour: '#a3a19a' }, pillars: '#a3a19a', m: 7 }], plants: [[2, 6, 'leafy', 9], [11, 6, 'leafy', 10]] } },
  w1408918132: { plain: 'carport', roofShape: 'gabled', wall: '#8d8f90', walls: 'wood', roof: '#4a4a48' },
  // Kungsgatan, the west side from the north
  w1408922127: { ...VILLA, ridge: NORTH, wall: '#c9a25c', roof: '#34373c', windows: 'plain', door: WHITE, front: EAST, porch: 'flat', plinth: 0.7, garden: { street: [{ drive: 'slabs', m: 4 }, { wall: 0.3, colour: '#a3a19a', m: 4 }, { path: 'slabs', m: 1.6, gate: { h: 0.9, colour: '#25262a', iron: true } }, { open: true, m: 9 }] } },
  w1408922122: { ...VILLA, stepRail: '#1f2022', ridge: NORTH, walls: 'wood', boards: 'lying', wall: '#e9e8e2', roof: '#40382f', door: '#7c2219', front: EAST, garden: { street: [{ fence: 0.9, colour: IRON, iron: true, m: 7 }, { path: 'slabs', m: 1.5 }, { fence: 0.9, colour: IRON, iron: true, m: 7 }], plants: [[2, 3, 'bush', 1], [4, 3, 'bush', 1], [10, 3, 'bush', 1]] } },
  w1408922128: { ...VILLA, stepRail: '#1f2022', wall: '#b0533a', roof: '#45484c', door: BROWN, front: EAST, garden: { street: [{ drive: 'gravel', m: 3.5 }, { hedge: 1, m: 6 }, { path: 'slabs', m: 1.5 }, { hedge: 1, m: 6 }] } },
  w1408922125: { ...VILLA, wall: '#dfdcd2', trim: '#5a2a20', roof: '#a8412f', windows: 'plain', door: WHITE, front: EAST, dormers: 1, dormer: 'shed', garden: { street: [{ hedge: 1.3, m: 4 }, { path: 'slabs', m: 1.4 }, { hedge: 1.3, m: 9 }, { drive: 'asphalt', m: 3.5 }] } },
  w1408922130: { ...VILLA, wall: '#dedbd2', roof: '#3b3e42', front: EAST, porch: 'gabled', dormers: 1, dormer: 'shed', garden: { street: [{ drive: 'blocks', m: 4 }, { fence: 0.8, colour: BROWN, m: 13 }] } },
  w1408922123: { plain: true, walls: 'wood', wall: '#e6e6e2', trim: WHITE, roof: '#7a3f34' },
  // the east side
  w1409183097: { ...VILLA, wall: '#dcd9cf', roof: '#4b3b38', front: WEST, dormers: 1, dormer: 'shed', porch: 'steps', garden: { street: [{ drive: 'asphalt', m: 4 }, { fence: 0.8, colour: IRON, iron: true, behind: 1, m: 14 }] } },
  w1409183100: { ...VILLA, roofShape: 'gabled', wall: '#cfcec6', roof: '#453d38', door: '#7c2219', front: WEST, dormers: 1, dormer: 'shed', plinth: 0.7, garden: { street: [{ drive: 'gravel', m: 3.5 }, { stones: 0.6, m: 7 }, { path: 'slabs', m: 1.5 }, { stones: 0.6, m: 6 }], plants: [[4, 1.5, 'flowers'], [8, 1.5, 'flowers']] } },
  // the glazed porch at the south gable of w1409178995, whose house stands in the next tile (+1_-3)
  w1409180427: { plain: true, walls: 'wood', wall: BROWN, trim: BROWN, roof: '#3a3633', roofShape: 'flat', front: WEST, openings: { front: [{ at: 0.95, w: 1.35, h: 1.6, y: 0.7 }, { at: 2.5, w: 1.35, h: 1.6, y: 0.7 }, { at: 4.1, w: 1.35, h: 1.6, y: 0.7 }, { at: 5.7, w: 1.35, h: 1.6, y: 0.7 }], right: [{ at: 1.4, w: 0.95, h: 2.05, kind: 'door', colour: BROWN, panes: 1 }, { at: 3.4, w: 1.6, h: 1.6, y: 0.7 }, { at: 5.3, w: 1.6, h: 1.6, y: 0.7 }] } },
  // Jonsgatan
  w1408923586: { ...BARE, homes: 5, type: 'low', walls: 'brick', wall: '#84493a', trim: '#e8dcb0', roof: '#b5604a' },
  // Södra Esplanaden, the west side from the north, with the shops
  w1408915552: { wall: '#a2a2a4', walls: 'render', trim: WHITE, windows: 'split', roof: '#a8583c', plinth: 0.7 },
  w1408915553: { wall: '#9a9da6', walls: 'brick', trim: WHITE, windows: 'split', roof: '#46393d' },
  w1489515669: { wall: '#84412f', walls: 'brick', trim: '#8c8f8c', roof: '#8c8f8c', roofShape: 'flat' },
  // the east side
  w1408916572: { wall: '#d9996c', walls: 'render', trim: '#5a2a20', windows: 'split', roof: '#3b3a38' },
  w1408916570: { plain: 'carport', roofShape: 'gabled', wall: '#e6e6e2', trim: WHITE, roof: '#3a3a3a' },
  w1408916564: { ...BARE, type: 'two', walls: 'brick', wall: '#b59a5e', trim: WHITE, roof: '#57302b', windows: 'plain', door: '#8c8f8c', chimneys: 1, front: WEST_E, balcony: '#d3c295', roofWindows: 2, plinth: 0.6, garden: { street: [{ wall: 0.4, colour: '#8f9092', behind: 1, m: 9 }, { path: 'slabs', m: 1.8 }, { wall: 0.4, colour: '#8f9092', behind: 1, m: 9 }] } },
  w1408916567: { ...BARE, type: 'two', walls: 'render', wall: '#e6d6ab', trim: WHITE, roof: '#7d4435', windows: 'plain', door: '#8c8f8c', dormers: 1, dormer: 'shed', front: WEST_E, porch: 'hung', plinth: 0.8, garden: { street: [{ hedge: 1, m: 9 }, { path: 'slabs', m: 1.8 }, { hedge: 1, m: 9 }] } },
  // Björnstigen
  w1408888990: { ...BARE, type: 'attic', walls: 'render', wall: '#e8e6e0', gable: '#3a2c26', trim: BROWN, roof: '#6b625c', windows: 'plain', front: BJORN, dormers: 1, garden: { street: [{ shrubs: 1.4, m: 21 }, { open: true, m: 12 }], plants: [[2, 5, 'pine', 4], [6, 5, 'pine', 4], [13, 5, 'spruce', 12]] } },
  w1409192747: { ...BARE, type: 'attic', roofShape: 'gabled', walls: 'brick', wall: '#a84f3c', gable: '#33291f', trim: WHITE, roof: '#5f544b', windows: 'plain', door: WHITE, chimneys: 1, front: BJORN, roofWindows: 2, plinth: 0.3, garden: { street: [{ drive: 'asphalt', m: 4 }, { hedge: 1, m: 9 }, { path: 'slabs', m: 2.5 }, { hedge: 1, m: 4 }] } },
  // Tallgatan
  w1408918130: { ...BARE, stepRail: '#1f2022', type: 'attic', walls: 'render', wall: '#eeece6', trim: WHITE, roof: '#5b4a40', windows: 'split', chimneys: 1, front: EAST, roofWindows: 1, plinth: 0.5, garden: { street: [{ fence: 0.8, colour: WHITE, m: 4 }, { path: 'slabs', m: 1.5 }, { stones: 0.5, behind: 1.6, m: 9 }] } },
  w1408922126: { plain: 'carport', roofShape: 'gabled', walls: 'wood', wall: '#e6e6e2', trim: WHITE, roof: '#b5644a' },
  // the flats and their carports
  w1408916565: { ...BARE, type: 'two', walls: 'render', wall: '#e6dab4', trim: WHITE, roof: '#b04f3c', windows: 'split', door: '#7c2219', chimneys: 2, front: WEST_E, roofWindows: 1, porch: 'hung', plinth: 0.6, garden: { street: [{ hedge: 0.9, m: 9 }, { path: 'slabs', m: 1.8 }, { hedge: 0.9, m: 9 }] } },
  w1192364639: { wall: '#e3c88f', walls: 'render', trim: WHITE, windows: 'split', roof: '#5a3a34', plinth: 0.8 },
  w1192364640: { wall: '#e2c48a', walls: 'render', trim: BROWN, windows: 'plain', roof: '#5b4a40', plinth: 1.5 },
  w1192364637: { ...RED, wall: '#9a4f38', roof: '#6e3a30', plinth: 0.7 },
  w1192364638: { ...RED, wall: '#8f4a35', roof: '#4b3f3c', plinth: 1.5 },
  w1408915549: { wall: '#d9d6cb', walls: 'render', gable: '#a5583c', trim: '#5a2a20', windows: 'split', roof: '#54403a', plinth: 0.7 },
  w1408915543: { ...BARE, type: 'two', wall: '#9a9ea3', walls: 'brick', trim: WHITE, windows: 'split', roof: '#4a403c' },
  w1408914122: { plain: 'carport', roofShape: 'gabled', wall: '#a9644a', walls: 'brick', trim: '#e8dcb0', roof: '#c4573d' },
  w1192364641: { wall: '#b0935f', walls: 'brick', trim: WHITE, windows: 'plain', roof: '#b4583a', plinth: 1 },
};

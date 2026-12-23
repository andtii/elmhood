// How the houses at Fjällgatan's turning place look, as seen in Street View (refs.md says what is seen and what is guessed).
// How high the walls and the ridge are is the laser's (heightSource 'laser').
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#efeeea', DARK = '#1d2a30', METAL = '#26282b', BLOCK = '#9b9b97';
/** None of these has any of it, unless its line says so. */
const BARE = { roofShape: 'gabled', dormers: 0, bay: false, porch: 'steps', garage: false, windows: 'plain', type: 'low', trim: WHITE } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  w1156948529: { ...BARE, front: 279, ridge: 9, chimneys: [{ at: 5, colour: '#303236', w: 0.9 }, { at: 6.5, colour: '#303236', w: 0.5, side: 'front' }], walls: 'brick', boards: 'standing', wall: '#dcdad6', upper: '#2b444c', upperFrom: 2, gable: '#2b444c', roof: '#2c2d35', door: WHITE, porch: 'hung', stepRail: WHITE, plinth: 0.5, eaves: 3.9,
    openings: { front: [{ at: 2.4, w: 1.05, h: 1.3, y: 2.1 }, { at: 5.5, w: 0.85, h: 1.3, y: 2.1 }, { at: 7.4, w: 0.9, h: 2.1, y: 1.4 }, { at: 8.5, w: 1, h: 2.1, y: 1.4, kind: 'door', colour: WHITE, main: true }, { at: 10.35, w: 1.05, h: 1.3, y: 2.1 },
      { at: 2.3, w: 2.7, h: 2, y: -0.5, kind: 'garage', colour: DARK }, { at: 4.7, w: 0.85, h: 2, y: -0.5, kind: 'door', colour: DARK }], left: [] },
    garden: { street: [{ wall: 0.8, colour: '#7a5a4c', m: 5 }, { drive: 'asphalt', m: 4 }, { path: 'slabs', m: 2.7 }, { wall: 0.6, colour: '#4a4c4e', m: 10 }], left: { hedge: 1.8 },
      screens: [{ fence: 1.6, colour: '#2b444c', from: [15.3, -0.2], to: [18.9, -0.2] }],
      plants: [[10.4, 6, 'bush', 2], [12, 5, 'bush', 1.5], [15, 5, 'bush', 1.8], [11.5, 1.5, 'bush', 1.6], [6, 7, 'bush', 1.1], [19, 1.5, 'leafy', 4], [23, 2, 'spruce', 7]] } },
  w1156948531: { ...BARE, front: 190, ridge: 10, chimneys: [{ at: 3, colour: '#303236', w: 0.9 }, { at: 4.5, colour: '#303236', w: 0.5, side: 'right' }], walls: 'wood', boards: 'lying', gable: false, wall: '#d9a355', roof: '#77756f', door: WHITE, flat: { side: 'left', w: 4 }, plinth: 0.65, eaves: 2.9,
    openings: { front: [{ at: 2, w: 3.2, h: 1.2, y: 1, panes: 2 }, { at: 9.8, w: 2.1, h: 1.4, y: 1.1 }], right: [{ at: 1.45, w: 0.6, h: 0.45, y: 0.05 }, { at: 5.5, w: 0.95, h: 2.05, kind: 'door', colour: WHITE, main: true }] },
    garden: { buildings: [{ is: 'garage', along: [14.6, 18.6], out: [-1, -7], h: 2.3, roofShape: 'gabled', ridge: 'out', roofHeight: 1.2, walls: 'wood', boards: 'lying', wall: '#d9a355', roof: '#77756f', openings: { front: [{ at: 1.35, w: 2.4, h: 2, kind: 'gate', colour: WHITE }, { at: 3.25, w: 0.9, h: 2, kind: 'door', colour: WHITE }] } }],
      street: [{ open: true, m: 7 }, { hedge: 1.4, m: 5 }, { drive: 'asphalt', m: 4.5 }, { hedge: 1.4, m: 7 }], right: { hedge: 1.4 }, walk: 'slabs',
      plants: [[13, -1.5, 'bush', 1.8], [20, -8, 'leafy', 11], [18, -5, 'fruit', 3]] } },
  // north of the turning place
  w1156948533: { ...BARE, front: 279, ridge: 9, walls: 'brick', boards: 'lying', wall: '#c9c6c2', upper: '#23272a', upperFrom: 2.35, gable: '#23272a', roof: '#2c2e33', door: WHITE, stepRail: '#8d8a80', plinth: 0.7, eaves: 4.15, flat: { side: 'right', w: 3.7 },
    chimneys: [{ at: 4.1, colour: METAL, w: 0.9 }, { at: 5.5, colour: METAL, w: 0.5, side: 'front' }],
    openings: { front: [{ at: 2.05, w: 0.95, h: 1.2, y: 2.35 }, { at: 4.9, w: 0.75, h: 1.1, y: 2.35 }, { at: 6.55, w: 0.4, h: 2.1, y: 1.45 }, { at: 7.4, w: 0.95, h: 2.1, y: 1.45, kind: 'door', colour: WHITE, main: true }, { at: 9.3, w: 0.95, h: 0.95, y: 2.55 },
      { at: 1.9, w: 2.5, h: 2.1, y: -0.3, kind: 'garage', colour: '#1e1f21' }, { at: 4, w: 0.5, h: 0.4, y: 0.45 }, { at: 15.5, w: 3, h: 1.9, y: 1.6, panes: 4 }] },
    garden: { street: [{ drive: 'blocks', m: 3.5, deep: 5 }, { drive: 'blocks', m: 3.5 }, { path: 'slabs', m: 2.5 }, { wall: 0.9, colour: BLOCK, m: 20 }], left: { hedge: 2.4 }, right: { hedge: 1.5 }, plants: [[27, 9, 'mailbox']] } },
  w1156948534: { ...BARE, front: 279, ridge: 7, walls: 'brick', boards: 'standing', wall: '#cfcbc4', upper: '#221e1c', upperFrom: 1.5, gable: '#221e1c', roof: '#2b2d33', door: '#a8642f', stepRail: '#1e1f21', plinth: 0.4, eaves: 3.1, chimneys: [{ at: 3.5, colour: '#6b4a3c' }],
    openings: { front: [{ at: 2.1, w: 2.3, h: 1.2, y: 1.7, panes: 2, awning: '#4a4a4a' }, { at: 5.7, w: 0.8, h: 0.85, y: 1.9 }, { at: 8.1, w: 1, h: 2.1, y: 1, kind: 'door', colour: '#a8642f', main: true }, { at: 8.8, w: 0.3, h: 2.1, y: 1 }, { at: 10.8, w: 0.8, h: 0.9, y: 1.9 }, { at: 13.8, w: 2.1, h: 1.2, y: 1.6, panes: 2, awning: '#4a4a4a' },
      { at: 17.9, w: 3.8, h: 2.4, kind: 'open', deep: 1, back: [{ at: 0.6, w: 0.9, h: 2.1, y: 0, kind: 'door', colour: '#a5562a' }, { at: 2.5, w: 2.3, h: 2.1, y: 0, kind: 'garage', colour: '#a5562a' }] }] },
    garden: { street: [{ hedge: 1.6, m: 15 }, { drive: 'asphalt', m: 4.5 }, { open: true, m: 2 }, { hedge: 2.4, m: 3 }], left: { hedge: 1.6 }, right: { hedge: 2.4 }, walk: 'slabs', plants: [[9.8, 1, 'bush', 1.5], [12, 1.2, 'bush', 0.7], [14.5, 1.5, 'bush', 2.4], [-1, 1, 'bins']] } },
  // south of it, the gable to the street; …502's long side looks east over Västra Ringvägen
  w1156948502: { ...BARE, type: 'attic', front: 9, ridge: 9, walls: 'wood', boards: 'lying', wall: '#e6e8ea', trim: '#c9cbcc', roof: '#2d2f35', door: WHITE, plinth: 0.1, eaves: 2.7, chimneys: [{ colour: METAL, w: 0.5 }], dormerAt: [{ side: 'left', at: 5.8, w: 4.3, kind: 'shed', colour: '#e6e8ea' }],
    solar: [{ cols: 2, rows: 4, side: 'left', at: 1.8 }, { cols: 3, rows: 2, side: 'left', at: 9.7 }], balconies: [{ wall: 'front', at: 5.2, w: 2.3, y: 2.8, deep: 1.2, colour: '#4a4d50', posts: true }],
    openings: { front: [{ at: 5.2, w: 0.95, h: 2.1, y: 0.1, kind: 'door', colour: WHITE, main: true }, { at: 5.3, w: 1.7, h: 2, y: 2.85, panes: 2 }], left: [{ at: 6.1, w: 0.75, h: 1.05, y: 1.3 }, { at: 9.95, w: 2.45, h: 1.3, y: 1, panes: 3 }] },
    garden: { buildings: [{ is: 'garage', along: [10, 17.2], out: [6, 0.5], h: 2.5, walls: 'wood', boards: 'standing', wall: '#26272a', openings: { front: [{ at: 1.95, w: 3.5, h: 2.2, kind: 'open', deep: 5 }], left: [], right: [], back: [] } }],
      street: [{ hedge: 1, m: 10.5 }, { drive: 'asphalt', m: 4 }, { open: true, m: 4.5 }], walk: 'blocks', left: { hedge: 1.1 }, plants: [[0.8, 0.8, 'bush', 1.1], [2, 0.8, 'bush', 1.1], [3.3, 0.8, 'bush', 1.1], [1, 3, 'fruit', 2.5], [7.8, 2, 'bush', 2.6], [-0.6, -7.2, 'bush', 0.7], [-0.6, -4.9, 'bush', 0.7]] } },
  w1156948503: { ...BARE, type: 'attic', front: 9, ridge: 9, walls: 'wood', boards: 'standing', wall: '#6d8570', gable: '#6d8570', gableBoards: 'lying', roof: '#55504c', door: WHITE, eaves: 2.5, chimneys: 0, balconies: [{ wall: 'front', at: 4.7, w: 2.7, y: 2.9, deep: 1.2, colour: WHITE, bars: true, posts: true }],
    openings: { front: [{ at: 5.1, w: 0.95, h: 2.1, y: 0.15, kind: 'door', colour: WHITE, main: true }, { at: 7.7, w: 2.8, h: 1.5, y: 0.7, panes: 3 }, { at: 4.9, w: 2, h: 2, y: 2.95, panes: 2 }], left: [{ at: 6.4, w: 1.3, h: 0.6, y: 1.75 }, { at: 9.1, w: 0.8, h: 2, y: 0.3 }, { at: 11.9, w: 1.65, h: 2, y: 0.3, panes: 2 }] },
    garden: { buildings: [{ is: 'carport', along: [11.1, 15.6], out: [7, 1.7], h: 2.4, carportWalls: ['left'], wall: '#6d8570' }, { is: 'shed', along: [15.6, 20.5], out: [9.8, 5.8], faces: 'left', wall: '#6d8570' }],
      street: [{ stones: 1.2, behind: 1.8, m: 12.5 }, { drive: 'asphalt', m: 6 }, { open: true, m: 6 }], left: { hedge: 1.8 }, right: { hedge: 1.5 }, plants: [[6.6, 2.2, 'spruce', 2.7], [7.9, 2.2, 'spruce', 3.6], [9.3, 2.2, 'spruce', 2.7]] } },
};

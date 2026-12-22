// How the houses of Ljungvägen look, as seen in Street View (refs.md says what is seen and what is guessed).
// Heights, pitches and ridges are the laser's (heightSource 'laser') where it could measure; a line gives a roof's height
// where it got nothing, or where the eaves were seen lower than its walls.
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const BLACK = '#1e2022', WHITE = '#efeeea', GREY = '#a09a8c';
/** None of these has any of it, unless its line says so. */
const BARE = { roofShape: 'gabled', dormers: 0, bay: false, chimneys: 1, porch: 'steps', gable: false, garage: false, windows: 'plain', type: 'low', trim: WHITE } as const satisfies Partial<TileLook>;
/** The low brick houses by the turning places: the gable to the street, black boards in it, and a carport before its right part. */
const BRICK_GABLE = { ...BARE, walls: 'brick', boards: 'standing', gable: '#26262a', trim: BLACK, roof: '#27282b', plinth: 0.15 } as const satisfies Partial<TileLook>;
const FLAT_CARPORT = { plain: 'carport', roofShape: 'flat' } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  // the west end, round its turning place
  w1156948429: { ...BARE, front: 99, ridge: 9, walls: 'wood', boards: 'lying', wall: '#8f3a3c', gable: BLACK, band: BLACK, roof: '#25282c', door: WHITE, plinth: 0.25, eaves: 2.7,
    openings: { front: [{ at: 1.1, w: 1.65, h: 1.25, y: 1.1, panes: 2, awning: '#cbbfa6' }, { at: 2.95, w: 1.65, h: 1.25, y: 1.1, panes: 2, awning: '#cbbfa6' }, { at: 4.8, w: 1.65, h: 1.25, y: 1.1, panes: 2, awning: '#cbbfa6' }, { at: 6.3, w: 0.85, h: 2.05, kind: 'door', colour: WHITE, panes: 1 }],
      right: [{ at: 1.2, w: 0.6, h: 1.9, y: 0.4 }, { at: 3, w: 0.9, h: 1.9, y: 0.4 }, { at: 5.8, w: 0.95, h: 2.05, kind: 'door', colour: WHITE, main: true }], left: [] },
    garden: { street: [{ fence: 0.65, colour: GREY, m: 28 }, { drive: 'asphalt', m: 3.7 }, { open: true, m: 0.8 }], left: { hedge: 1 }, walk: 'asphalt',
      plants: [[20, -3, 'leafy', 12.5]] } },
  'lm-14954_9641': { ...FLAT_CARPORT, wall: '#232425', trim: BLACK },
  w1156948430: { ...BARE, front: 188, ridge: 8, type: 'attic', walls: 'wood', boards: 'standing', wall: '#c3c1b8', roof: '#2b2d30', door: WHITE, windows: 'cross', eaves: 2.7, roofHeight: 3.8,
    openings: { front: [{ at: 1.95, w: 0.9, h: 0.9, y: 1.2, bars: true, panes: 2 }, { at: -3.45, w: 0.9, h: 0.9, y: 1.2, bars: true, panes: 2 }],
      front2: [{ at: -3.2, w: 1.1, h: 1.2, y: 0.95, bars: true, panes: 2 }, { at: -3.6, w: 1.6, h: 1.1, y: 3.7, bars: true, panes: 3 }],
      right: [{ at: 1.4, w: 1.1, h: 1.2, y: 0.95, bars: true, panes: 2 }, { at: 3.5, w: 0.95, h: 2.05, kind: 'door', colour: WHITE, main: true }, { at: 6, w: 1.1, h: 1.2, y: 0.95, bars: true, panes: 2 }],
      right2: [{ at: 2.5, w: 2.8, h: 2.1, kind: 'garage', colour: WHITE }, { at: 4.8, w: 0.8, h: 2, kind: 'door', colour: WHITE }] },
    garden: { street: [{ drive: 'asphalt', m: 8.5 }, { open: true, m: 2.5 }], walk: 'asphalt',
      plants: [[18.8, -5, 'bush', 2], [20, -3, 'fruit', 2.5], [4, 2, 'bins'], [6, -28, 'birch', 13], [12, -30, 'birch', 14]] } },
  w1156948431: { ...BARE, front: 278, ridge: 8, roofShape: 'hipped', chimneys: 2, walls: 'brick', wall: '#8e4a33', roof: '#1f2226', door: WHITE, plinth: 0.75, eaves: 3.3, carport: 'right',
    openings: { front: [{ at: 1.95, w: 1.5, h: 1.25, y: 1.6, panes: 3, awning: '#a9adb0' }, { at: 4.55, w: 0.55, h: 0.9, y: 2 }, { at: 5.9, w: 0.55, h: 0.9, y: 2 }, { at: 6.9, w: 0.55, h: 0.9, y: 2 }, { at: 8.2, w: 0.85, h: 2.05, y: 0.85, kind: 'door', colour: WHITE, main: true }, { at: 9.2, w: 0.9, h: 1.35, y: 1.55 }, { at: 13.2, w: 4.3, h: 1.5, y: 1.6, panes: 4, awning: '#a9adb0' }], right: [] },
    garden: { street: [{ open: true, m: 22.6 }, { path: 'blocks', m: 1.9 }, { stones: 0.3, m: 8.5 }, { drive: 'asphalt', m: 4.5 }, { open: true, m: 11 }],
      plants: [[3, 0.8, 'bush', 1.4], [-2, 3, 'bush', 2.2], [-2.6, 0.5, 'bush', 2.5], [-2, -2.5, 'bush', 2.3], [25, 3, 'thuja', 10], [15.3, 3, 'bins']] } },
  // the yard in the middle
  w1156948433: { ...BARE, front: 99, ridge: 9, roofShape: 'hipped', chimneys: 2, walls: 'brick', wall: '#b5583f', roof: '#6d6d69', door: '#7d858a', porch: 'hung', plinth: 0.6, eaves: 3.2,
    openings: { front: [{ at: 4, w: 4.2, h: 1.35, y: 1.5, panes: 4, awning: '#d3a196' }, { at: 8, w: 0.75, h: 1.3, y: 1.6 }, { at: 8.9, w: 0.85, h: 2.05, y: 0.85, kind: 'door', colour: '#7d858a', main: true }, { at: 10.15, w: 0.55, h: 1, y: 1.75 }, { at: 11.15, w: 0.55, h: 1, y: 1.75 }, { at: 12.5, w: 0.55, h: 1, y: 1.75 }, { at: 14.9, w: 1.3, h: 1.15, y: 1.5, panes: 2, awning: '#d3a196' }] },
    garden: { street: [{ wall: 0.2, colour: '#8c8577', m: 2 }, { path: 'slabs', m: 1.5 }],
      plants: [[2.5, 0.8, 'bush', 0.8], [5.5, 0.8, 'bush', 0.9], [12, 0.8, 'bush', 0.8], [14.8, 0.8, 'bush', 0.9], [24, 2, 'leafy', 10], [26, -4, 'leafy', 11]] } },
  w1156948488: { ...BARE, front: 189, ridge: 9, roofShape: 'hipped', chimneys: 2, walls: 'brick', wall: '#a9533a', trim: '#34363a', roof: '#4a4845', door: WHITE, plinth: 0.5, eaves: 3,
    openings: { front: [{ at: 5.5, w: 0.75, h: 0.4, y: 0.05 }], right: [{ at: 1.5, w: 0.9, h: 1.3, y: 1.2, awning: '#9fb0c4' }, { at: 3.8, w: 0.45, h: 1.1, y: 1.6 }, { at: 5.2, w: 0.45, h: 1.1, y: 1.6 }, { at: 6.6, w: 0.45, h: 1.1, y: 1.6 }, { at: 9, w: 0.95, h: 2.05, kind: 'door', colour: WHITE, main: true }] },
    garden: { street: [{ open: true, m: 17.2 }, { drive: 'asphalt', m: 5.5 }, { open: true, m: 1.8 }], walk: 'blocks',
      plants: [[-2.5, 3, 'bush', 2.7], [2.5, 1.7, 'bush', 2.3], [6, 3.5, 'bush', 1.4], [7.8, 1.2, 'bins']] } },
  'lm-13716_9900': { front: 187, plain: true, roofShape: 'hipped', walls: 'wood', boards: 'lying', wall: '#6c7278', trim: WHITE, roof: '#4a4845',
    openings: { front: [{ at: 2.75, w: 3.2, h: 2.1, kind: 'garage', colour: WHITE }] } },
  // the gables to the street, each with its carport
  w1156948489: { ...BRICK_GABLE, front: 189, ridge: 9, chimneys: 2, wall: '#a3503a', door: '#6b3a30', porch: 'gabled', eaves: 2.4,
    openings: { front: [{ at: 2.2, w: 0.7, h: 1.4, y: 0.8 }, { at: 3, w: 0.4, h: 2, y: 0.2 }, { at: 3.75, w: 0.95, h: 2.05, kind: 'door', colour: '#6b3a30', main: true }, { at: 6, w: 0.55, h: 2, kind: 'door', colour: BLACK }, { at: 8, w: 0.5, h: 1.1, y: 1 }] },
    garden: { street: [{ fence: 0.9, colour: BLACK, rails: true, m: 20.5 }, { drive: 'asphalt', m: 5 }, { fence: 0.9, colour: BLACK, rails: true, m: 3 }], walk: 'slabs',
      plants: [[1.5, 14, 'leafy', 10.5], [6, 12, 'birch', 8], [-1.5, 16, 'bush', 1.3], [-3.5, 13, 'fruit', 3.5], [-2.5, 18, 'mailboxes'], [18.5, 15, 'bush', 3], [18.8, 12, 'bush', 1.8], [18.4, 7, 'bins']] } },
  'lm-13433_9910': { ...FLAT_CARPORT, wall: '#26262a', trim: BLACK },
  w1156948491: { ...BRICK_GABLE, front: 191, ridge: 11, wall: '#96452f', gable: '#222325', door: WHITE, porch: 'flat', eaves: 2.45,
    openings: { front: [{ at: 4.2, w: 1, h: 2.05, kind: 'door', colour: WHITE, panes: 3, main: true }, { at: 5.05, w: 0.45, h: 1.9, y: 0.25 }, { at: 6.7, w: 0.9, h: 0.8, y: 1.3 }, { at: 7.65, w: 0.5, h: 2, kind: 'door', colour: BLACK }, { at: 9.5, w: 1, h: 1.2, y: 0.9 }] },
    garden: { street: [{ hedge: 1.6, m: 16 }, { stones: 0.35, m: 4 }, { drive: 'slabs', m: 6 }, { open: true, m: 8 }], right: { hedge: 1.4 }, walk: 'gravel',
      plants: [[1.5, 8, 'fruit', 3], [5, 9, 'fruit', 3], [-1, 4, 'bush', 2], [9.5, 1.4, 'bush', 1.6], [18.6, 6, 'bins']] } },
  w1156948490: { ...FLAT_CARPORT, wall: '#2c2d2d', trim: BLACK },
  // the east end, round its turning place
  w1156948492: { ...BARE, front: 100, ridge: 10, walls: 'render', wall: '#4a474a', trim: '#d8d8d4', roof: '#75685c', door: '#4a4a4c', plinth: 0.3, eaves: 2.75,
    openings: { front: [{ at: 1.35, w: 2.2, h: 2, y: 0.35, panes: 3 }, { at: 3.9, w: 0.8, h: 1.9, y: 0.4 }, { at: 4.85, w: 0.8, h: 1.9, y: 0.4 }, { at: 6.6, w: 1.4, h: 1.9, y: 0.4 }, { at: 8.5, w: 1.2, h: 2, y: 0.35 }, { at: 11.9, w: 1.2, h: 2, y: 0.35 }],
      right: [{ at: 1.6, w: 0.8, h: 0.5, y: 1.7 }, { at: 4, w: 0.95, h: 2.05, kind: 'door', colour: '#4a4a4c', main: true }] },
    garden: { street: [{ open: true, m: 3.5 }, { wall: 0.65, colour: '#8f8375', m: 15.5 }, { drive: 'slabs', m: 8.5 }, { open: true, m: 2.5 }], walk: 'slabs',
      plants: [[-3, 2, 'fruit', 5], [-0.8, 3.5, 'stone', 0.9]] } },
  'lm-13250_9423': { ...FLAT_CARPORT, wall: '#3a3839', trim: WHITE },
  'lm-13303_9420': { ...FLAT_CARPORT, wall: '#3a3839', trim: WHITE },
  w1156948493: { ...BRICK_GABLE, front: 186, ridge: 6, chimneys: 2, wall: '#a84c35', gable: '#5b4238', trim: WHITE, door: WHITE, eaves: 2.4,
    openings: { front: [{ at: 3.3, w: 0.95, h: 2.05, kind: 'door', colour: WHITE, main: true }, { at: 4.1, w: 0.45, h: 1.9, y: 0.25 }, { at: 5.3, w: 0.75, h: 1.95, y: 0.2 }, { at: 6.6, w: 0.5, h: 1.95, kind: 'door', colour: '#5c2a2a' }, { at: 7.9, w: 0.9, h: 1.9, y: 0.25 }] },
    garden: { street: [{ open: true, m: 10.1 }, { drive: 'asphalt', m: 3.4 }, { open: true, m: 5.5 }], walk: 'gravel',
      plants: [[0.5, 6, 'bins'], [-3.5, -4, 'leafy', 8], [3, -15, 'leafy', 9]] } },
  'lm-12946_9319': { ...FLAT_CARPORT, wall: '#e8e8e4', trim: WHITE },
  w1156948494: { ...BARE, front: 279, ridge: 9, type: 'attic', chimneys: 0, walls: 'brick', boards: 'lying', wall: '#8c3f2e', upper: '#dcdcd8', upperFrom: 1, gable: '#dcdcd8', roof: '#37312f', door: WHITE, flat: { side: 'right', w: 5.3 }, plinth: 0.2, eaves: 2.6, roofHeight: 4.4,
    openings: { front: [{ at: 2.3, w: 0.7, h: 1.1, y: 1.1 }, { at: 4.4, w: 0.8, h: 1.1, y: 1.1 }, { at: 7.9, w: 1, h: 2.05, kind: 'door', colour: WHITE, panes: 3, main: true }, { at: 11.8, w: 2.4, h: 1.2, y: 1.1, panes: 3, awning: '#2c3a56' }],
      front2: [{ at: 0.9, w: 0.85, h: 2, y: 0.4, kind: 'door', colour: WHITE, panes: 2 }, { at: 3.4, w: 2.6, h: 2.1, kind: 'garage', colour: WHITE }], right2: [{ at: 2.9, w: 0.8, h: 1.2, y: 3.4, bars: true }] },
    garden: { street: [{ open: true, m: 13 }, { hedge: 1, m: 13 }, { open: true, m: 4 }, { drive: 'asphalt', m: 6.5 }, { hedge: 1.2, m: 2.5 }], walk: 'slabs',
      plants: [[12.6, 2.3, 'stone', 1.3], [23.5, 3, 'bush', 2.2], [-1.2, 1.5, 'bush', 2], [24.5, 0, 'thuja', 1.8], [22.5, 6, 'mailboxes'], [5, -18, 'birch', 12], [12, -21, 'birch', 13]] } },
  w1156948495: { ...BARE, front: 280, ridge: 10, type: 'attic', walls: 'render', wall: '#dfe0e2', roof: '#2a292c', door: WHITE, roofWindows: 2, plinth: 0.15, eaves: 2.8, roofHeight: 4.8,
    openings: { front: [{ at: 2.6, w: 1.2, h: 1.25, y: 1.2 }, { at: 6.6, w: 1.1, h: 1.25, y: 1.2 }, { at: 9.8, w: 1, h: 2.05, kind: 'door', colour: WHITE, panes: 1, main: true }, { at: 13.2, w: 3, h: 1.45, y: 0.75, panes: 4 }],
      front2: [{ at: 2.9, w: 2.2, h: 1.1, y: 1.1, panes: 3 }], right: [{ at: 3.9, w: 1, h: 1.2, y: 3.6 }, { at: 5.8, w: 0.8, h: 1, y: 3.6 }] },
    garden: { street: [{ open: true, m: 3.5 }, { drive: 'asphalt', m: 5 }, { wall: 0.58, colour: '#a3968a', m: 10.5 }, { path: 'slabs', m: 1.3 }, { wall: 0.58, colour: '#a3968a', m: 7 }, { shrubs: 1.2, m: 2.2 }], left: { hedge: 0.8 },
      plants: [[-2.1, 2, 'bins']] } },
  w1156948496: { ...BARE, front: 282, ridge: 102, type: 'attic', chimneys: 0, walls: 'wood', boards: 'standing', wall: '#8d949b', trim: '#d5d9d9', roof: '#5b5e60', door: WHITE, flat: { side: 'left', w: 5.7 }, plinth: 0.2, eaves: 2.9, roofHeight: 4.4,
    openings: { front: [{ at: 2.4, w: 4.2, h: 2.2, kind: 'gate', colour: '#34383c' }, { at: 5.1, w: 0.9, h: 2.05, kind: 'door', colour: WHITE, main: true }, { at: 10, w: 1.6, h: 1.2, y: 0.95, panes: 2 }, { at: 10.05, w: 2, h: 1.35, y: 3.6, panes: 2 }] },
    garden: { street: [{ open: true, m: 2 }, { drive: 'slabs', m: 7.5 }, { hedge: 2.5, m: 10 }], right: { hedge: 3 },
      plants: [[-3, 4, 'bush', 1.5], [7, 6.6, 'mailbox']] } },
};

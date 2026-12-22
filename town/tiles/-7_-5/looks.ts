// How the houses of Hökstigen, Falkstigen, the west end of Ljungvägen and the two by Fågelvägen look, as seen in Street View
// (refs.md says what is seen and what is guessed). Heights, pitches and ridges are the laser's (heightSource 'laser')
// where it could measure; a line gives a roof's height only where it couldn't, by the look of it.
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const BLACK = '#1e1f21', WHITE = '#efeeea', DARK = '#40382f';
/** None of these has any of it, unless its line says so. */
const BARE = { dormers: 0, bay: false, chimneys: 0, porch: 'steps', gable: false } as const satisfies Partial<TileLook>;

// Hökstigen was built as one group: the gable to the street, a storey and a half under a low roof, lying boards
const HOK = { ...BARE, type: 'attic', walls: 'wood', boards: 'lying', roofShape: 'gabled', ridge: 98, windows: 'plain' } as const satisfies Partial<TileLook>;
/** The west side looks east, the east side west. */
const HOK_W = { ...HOK, front: 98 } as const, HOK_E = { ...HOK, front: 278 } as const;
/** Their walls are low, in boards between battens, on a plinth that hardly shows. */
const HOKH = { eaves: 2.8, plinth: 0.2 } as const, BLUE = '#1f63b8', CREAM = '#d8d0b4', GREEN = '#55665a';
/** A black roof the laser got nothing from: as high as its neighbours'. */
const LIKE_THEM = { roofHeight: 3.8 } as const;

// Falkstigen's were built one by one, most with their long side to the street
const FALK = { ...BARE, roofShape: 'gabled', ridge: 10, windows: 'plain' } as const satisfies Partial<TileLook>;
const FALK_W = { ...FALK, front: 100 } as const, FALK_E = { ...FALK, front: 280 } as const;
const LJUNG = { ...BARE, type: 'attic', walls: 'brick', roofShape: 'gabled', ridge: 95, front: 5, windows: 'split' } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  // Hökstigen, the west side from the north
  w1156948446: { ...HOK_W, ...HOKH, wall: '#a52a26', trim: BLACK, battens: BLACK, band: BLACK, roof: '#5a4d47',
    openings: { front: [{ at: 0.8, w: 0.9, h: 2, kind: 'door', colour: BLACK }, { at: -1.7, w: 2.4, h: 2.1, kind: 'garage', colour: BLACK }], front2: [], right: [{ at: 8.2, w: 0.6, h: 1.3, y: 1 }, { at: 10.2, w: 1.3, h: 1.3, y: 1, panes: 2 }] },
    garden: { street: [{ hedge: 1, m: 5 }, { drive: 'asphalt', m: 4 }, { hedge: 0.95, m: 9 }], walk: 'asphalt', plants: [[-2.5, 3, 'bush', 1.7], [-0.5, 5, 'bush', 1.7], [15, 5, 'mailboxes']] } },
  w1156948447: { wall: '#9a2b2b', trim: WHITE, plain: true },
  w1156948448: { ...HOK_W, ...HOKH, wall: '#8f3035', trim: BLACK, battens: BLACK, band: BLACK, roof: '#4a4441',
    openings: { front: [{ at: 0.7, w: 0.9, h: 2, kind: 'door', colour: BLACK }, { at: -1.6, w: 2.6, h: 2.1, kind: 'gate', colour: BLACK }], front2: [{ at: 2, w: 1.7, h: 1.1, y: 1.1, panes: 2 }, { at: 3.3, w: 1.5, h: 1, y: 3.05, panes: 2 }, { at: -0.8, w: 0.95, h: 2.05, y: 0.35, kind: 'door', colour: DARK, main: true }] },
    garden: { street: [{ stones: 0.5, m: 11 }, { path: 'slabs', m: 1.6 }, { stones: 0.5, m: 1.5 }, { drive: 'asphalt', m: 4 }, { stones: 0.4, m: 3 }], plants: [[-3, 6, 'thuja', 5.5], [14, 5, 'thuja', 5.5], [2.5, -5, 'flowers'], [-3, -8, 'fruit', 5.5]] } },
  w1156948449: { ...HOK_W, ...HOKH, wall: '#625b58', trim: '#8a807a', battens: '#625b58', band: '#6c6460', roof: '#4f4a47', flat: { side: 'right', w: 4.3 },
    openings: { front: [{ at: 3.7, w: 0.9, h: 2, kind: 'door', colour: '#5c5a58', panes: 3 }, { at: 3.1, w: 1, h: 0.95, y: 3, kind: 'hatch' }, { at: -2.1, w: 3, h: 2.35, kind: 'gate', colour: '#2a2827' }],
      front2: [{ at: 1.7, w: 1.5, h: 1.1, y: 1, panes: 2, awning: BLUE }, { at: 3.3, w: 1.5, h: 1, y: 3.05, panes: 2, awning: BLUE }, { at: -0.8, w: 0.95, h: 2.05, y: 0.4, kind: 'door', colour: '#2f6fae', panes: 2, main: true }], left2: [{ at: 2.8, w: 1.5, h: 1.2, y: 1, panes: 2, awning: BLUE }] },
    garden: { street: [{ hedge: 1.05, m: 12 }, { drive: 'blocks', m: 8.5 }], left: { hedge: 1 }, right: { hedge: 1 }, walk: 'blocks', plants: [[1, 3, 'bush', 1.2]] } },
  w1156948450: { ...HOK_W, ...HOKH, wall: '#922b2b', trim: BLACK, battens: '#922b2b', band: BLACK, roof: '#69635e',
    openings: { front: [{ at: 0.7, w: 0.9, h: 2, kind: 'door', colour: BLACK }, { at: -1.5, w: 2.4, h: 2.1, kind: 'gate', colour: BLACK }], front2: [{ at: 1.9, w: 1.7, h: 1.2, y: 0.95, panes: 2 }, { at: 3.3, w: 1.5, h: 1, y: 3.05, panes: 2 }, { at: -0.7, w: 0.95, h: 2.05, y: 0.3, kind: 'door', colour: BLACK, main: true }], left2: [] },
    garden: { street: [{ hedge: 1, m: 9.5 }, { bed: 0.5, m: 2 }, { drive: 'asphalt', m: 5 }, { open: true, m: 1 }, { drive: 'gravel', m: 2.5, deep: 6 }], right: { shrubs: 0.8 }, walk: 'slabs', plants: [[2, 2, 'bush', 2], [-2, 7, 'bush', 1.3]] } },
  w1156948451: { ...HOK_W, ...HOKH, wall: '#7f8b7c', trim: '#c9d0c2', battens: '#7f8b7c', band: '#8b9688', roof: '#5a4640', flat: { side: 'right', w: 5.4 },
    openings: { front: [{ at: 0.7, w: 0.85, h: 2, kind: 'door', colour: '#7f8b7c' }, { at: 3.9, w: 0.85, h: 2, kind: 'door', colour: '#7f8b7c' }, { at: -1.7, w: 2.2, h: 2.1, kind: 'garage', colour: WHITE }],
      front2: [{ at: 1.5, w: 1.5, h: 1.2, y: 0.95, panes: 2 }, { at: 3.3, w: 1.5, h: 1, y: 3.05, panes: 2 }, { at: -0.7, w: 0.95, h: 2.05, y: 0.3, kind: 'door', colour: WHITE, main: true }], left2: [] },
    garden: { street: [{ shrubs: 0.8, m: 1 }, { drive: 'slabs', m: 5 }, { wall: 0.5, colour: '#8a8781', m: 3.8 }, { drive: 'slabs', m: 7 }, { shrubs: 0.8, m: 1 }], walk: 'slabs', plants: [[6.6, 1.5, 'bush', 1.3]] } },
  w1156948452: { ...HOK_W, ...HOKH, ...LIKE_THEM, wall: '#8c2226', trim: CREAM, battens: '#8c2226', band: CREAM, roof: '#57504c', flat: { side: 'right', w: 5.2 },
    openings: { front: [{ at: 4.6, w: 2.4, h: 2.1, kind: 'gate', colour: GREEN }, { at: -2.2, w: 2.2, h: 2.1, kind: 'gate', colour: GREEN }], front2: [{ at: 1.8, w: 1.7, h: 1.2, y: 1, panes: 2 }, { at: 3.3, w: 1.5, h: 1, y: 3.05, panes: 2 }, { at: -0.8, w: 0.95, h: 2.05, y: 0.35, kind: 'door', colour: GREEN, panes: 3, main: true }], left2: [{ at: 2.5, w: 0.7, h: 1.4, y: 1 }] },
    garden: { street: [{ hedge: 1.1, m: 9 }, { path: 'asphalt', m: 2.2 }, { hedge: 1.2, m: 2.7 }, { drive: 'asphalt', m: 6 }, { hedge: 1.3, m: 4 }], plants: [[0.5, 1, 'fruit', 3.8], [6.5, 3, 'bush', 1.8]] } },
  // the east side from the south
  w1156948453: { ...HOK_E, ...HOKH, ...LIKE_THEM, wall: '#7d8b95', trim: WHITE, battens: '#7d8b95', band: WHITE, roof: '#46504c',
    openings: { front: [{ at: 0.8, w: 0.8, h: 2, kind: 'door', colour: WHITE }, { at: -1.8, w: 2.4, h: 2.1, kind: 'garage', colour: WHITE }], front2: [{ at: 1.8, w: 1.5, h: 1.2, y: 1, panes: 2 }, { at: 3.3, w: 1.5, h: 1, y: 3.05, panes: 2 }, { at: -0.6, w: 0.9, h: 2.05, y: 0.2, kind: 'door', colour: WHITE, panes: 2, main: true }], left2: [] },
    garden: { street: [{ wall: 0.5, colour: '#8a8781', m: 7 }, { open: true, m: 4 }, { bed: 0.5, m: 2.5 }, { drive: 'blocks', m: 5 }, { hedge: 1, m: 2.5 }], left: { hedge: 0.9 }, walk: 'blocks', plants: [[-3.5, 3.5, 'thuja', 10], [-2.3, 3.8, 'thuja', 9.5], [-1, 2.5, 'bush', 1.7], [2, 0, 'fruit', 2.6], [11, 4, 'thuja', 3], [11, 2.4, 'thuja', 2.8], [11, 0.8, 'thuja', 3.2], [11, -0.8, 'thuja', 2.6]] } },
  w1156948454: { ...HOK_E, ...HOKH, wall: '#dfe3e4', trim: WHITE, battens: '#dfe3e4', band: WHITE, roof: '#4f4844', chimneys: 1,
    openings: { front: [{ at: 0.8, w: 0.75, h: 2, kind: 'door', colour: WHITE }, { at: -1.8, w: 2.3, h: 2.1, kind: 'garage', colour: '#c9cccb' }], front2: [{ at: 1.8, w: 1.4, h: 1.2, y: 1, panes: 2 }, { at: 3.9, w: 1.45, h: 1.1, y: 3.2, panes: 2 }, { at: -0.6, w: 0.95, h: 2.05, y: 0.4, kind: 'door', colour: WHITE, panes: 1, main: true }], left2: [{ at: 1.5, w: 0.5, h: 1.2 }], right: [] },
    garden: { street: [{ wall: 0.35, colour: '#8d8a80', m: 5.5 }, { drive: 'blocks', m: 6.5 }, { wall: 0.35, colour: '#8d8a80', m: 0.6 }, { drive: 'blocks', m: 3.5, deep: 6 }], left: { hedge: 0.8 }, right: { hedge: 1 }, walk: 'blocks' } },
  w1156948455: { ...HOK_E, ...HOKH, plinth: 0.3, eaves: 3, wall: '#6e2022', trim: BLACK, battens: '#6e2022', band: BLACK, roof: '#4a4542', chimneys: 1,
    openings: { front: [{ at: 0.7, w: 0.9, h: 2, y: 0.35, kind: 'door', colour: BLACK, main: true }, { at: 2.2, w: 0.85, h: 2, kind: 'door', colour: BLACK }, { at: -2, w: 2.8, h: 2.1, kind: 'gate', colour: BLACK }], front2: [{ at: 1.2, w: 1.2, h: 1, y: 1, panes: 2 }], left2: [] },
    garden: { street: [{ fence: 0.8, colour: WHITE, rails: true, behind: 1.1, m: 5.5 }, { open: true, m: 1.5 }, { drive: 'asphalt', m: 7.5 }, { fence: 0.8, colour: WHITE, rails: true, behind: 1.1, m: 3 }], walk: 'blocks', plants: [[-3, 1.8, 'mailboxes'], [0, 2.5, 'birch', 2.8], [-1, -2, 'thuja', 4]] } },
  'lm-15341_11899': { wall: '#6e2022', walls: 'wood', trim: '#6e2022', roof: '#8b9094', plain: true },
  w1156948456: { ...HOK_E, ...HOKH, ...LIKE_THEM, eaves: 3, wall: '#742226', trim: BLACK, battens: BLACK, band: BLACK, roof: '#45403d',
    openings: { front: [{ at: -1.9, w: 2.75, h: 2.1, kind: 'gate', colour: BLACK }], front2: [{ at: 1.8, w: 1.6, h: 1.25, y: 1, panes: 2 }, { at: -0.5, w: 0.9, h: 2, y: 0.4, kind: 'door', colour: BLACK, main: true }], left2: [] },
    garden: { street: [{ stones: 0.4, behind: 1, m: 6 }, { path: 'slabs', m: 1.2 }, { stones: 0.4, m: 2 }, { drive: 'asphalt', m: 3.8 }, { stones: 0.4, behind: 0.8, m: 5.5 }], left: { hedge: 1.4 }, plants: [[7.4, 3, 'bush', 2], [2.5, 8, 'mailbox'], [1.5, -4, 'bush', 0.8]] } },
  w1156948457: { ...HOK_E, wall: '#8b8175', trim: WHITE, roof: '#4f4a47',
    garden: { street: [{ drive: 'asphalt', m: 15.5, deep: 7 }, { open: true, m: 5 }], left: { wall: 0.4, colour: '#8a8781' } } },
  w1156948458: { ...HOK_E, ...HOKH, eaves: 3, wall: '#7a2020', trim: '#c9b98a', battens: BLACK, band: BLACK, roof: '#3f3b38', chimneys: 2,
    openings: { front: [{ at: 0.9, w: 0.85, h: 2, kind: 'door', colour: BLACK }, { at: 3.8, w: 2.4, h: 2.1, kind: 'garage', colour: WHITE }, { at: 6.9, w: 2.4, h: 2.1, kind: 'garage', colour: WHITE }, { at: 4.35, w: 1.8, h: 0.9, y: 3.6, panes: 3 }], front2: [{ at: 1.2, w: 1.4, h: 1.1, y: 1, panes: 2 }, { at: -0.6, w: 0.9, h: 2, y: 0.35, kind: 'door', colour: DARK, main: true }], left2: [] },
    garden: { street: [{ shrubs: 1.7, m: 4 }, { stones: 0.5, m: 7 }, { drive: 'asphalt', m: 6 }], left: { hedge: 1.7 }, walk: 'asphalt', plants: [[-6.5, -0.5, 'stone', 0.5], [-6, 0, 'stone', 0.5], [-5.5, 0.6, 'stone', 0.55], [-5.1, 1.1, 'stone', 0.5], [-4.7, 1.8, 'stone', 0.5], [-4.3, 2.4, 'stone', 0.55], [-4.1, 3.1, 'stone', 0.5], [-3.9, 3.8, 'stone', 0.5],
      [2, 3, 'bush', 1.5], [4.7, 2.4, 'bush', 1.3], [0, 6, 'bush', 1.8], [-2, 5, 'leafy', 5]] } },
  // Falkstigen, the west side from the south
  w1156948435: { ...FALK_W, ridge: 100, type: 'attic', walls: 'brick', wall: '#6e4a3a', gable: '#e4e4e0', trim: BLACK, roof: '#3b3532', door: DARK, chimneys: 1, garage: BLACK },
  w1156948436: { ...FALK_W, type: 'attic', walls: 'brick', wall: '#8a4b38', trim: BLACK, roof: '#6b5f55', door: '#5a3a22', windows: 'split', garage: false },
  'lm-16758_11976': { front: 99, wall: '#2b3033', walls: 'wood', boards: 'standing', trim: BLACK, roof: '#5e564e', plain: true,
    openings: { front: [{ at: 1.3, w: 0.85, h: 2.05, y: 0.05, kind: 'door', colour: '#1e2426' }, { at: 3.7, w: 2.45, h: 2.1, kind: 'garage', colour: '#1e2426' }] } },
  w1156948437: { ...FALK_W, roofShape: 'hipped', type: 'low', walls: 'brick', wall: '#b06a50', trim: BLACK, roof: '#5a4f48', door: '#3b3d3e', windows: 'split', plinth: 0.5, chimneys: 2, garage: BLACK, garageSide: 'left' },
  w1156948438: { ...FALK_W, roofHeight: 2.2, type: 'low', walls: 'wood', boards: 'standing', wall: '#8e2a26', trim: DARK, roof: '#2b323b', door: BLACK, garage: false },
  w1156948439: { ...FALK_W, type: 'attic', walls: 'brick', wall: '#7d5a48', gable: '#3a3532', trim: WHITE, roof: '#2e2f32', door: BLACK, windows: 'cross', garage: BLACK, garageSide: 'right' },
  // the east side from the north
  w1156948440: { ...FALK_E, roofHeight: 3.8, type: 'attic', walls: 'brick', wall: '#5e4238', gable: BLACK, trim: WHITE, roof: '#25272b', door: WHITE, windows: 'split', dormers: 1, dormer: 'shed', garage: WHITE, garageSide: 'left' },
  w1156948441: { ...FALK_E, type: 'low', walls: 'brick', wall: '#242324', gable: BLACK, trim: BLACK, roof: '#3a3b3e', door: '#b5b3b8', windows: 'split', plinth: 0.6, chimneys: 1, garage: WHITE },
  w1156948442: { ...FALK_E, type: 'low', walls: 'wood', boards: 'standing', wall: '#8f9092', trim: WHITE, roof: '#55534f', door: BLACK, plinth: 0.5, garage: false },
  w1156948443: { ...FALK_E, type: 'low', walls: 'render', wall: '#e6e4e2', trim: WHITE, roof: '#66676a', door: '#e8dcb0', plinth: 0.5, porch: 'gabled', chimneys: 1, garage: false },
  // the last one by the turning area, and its garage
  w1156948445: { ...FALK_E, ridge: 98, type: 'attic', walls: 'brick', wall: '#4a3835', gable: '#c8ccc0', trim: WHITE, roof: '#5c5d5f', door: '#7c3a2a', garage: false },
  w1156948444: { wall: '#c3c8bf', trim: WHITE, roof: '#5f6163', plain: true },
  // Ljungvägen
  w1156948478: { ...FALK_W, type: 'low', walls: 'wood', boards: 'standing', wall: '#2f6b4a', trim: WHITE, roof: '#6a5a4e', door: '#3f8583', chimneys: 1, garage: '#5a3a22', garageSide: 'right' },
  w1156948479: { ...LJUNG, roofHeight: 4.2, wall: '#ecebe8', gable: WHITE, trim: '#3a2c24', roof: '#26282b', door: DARK, dormers: 1, dormer: 'shed', chimneys: 1, garage: '#3a2c24', garageSide: 'left', carport: 'left' },
  'lm-15388_10427': { wall: '#33291f', walls: 'wood', trim: '#33291f', roof: '#59626a', plain: true },
  w1156948480: { ...LJUNG, roofHeight: 3.8, wall: '#54392f', trim: WHITE, roof: '#3c3e40', door: WHITE, garage: '#8794a0', garageSide: 'left' },
  // by Fågelvägen, at the edge of the wood
  w394633341: { ...BARE, type: 'attic', walls: 'wood', boards: 'standing', wall: '#2a6796', trim: WHITE, roof: '#5b5550', ridge: 97, front: 187, porch: 'gabled', windows: 'plain', garage: false },
  w394633342: { wall: '#2a6796', trim: WHITE, roof: '#45464a', plain: true },
};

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
/** Concrete blocks, the stone edge of a bed, awnings, and the iron fence on a low wall that runs along two plots. */
const BLOCK = '#9b9b97', EDGE = '#8a8781', SAND = '#a89478', RED = '#8a3a36', ASH = '#3a3b3d', IRON = { fence: 1.9, colour: '#4a525a', iron: true, on: { wall: 0.6, colour: BLOCK } } as const;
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
  w1156948454: { ...HOK_E, ...HOKH, wall: '#dfe3e4', trim: WHITE, battens: '#dfe3e4', band: WHITE, roof: '#4f4844', chimneys: [{ colour: 'metal', w: 0.35, side: 'left' }],
    openings: { front: [{ at: 0.8, w: 0.75, h: 2, kind: 'door', colour: WHITE }, { at: -1.8, w: 2.3, h: 2.1, kind: 'garage', colour: '#c9cccb' }], front2: [{ at: 1.8, w: 1.4, h: 1.2, y: 1, panes: 2 }, { at: 3.9, w: 1.45, h: 1.1, y: 3.2, panes: 2 }, { at: -0.6, w: 0.95, h: 2.05, y: 0.4, kind: 'door', colour: WHITE, panes: 1, main: true }], left2: [{ at: 1.5, w: 0.5, h: 1.2 }], right: [] },
    garden: { street: [{ wall: 0.35, colour: '#8d8a80', m: 5.5 }, { drive: 'blocks', m: 6.5 }, { wall: 0.35, colour: '#8d8a80', m: 0.6 }, { drive: 'blocks', m: 3.5, deep: 6 }], left: { hedge: 0.8 }, right: { hedge: 1 }, walk: 'blocks' } },
  w1156948455: { ...HOK_E, ...HOKH, plinth: 0.3, eaves: 3, wall: '#6e2022', trim: BLACK, battens: '#6e2022', band: BLACK, roof: '#4a4542', chimneys: [{ colour: 'metal', w: 0.35 }],
    openings: { front: [{ at: 0.7, w: 0.9, h: 2, y: 0.35, kind: 'door', colour: BLACK, main: true }, { at: 2.2, w: 0.85, h: 2, kind: 'door', colour: BLACK }, { at: -2, w: 2.8, h: 2.1, kind: 'gate', colour: BLACK }], front2: [{ at: 1.2, w: 1.2, h: 1, y: 1, panes: 2 }], left2: [] },
    garden: { street: [{ fence: 0.8, colour: WHITE, rails: true, behind: 1.1, m: 5.5 }, { open: true, m: 1.5 }, { drive: 'asphalt', m: 7.5 }, { fence: 0.8, colour: WHITE, rails: true, behind: 1.1, m: 3 }], walk: 'blocks', plants: [[-3, 1.8, 'mailboxes'], [0, 2.5, 'birch', 2.8], [-1, -2, 'thuja', 4]] } },
  'lm-15341_11899': { wall: '#6e2022', walls: 'wood', trim: '#6e2022', roof: '#8b9094', plain: true },
  w1156948456: { ...HOK_E, ...HOKH, ...LIKE_THEM, eaves: 3, wall: '#742226', trim: BLACK, battens: BLACK, band: BLACK, roof: '#45403d',
    openings: { front: [{ at: -1.9, w: 2.75, h: 2.1, kind: 'gate', colour: BLACK }], front2: [{ at: 1.8, w: 1.6, h: 1.25, y: 1, panes: 2 }, { at: -0.5, w: 0.9, h: 2, y: 0.4, kind: 'door', colour: BLACK, main: true }], left2: [] },
    garden: { street: [{ stones: 0.4, behind: 1, m: 6 }, { path: 'slabs', m: 1.2 }, { stones: 0.4, m: 2 }, { drive: 'asphalt', m: 3.8 }, { stones: 0.4, behind: 0.8, m: 5.5 }], left: { hedge: 1.4 }, plants: [[7.4, 3, 'bush', 2], [2.5, 8, 'mailbox'], [1.5, -4, 'bush', 0.8]] } },
  w1156948457: { ...HOK_E, wall: '#8b8175', trim: WHITE, roof: '#4f4a47',
    garden: { street: [{ drive: 'asphalt', m: 15.5, deep: 7 }, { open: true, m: 5 }], left: { wall: 0.4, colour: '#8a8781' } } },
  w1156948458: { ...HOK_E, ...HOKH, eaves: 3, wall: '#7a2020', trim: '#c9b98a', battens: BLACK, band: BLACK, roof: '#3f3b38', chimneys: [{ colour: 'metal', w: 0.5 }, { colour: 'metal', w: 0.5 }],
    openings: { front: [{ at: 0.9, w: 0.85, h: 2, kind: 'door', colour: BLACK }, { at: 3.8, w: 2.4, h: 2.1, kind: 'garage', colour: WHITE }, { at: 6.9, w: 2.4, h: 2.1, kind: 'garage', colour: WHITE }, { at: 4.35, w: 1.8, h: 0.9, y: 3.6, panes: 3 }], front2: [{ at: 1.2, w: 1.4, h: 1.1, y: 1, panes: 2 }, { at: -0.6, w: 0.9, h: 2, y: 0.35, kind: 'door', colour: DARK, main: true }], left2: [] },
    garden: { street: [{ shrubs: 1.7, m: 4 }, { stones: 0.5, m: 7 }, { drive: 'asphalt', m: 6 }], left: { hedge: 1.7 }, walk: 'asphalt', plants: [[-6.5, -0.5, 'stone', 0.5], [-6, 0, 'stone', 0.5], [-5.5, 0.6, 'stone', 0.55], [-5.1, 1.1, 'stone', 0.5], [-4.7, 1.8, 'stone', 0.5], [-4.3, 2.4, 'stone', 0.55], [-4.1, 3.1, 'stone', 0.5], [-3.9, 3.8, 'stone', 0.5],
      [2, 3, 'bush', 1.5], [4.7, 2.4, 'bush', 1.3], [0, 6, 'bush', 1.8], [-2, 5, 'leafy', 5]] } },
  // Falkstigen, the west side from the south
  w1156948435: { ...FALK_W, ridge: 100, type: 'attic', walls: 'brick', wall: '#6e4a3a', gable: '#e4e4e0', trim: BLACK, chimneys: [{}], roof: '#3b3532', plinth: 0.65, eaves: 3.5, sides: { right: { wall: '#e4e4e0', walls: 'wood' } },
    openings: { front: [{ at: 3.5, w: 0.85, h: 1.3, y: 4.8 }, { at: 4.5, w: 0.85, h: 1.3, y: 4.8 }], right: [{ at: 2.1, w: 1.35, h: 1.2, y: 2 }, { at: 5.7, w: 1.4, h: 1.2, y: 2 }, { at: 9.7, w: 0.9, h: 2.1, y: 0.65 }, { at: 13.1, w: 1, h: 2.1, y: 0.65, kind: 'door', colour: DARK, panes: 1, main: true }] },
    garden: { buildings: [{ is: 'garage', along: [-3, 4.5], out: [5.3, 0], h: 2.6, faces: 'right', roofShape: 'gabled', ridge: 'out', walls: 'brick', wall: '#6e4a3a', gable: '#e4e4e0', roof: '#3b3532', trim: BLACK, openings: { front: [{ at: 1.8, w: 2.7, h: 2.1, kind: 'gate', colour: '#1a1a1c' }, { at: 4.6, w: 0.9, h: 2, kind: 'door', colour: '#1a1a1c' }] } }],
      street: [{ shrubs: 1.4, m: 6 }, { open: true, m: 14 }, { drive: 'asphalt', m: 6 }, { wall: 0.2, colour: EDGE, m: 3 }], plants: [[-7, 9, 'leafy', 10], [11, 5, 'spruce', 2.5], [12.5, 3, 'bush', 1]] } },
  w1156948436: { ...FALK_W, type: 'attic', walls: 'brick', wall: '#8a4b38', gable: BLACK, trim: WHITE, roof: '#6b5f55', plinth: 0.3, eaves: 2.8, stepRail: BLACK,
    openings: { front: [{ at: 4.35, w: 3.4, h: 1.2, y: 1.3, panes: 4 }, { at: 8.9, w: 0.35, h: 2, y: 0.6 }, { at: 9.65, w: 1, h: 2, y: 0.6, kind: 'door', colour: '#5a3a22', main: true }, { at: 12.35, w: 0.8, h: 1.3, y: 1.3 }], left: [{ at: 6.1, w: 1.4, h: 1.3, y: 1.25, panes: 2 }] },
    garden: { street: [{ wall: 0.2, colour: EDGE, m: 17 }, { drive: 'asphalt', m: 5.5 }, { hedge: 1, m: 2 }], left: { shrubs: 1.4 }, right: { hedge: 1 }, walk: 'slabs',
      plants: [[-2, 2.5, 'bush', 1.5], [0.5, 2.8, 'bush', 1.5], [2.6, 2.2, 'bush', 1.5], [4, 3, 'bush', 1.4], [7, 3, 'bush', 0.8], [10.9, 1, 'bush', 1.3], [12.4, 0.9, 'bush', 1.3]] } },
  'lm-16758_11976': { front: 99, wall: '#2b3033', walls: 'wood', boards: 'standing', trim: BLACK, roof: '#5e564e', plain: true,
    openings: { front: [{ at: 1.3, w: 0.85, h: 2.05, y: 0.05, kind: 'door', colour: '#1e2426' }, { at: 3.7, w: 2.45, h: 2.1, kind: 'garage', colour: '#1e2426' }] } },
  w1156948437: { ...FALK_W, roofShape: 'hipped', type: 'low', walls: 'brick', wall: '#b06a50', trim: BLACK, chimneys: [{ at: 3.4, colour: '#3a3c3e' }, { at: 12.7 }], roof: '#5a4f48', plinth: 0.7, eaves: 4, stepRail: BLACK,
    openings: { front: [{ at: 3.6, w: 4.8, h: 1.8, y: 1.4, panes: 4 }, { at: 7.85, w: 0.4, h: 2.2, y: 0.95 }, { at: 8.65, w: 1.05, h: 2.2, y: 0.95, kind: 'door', colour: '#3b3d3e', main: true }, { at: 11.5, w: 1.4, h: 0.7, y: 2.5, panes: 2 }, { at: 15.5, w: 1.45, h: 1.35, y: 1.7, panes: 2 },
      { at: 1.7, w: 1.1, h: 0.5, y: 0.15 }, { at: 4.9, w: 2.3, h: 0.5, y: 0.15, panes: 2 }] },
    garden: { buildings: [{ is: 'garage', along: [-4.7, -0.2], out: [-2.5, -10], h: 2.45, roofShape: 'hipped', walls: 'brick', wall: '#b06a50', roof: '#5a4f48', trim: BLACK, openings: { front: [{ at: 1.45, w: 2.4, h: 2.1, kind: 'gate', colour: BLACK }, { at: 3.4, w: 1, h: 2.1, kind: 'door', colour: BLACK }] } }],
      street: [{ drive: 'gravel', m: 5 }, { stones: 0.5, behind: 1.1, m: 24 }], left: { hedge: 1 }, right: { shrubs: 1.4 }, walk: 'slabs', plants: [[-1, 4, 'leafy', 3.5], [4.5, 2.5, 'bush', 1.5], [13.5, 3, 'bush', 2.8]] } },
  w1156948438: { ...FALK_W, roofHeight: 2.2, type: 'low', walls: 'brick', wall: '#a5705a', upper: '#8e2a26', upperFrom: 1.5, boards: 'standing', trim: BLACK, roof: '#2b323b', plinth: 0.35, eaves: 3.65,
    openings: { front: [{ at: 2.5, w: 2.4, h: 2.1, kind: 'garage', colour: '#2b2c2e' }, { at: 6.3, w: 4.6, h: 2.2, kind: 'open', back: [] }],
      front2: [{ at: 1, w: 0.75, h: 1.05, y: 1.9, awning: SAND }, { at: 2.5, w: 0.8, h: 1.05, y: 1.8, awning: SAND }, { at: 4.15, w: 1.3, h: 2.3, y: 0.35, kind: 'open', deep: 0.8, back: [{ at: 0.65, w: 0.95, h: 2.1, kind: 'door', colour: BLACK, main: true }] }, { at: 6.95, w: 0.75, h: 1, y: 1.4, awning: SAND }, { at: 8.85, w: 0.75, h: 1, y: 1.4, awning: SAND }, { at: 10.85, w: 0.7, h: 1, y: 1.35, awning: SAND }], right: [], left2: [] },
    garden: { street: [{ drive: 'gravel', m: 4.5 }, { open: true, m: 3 }, { wall: 0.7, colour: BLOCK, m: 12 }, { drive: 'asphalt', m: 7.5 }], right: { shrubs: 1 }, plants: [[4.5, 3, 'thuja', 2], [6.5, 3, 'thuja', 1.8], [11, 4, 'bush', 1.3], [13, 3, 'bush', 2]] } },
  w1156948439: { ...FALK_W, type: 'attic', walls: 'brick', wall: '#7d5a48', gable: '#3a3532', trim: WHITE, roof: '#2e2f32', plinth: 0.12, eaves: 2.8, balconies: [{ wall: 'left', colour: BLACK }],
    openings: { front: [{ at: 2.35, w: 2.3, h: 1.25, y: 1.05, panes: 3, bars: true, awning: RED }, { at: 5.5, w: 2.1, h: 2.35, y: 0.1, kind: 'open', deep: 1.3, back: [{ at: 0.65, w: 1.2, h: 2.1, y: 0.1, kind: 'door', colour: BLACK, main: true }] }, { at: 9, w: 1.55, h: 1.3, y: 1, panes: 2, bars: true, awning: RED }, { at: 11.95, w: 1.5, h: 1.3, y: 1, panes: 2, bars: true, awning: RED }] },
    garden: { street: [{ wall: 0.15, colour: EDGE, m: 23 }, { drive: 'asphalt', m: 8.5 }], left: { shrubs: 1.4 }, walk: 'slabs', plants: [[-0.9, 2.2, 'bush', 2], [1.3, 2.9, 'leafy', 3.5], [3, 2, 'bush', 1.3], [4, 1.2, 'bush', 1.3], [7.2, 2.9, 'bush', 1.7], [11.5, 2.3, 'bush', 1.7], [12.9, 1.3, 'bush', 2]] } },
  // the east side from the north
  w1156948440: { ...FALK_E, roofHeight: 5, type: 'attic', walls: 'brick', wall: '#5e4238', gable: BLACK, trim: WHITE, roof: '#25272b', plinth: 0.3, eaves: 2.8, dormers: 1, dormer: 'shed', dormerAt: { at: 16.2, w: 3.4, colour: BLACK }, flat: { side: 'left', w: 8.8 },
    openings: { front: [{ at: 1.3, w: 1, h: 2.05, y: 0.05, kind: 'door', colour: WHITE }, { at: 3.9, w: 2.6, h: 2.1, kind: 'garage', colour: WHITE }, { at: 7.4, w: 2.5, h: 2.2, kind: 'open', back: [] },
      { at: 12.9, w: 2.3, h: 1, y: 1.4, panes: 3 }, { at: 16.2, w: 0.3, h: 2.15, y: 0.4 }, { at: 16.9, w: 1.05, h: 2.15, y: 0.4, kind: 'door', colour: WHITE, panes: 4, main: true }, { at: 20.6, w: 2.25, h: 1.3, y: 1.35, panes: 3 }] },
    garden: { street: [{ drive: 'blocks', m: 11.5 }, { wall: 0.6, colour: BLOCK, m: 9 }, { path: 'slabs', m: 1.9 }, { wall: 0.45, colour: BLOCK, m: 13 }], left: { wall: 0.3, colour: BLOCK }, right: { hedge: 2.3 }, plants: [[11, 2.4, 'bush', 1.4], [25.5, 1.8, 'stone', 0.8]] } },
  w1156948441: { ...FALK_E, type: 'low', walls: 'brick', wall: '#242324', gable: BLACK, trim: BLACK, chimneys: [{ at: 17, colour: 'metal' }], roof: '#3a3b3e', plinth: 0.8, eaves: 3.3, stepRail: BLACK, flat: { side: 'left', w: 4.8 },
    openings: { front: [{ at: 3.3, w: 2.5, h: 2.1, kind: 'garage', colour: '#d9dad8' }, { at: 6.45, w: 1, h: 1.05, y: 1.75, awning: ASH }, { at: 8.9, w: 0.9, h: 0.9, y: 2 }, { at: 10.4, w: 0.9, h: 0.9, y: 2 }, { at: 13.4, w: 1, h: 2.1, y: 0.9, kind: 'door', colour: '#b5b3b8', main: true }, { at: 14.1, w: 0.35, h: 2.1, y: 0.9 }, { at: 17.75, w: 4.7, h: 1.5, y: 1.35, panes: 5, awning: ASH },
      { at: 8.95, w: 0.9, h: 0.4, y: 0.2 }, { at: 10.4, w: 0.9, h: 0.4, y: 0.2 }, { at: 15.9, w: 0.85, h: 0.4, y: 0.2 }, { at: 19.5, w: 0.9, h: 0.4, y: 0.2 }], left: [] },
    garden: { street: [{ drive: 'blocks', m: 6.5 }, { wall: 0.25, colour: BLOCK, m: 5.5 }, { path: 'slabs', m: 2 }, { wall: 0.25, colour: BLOCK, m: 8 }], left: { hedge: 2.3 }, right: { shrubs: 1.6 }, plants: [[11.7, 1.2, 'bush', 1], [15.8, 1.2, 'bush', 1], [23.2, 0.5, 'bush', 2.5]] } },
  w1156948442: { ...FALK_E, type: 'low', walls: 'brick', wall: '#a8462f', upper: '#8f9092', upperFrom: 1.8, boards: 'standing', trim: WHITE, roof: '#55534f', plinth: 0.65, eaves: 3.4,
    openings: { front: [{ at: 2.3, w: 1.2, h: 1.3, y: 1.8 }, { at: 5.1, w: 0.95, h: 1.3, y: 1.8 }, { at: 6.6, w: 0.4, h: 2.1, y: 0.95 }, { at: 7.45, w: 0.95, h: 2.1, y: 0.95, kind: 'door', colour: '#2e2c30', main: true }, { at: 9.3, w: 1.1, h: 1.2, y: 1.75 }] },
    garden: { street: [{ hedge: 0.8, m: 8 }, { path: 'slabs', m: 1.7 }, { hedge: 0.8, m: 10 }], left: { fence: 1.3, colour: '#6b625a' }, right: { hedge: 1.2 }, plants: [[15.6, 1.7, 'leafy', 4.8]] } },
  w1156948443: { ...FALK_E, type: 'low', walls: 'render', wall: '#e6e4e2', trim: WHITE, chimneys: [{ at: 12.2, colour: '#3a3c3e' }], roof: '#66676a', plinth: 0.75, eaves: 3.55, porch: 'gabled', flat: { side: 'left', w: 5.9, h: 2.2, rise: 1.2 },
    openings: { front: [{ at: 2.5, w: 4.3, h: 2.2, kind: 'open', back: [] }, { at: 7.1, w: 1.35, h: 1.2, y: 2.1 }, { at: 10.05, w: 0.75, h: 1.2, y: 2 }, { at: 11.65, w: 0.4, h: 2.1, y: 1 }, { at: 12.55, w: 0.9, h: 2.1, y: 1, kind: 'door', colour: '#dcdcd8', panes: 4, main: true }, { at: 14.2, w: 1.35, h: 2.15, y: 0.95 }, { at: 16.6, w: 1.35, h: 1.15, y: 1.75 },
      { at: 8.1, w: 0.85, h: 0.45, y: 0.2 }, { at: 9.2, w: 0.7, h: 0.45, y: 0.2 }], right: [{ at: 6, w: 2.2, h: 2.1, y: 0.7, panes: 2 }] },
    garden: { street: [{ hedge: 1.4, m: 4 }, { drive: 'gravel', m: 7 }, { path: 'slabs', m: 2.2 }, { wall: 0.15, colour: EDGE, m: 6 }, { open: true, m: 3 }], left: { hedge: 1.4 }, decks: [{ along: [19.2, 22.8], out: [-8, -3], h: 0.6, colour: '#6b5a48' }], screens: [{ fence: 1.3, colour: '#5a4636', from: [19.2, -3], to: [22.8, -3] }],
      plants: [[3, 5, 'thuja', 1.3], [15, 1, 'flowers'], [21, 1, 'fruit', 3], [14.6, 7.4, 'mailboxes']] } },
  // the last one by the turning area, and its garage
  w1156948445: { ...FALK_E, ridge: 98, type: 'attic', walls: 'brick', wall: '#4a3835', gable: '#c8ccc0', boards: 'standing', trim: WHITE, roof: '#5c5d5f', plinth: 0.18, eaves: 3.1, roofWindows: 1, roofWindowSide: 'left', sides: { left: { wall: '#bfc2b6', walls: 'wood' } },
    balconies: [{ wall: 'front', at: 4.4, w: 5.5, y: 3.2, deep: 1, colour: '#7e868c' }],
    openings: { front: [{ at: 2.55, w: 1.4, h: 0.6, y: 1.95 }, { at: 5, w: 0.9, h: 2, y: 0.25, kind: 'door', colour: '#7c3a2a' }, { at: 3.8, w: 1.5, h: 1.6, y: 3.3, panes: 2, awning: '#7a2a2c' }], left: [{ at: 1.5, w: 1.65, h: 1.25, y: 1.3, panes: 2 }, { at: 5.3, w: 1.75, h: 1.25, y: 1.3, panes: 2 }, { at: 8.1, w: 1.1, h: 2.1, y: 0.4, kind: 'door', colour: '#7c3a2a', main: true }, { at: 11.45, w: 1.7, h: 1.25, y: 1.3, panes: 2 }, { at: 13.7, w: 0.75, h: 1.25, y: 1.3 }] },
    garden: { street: [{ open: true, m: 9 }, { drive: 'asphalt', m: 8 }], screens: [{ fence: 2, colour: '#59605a', from: [-5, -0.5], to: [-5, -15] }] } },
  w1156948444: { front: 280, walls: 'brick', wall: '#4a3835', gable: '#c8ccc0', trim: WHITE, roof: '#5f6163', plain: true, plinth: 0.1,
    openings: { front: [{ at: 3.05, w: 2.4, h: 2.3, kind: 'garage', colour: WHITE }, { at: 5.85, w: 2.5, h: 2.3, kind: 'garage', colour: WHITE }], right: [] } },
  // Ljungvägen
  w1156948478: { ...FALK_W, type: 'low', walls: 'brick', wall: '#b0482c', upper: '#2f6b4a', upperFrom: 1.5, boards: 'standing', trim: WHITE, chimneys: [{ at: 4.5 }], roof: '#6a5a4e', plinth: 0.3, eaves: 3.05, stepRail: BLACK, sides: { front2: { wall: '#2f6b4a', walls: 'wood' } },
    openings: { front: [{ at: 1.9, w: 1.45, h: 1.2, y: 1.5 }, { at: 5.2, w: 0.75, h: 1, y: 1.6 }, { at: 7.25, w: 0.35, h: 2, y: 0.8 }, { at: 7.95, w: 1, h: 2, y: 0.8, kind: 'door', colour: '#3f8583', main: true }, { at: 10, w: 1.6, h: 1.25, y: 1.5 }, { at: 12.7, w: 0.8, h: 1.1, y: 1.6 }, { at: 15.5, w: 1.75, h: 1.3, y: 1.5 }],
      front2: [{ at: 0.6, w: 0.7, h: 2, y: 0.05, kind: 'door', colour: '#5a3a22' }, { at: 3.3, w: 2.5, h: 2, kind: 'gate', colour: '#5a3a22', panes: 2 }] },
    garden: { street: [{ wall: 0.4, colour: BLOCK, behind: 1.1, m: 7 }, { path: 'slabs', m: 1.1 }, { wall: 0.4, colour: BLOCK, behind: 1.1, m: 10 }, { drive: 'asphalt', m: 5 }], right: { shrubs: 1.4 }, plants: [[5.4, 1.4, 'bush', 1.6]] } },
  w1156948479: { ...LJUNG, roofHeight: 5, wall: '#ecebe8', gable: WHITE, gableBoards: 'lying', trim: '#3a2c24', chimneys: [{ at: 16.3, colour: 'metal' }], roof: '#26282b', plinth: 0.25, eaves: 2.6, roofWindows: 2, dormers: 1, dormer: 'shed', dormerAt: { at: 17.2, w: 4.3, colour: WHITE }, flat: { side: 'left', w: 2.5 },
    openings: { front: [{ at: 5.55, w: 6.1, h: 2.35, y: 0.25, kind: 'hatch', walls: 'wood', colour: WHITE }, { at: 1.3, w: 2.2, h: 2.2, kind: 'open', back: [] }, { at: 4.7, w: 2.65, h: 2.15, kind: 'garage', colour: '#3a2c24' }, { at: 7.45, w: 0.75, h: 1.25, y: 1 }, { at: 12.9, w: 2.7, h: 1.35, y: 1.05, panes: 3 }, { at: 16.05, w: 0.3, h: 2.15, y: 0.3 }, { at: 16.8, w: 1.05, h: 2.15, y: 0.3, kind: 'door', colour: '#2c211c', main: true }, { at: 20.65, w: 2.6, h: 1.25, y: 1.05, panes: 3 }] },
    garden: { street: [{ ...IRON, m: 6 }, { drive: 'slabs', m: 6, gate: { h: 1.6, colour: '#4a525a', iron: true } }, { ...IRON, m: 40 }], left: { hedge: 2.7 }, walk: 'slabs', plants: [[10, 4, 'thuja', 2.6], [12.7, 4, 'thuja', 3.5], [19, 3.5, 'spruce', 2.3], [22.5, 2.5, 'spruce', 5], [32, 3, 'pine', 5.5]] } },
  'lm-15388_10427': { wall: '#33291f', walls: 'wood', trim: '#33291f', roof: '#59626a', plain: true },
  w1156948480: { ...LJUNG, roofHeight: 5.2, wall: '#54392f', gable: WHITE, trim: WHITE, roof: '#3c3e40', plinth: 0.25, eaves: 2.9, sides: { front2: { wall: WHITE, walls: 'wood' } }, balconies: [{ wall: 'right', at: 4.7, w: 4.7, y: 2.7, deep: 1.5, colour: WHITE, bars: true }],
    openings: { front: [{ at: 4.25, w: 2.8, h: 1.4, y: 1.2, panes: 3 }, { at: 7.8, w: 0.35, h: 2.2, y: 0.4 }, { at: 8.55, w: 1.1, h: 2.2, y: 0.4, kind: 'door', colour: WHITE, main: true }, { at: 12.6, w: 2.95, h: 1.7, y: 0.95, panes: 3 }],
      front2: [{ at: 1.4, w: 2.2, h: 2, kind: 'garage', colour: '#8794a0' }, { at: 3.2, w: 0.95, h: 2, y: 0.05, kind: 'door', colour: '#8794a0' }] },
    garden: { street: [{ drive: 'blocks', m: 6 }, { open: true, m: 12 }, { path: 'blocks', m: 1.6 }, { open: true, m: 5 }], left: { hedge: 1.5 }, right: { hedge: 2.7 } } },
  // by Fågelvägen, at the edge of the wood
  w394633341: { ...BARE, type: 'attic', walls: 'wood', boards: 'standing', wall: '#2a6796', trim: WHITE, roof: '#5b5550', ridge: 97, front: 187, porch: 'gabled', windows: 'plain', garage: false },
  w394633342: { wall: '#2a6796', trim: WHITE, roof: '#45464a', plain: true },
};

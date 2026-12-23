// How the houses on Elmiers väg, Granvägen, Dalgatan and Frodegatan look, as seen in Street View (refs.md says when, what is seen and
// what is guessed). Walls' heights, roofs' pitches and ridges are the laser's where it could measure. A garden's stretches run from
// the left as seen from the street; their lengths are by eye.
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#efeeea', BLACK = '#23252a', YELLOW = '#c2a670', SHEET = '#3b3e42';
/** None of these has any of it, unless its line says so. */
const BARE = { roofShape: 'gabled', dormers: 0, bay: false, chimneys: 1, porch: 'steps', gable: false, garage: false, windows: 'plain', trim: WHITE } as const satisfies Partial<TileLook>;

type Openings = NonNullable<NonNullable<TileLook['openings']>['front']>;
/** Elmiers väg's brick houses: one storey over a cellar, the gable to the street, a flat-roofed carport beside it. They look north-east. */
const ELMIER = { ...BARE, type: 'low', walls: 'brick', boards: 'standing', front: 44, ridge: 44, plinth: 0.5 } as const satisfies Partial<TileLook>;
/** The gable's three windows and as many low ones under them, the first `x` metres in; `s`: how high the sills are. */
const three = (x: number, s: number, low = 0.3): Openings => [0, 2.5, 5].flatMap((d) => [{ at: x + d, w: 1.05, h: 1.35, y: s }, { at: x + d, w: 1.05, h: low, y: 0.12 }]);
/** The carport: open to the street, the front door in the wall behind it. */
const port = (at: number, w: number, door: string, deep = 5): Openings[number] => ({ at, w, h: 2.2, y: 0.02, kind: 'open', deep, back: [{ at: w / 2, w: 0.95, h: 2.05, y: 0.02, kind: 'door', colour: door, main: true }] });

/** The pairs under one low gable to the street, two homes in each, a carport at both ends. */
const PAIR = { ...BARE, type: 'two', walls: 'brick', wall: YELLOW, roof: SHEET, front: 44, ridge: 44, plinth: 0.4, eaves: 4.4, roofHeight: 3.2 } as const satisfies Partial<TileLook>;
/** The front's fields of standing boards between the brick, from `x0` to `x1`, up to the eaves. */
const boarded = (x0: number, x1: number, colour: string) => ({ at: (x0 + x1) / 2, w: x1 - x0, y: 0.6, h: 3.5, kind: 'hatch', walls: 'wood', boards: 'standing', colour }) as const;
/** Their six windows of the ground floor from `x0`, and the low ones under them; the first `awnings` have one over them. */
const pairWindows = (x0: number, y: number, awnings = -1): Openings => [1.7, 3.6, 6.9, 10.6, 14, 16.1].flatMap((x, i) => [{ at: x0 + x, w: 1.1, h: 1.3, y, ...(i <= awnings ? { awning: '#8a6f50' } : {}) }, { at: x0 + x, w: 1, h: 0.4, y: 0.1 }]);
/** Those on Granvägen. */
const GRAN = { front: 55, ridge: 55, plinth: 0.45 } as const;

/** Gärdesgatan's flats: two storeys over a high cellar. */
const GARDES = { ...BARE, flats: true, walls: 'brick', wall: '#9a5f4a', roof: '#b0583c', door: '#8a4f2c', front: 12, plinth: 1.5, porch: 'hung' } as const satisfies Partial<TileLook>;
/** Pairs of balconies behind, with their middles at `xs`. */
const stacks = (...xs: number[]): TileLook['balconies'] => xs.map((at) => ({ wall: 'back', at, w: 7.6, deep: 1.4, colour: '#7a2f2d' }));

export const looks: HouseLooks = {
  // Elmiers väg, the south-west side from the north
  w1408923707: { ...PAIR, flat: [{ side: 'left', w: 3.5, h: 3.7 }, { side: 'right', w: 3.5, h: 3.2 }],
    openings: { front: [port(1.75, 3, BLACK), port(-1.75, 3, BLACK), ...[1.7, 3.6, 6.9, 10.4, 13.6, 15.6].map((x) => ({ at: 3.5 + x, w: 1.1, h: 1.3, y: 1.65 })), ...[6.9, 10.4].map((x) => ({ at: 3.5 + x, w: 1, h: 1.25, y: 4.4 })), { at: 17, w: 0.9, h: 0.85, y: 4.4 },
      ...[1.7, 6.9, 13.6].map((x) => ({ at: 3.5 + x, w: 1, h: 0.4, y: 0.1 })), boarded(8.7, 12.1, BLACK), boarded(15.7, 20.9, '#4a2a27')] },
    garden: { street: [{ drive: 'asphalt', m: 3.5 }, { open: true, m: 17 }, { drive: 'asphalt', m: 3.5 }], plants: [[19, 2, 'bush', 1.3]] } },
  w1408923710: { ...PAIR, flat: [{ side: 'left', w: 2.8, h: 3.7 }, { side: 'right', w: 2.6, h: 3.2 }], roofWindows: 1, roofWindowSide: 'right',
    openings: { front: [port(1.4, 2.4, WHITE), port(-1.3, 2.2, '#8f8f8c'), ...[1.65, 3.55, 6.9].map((x) => ({ at: 2.8 + x, w: 1.1, h: 1.25, y: 1.5, awning: '#2f6b57' })), ...[10.45, 13.75, 15.7].map((x) => ({ at: 2.8 + x, w: 1.1, h: 1.25, y: 1.5 })), { at: 6.35, w: 0.75, h: 0.65, y: 4.2 },
      { at: 9.7, w: 1.1, h: 1.25, y: 4.2 }, { at: 13.25, w: 1.1, h: 1.25, y: 4.2 }, { at: 16.55, w: 0.85, h: 0.85, y: 4.2 }, boarded(8, 11.4, BLACK), boarded(15.2, 19.7, BLACK)] },
    garden: { street: [{ drive: 'blocks', m: 4 }, { hedge: 1.1, m: 8 }, { fence: 1, boards: true, colour: BLACK, m: 7.5 }, { drive: 'asphalt', m: 3.5 }], plants: [[13, 2, 'bush', 1.8], [16, 2, 'bush', 1.4]] } },
  w1409184335: { ...ELMIER, wall: '#a65c44', roof: '#4a4c4d', gable: WHITE, eaves: 3.4, flat: { side: 'left', w: 4.2 },
    openings: { front: [...three(6.2, 1.6), port(2.1, 3.5, WHITE)] },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { open: true, m: 9.5 }], right: { hedge: 1 }, plants: [[5.7, 1, 'bush', 1.3]] } },
  w1409184334: { ...ELMIER, wall: '#a65c44', roof: '#4f5550', eaves: 3.45, flat: { side: 'right', w: 3.9 },
    openings: { front: [...three(2, 1.55), port(-1.95, 3.3, '#33302e')] },
    garden: { street: [{ open: true, m: 9 }, { drive: 'asphalt', m: 3.6 }, { shrubs: 0.9, m: 0.8 }], plants: [[1.8, 1.3, 'fruit', 1.9], [5, 1.3, 'bush', 2], [7.6, 1.3, 'bush', 1]] } },
  w1409184333: { ...ELMIER, wall: '#a85f45', roof: '#3f4143', eaves: 3.5, flat: { side: 'right', w: 4 },
    openings: { front: [...three(2.3, 1.5), port(-2, 3.4, WHITE)] },
    garden: { street: [{ open: true, m: 9.5 }, { drive: 'asphalt', m: 3.6 }], plants: [[1, 2, 'fruit', 4]] } },
  w1409184336: { ...ELMIER, wall: '#a35d45', roof: '#45403f', plinth: 0.4, eaves: 3.4, flat: { side: 'right', w: 3.9 },
    openings: { front: [...three(2, 1.5), port(-1.95, 3.3, WHITE, 4)] },
    garden: { street: [{ open: true, m: 9.5 }, { drive: 'slabs', m: 3.4 }] } },
  w1409185520: { ...ELMIER, wall: '#a65a40', roof: '#4b4c4e', plinth: 0.75, eaves: 3.6, windows: 'cross', flat: { side: 'left', w: 3.7 },
    openings: { front: [...[5.5, 8, 10.5].map((at) => ({ at, w: 1.05, h: 1.35, y: 1.75, bars: true, panes: 2 })), { at: 5.5, w: 0.95, h: 0.4, y: 0.2, bars: true },
      { at: 1.85, w: 3.3, h: 2.2, y: 0.02, kind: 'open', deep: 5, back: [{ at: 1.05, w: 1.9, h: 2, kind: 'garage', colour: '#40221f' }, { at: 2.7, w: 0.9, h: 2.05, kind: 'door', y: 0.02, colour: '#4a2627', main: true }] }] },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { hedge: 1.1, m: 13 }], right: { hedge: 1.1 } } },
  w1409185517: { ...ELMIER, wall: '#a85c42', roof: '#45474a', plinth: 0.75, eaves: 3.65, flat: { side: 'right', w: 3.1 },
    openings: { front: [...[1.6, 3.95, 6.3].map((at) => ({ at, w: 1.05, h: 1.35, y: 1.85 })), { at: 1.6, w: 0.95, h: 0.7, y: 0.05, panes: 2 }, { at: 3.95, w: 0.95, h: 0.7, y: 0.05, panes: 2 }, { at: 6.3, w: 0.95, h: 0.35, y: 0.35 }, port(-1.55, 2.7, '#3b4541')] },
    garden: { street: [{ open: true, m: 8 }, { drive: 'asphalt', m: 3.4 }], plants: [[0.8, 1, 'bush', 1.2]] } },
  w1409185522: { ...ELMIER, wall: '#a8583a', roof: '#45484a', plinth: 0.75, eaves: 3.6, flat: { side: 'right', w: 3 }, stepRail: '#26282a',
    openings: { front: [...three(1.6, 1.7), port(-1.5, 2.6, WHITE)] },
    garden: { street: [{ stones: 0.25, m: 6.5 }, { open: true, m: 1.5 }, { drive: 'slabs', m: 3.6 }], left: { hedge: 1.3 } } },
  w1409184337: { ...ELMIER, wall: '#a85f45', roof: '#3d4244', plinth: 0.55, eaves: 3.4, flat: { side: 'right', w: 3.1 },
    openings: { front: [...three(1.7, 1.65), port(-1.55, 2.7, WHITE)], left: [{ at: 6.9, w: 1, h: 1.55, y: 1.2 }] },
    garden: { street: [{ fence: 0.65, colour: '#8b8175', rails: true, m: 10 }, { drive: 'asphalt', m: 3.7 }], left: { fence: 0.65, colour: '#8b8175', rails: true }, plants: [[-3.5, -6, 'bush', 2.3], [-3.5, -4, 'bush', 2.3], [-3, 3, 'fruit', 4]] } },
  w1408923709: { ...PAIR, wall: '#c0a268', roof: '#3a3c3e', eaves: 4.4, roofHeight: 3.3, flat: [{ side: 'left', w: 3.6, h: 3.7 }, { side: 'right', w: 3.6, h: 3.1 }], glassRooms: [{ wall: 'back', at: 8.5, w: 3.2, deep: 2, h: 2.4, sill: 0.3, colour: WHITE, roof: '#c9cac6' }],
    openings: { front: [port(1.8, 3, WHITE), port(-1.8, 3, '#40342e'), ...pairWindows(3.6, 1.6), { at: 7.1, w: 0.8, h: 0.6, y: 4.5 }, { at: 10.5, w: 1.1, h: 1.25, y: 4.3 }, { at: 14.3, w: 1.1, h: 1.25, y: 4.3 }, { at: 17.8, w: 0.9, h: 0.9, y: 4.3, round: true },
      boarded(8.8, 12.3, '#2e3238'), boarded(16.3, 21.6, '#40342e')] },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { open: true, m: 9.5 }, { fence: 1.7, colour: '#8d8b86', m: 7 }, { drive: 'slabs', m: 4 }], plants: [[9.6, 2, 'bush', 1.7]] } },
  // Dalgatan
  w1409228005: { ...BARE, type: 'attic', walls: 'wood', boards: 'lying', wall: '#e6e7e3', roof: '#33363a', windows: 'cross', door: WHITE, front: 219, ridge: 129, plinth: 0.8, eaves: 4, roofHeight: 4.2, porch: 'hung', stepRail: '#202224',
    openings: { front: [{ at: 3, w: 1.4, h: 1.3, y: 2, panes: 2, bars: true }, { at: 7, w: 1, h: 2.1, y: 1.2, kind: 'door', colour: WHITE, main: true }],
      right: [{ at: 1.5, w: 0.55, h: 0.75, y: 2.35 }, { at: 3, w: 0.95, h: 2.05, y: 0.4, kind: 'door', colour: WHITE, panes: 2 }, { at: 5.95, w: 1.2, h: 1.2, y: 2.05, panes: 2, bars: true }, { at: 5.95, w: 0.7, h: 0.5, y: 0.3 }, ...[3.15, 5.3].map((at) => ({ at, w: 1.2, h: 1.15, y: 4.75, panes: 2, bars: true }))],
      back: [{ at: 2.2, w: 1.3, h: 1, y: 2, panes: 2, bars: true }, { at: 6.8, w: 1.2, h: 1.3, y: 2, panes: 2, bars: true }],
      left: [2.9, 5.2].map((at) => ({ at, w: 1.1, h: 1.1, y: 4.75, panes: 2, bars: true })) },
    glassRooms: [{ wall: 'left', w: 6, deep: 2.8, h: 2.6, sill: 1.1, colour: WHITE, roof: '#c9cac6' }],
    garden: { street: [{ hedge: 1.9, m: 8 }, { hedge: 1, on: { wall: 0.4, colour: '#8f8f8b' }, m: 6 }, { path: 'slabs', m: 1.2 }, { wall: 0.5, colour: '#8f8f8b', m: 6 }] } },
  w1409229450: { ...BARE, type: 'attic', walls: 'brick', wall: '#c9a871', roof: '#35343a', front: 309, ridge: 39, plinth: 1.1, eaves: 4.1, roofHeight: 4.1, chimneys: 2, stepRail: '#1d1f21', dormerAt: [{ at: 4.5, w: 2.9, colour: '#a3a6a8', kind: 'gabled' }], solar: { cols: 5, side: 'back' },
    openings: { front: [{ at: 2.8, w: 0.95, h: 2.15, y: 1.35, kind: 'door', colour: WHITE, panes: 1, main: true }, { at: 6.9, w: 1.6, h: 1.5, y: 2.3 }, { at: 6.9, w: 1.1, h: 0.55, y: 0.5 }],
      right: [{ at: 2.1, w: 1.6, h: 1.3, y: 2.2 }, { at: 3.2, w: 1.3, h: 1.2, y: 5.1 }, { at: 5.4, w: 1.5, h: 2, y: 4.4, kind: 'door', colour: WHITE, panes: 2 }] },
    balconies: [{ wall: 'right', at: 5.8, w: 3.2, y: 4.3, colour: '#c5c4bd' }],
    garden: { street: [{ open: true, m: 1.6 }, { drive: 'gravel', m: 4.4 }, { bed: 0.6, m: 1 }, { path: 'slabs', m: 1.5 }, { fence: 0.9, boards: true, colour: '#6f665c', m: 13 }], right: { hedge: 2 }, plants: [[-1, 4, 'fruit', 2], [9.5, 2.5, 'fruit', 2.5], [14, 1.5, 'bush', 2.3]] } },
  // Granvägen, the south-west side from the north: pairs of the same kind, which look north-east
  w1409141768: { ...PAIR, ...GRAN, wall: '#c4a870', trim: WHITE, roof: '#45474a', eaves: 4.5, roofHeight: 3.3, roofWindows: 1, roofWindowSide: 'right', flat: [{ side: 'left', w: 2.9 }, { side: 'right', w: 4.2, h: 3.3 }],
    openings: { front: [port(1.45, 2.5, '#3a2d27'), port(-2.1, 3.7, '#6f5443'), ...pairWindows(2.9, 1.7, 1), ...[7.1, 10.6].map((x) => ({ at: 2.9 + x, w: 1.1, h: 1.3, y: 4.5 })), boarded(8.2, 11.6, '#4a3a33'), boarded(15.4, 20.7, '#6f5443')] },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { open: true, m: 18 }, { drive: 'slabs', m: 3 }], right: { hedge: 1.5 }, plants: [[19.7, 2.6, 'leafy', 6], [11.9, 0.8, 'bush', 0.8], [13, 0.8, 'bush', 0.8]] } },
  // (a pair in two outlines, half each)
  w1409142695: { ...PAIR, ...GRAN, wall: '#c4a870', roof: '#93a596', eaves: 5, roofHeight: 1.9, flat: { side: 'right', w: 7, h: 3.5 },
    openings: { front: [port(-3.5, 6, WHITE), ...[2.1, 6, 8.2].map((at) => ({ at, w: 1.1, h: 1.3, y: 1.7 })), { at: 3.4, w: 1.1, h: 1.3, y: 4.5 }, { at: 2.1, w: 1, h: 0.4, y: 0.1 }, { at: 8.2, w: 1, h: 0.4, y: 0.1 }, boarded(4.3, 9.7, '#35373a')] },
    garden: { street: [{ open: true, m: 11 }, { drive: 'asphalt', m: 5 }], plants: [[6.9, 1, 'bush', 1.4]] } },
  w1409142696: { ...PAIR, ...GRAN, wall: '#c4a870', roof: '#34373a', eaves: 5, roofHeight: 1.9, flat: { side: 'left', w: 6.4, h: 3.7 }, chimneys: 0,
    openings: { front: [port(3.2, 5.6, '#2f3134'), ...[8.2, 10.4, 14.1].map((at) => ({ at, w: 1.1, h: 1.3, y: 1.7 })), { at: 12.4, w: 1, h: 1.3, y: 4.5 }, ...[8.2, 10.4, 14.1].map((at) => ({ at, w: 1, h: 0.4, y: 0.1 })), boarded(12.2, 15.9, '#4a3b33')] },
    garden: { street: [{ drive: 'asphalt', m: 6 }, { open: true, m: 10 }], plants: [[8.9, 2.5, 'fruit', 1.9]] } },
  w1409142694: { ...PAIR, ...GRAN, wall: '#c4a870', roof: '#3f4346', eaves: 4.5, roofHeight: 3.8, flat: [{ side: 'left', w: 4.7, h: 3.7 }, { side: 'right', w: 4.7, h: 3.4 }],
    openings: { front: [port(2.35, 4, '#2f3134'), port(-2.35, 4, '#2f3134'), ...pairWindows(4.7, 1.7), ...[6.9, 10.55].map((x) => ({ at: 4.7 + x, w: 1.1, h: 1.3, y: 4.5 })), boarded(9.9, 13.4, '#5c332e'), boarded(17.2, 22.7, '#2f3134')] },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { shrubs: 0.8, m: 11 }, { open: true, m: 2.5 }, { bed: 0.5, m: 5 }, { drive: 'asphalt', m: 4 }], plants: [[4.7, 2, 'bush', 1.8], [13, 2, 'bush', 1.7]] } },
  // Frodegatan
  w1192364599: { ...BARE, type: 'attic', roofShape: 'gambrel', walls: 'wood', boards: 'standing', wall: '#4f5250', roof: '#37332f', door: '#1e2022', front: 111, ridge: 111, plinth: 0.75, stepRail: '#222222', dormerAt: [{ side: 'right', at: 7.7, w: 3.6, kind: 'frontis' }], roofWindows: 1, roofWindowSide: 'left',
    openings: { front: [{ at: 1.8, w: 0.9, h: 1.2, y: 2 }, { at: 2.35, w: 1.1, h: 1.15, y: 3.95, panes: 2 }, { at: 4.55, w: 1.1, h: 1.15, y: 3.95, panes: 2 }],
      right: [{ at: 2.6, w: 2, h: 1.6, y: 1.6, panes: 3 }, { at: 7.7, w: 1.6, h: 1.5, y: 1.6, panes: 3 }, { at: 2.7, w: 1.1, h: 0.55, y: 0.1, panes: 2 }, { at: 7.6, w: 1.1, h: 0.55, y: 0.1, panes: 2 }],
      back: [{ at: 2.3, w: 1.2, h: 1.4, y: 1.8, panes: 2 }, { at: 5.1, w: 1, h: 2.1, kind: 'door', colour: '#1e2022', main: true }, { at: 2.35, w: 1.1, h: 1.15, y: 3.95, panes: 2 }, { at: 4.4, w: 0.9, h: 1.8, y: 3.75 }],
      left: [{ at: 1.6, w: 1.3, h: 1.3, y: 1.8, panes: 2 }, { at: 5.8, w: 0.8, h: 0.9, y: 2.1 }, { at: 8.6, w: 1, h: 2.1, y: 0.95, kind: 'door', colour: WHITE, panes: 1 }] },
    balconies: [{ wall: 'back', at: 4.5, w: 3, y: 3.7, colour: '#222222', bars: true, posts: true }],
    garden: { street: [{ drive: 'gravel', m: 6.5 }, { wall: 0.6, colour: '#8e8f8c', m: 16 }], right: { wall: 0.6, colour: '#8e8f8c' }, walk: 'slabs', decks: [{ along: [-2.8, 0], out: [-6.8, 0], h: 0.9, colour: '#7a624c' }], plants: [[5.4, 3, 'bush', 2.8], [-1, 4.5, 'bush', 3], [10, 5, 'bush', 1.6]] } },
  'lm534_9528': { ...BARE, plain: true, chimneys: 0, roofShape: 'gambrel', walls: 'wood', boards: 'standing', wall: '#4f5250', roof: '#34373a', front: 110, ridge: 110,
    openings: { front: [{ at: 1.8, w: 2.5, h: 2, kind: 'garage', colour: '#eeeeea' }, { at: 4.8, w: 2.5, h: 2, kind: 'garage', colour: '#eeeeea' }, { at: 3.3, w: 1.2, h: 1.2, y: 3.3, panes: 2 }],
      right: [{ at: 4.7, w: 1.2, h: 0.5, y: 1.6, panes: 2 }, { at: 7.2, w: 0.9, h: 2, kind: 'door', colour: WHITE }] } },
  w1192364606: { ...BARE, type: 'low', walls: 'wood', boards: 'standing', wall: '#8c3a30', roof: '#5b3f38', front: 300, ridge: 30, plinth: 0.1, sides: { right: { wall: '#7a5145' } },
    openings: { front: [{ at: 2, w: 0.6, h: 0.8, y: 1, panes: 2, bars: true }, { at: 8.4, w: 0.6, h: 0.8, y: 1, panes: 2, bars: true }, { at: 11.7, w: 0.5, h: 0.5, y: 0.9 }],
      left: [{ at: 2.8, w: 1, h: 1.3, y: 0.7, panes: 2, bars: true }, { at: 2.8, w: 1, h: 1.3, y: 2.65, panes: 2, bars: true }], right: [{ at: 3.2, w: 0.5, h: 0.6, y: 3.2 }], back: [{ at: -1.6, w: 0.9, h: 2, kind: 'door', colour: '#6b3a30', main: true }, { at: 4, w: 1, h: 1.1, y: 0.9, panes: 2, bars: true }, { at: 8, w: 1, h: 1.1, y: 0.9, panes: 2, bars: true }] },
    garden: { street: [{ drive: 'gravel', m: 5 }, { open: true, m: 16 }, { wall: 0.9, colour: '#8a8880', m: 8 }], left: { hedge: 1.3 }, walk: 'gravel', plants: [[18.5, -1.5, 'leafy', 6]] } },
  w1192364602: { ...BARE, type: 'attic', walls: 'wood', boards: 'standing', wall: '#e9ebe6', roof: '#3d3835', windows: 'split', front: 124, ridge: 34, plinth: 0.5, eaves: 3.6, roofHeight: 4, porch: 'gabled', dormers: 1, dormer: 'shed', dormerAt: { at: 4.8, w: 2.3 },
    openings: { front: [{ at: 2.6, w: 1.1, h: 1.25, y: 1.7, panes: 2, awning: '#6b6f70' }, { at: 6.8, w: 1.1, h: 1.25, y: 1.7, panes: 2, awning: '#6b6f70' }, { at: 6.8, w: 0.9, h: 0.4, y: 0.1 }],
      left: [{ at: 10.6, w: 1.15, h: 1.2, y: 1.85, panes: 2 }, { at: 13.9, w: 1.15, h: 1.2, y: 1.85, panes: 2 }, { at: 9, w: 1.9, h: 1.2, y: 4.45, panes: 2 }],
      right: [{ at: 1, w: 0.5, h: 1.2, y: 1.8 }, { at: 4, w: 0.95, h: 2.1, kind: 'door', colour: WHITE, main: true }] },
    garden: { street: [{ hedge: 1.2, m: 17 }, { drive: 'gravel', m: 4 }, { hedge: 1.6, m: 4 }], walk: 'slabs', plants: [[1.5, 2.5, 'bush', 2], [9, 1.5, 'fruit', 1.8]] } },
  // …602's garage, its gable to the street
  lm325_9680: { ...BARE, plain: true, chimneys: 0, walls: 'wood', boards: 'standing', wall: '#e4e5e0', trim: WHITE, roof: '#3d3835', front: 124, ridge: 124,
    openings: { front: [{ at: 3.6, w: 2.3, h: 1.95, kind: 'garage', colour: WHITE }] } },
  // the pair at Granvägen's south end: its right carport is in the outline, the left one stands beside it
  w1409142697: { ...PAIR, ...GRAN, wall: '#c2a068', roof: '#2e3033', eaves: 4.5, roofHeight: 3, chimneys: 2, flat: { side: 'right', w: 4.2 }, carport: 'left',
    openings: { front: [port(-2.1, 3.7, '#2f3032'), ...[1.8, 3.8, 7.4, 10.8, 13.9, 15.6].flatMap((at) => [{ at, w: 1.05, h: 1.3, y: 1.6 }, { at, w: 1, h: 0.3, y: 0.15 }]), ...[7.4, 10.8].map((at) => ({ at, w: 1, h: 1.2, y: 4.3 })), { at: 13.9, w: 0.8, h: 0.85, y: 4.2 }, boarded(5.6, 9, '#7d5138'), boarded(12.6, 16.8, '#2f3032')],
      left: [{ at: -5, w: 0.95, h: 2.05, y: 0.4, kind: 'door', colour: '#3a2d27' }] },
    garden: { street: [{ fence: 1, mesh: true, colour: '#4f6b4c', m: 7 }, { drive: 'asphalt', m: 3.5 }, { open: true, m: 17 }, { drive: 'slabs', m: 5 }], plants: [[0, 1.2, 'bush', 2], [10, 3.5, 'fruit', 4.7]] } },
  // the shed across the street from it, its door and its open bay to the yard behind
  w1409183096: { ...BARE, plain: true, chimneys: 0, walls: 'wood', boards: 'standing', wall: '#3f2722', roof: '#7d8285', front: 178, ridge: 358, sides: { back: { wall: '#26272a' } }, solar: { cols: 6, rows: 2, side: 'left' },
    openings: { front: [{ at: 1.9, w: 1, h: 2.1, kind: 'door', colour: WHITE }, { at: 5.05, w: 3.1, h: 2.4, y: 0.02, kind: 'open', deep: 5 }], back: [] } },
  // Skånevägen, from the north
  'lm6_7850': { ...BARE, type: 'attic', walls: 'wood', wall: '#e4e0d4', roof: '#2f3138', front: 79, garden: { street: [{ hedge: 2, m: 24 }] } },
  'lm325_8411': { ...BARE, type: 'low', walls: 'brick', wall: '#9c4530', roof: '#55585b', gable: '#3a2a25', gableBoards: 'standing', front: 296, plinth: 0.4, sides: { front: { wall: '#b9c3c8', walls: 'render' } },
    openings: { front: [{ at: 4.2, w: 0.9, h: 1.2, y: 1.3 }], front2: [{ at: 1, w: 0.9, h: 2, kind: 'door', colour: '#e6e3da', panes: 1, main: true }, { at: 1.7, w: 0.4, h: 2, y: 0.4 }] },
    garden: { street: [{ fence: 1, colour: '#8f8c85', m: 16 }, { drive: 'asphalt', m: 4 }, { fence: 1, colour: '#8f8c85', m: 1 }], right: { hedge: 1.8 }, walk: 'asphalt', plants: [[8.6, 3, 'bush', 4], [-1, 4, 'bush', 3]] } },
  'lm141_8578': { ...BARE, type: 'attic', walls: 'wood', boards: 'standing', wall: '#ebe6d6', trim: '#efeadb', roof: '#8d6c57', windows: 'cross', chimneys: 2, front: 281, ridge: 11, plinth: 0.5, eaves: 3.5, roofHeight: 3.6,
    openings: { front: [...[0.95, 2.6, 4.25].map((at) => ({ at, w: 1.45, h: 1.45, y: 1.4, panes: 2, bars: true })), { at: 2.6, w: 1.7, h: 1.1, y: 3.9, panes: 3, bars: true }], front2: [{ at: 1.7, w: 1.4, h: 1.6, y: 1.3, panes: 2, bars: true }, { at: -1.7, w: 1.5, h: 1.6, y: 1.3, panes: 2, bars: true }],
      right2: [{ at: 0.85, w: 0.95, h: 2.05, kind: 'door', colour: '#5a5e62', panes: 2, main: true }],
      right: [2.4, 5.6].map((at) => ({ at, w: 1, h: 1.5, y: 1.3, panes: 2 })).concat([{ at: 4, w: 1.5, h: 1.1, y: 4, panes: 3 }]), left: [2.4, 5.6].map((at) => ({ at, w: 1.1, h: 1.5, y: 1.3, panes: 2 })).concat([{ at: 4, w: 1.5, h: 1.1, y: 4, panes: 3 }]) },
    garden: { street: [{ drive: 'asphalt', m: 4 }, { hedge: 1.3, on: { wall: 0.5, colour: '#9a9a96' }, m: 11 }, { path: 'slabs', m: 0.9 }, { wall: 0.5, colour: '#9a9a96', m: 10 }], plants: [[18, 4, 'leafy', 4.5], [16.5, 4, 'bush', 2]] } },
  w1192364612: { ...BARE, type: 'attic', walls: 'brick', wall: '#bd9450', roof: '#b65a3f', front: 296, plinth: 0.7, porch: 'hung', stepRail: '#1f2123',
    openings: { front: [{ at: 1.9, w: 1.3, h: 1.3, y: 1.7 }, { at: 4.2, w: 0.55, h: 0.7, y: 2.3 }, { at: 5.6, w: 1, h: 2.05, y: 1, kind: 'door', colour: '#5a2e24', panes: 1, main: true }, { at: 9.2, w: 2, h: 1.3, y: 1.7, panes: 2 }, { at: 2.1, w: 0.75, h: 0.45, y: 0.15 }, { at: 9.1, w: 0.75, h: 0.45, y: 0.15 }],
      right: [{ at: 4.3, w: 1.1, h: 1.1, y: 4.2 }] },
    glassRooms: [{ wall: 'right', at: 4.3, w: 8, deep: 4, h: 2.6, sill: 1.5, colour: WHITE, roof: '#d9d9d5' }],
    garden: { street: [{ fence: 0.9, rails: true, colour: '#4b362c', on: { wall: 0.35, colour: '#9a9a96' }, m: 8 }, { path: 'slabs', m: 1.1 }, { fence: 0.9, rails: true, colour: '#4b362c', on: { wall: 0.35, colour: '#9a9a96' }, m: 14 }], right: { fence: 0.9, rails: true, colour: '#4b362c' }, plants: [[-3, 8, 'fruit', 5], [14, 7, 'fruit', 5], [17.5, 1, 'fruit', 4]] } },
  // the old barn and the shed behind Västra Gölshultsvägen
  w1192364610: { ...BARE, plain: true, chimneys: 0, roofShape: 'gambrel', walls: 'wood', boards: 'lying', wall: '#86483a', roof: '#2b2d30', front: 29, ridge: 29, eaves: 2.8, roofHeight: 3.2,
    openings: { front: [{ at: 3.8, w: 1, h: 1.3, y: 3.4, panes: 2, bars: true }, { at: 3.8, w: 2.4, h: 2.2, kind: 'gate', colour: '#8a7567' }] } },
  w1192364608: { ...BARE, plain: true, chimneys: 0, walls: 'wood', boards: 'standing', wall: '#8a322a', roof: '#7a6858', front: 30 },
  // the corner of Frodegatan and Sölvegatan
  w1192364601: { ...BARE, type: 'attic', walls: 'wood', boards: 'standing', wall: '#e5e2d2', trim: '#7e9385', roof: '#6c3a31', windows: 'cross', chimneys: 2, front: 299, ridge: 29, plinth: 0.3, eaves: 3.7, roofHeight: 4.6, dormerAt: [{ side: 'front', at: 3.3, w: 2.8, kind: 'shed' }],
    openings: { front: [{ at: 5.6, w: 0.5, h: 1.5, y: 0.95, bars: true }, { at: 3.35, w: 1, h: 1.2, y: 4.5, panes: 2, bars: true }], front2: [{ at: 1.7, w: 1, h: 1.1, y: 1.5, panes: 2, bars: true }, { at: 4.9, w: 1.7, h: 1.1, y: 1.5, panes: 3, bars: true }],
      right: [{ at: 5.8, w: 1, h: 1.1, y: 1.5, panes: 2, bars: true }, ...[7, 8.6].map((at) => ({ at, w: 1.05, h: 1.15, y: 4.4, panes: 2, bars: true }))], left: [{ at: -2, w: 1, h: 2.05, kind: 'door', colour: '#7e9385', main: true }] },
    glassRooms: [{ wall: 'back', at: 2.4, w: 4, deep: 3, h: 2.5, sill: 0.6, colour: WHITE, roof: '#8e3a30' }],
    garden: { street: [{ drive: 'gravel', m: 6 }, { path: 'gravel', m: 1.5 }, { fence: 1, iron: true, colour: '#a5503f', on: { wall: 0.4, colour: '#9a9a96' }, m: 20 }], right: { fence: 1, iron: true, colour: '#a5503f' }, plants: [[8, 2.5, 'fruit', 4], [11, 2, 'bush', 2.2], [14.5, -4, 'fruit', 4.5]] } },
  w1192364600: { ...BARE, plain: 'carport', chimneys: 0, walls: 'wood', boards: 'standing', wall: '#e5e2d2', trim: '#7e9385', roof: '#6c3a31', front: 299, ridge: 119, carportWalls: ['left', 'right', 'back'] },
  // Västra and Östra Gölshultsvägen, from the west
  w1192364607: { ...BARE, type: 'attic', walls: 'brick', wall: '#c0a060', roof: '#2b2d2e', windows: 'split', front: 17, ridge: 17, plinth: 0.9, stepRail: '#333333', dormerAt: [{ side: 'left', at: 5, w: 2.6, kind: 'shed' }],
    openings: { front: [{ at: 6.1, w: 1.6, h: 1.5, y: 2, panes: 2 }, { at: 4.25, w: 1.4, h: 1.4, y: 4.7, panes: 2 }, { at: 3.1, w: 1.1, h: 0.6, y: 0.1 }, { at: 5.8, w: 1.1, h: 0.5, y: 0.3 }],
      left: [{ at: -1.6, w: 1.2, h: 1.3, y: 1.9, panes: 2 }, { at: -3, w: 0.5, h: 0.6, y: 2.4 }, { at: -5, w: 1, h: 2.05, y: 0.95, kind: 'door', colour: WHITE, main: true }, { at: -7.1, w: 1, h: 1.2, y: 1.9 }, { at: -1.6, w: 1.1, h: 0.5, y: 0.2 }] },
    garden: { street: [{ wall: 0.75, colour: '#9a958a', m: 6 }, { path: 'asphalt', m: 1.3 }, { wall: 0.75, colour: '#9a958a', m: 5 }, { drive: 'asphalt', m: 6.5 }, { wall: 0.75, colour: '#9a958a', m: 3.3 }],
      buildings: [{ is: 'garage', along: [8.6, 13.1], out: [2, -3.9], h: 2.3, walls: 'brick', wall: '#c0a060', roof: '#2b2d2e', roofShape: 'gabled', ridge: 'along', roofHeight: 0.9,
        openings: { front: [{ at: 0.8, w: 0.9, h: 1.2, y: 0.5, kind: 'hatch', colour: WHITE }, { at: 3, w: 2.35, h: 1.9, kind: 'gate', colour: WHITE }] } }] } },
  w1192364598: { ...BARE, type: 'attic', walls: 'wood', boards: 'standing', wall: '#a03026', roof: '#2f3437', windows: 'split', casings: '#1c2c48', front: 204, ridge: 114, plinth: 0.7, stepRail: '#2a2a2a', dormerAt: [{ at: 4.6, w: 2.4, kind: 'shed', colour: '#8f4634' }],
    openings: { front: [{ at: 2.4, w: 2.4, h: 1.5, y: 1.7, panes: 2, out: 0.6, roof: '#2f3437' }, { at: 7.6, w: 1.2, h: 1.35, y: 1.75, panes: 2 }, { at: 2.4, w: 1.15, h: 0.5, y: 0.15 }, { at: 7.6, w: 1.15, h: 0.5, y: 0.15 }],
      right: [{ at: 2, w: 1.1, h: 1.4, y: 1.7, panes: 2 }, { at: 5.7, w: 1.8, h: 1.4, y: 1.7, panes: 2 }, { at: 3.75, w: 1.6, h: 1.3, y: 4.4, panes: 2 }],
      left: [{ at: 2.2, w: 1, h: 2.05, y: 0.9, kind: 'door', colour: '#1f4f86', main: true }, { at: 5.6, w: 1.1, h: 1.4, y: 1.7, panes: 2 }, { at: 3.6, w: 1.6, h: 1.9, y: 3.95, panes: 2 }] },
    balconies: [{ wall: 'left', at: 2.6, w: 4, y: 3.8, deep: 2, colour: WHITE, bars: true, posts: true }],
    garden: { street: [{ drive: 'asphalt', m: 5 }, { fence: 0.8, rails: true, colour: '#35302c', m: 25 }], walk: 'slabs', plants: [[1.5, 3, 'bush', 2.2], [10, 3, 'fruit', 3], [15, 4, 'fruit', 4], [18, 3, 'bush', 2.5]],
      buildings: [{ is: 'carport', along: [-4.4, 0.2], out: [-17.9, -22.8], h: 2.2, wall: WHITE, roof: '#b9bcbd' }] } },
  // …598's garage, its red gates to the drive, and the glazed hut built on to it, set back
  lm649_8905: { ...BARE, plain: true, roofShape: 'flat', chimneys: 0, walls: 'wood', boards: 'standing', wall: '#84332b', trim: WHITE, roof: '#4a4d50', front: 204, eaves: 2.3,
    sides: { front2: { wall: WHITE, walls: 'wood', boards: 'standing' }, left: { wall: WHITE, walls: 'wood', boards: 'standing' } },
    openings: { front: [{ at: 1.3, w: 2.1, h: 1.8, kind: 'gate', colour: '#54271f' }],
      front2: [{ at: 0.95, w: 1.5, h: 1.2, y: 0.8, panes: 3 }, { at: 2.1, w: 0.6, h: 2, y: 0, kind: 'door', colour: WHITE }, { at: 2.95, w: 0.6, h: 1.2, y: 0.8 }] } },
  w1192364605: { ...BARE, type: 'attic', walls: 'wood', boards: 'standing', wall: '#8e2b26', roof: '#b5553a', windows: 'split', front: 274, ridge: 94, plinth: 0.4, dormerAt: [{ side: 'left', at: 5.6, w: 4.2, kind: 'frontis' }],
    openings: { front: [{ at: 3.75, w: 1.4, h: 1.2, y: 3.9, panes: 3 }], left: [{ at: 3, w: 1.2, h: 1.3, y: 1.4, panes: 2 }, { at: 8.6, w: 1.5, h: 1.3, y: 1.4, panes: 3 }],
      back: [{ at: 1.8, w: 1.1, h: 1.3, y: 1.4, panes: 2 }, { at: 4.4, w: 1, h: 2.05, kind: 'door', colour: '#9a2430', main: true }, { at: 2.7, w: 1, h: 1.2, y: 4, panes: 2 }, { at: 4.4, w: 0.9, h: 1.9, y: 3.3 }] },
    balconies: [{ wall: 'back', at: 4.4, w: 2.6, y: 3.1, colour: '#5a3a28', posts: true }],
    garden: { street: [{ hedge: 2, m: 17 }, { drive: 'gravel', m: 7 }], walk: 'gravel', plants: [[-2, 2, 'fruit', 5]] } },
  w1409183099: { ...BARE, type: 'attic', roofShape: 'gambrel', walls: 'wood', boards: 'standing', wall: '#8b9a83', trim: '#8a2c28', roof: '#a34a35', windows: 'split', front: 17, ridge: 107, plinth: 0.5,
    openings: { front: [{ at: 2.25, w: 2, h: 1.3, y: 1.6, panes: 2, out: 0.6, from: 0, roof: '#4a6152' }, { at: 7.8, w: 1.35, h: 1.4, y: 1.8, panes: 2, awning: '#a3282c' }],
      left: [{ at: 1.6, w: 0.95, h: 2.05, kind: 'door', colour: '#a3282c', main: true }, { at: 3.6, w: 0.6, h: 1, y: 1.9 }, { at: 3, w: 1.1, h: 1.2, y: 4, panes: 2 }] },
    garden: { street: [{ drive: 'gravel', m: 4 }, { hedge: 1.7, m: 25 }], walk: 'slabs', plants: [[0, 2, 'bush', 2.5], [12, 1.5, 'fruit', 2.5], [16, 2, 'fruit', 3.5]] } },
  w1409183101: { ...BARE, type: 'attic', roofShape: 'gambrel', walls: 'brick', wall: '#a4583f', roof: '#26282b', windows: 'cross', front: 197, ridge: 107, plinth: 0.8, porch: 'gabled', stepRail: '#4a4038', dormerAt: [{ at: 5.7, w: 1.8, kind: 'shed', colour: '#26282b' }],
    openings: { front: [...[2.8, 6.7].flatMap((at) => [{ at, w: 1.2, h: 1.5, y: 1.75, panes: 2, bars: true }, { at, w: 0.9, h: 0.4, y: 0.2 }]), { at: 9.5, w: 1, h: 2.05, y: 1.1, kind: 'door', colour: WHITE, main: true }],
      left: [2.4, 4.9].flatMap((at) => [{ at, w: 1, h: 1.4, y: 1.75, panes: 2, bars: true }, { at, w: 1, h: 1.3, y: 4.2, panes: 2, bars: true }]), right: [{ at: 3.6, w: 1, h: 1.4, y: 1.75, panes: 2, bars: true }] },
    garden: { street: [{ hedge: 2.2, m: 9.5 }, { drive: 'gravel', m: 4.5 }, { hedge: 2.2, m: 6 }, { hedge: 1.5, m: 6 }], walk: 'gravel', plants: [[0, 1, 'thuja', 4.5], [15.5, 3, 'fruit', 5]] } },
  // (…099's outbuilding, its garage doors at the far end of the long side)
  w1409183103: { ...BARE, plain: true, chimneys: 0, walls: 'wood', boards: 'standing', wall: '#8b9a83', trim: '#4c6656', roof: '#b5603f', front: 36, ridge: 36,
    openings: { front: [{ at: 1, w: 0.6, h: 0.7, y: 1.3 }, { at: 4.7, w: 1.1, h: 2, kind: 'door', colour: '#8a2c28', panes: 2 }],
      right: [{ at: 3.5, w: 1.1, h: 1.9, kind: 'door', colour: '#8a2c28', panes: 2 }, { at: 6.9, w: 0.9, h: 2, kind: 'door', colour: '#8a2c28' }, { at: 8.8, w: 2.2, h: 2.1, kind: 'gate', colour: '#8a2c28' }] } },
  w1409183098: { ...BARE, type: 'low', walls: 'wood', boards: 'standing', wall: '#c3c7b8', roof: '#41332d', windows: 'split', front: 23, ridge: 113, plinth: 0.38, chimneys: [{ at: 5.3, colour: '#8a4a3a' }],
    openings: { front: [{ at: 4.3, w: 0.95, h: 2, kind: 'door', colour: '#8f908b', main: true }, { at: 7.1, w: 1.1, h: 1.3, y: 1.25, panes: 2 }],
      left: [{ at: 0.9, w: 0.6, h: 0.7, y: 1.6 }, { at: 4, w: 1.25, h: 1.3, y: 1.25, panes: 2 }], right: [{ at: 2.8, w: 1, h: 1.2, y: 1.3, panes: 2 }] },
    garden: { street: [{ hedge: 2, m: 3 }, { open: true, m: 14 }, { drive: 'gravel', m: 4 }, { shrubs: 2.4, m: 4 }], walk: 'slabs', plants: [[-0.8, 1, 'fruit', 5]] } },
  w1409185521: { ...BARE, type: 'attic', walls: 'wood', boards: 'standing', wall: '#cbcac2', roof: '#2a2b2c', windows: 'cross', front: 204, ridge: 114, plinth: 0.7, chimneys: [{ at: 5.2, colour: '#26282b' }],
    openings: { front: [{ at: 3.2, w: 0.9, h: 0.9, y: 2, bars: true }, { at: 7.9, w: 1.5, h: 1.5, y: 1.7, panes: 2, bars: true }, { at: 7.8, w: 0.9, h: 0.4, y: 0.2 }],
      right: [{ at: 1.7, w: 2.6, h: 1.6, y: 1.5, panes: 3 }, { at: 4.3, w: 1.4, h: 2.05, y: 0.7, kind: 'door', colour: '#7e8a80', main: true }, { at: 6.4, w: 1.8, h: 1.6, y: 1.5, panes: 2 }, { at: 6.6, w: 1, h: 1.2, y: 3.9, panes: 2 }] },
    garden: { street: [{ hedge: 1.3, m: 14 }, { drive: 'gravel', m: 4 }, { hedge: 1.3, m: 8 }], walk: 'gravel', plants: [[18, 4, 'fruit', 4]] } },
  // (…521's garage)
  w1409185519: { ...BARE, plain: true, chimneys: 0, walls: 'wood', boards: 'standing', wall: '#cbcac2', roof: '#4a4c4e', front: 205, ridge: 25,
    openings: { front: [{ at: 3.5, w: 2.8, h: 2.1, kind: 'garage', colour: WHITE }], left: [{ at: 5, w: 0.9, h: 2, kind: 'door', colour: WHITE }] } },
  // (…414's garage, beside its gable)
  w1409194885: { ...BARE, plain: true, roofShape: 'flat', band: WHITE, chimneys: 0, walls: 'wood', boards: 'lying', wall: '#ecc987', trim: WHITE, roof: '#3a3c3e', front: 128,
    openings: { front: [{ at: 0.6, w: 0.9, h: 2.1, kind: 'door', colour: WHITE }, { at: 3.35, w: 2.4, h: 2.1, kind: 'gate', colour: WHITE }] } },
  w1409192414: { ...BARE, type: 'attic', roofShape: 'gambrel', walls: 'wood', boards: 'standing', wall: '#ecc987', roof: '#8f3f35', windows: 'split', front: 128, ridge: 128, plinth: 0.7, porch: 'flat', chimneys: [{ at: 6, colour: '#8a4a3a' }],
    dormerAt: [{ side: 'left', at: 8.2, w: 3, kind: 'frontis' }],
    openings: { front: [...[2.4, 6.5].map((at) => ({ at, w: 1.2, h: 1.7, y: 1.3, panes: 2 })), ...[3.1, 5.8].map((at) => ({ at, w: 1.1, h: 1.4, y: 3.9, panes: 2 }))],
      left: [{ at: 5.4, w: 1.6, h: 1.6, y: 1.4, panes: 3 }, { at: 5.4, w: 0.9, h: 0.4, y: 0.2 }, { at: 8.2, w: 1, h: 2.05, y: 0.7, kind: 'door', colour: WHITE, main: true }, { at: 11.2, w: 1.2, h: 1.6, y: 1.4, panes: 2 }],
      back: [{ at: 4.5, w: 1.2, h: 1.6, y: 1.4, panes: 2 }, ...[3.1, 5.8].map((at) => ({ at, w: 1.1, h: 1.4, y: 3.9, panes: 2 }))] },
    garden: { street: [{ hedge: 1.9, m: 13 }, { drive: 'gravel', m: 4 }, { hedge: 1.9, m: 6 }], left: { hedge: 1 }, walk: 'slabs', plants: [[-3, 2, 'fruit', 4.5], [-5, -4, 'fruit', 4], [-7, -13, 'leafy', 15]] } },
  w1409177624: { ...BARE, type: 'attic', walls: 'wood', boards: 'standing', wall: '#cfd0c8', roof: '#37302d', windows: 'cross', front: 34, ridge: 124, plinth: 0.38, chimneys: [{ at: 8.2, colour: '#cfc4ae' }],
    openings: { front: [1.2, 2.9, 5.6, 7.4, 10.1, 13.5].map((at) => ({ at, w: 1.1, h: 1.6, y: 1.35, panes: 2, bars: true })),
      left: [{ at: -1.1, w: 0.9, h: 1.7, y: 1.3, panes: 2, bars: true }, { at: 3.8, w: 0.9, h: 1.1, y: 4.1, kind: 'hatch', colour: WHITE }], right: [{ at: 3.8, w: 1.6, h: 1.5, y: 1.4 }, { at: 3.8, w: 0.9, h: 1.1, y: 4.1 }], back: [{ at: -2, w: 1, h: 2.05, kind: 'door', colour: '#7f8580', main: true }, ...[2.5, 5.2, 8, 11].map((at) => ({ at, w: 1.1, h: 1.6, y: 1.35, panes: 2, bars: true }))] },
    garden: { street: [{ drive: 'gravel', m: 5 }, { shrubs: 1.2, m: 11 }, { shrubs: 2.8, m: 5 }], walk: 'gravel', plants: [[2.7, 5, 'fruit', 5], [7.4, 5, 'fruit', 5], [12, 5, 'fruit', 5]] } },
  // the flats
  w1192364642: { ...BARE, walls: 'brick', wall: '#bfa273', roof: '#b9603f', door: '#3a2a22', front: 12, plinth: 1, porch: 'hung', chimneys: 1,
    balconies: [2.6, 17.1, 31.6].flatMap((at) => [1.1, 3.9].map((y) => ({ wall: 'back', at, w: 4.6, y, deep: 1.4, colour: '#b5665a' }) as const)) },
  // (Gärdesgatan's two: red brick, white bands at the stairwells, dark red balconies behind)
  w1192364643: { ...GARDES, balconies: stacks(4, 18.5, 33) },
  w1192364644: { ...GARDES, balconies: stacks(4, 17.5, 30.4) },
};

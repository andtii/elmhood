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
/** A black roof the laser got nothing from: as high as its neighbours'. */
const LIKE_THEM = { roofHeight: 2.9 } as const;

// Falkstigen's were built one by one, most with their long side to the street
const FALK = { ...BARE, roofShape: 'gabled', ridge: 10, windows: 'plain' } as const satisfies Partial<TileLook>;
const FALK_W = { ...FALK, front: 100 } as const, FALK_E = { ...FALK, front: 280 } as const;
const LJUNG = { ...BARE, type: 'attic', walls: 'brick', roofShape: 'gabled', ridge: 95, front: 5, windows: 'split' } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  // Hökstigen, the west side from the north
  w1156948446: { ...HOK_W, wall: '#a03232', trim: BLACK, roof: '#5a4d47', door: BLACK, garage: BLACK },
  w1156948447: { wall: '#9a2b2b', trim: WHITE, plain: true },
  w1156948448: { ...HOK_W, wall: '#9c3238', trim: BLACK, roof: '#4a4441', door: DARK, garage: BLACK },
  w1156948449: { ...HOK_W, wall: '#625c59', trim: WHITE, roof: '#4f4a47', garage: false },
  w1156948450: { ...HOK_W, wall: '#9f2f35', trim: BLACK, roof: '#69635e', door: BLACK, garage: BLACK },
  w1156948451: { ...HOK_W, wall: '#7f8a7b', trim: '#c9d0c2', roof: '#4a4340', door: '#3f5a45', garage: WHITE, garageSide: 'right' },
  w1156948452: { ...HOK_W, ...LIKE_THEM, wall: '#a3292f', trim: '#ddd6bf', roof: '#57504c', door: '#56664f', garage: '#56664f', garageSide: 'right' },
  // the east side from the south
  w1156948453: { ...HOK_E, ...LIKE_THEM, wall: '#8f989c', trim: WHITE, roof: '#5e5049', garage: WHITE },
  w1156948454: { ...HOK_E, wall: '#e6e8e8', trim: WHITE, roof: '#504844', door: WHITE, garage: WHITE },
  w1156948455: { ...HOK_E, wall: '#7d2a2a', trim: BLACK, roof: '#55504c', door: DARK, porch: 'hung', garage: BLACK },
  w1156948456: { ...HOK_E, ...LIKE_THEM, wall: '#8a2830', trim: '#3a3230', roof: '#45403d', garage: BLACK },
  w1156948457: { ...HOK_E, wall: '#8b8175', trim: WHITE, roof: '#4f4a47' },
  w1156948458: { ...HOK_E, wall: '#8f2a2a', trim: BLACK, roof: '#38332f', chimneys: 2, garage: WHITE },
  // Falkstigen, the west side from the south
  w1156948435: { ...FALK_W, ridge: 100, type: 'attic', walls: 'brick', wall: '#6e4a3a', gable: '#e4e4e0', trim: BLACK, roof: '#3b3532', door: DARK, chimneys: 1, garage: BLACK },
  w1156948436: { ...FALK_W, type: 'attic', walls: 'brick', wall: '#8a4b38', trim: BLACK, roof: '#6b5f55', door: '#5a3a22', windows: 'split', garage: BLACK, garageSide: 'right' },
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
  w1156948479: { ...LJUNG, roofHeight: 4.2, wall: '#ecebe8', gable: WHITE, trim: '#3a2c24', roof: '#26282b', door: DARK, dormers: 1, dormer: 'shed', chimneys: 1, garage: '#3a2c24', garageSide: 'left' },
  w1156948480: { ...LJUNG, roofHeight: 3.8, wall: '#54392f', trim: WHITE, roof: '#3c3e40', door: WHITE, garage: '#8794a0', garageSide: 'left' },
  // by Fågelvägen, at the edge of the wood
  w394633341: { ...BARE, type: 'attic', walls: 'wood', boards: 'standing', wall: '#2a6796', trim: WHITE, roof: '#5b5550', ridge: 97, front: 187, porch: 'gabled', windows: 'plain', garage: false },
  w394633342: { wall: '#2a6796', trim: WHITE, roof: '#45464a', plain: true },
};

// How the houses of Ugglestigen, Örnstigen and Ljungvägen look, as seen in Street View (refs.md says what is seen and what is guessed).
// Heights, pitches and ridges are the laser's (heightSource 'laser') where it could measure; a line gives a roof's height
// only where it got nothing or a nearly flat roof for a steep one, by the look of it.
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const BLACK = '#1e1f21', WHITE = '#efeeea', BROWN = '#4b3428';
/** None of these has any of it, unless its line says so. */
const BARE = { roofShape: 'gabled', dormers: 0, bay: false, chimneys: 1, porch: 'steps', gable: false, garage: false, windows: 'plain' } as const satisfies Partial<TileLook>;
/** Ugglestigen: yellow brick, the long side to the street; the west side looks east, the east side west. */
const UGGLE = { ...BARE, walls: 'brick', trim: WHITE, ridge: 8 } as const satisfies Partial<TileLook>;
const UGGLE_W = { ...UGGLE, front: 98 } as const, UGGLE_E = { ...UGGLE, front: 278 } as const;
/** Örnstigen: white brick under black roofs. */
const ORN = { ...BARE, walls: 'brick', trim: WHITE, ridge: 7 } as const satisfies Partial<TileLook>;
const ORN_W = { ...ORN, front: 97 } as const, ORN_E = { ...ORN, front: 277 } as const;
/** Ljungvägen: the south side is wooden houses of one kind, the gable to the street and a carport on the left; they look north. */
const LJUNG = { ...BARE, type: 'attic', walls: 'wood', boards: 'standing', ridge: 7, front: 7, trim: WHITE, carport: 'left' } as const satisfies Partial<TileLook>;
const BROWN_TILE = '#4b443f';

export const looks: HouseLooks = {
  // Ugglestigen, the west side from the south
  w1156948460: { ...UGGLE_W, roofHeight: 4.6, type: 'attic', wall: '#c9ad72', gable: '#1f2b29', trim: BROWN, roof: '#51463c', door: '#4a2822', garage: BROWN, garageDoors: 'wide', carport: 'right' },
  w1156948461: { ...UGGLE_W, type: 'low', wall: '#cdb27c', gable: '#c9c9c5', roof: '#554a40', door: WHITE, porch: 'hung', plinth: 0.9, chimneys: 2, garage: WHITE, garageSide: 'right' },
  w1156948464: { ...UGGLE_W, type: 'attic', wall: '#c8aa68', gable: '#c5c6ac', roof: '#5b4238', door: '#4b2c22', roofWindows: 1, garage: '#4b2c22', garageSide: 'left', carport: 'left' },
  w1156948465: { ...UGGLE_W, roofHeight: 4.6, type: 'attic', wall: '#c9a475', gable: '#7f9148', roof: '#62564a', door: WHITE, plinth: 0.4, chimneys: 0, dormers: 1, dormer: 'shed', garage: '#4c6b2e', garageDoors: 2, garageSide: 'right' },
  // the east side from the south
  w1156948462: { ...UGGLE_E, type: 'low', wall: '#c4a56c', gable: '#d5d3c8', roof: '#4b423a' },
  w1156948463: { ...UGGLE_E, type: 'low', wall: '#b98d5f', gable: '#b9c3c5', roof: '#453f37', door: WHITE, porch: 'hung', plinth: 0.7, garage: WHITE, garageSide: 'left' },
  w1156948466: { ...UGGLE_E, roofHeight: 3.2, type: 'low', wall: '#b99a6c', trim: BROWN, roof: '#403a31', door: '#6b3020', plinth: 0.6, garage: BROWN, garageSide: 'left' },
  // Örnstigen, the west side from the south
  w1156948467: { ...ORN_W, ridge: 97, type: 'attic', wall: '#e6e4de', gable: '#211e1d', roof: '#34363a', door: WHITE, chimneys: 2 },
  w1156948470: { ...ORN_W, type: 'attic', wall: '#e3e0d9', gable: '#b9bbb0', roof: '#34373b', door: '#67665f' },
  w1156948472: { ...ORN_W, roofHeight: 4.6, type: 'attic', wall: '#e5e2db', gable: WHITE, roof: '#2c2f33', door: WHITE, plinth: 0.3, roofWindows: 1, garage: WHITE },
  w1156948473: { ...ORN_W, type: 'attic', wall: '#f0efec', gable: '#a5352a', trim: BLACK, roof: '#333539', carport: 'right' },
  w1156948476: { ...ORN_W, roofHeight: 3.6, type: 'attic', wall: '#e2ddd5', gable: '#7c8186', roof: '#645b52', door: WHITE, plinth: 0.3 },
  w1156948475: { wall: '#a5a7a4', trim: WHITE, roof: '#4a4541', plain: true },
  // the east side from the south
  w1156948468: { ...ORN_E, ridge: 97, type: 'attic', wall: '#dddbd5', gable: '#2b2523', roof: '#474d4b', door: WHITE, garage: WHITE },
  w1156948469: { ...ORN_E, roofHeight: 3, type: 'attic', wall: '#dcdad6', gable: WHITE, roof: '#37363a', door: BLACK, windows: 'split', garage: WHITE, garageDoors: 'wide' },
  w1156948471: { ...ORN_E, type: 'low', wall: '#e4e2dd', gable: '#1e1b1c', roof: '#38363a', door: WHITE, chimneys: 2 },
  w1156948474: { ...ORN_E, type: 'attic', wall: '#d9d6d3', gable: '#1f2022', trim: BLACK, roof: '#36373c', plinth: 0.3, garage: '#2b2d2f' },
  w1156948477: { ...ORN_E, roofHeight: 4.6, type: 'attic', wall: '#e2dfd8', gable: WHITE, roof: '#2d3036', door: BLACK, windows: 'cross', plinth: 0.6, chimneys: 0 },
  // Ljungvägen, the north side from the west
  w1156948428: { ...BARE, roofShape: 'hipped', type: 'low', walls: 'brick', wall: '#5e3a32', trim: BROWN, roof: '#2b2d30', door: '#7a4a2c', ridge: 99, front: 189, plinth: 0.4 },
  w1156948432: { ...BARE, roofShape: 'hipped', type: 'low', walls: 'brick', wall: '#9c4a35', trim: WHITE, roof: '#4a4846', door: '#a9713f', windows: 'split', ridge: 9, front: 279, plinth: 0.6, chimneys: 2 },
  // the south side
  w1156948481: { ...BARE, type: 'attic', walls: 'brick', wall: '#5a4438', gable: '#6f746c', trim: BLACK, roof: '#2c2c2e', door: '#8e2a2a', windows: 'split', ridge: 98, front: 8, plinth: 0.6, dormers: 1, dormer: 'shed', garage: BLACK, garageSide: 'left' },
  w1156948482: { ...LJUNG, wall: '#4a5058', roof: '#6b5046' },
  w1156948483: { ...LJUNG, roofHeight: 4, wall: '#7a2a22', roof: BROWN_TILE, door: WHITE },
  w1156948484: { ...LJUNG, roofHeight: 4, wall: '#782822', roof: BROWN_TILE, door: WHITE },
  w1156948485: { ...LJUNG, roofHeight: 4, wall: '#7a2028', roof: '#5c4a42' },
  w1156948486: { ...LJUNG, roofHeight: 4, wall: '#e6e6e2', roof: '#50545a' },
  // round the turning place in the east
  w1156948487: { ...LJUNG, roofHeight: 4, boards: 'lying', wall: '#e8e8e4', roof: '#33363a', door: WHITE },
  w1156948497: { ...LJUNG, roofHeight: 4.6, front: 187, wall: '#83291f', trim: BLACK, roof: '#2a2b2e', door: BLACK, carport: undefined, garage: '#33292a', garageSide: 'left' },
  w1156948499: { ...LJUNG, roofHeight: 4, wall: '#8a2428', roof: '#3a3b42', door: WHITE, windows: 'cross' },
  w1156948500: { ...LJUNG, roofHeight: 4, front: 10, wall: '#742a28', trim: BLACK, roof: '#2b2a2c', door: '#5a2a24' },
};

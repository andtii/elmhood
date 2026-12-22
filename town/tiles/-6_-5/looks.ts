// How the houses of Ugglestigen, Örnstigen and Ljungvägen look, as seen in Street View (refs.md says what is seen and what is guessed).
// Heights, pitches and ridges are the laser's (heightSource 'laser') where it could measure; a line gives a roof's height
// only where it got nothing or a nearly flat roof for a steep one, by the look of it.
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const BLACK = '#1e1f21', WHITE = '#efeeea', BROWN = '#4b3428', STONE = '#8d8a80';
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
  w1156948460: { ...UGGLE_W, plinth: 0.25, eaves: 2.75, roofHeight: 4.6, type: 'attic', wall: '#c9ab6c', upper: '#1c2624', upperFrom: 1, gable: '#1c2624', trim: BROWN, roof: '#4f473d', carport: 'right',
    openings: { front: [{ at: 2.4, w: 1.2, h: 1.2, y: 1, panes: 2 }, { at: 4.6, w: 0.85, h: 2.05, kind: 'door', colour: '#4a2822' }, { at: 7, w: 0.5, h: 1.2, y: 1 }, { at: 10.8, w: 2.2, h: 1.2, y: 1, panes: 3 }], front2: [{ at: 0.9, w: 1, h: 2.05, kind: 'door', colour: '#6b3a26', main: true }, { at: -1.7, w: 2.3, h: 2.1, kind: 'gate', colour: '#4a2620' }] },
    garden: { street: [{ wall: 0.5, colour: STONE, m: 8 }, { drive: 'asphalt', m: 4 }, { wall: 0.5, colour: STONE, m: 4 }], walk: 'slabs', plants: [[17, 2, 'fruit', 3], [6, 5, 'bush', 1.2], [8.5, 5.2, 'bush', 1.1], [11, 5, 'bush', 1.3], [2, 6, 'bush', 2], [7, 2.5, 'bush', 1.5]] } },
  w1156948461: { ...UGGLE_W, plinth: 0.75, eaves: 3.1, type: 'low', wall: '#d0b477', upper: '#c9c9c4', upperFrom: 1.95, gable: '#c9c9c5', roof: '#5e4f40', chimneys: 2, porch: 'hung',
    openings: { front: [{ at: 3.9, w: 0.8, h: 1.1, y: 1.85 }, { at: 5.4, w: 0.8, h: 1.1, y: 1.85 }, { at: 10.75, w: 1.7, h: 1.1, y: 1.85, panes: 2 }, ...[1.2, 2.8, 4.4, 6, 11.4].map((at) => ({ at, w: 0.7, h: 0.45, y: 0.15 })), { at: 7.4, w: 0.9, h: 1.9, y: 0.6 }, { at: 8.6, w: 0.9, h: 2.05, y: 0.45, kind: 'door', colour: WHITE, main: true }], front2: [{ at: 0.6, w: 0.8, h: 2, y: 0.05, kind: 'door', colour: WHITE }, { at: -1.6, w: 2.3, h: 2.1, kind: 'garage', colour: WHITE }] },
    garden: { street: [{ hedge: 1, m: 14 }, { drive: 'asphalt', m: 4 }, { hedge: 0.9, m: 2 }], walk: 'slabs', plants: [[5.6, 1.4, 'bush', 1.8], [5.4, 3, 'bush', 1.4], [12.4, 3, 'bush', 1.3], [12.8, 4.8, 'bush', 1.3], [-1.6, -1, 'thuja', 3]] } },
  w1156948464: { ...UGGLE_W, plinth: 0.2, eaves: 2.7, type: 'attic', wall: '#cdb26c', gable: '#d6c89c', roof: '#5b4439', roofWindows: 1, flat: { side: 'left', w: 5 },
    openings: { front: [{ at: 2.5, w: 4, h: 2.3, kind: 'gate', colour: '#4c4536' }, { at: 6.4, w: 2.3, h: 2.1, kind: 'gate', colour: '#4a2a1f' }, { at: 8.2, w: 0.8, h: 2, kind: 'door', colour: '#4a2a1f' }, { at: 11.9, w: 2.9, h: 1.3, y: 1.05, panes: 3 }, { at: 15.5, w: 0.95, h: 2.05, kind: 'door', colour: '#5a3524', main: true }, { at: 14.6, w: 0.4, h: 1.7, y: 0.5 }, { at: 19, w: 2.9, h: 1.3, y: 1.05, panes: 3 }] },
    garden: { street: [{ fence: 0.7, colour: WHITE, rails: true, m: 3 }, { drive: 'asphalt', m: 9.2 }, { fence: 0.7, colour: WHITE, rails: true, m: 5.5 }, { path: 'blocks', m: 1.3 }, { fence: 0.7, colour: WHITE, rails: true, m: 5 }], left: { hedge: 1 }, right: { hedge: 1.5 }, plants: [[13.4, 4, 'fruit', 3], [0, 5, 'leafy', 4], [16.9, 2.4, 'bush', 1.1], [19.2, 0.9, 'bush', 1.3], [20.4, 1, 'bush', 1]] } },
  w1156948465: { ...UGGLE_W, plinth: 0.4, eaves: 3, roofHeight: 4.6, type: 'attic', wall: '#cfa878', gable: '#8fa25a', roof: '#665a4c', chimneys: 0, dormers: 1, dormer: 'shed', dormerAt: { at: 6.1, w: 3.6, colour: '#9ba884' },
    openings: { front: [{ at: 2.5, w: 2.7, h: 1.3, y: 1.4, panes: 3, awning: '#b9bd9a' }, { at: 6.5, w: 1, h: 2.05, y: 0.7, kind: 'door', colour: WHITE, main: true }, { at: 7.35, w: 0.4, h: 1.9, y: 0.8 }, { at: 10.5, w: 2.6, h: 1.3, y: 1.4, panes: 3, awning: '#b9bd9a' }] },
    garden: { street: [{ fence: 0.75, colour: '#a98a62', rails: true, m: 14 }, { path: 'gravel', m: 1.3 }, { fence: 0.75, colour: '#a98a62', rails: true, m: 6 }, { drive: 'asphalt', m: 7 }], plants: [[9, 2.6, 'thuja', 2], [10.5, 2.4, 'flowers'], [12, 2.2, 'flowers']] } },
  // the east side from the south
  w1156948462: { ...UGGLE_E, type: 'low', wall: '#c4a56c', gable: '#d5d3c8', roof: '#4b423a',
    garden: { street: [{ hedge: 1, m: 9 }, { bed: 0.4, m: 1.5 }, { drive: 'asphalt', m: 4 }, { hedge: 0.8, m: 4 }], left: { hedge: 1.5 } } },
  w1156948463: { ...UGGLE_E, sides: { left: { wall: '#b9c2c6', walls: 'wood' } }, plinth: 0.6, eaves: 3.1, type: 'low', wall: '#b58d5c', gable: '#b9c2c6', roof: '#44423c', porch: 'hung',
    openings: { front: [{ at: 1.9, w: 2.3, h: 2.1, kind: 'garage', colour: WHITE }, { at: 4.2, w: 0.75, h: 2, kind: 'door', colour: WHITE }, { at: 6.8, w: 0.95, h: 1.25, y: 1.5, awning: '#c9c2ae' }, { at: 10.6, w: 1.3, h: 1.25, y: 1.5, panes: 2, awning: '#c9c2ae' }, { at: 12.9, w: 0.4, h: 1.8, y: 1.05 }, { at: 13.7, w: 0.95, h: 2.05, y: 0.95, kind: 'door', colour: WHITE, main: true }, { at: 17.3, w: 2.5, h: 1.4, y: 1.35, panes: 3, awning: '#c9c2ae' }, ...[6.8, 16.6, 18].map((at) => ({ at, w: 0.7, h: 0.4, y: 0.15 }))] },
    garden: { street: [{ drive: 'asphalt', m: 4.5 }, { wall: 0.45, colour: '#8a8984', m: 8.5 }, { path: 'slabs', m: 1.2 }, { wall: 0.45, colour: '#8a8984', m: 12 }], plants: [[5.6, 1.2, 'thuja', 3.3], [11.8, 1.2, 'thuja', 3.3], [8.2, 1.3, 'bush', 0.6], [9.6, 1.4, 'bush', 0.5], [17.3, 1, 'bush', 1.2], [15.4, 1.1, 'bush', 1.3], [20.5, 1, 'fruit', 3]] } },
  w1156948466: { ...UGGLE_E, plinth: 0.55, eaves: 3.1, roofHeight: 3.2, type: 'low', wall: '#b89a70', gable: '#2f4a2c', trim: BROWN, roof: '#3f3d38',
    openings: { front: [{ at: 2.2, w: 1.2, h: 1.3, y: 1.6, panes: 2 }, { at: 4.5, w: 1.2, h: 1.3, y: 1.6, panes: 2 }, { at: 7.2, w: 0.5, h: 1.8, y: 1.05 }, { at: 8.1, w: 1, h: 2, y: 0.95, kind: 'door', colour: '#6b3420', main: true }, { at: 12.2, w: 4.6, h: 1.5, y: 1.4, panes: 5 }, ...[10.8, 12.2, 13.6].map((at) => ({ at, w: 0.7, h: 0.35, y: 0.15 }))], front2: [{ at: 1.95, w: 2.5, h: 2.1, kind: 'gate', colour: BROWN }] },
    garden: { street: [{ wall: 0.5, colour: '#5f5e5a', m: 3.5 }, { drive: 'asphalt', m: 5 }, { wall: 0.5, colour: '#5f5e5a', m: 5.5 }, { path: 'slabs', m: 1.5 }, { wall: 0.5, colour: '#5f5e5a', m: 18 }], plants: [[9.9, 4, 'bush', 2.1], [14.2, 4, 'bush', 2.1], [22, 3.4, 'thuja', 6.5], [23.2, 3.4, 'thuja', 6.3], [6, 3, 'flowers'], [6.2, 4.6, 'flowers']] } },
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

// How the houses at Fjällgatan's east end look, as seen in Street View (refs.md says what is seen and what is guessed).
// How high the walls and the ridge are is the laser's (heightSource 'laser').
import type { HouseLooks, TileLook } from '@elmhood/town-kit';

const WHITE = '#efeeea', DARK = '#1d2a30';
/** None of these has any of it, unless its line says so. */
const BARE = { roofShape: 'gabled', dormers: 0, bay: false, chimneys: 2, porch: 'steps', garage: false, windows: 'plain', type: 'low', trim: WHITE } as const satisfies Partial<TileLook>;

export const looks: HouseLooks = {
  w1156948529: { ...BARE, front: 279, ridge: 9, walls: 'brick', boards: 'standing', wall: '#dcdad6', upper: '#2b444c', upperFrom: 2, gable: '#2b444c', roof: '#2c2d35', door: WHITE, porch: 'hung', stepRail: WHITE, plinth: 0.5, eaves: 3.9,
    openings: { front: [{ at: 2.4, w: 1.05, h: 1.3, y: 2.1 }, { at: 5.5, w: 0.85, h: 1.3, y: 2.1 }, { at: 7.4, w: 0.9, h: 2.1, y: 1.4 }, { at: 8.5, w: 1, h: 2.1, y: 1.4, kind: 'door', colour: WHITE, main: true }, { at: 10.35, w: 1.05, h: 1.3, y: 2.1 },
      { at: 2.3, w: 2.7, h: 2, y: -0.5, kind: 'garage', colour: DARK }, { at: 4.7, w: 0.85, h: 2, y: -0.5, kind: 'door', colour: DARK }], left: [] },
    garden: { street: [{ wall: 0.8, colour: '#7a5a4c', m: 5 }, { drive: 'asphalt', m: 4 }, { path: 'slabs', m: 2.7 }, { wall: 0.6, colour: '#4a4c4e', m: 10 }], left: { hedge: 1.8 },
      screens: [{ fence: 1.6, colour: '#2b444c', from: [15.3, -0.2], to: [18.9, -0.2] }],
      plants: [[10.4, 6, 'bush', 2], [12, 5, 'bush', 1.5], [15, 5, 'bush', 1.8], [11.5, 1.5, 'bush', 1.6], [6, 7, 'bush', 1.1], [19, 1.5, 'leafy', 4], [23, 2, 'spruce', 7]] } },
  w1156948531: { ...BARE, front: 190, ridge: 10, walls: 'wood', boards: 'lying', gable: false, wall: '#d9a355', roof: '#77756f', door: WHITE, flat: { side: 'left', w: 4 }, plinth: 0.65, eaves: 2.9,
    openings: { front: [{ at: 2, w: 3.2, h: 1.2, y: 1, panes: 2 }, { at: 9.8, w: 2.1, h: 1.4, y: 1.1 }], right: [{ at: 1.45, w: 0.6, h: 0.45, y: 0.05 }, { at: 5.5, w: 0.95, h: 2.05, kind: 'door', colour: WHITE, main: true }] },
    garden: { street: [{ open: true, m: 7 }, { hedge: 1.4, m: 5 }, { drive: 'asphalt', m: 4.5 }, { hedge: 1.4, m: 7 }], right: { hedge: 1.4 },
      plants: [[13, -1.5, 'bush', 1.8], [20, -8, 'leafy', 11], [18, -5, 'fruit', 3]] } },
};

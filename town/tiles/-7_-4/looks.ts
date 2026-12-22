// How the houses by Fjällgatan's west end look, as seen in Street View (refs.md says what is seen and what is guessed).
import type { HouseLooks } from '@elmhood/town-kit';

const WHITE = '#eeeeea', SOLAR_ROOF = '#3b3b40', STONE = '#9a8f7c';

export const looks: HouseLooks = {
  w1156948514: { front: 98, ridge: 8, roofShape: 'gabled', type: 'attic', walls: 'brick', wall: WHITE, gable: false, trim: WHITE, roof: SOLAR_ROOF, door: WHITE, dormers: 0, bay: false, chimneys: 0, porch: 'steps', garage: false, windows: 'plain', plinth: 0.1, eaves: 3.3, roofHeight: 4.4,
    roofWindows: 1, solar: { cols: 4, rows: 6, at: 16.7 },
    openings: { front: [{ at: 3, w: 1.2, h: 1.2, y: 1.4, panes: 2, bars: true }, { at: 6.9, w: 1.2, h: 1.2, y: 1.4, panes: 2, bars: true }, { at: 10.2, w: 1.8, h: 2.1, y: 0.4, kind: 'door', colour: WHITE, panes: 4, main: true }, { at: 13.6, w: 1.3, h: 1.3, y: 1.4, panes: 2, bars: true }, { at: 17.4, w: 1.3, h: 1.3, y: 1.4, panes: 2, bars: true }] },
    garden: { street: [{ open: true, m: 6 }, { wall: 0.9, colour: STONE, m: 22 }, { drive: 'asphalt', m: 6.5 }, { wall: 0.8, colour: STONE, m: 7.5 }],
      plants: [[2.7, 7, 'birch', 11], [5, 9, 'leafy', 9], [-1, 15, 'bush', 3.5], [19, 4, 'bush', 1.3], [24, 3, 'bush', 4.5]] } },
  w1156948515: { front: 95, ridge: 5, roofShape: 'gabled', walls: 'brick', wall: WHITE, gable: WHITE, trim: WHITE, roof: SOLAR_ROOF, plain: true,
    openings: { front: [{ at: 5, w: 2.7, h: 2.3, kind: 'garage', colour: WHITE }, { at: 8.2, w: 2.7, h: 2.3, kind: 'garage', colour: WHITE }] } },
};

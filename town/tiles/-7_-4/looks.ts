// How the houses by Fjällgatan's and Ljungvägen's west ends look, as seen in Street View (refs.md says what is seen and what is guessed).
import type { HouseLooks } from '@elmhood/town-kit';

const WHITE = '#eeeeea', SOLAR_ROOF = '#3b3b40', STONE = '#9a8f7c', BLACK = '#1c1b1b', GREEN = '#33432f';


export const looks: HouseLooks = {
  w1156948514: { front: 98, ridge: 8, roofShape: 'gabled', type: 'attic', walls: 'brick', wall: WHITE, gable: false, trim: WHITE, roof: SOLAR_ROOF, door: WHITE, dormers: 0, bay: false, chimneys: 0, porch: 'steps', garage: false, windows: 'plain', plinth: 0.1, eaves: 3.3, roofHeight: 4.4,
    roofWindows: 1, solar: { cols: 4, rows: 6, lying: true, at: 16.7 },
    openings: { front: [{ at: 3, w: 1.2, h: 1.2, y: 1.4, panes: 2, bars: true }, { at: 6.9, w: 1.2, h: 1.2, y: 1.4, panes: 2, bars: true }, { at: 10.2, w: 1.8, h: 2.1, y: 0.4, kind: 'door', colour: WHITE, panes: 4, main: true }, { at: 13.6, w: 1.3, h: 1.3, y: 1.4, panes: 2, bars: true }, { at: 17.4, w: 1.3, h: 1.3, y: 1.4, panes: 2, bars: true }] },
    garden: { street: [{ open: true, m: 6 }, { wall: 0.9, colour: STONE, m: 22 }, { drive: 'asphalt', m: 6.5 }, { wall: 0.8, colour: STONE, m: 7.5 }],
      plants: [[2.7, 7, 'birch', 11], [5, 9, 'leafy', 9], [-1, 15, 'bush', 3.5], [19, 4, 'bush', 1.3], [24, 3, 'bush', 4.5]] } },
  w1156948515: { front: 95, ridge: 5, roofShape: 'gabled', walls: 'brick', wall: WHITE, gable: WHITE, trim: WHITE, roof: SOLAR_ROOF, plain: true,
    openings: { front: [{ at: 5, w: 2.7, h: 2.3, kind: 'garage', colour: WHITE }, { at: 8.2, w: 2.7, h: 2.3, kind: 'garage', colour: WHITE }] } },
  w1156948426: { front: 190, ridge: 100, roofShape: 'gabled', type: 'low', walls: 'brick', wall: '#a5533a', gable: '#8f9c62', boards: 'standing', trim: '#2f2723', chimneys: [{ at: 4.5 }, { at: 12, colour: '#3a3c3e', w: 0.5, side: 'back' }], roof: '#6b6058', dormers: 0, bay: false, porch: 'steps', stepRail: BLACK, garage: false, windows: 'plain', plinth: 0.5, eaves: 3,
    openings: { front: [{ at: 11.2, w: 6.8, h: 1.3, y: 1.55, kind: 'hatch', walls: 'wood', colour: '#4b5a3c' }, { at: 2.65, w: 4.1, h: 1.6, y: 1, panes: 4, awning: GREEN }, { at: 6.2, w: 1, h: 2.1, y: 0.75, kind: 'door', colour: '#a87f50', main: true }, { at: 7, w: 0.3, h: 2.1, y: 0.75 }, { at: 9.4, w: 1.1, h: 1, y: 1.55, awning: GREEN }, { at: 12.25, w: 1.1, h: 1, y: 1.55, awning: GREEN },
      { at: 10.6, w: 0.75, h: 0.4, y: 0.1 }, { at: 12.25, w: 0.75, h: 0.4, y: 0.1 }, { at: 17.1, w: 0.7, h: 1.2, y: 0.1, kind: 'hatch', colour: '#3a2820' }],
      front2: [{ at: 0.55, w: 0.95, h: 2.05, kind: 'door', colour: '#3a2820' }, { at: 2.35, w: 2.5, h: 2.1, kind: 'garage', colour: '#35241d' }], right: [], right2: [] },
    garden: { street: [{ open: true, m: 5 }, { hedge: 1, m: 11 }, { drive: 'asphalt', m: 7 }, { hedge: 1, m: 6 }], left: { shrubs: 1.5 }, right: { hedge: 1 }, walk: 'slabs',
      plants: [[-3, 7, 'bush', 1.4], [-1.4, 8, 'bush', 1.3], [4.6, 1.5, 'bush', 1.1], [8, 1.5, 'bush', 1.1], [23, -5, 'thuja', 5], [32, -5, 'leafy', 11]] } },
  w1156948427: { front: 190, ridge: 100, roofShape: 'gabled', type: 'attic', walls: 'wood', boards: 'standing', wall: '#2b231d', trim: BLACK, chimneys: [{ at: 11, colour: 'metal' }, { at: 15.1, colour: 'metal', side: 'front' }], roof: '#25272b', bay: false, porch: 'hung', garage: false, windows: 'plain', plinth: 0.35, eaves: 3,
    dormers: 1, dormer: 'shed', dormerAt: { at: 9, w: 3.8, colour: '#2b231d' }, solar: [{ cols: 7, rows: 2, at: 4.2 }, { cols: 1, rows: 4, lying: true, at: 13.5 }],
    openings: { front: [{ at: 2.2, w: 2.4, h: 2, kind: 'garage', colour: BLACK }, { at: 5.7, w: 1, h: 1.35, y: 1.1, panes: 2, bars: true }, { at: 9.35, w: 1.3, h: 2.1, y: 0.4, kind: 'door', colour: BLACK, panes: 2, main: true }, { at: 14.2, w: 1.6, h: 1.35, y: 1.1, panes: 3, bars: true }],
      left: [{ at: 2.3, w: 1.2, h: 1.3, y: 1 }, { at: 3.9, w: 2.4, h: 1.1, y: 3.9, panes: 2 }] },
    garden: { street: [{ stones: 0.5, m: 8 }, { drive: 'asphalt', m: 10 }, { fence: 1.4, colour: '#8b8d8b', boards: true, m: 2.5 }, { stones: 1, m: 20 }], right: { hedge: 1.6 }, walk: 'slabs',
      screens: [{ fence: 1.4, colour: BLACK, boards: true, from: [14.3, 2], to: [16.3, 2] }, { fence: 1.4, colour: BLACK, boards: true, from: [16.3, 2], to: [16.3, 0.1] }],
      plants: [[-3.4, 7, 'fruit', 2.8], [-4.4, 10.5, 'leafy', 2.5], [-3.2, 9.5, 'bush', 1.1], [16, 12, 'bush', 1.1]] } },
};
